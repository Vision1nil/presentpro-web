"use server";

import { LOGOUT_MARKER_COOKIE } from "@/lib/auth/logoutState";
import { validateSupabaseClientEnv } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasActiveEntitlement } from "@/lib/billing/entitlement";
import { isNextRedirectError } from "@/lib/utils/isNextRedirectError";
import { checkRateLimit, AUTH_RATE_LIMIT } from "@/lib/utils/rateLimit";
import { getPostHogClient } from "@/lib/posthog-server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

function safeNextPath(value: unknown) {
  const raw = typeof value === "string" ? value : "";
  if (!raw) return "/app";
  if (!raw.startsWith("/app")) return "/app";
  return raw;
}

/**
 * Get client IP address for rate limiting.
 * Checks x-forwarded-for header first (for proxied requests),
 * then falls back to x-real-ip or a default.
 */
async function getClientIP(): Promise<string> {
  const headersList = await headers();
  // x-forwarded-for may contain multiple IPs; take the first (original client)
  const forwardedFor = headersList.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIP = forwardedFor.split(",")[0].trim();
    if (firstIP) return firstIP;
  }
  // Fall back to x-real-ip (common in nginx setups)
  const realIP = headersList.get("x-real-ip");
  if (realIP) return realIP;
  // Default fallback - this shouldn't happen in production
  return "unknown";
}

export async function login(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const nextPath = safeNextPath(formData.get("next"));

  // SECURITY: Rate limit login attempts to prevent brute force attacks
  const clientIP = await getClientIP();
  const rateLimitKey = `login:${clientIP}`;
  const rateLimitResult = checkRateLimit(rateLimitKey, AUTH_RATE_LIMIT);

  if (!rateLimitResult.allowed) {
    const message = `Too many login attempts. Please try again in ${rateLimitResult.retryAfterSeconds} seconds.`;
    redirect(`/login?error=${encodeURIComponent(message)}&next=${encodeURIComponent(nextPath)}`);
  }

  const v = validateSupabaseClientEnv();
  if (!v.ok) {
    redirect(`/login?error=${encodeURIComponent(v.reason)}&next=${encodeURIComponent(nextPath)}`);
  }

  let userId: string | undefined;
  let posthogAnalyticsEnabled = false;

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      // SECURITY: Use generic error message to prevent account enumeration
      // Don't expose whether email exists or password is wrong
      const message = encodeURIComponent("Invalid email or password");
      redirect(`/login?error=${message}&next=${encodeURIComponent(nextPath)}`);
    }

    userId = data.user?.id;

    if (data.user?.id) {
      const { data: entitlement } = await supabase
        .from("billing_entitlements")
        .select("access_level, billing_status, current_period_end, lifetime_granted_at")
        .eq("user_id", data.user.id)
        .maybeSingle();

      const isActive = hasActiveEntitlement(entitlement);
      if (!isActive) {
        await supabase.auth.signOut();
        const message = encodeURIComponent(
          "No active plan found for this account. Please choose a plan to continue."
        );
        redirect(`/login?error=${message}&next=%2Fapp&planRequired=1`);
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("posthog_analytics_enabled")
        .eq("id", data.user.id)
        .maybeSingle();
      if (profileError) {
        console.warn("[PostHog] Failed to load analytics preference on login:", profileError);
        posthogAnalyticsEnabled = false;
      } else {
        posthogAnalyticsEnabled = profile?.posthog_analytics_enabled ?? true;
      }
    }
  } catch (err) {
    if (isNextRedirectError(err)) throw err;
    const message =
      err instanceof Error ? err.message : "Unable to reach Supabase. Check your env vars.";
    redirect(`/login?error=${encodeURIComponent(message)}&next=${encodeURIComponent(nextPath)}`);
  }

  // Track login event with PostHog (server-side)
  if (userId && posthogAnalyticsEnabled) {
    try {
      const posthog = getPostHogClient();
      posthog.capture({
        distinctId: userId,
        event: "user_signed_in",
        properties: {
          email,
          source: "server",
        },
      });
      posthog.identify({
        distinctId: userId,
        properties: {
          email,
        },
      });
    } catch (e) {
      // Non-blocking - don't fail login if analytics fails
      console.warn("[PostHog] Failed to track login:", e);
    }
  }

  const cookieStore = await cookies();
  cookieStore.set(LOGOUT_MARKER_COOKIE, "", { path: "/", maxAge: 0 });

  redirect(nextPath);
}
