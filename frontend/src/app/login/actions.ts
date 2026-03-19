"use server";

import { validateSupabaseClientEnv } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasActiveEntitlement } from "@/lib/billing/entitlement";
import { resolvePostAuthPath } from "@/lib/auth/resolvePostAuthPath";
import { isNextRedirectError } from "@/lib/utils/isNextRedirectError";
import { checkRateLimit, AUTH_RATE_LIMIT } from "@/lib/utils/rateLimit";
import { getPostHogClient } from "@/lib/posthog-server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export interface LoginActionResult {
  error?: string;
}

function safeNextPath(value: unknown) {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/app";

  try {
    const parsed = new URL(raw, "http://localhost");
    const pathname = parsed.pathname;
    if (
      !pathname.startsWith("/app") &&
      pathname !== "/pricing" &&
      pathname !== "/demo" &&
      !pathname.startsWith("/demo/")
    ) {
      return "/app";
    }
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return "/app";
  }
}

function pathnameOnly(raw: string): string {
  try {
    return new URL(raw, "http://localhost").pathname;
  } catch {
    return "";
  }
}

function isDemoAuthUser(metadata: Record<string, unknown> | undefined): boolean {
  if (!metadata) return false;
  if (metadata.auth_flow_origin === "demo") return true;
  return metadata.demo_signup === true;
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

export async function login(formData: FormData): Promise<LoginActionResult | void> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const nextPath = safeNextPath(formData.get("next"));

  // SECURITY: Rate limit login attempts to prevent brute force attacks
  const clientIP = await getClientIP();
  const rateLimitKey = `login:${clientIP}`;
  const rateLimitResult = checkRateLimit(rateLimitKey, AUTH_RATE_LIMIT);

  if (!rateLimitResult.allowed) {
    return {
      error: `Too many login attempts. Please try again in ${rateLimitResult.retryAfterSeconds} seconds.`,
    };
  }

  const v = validateSupabaseClientEnv();
  if (!v.ok) {
    return { error: v.reason };
  }

  let userId: string | undefined;
  let posthogAnalyticsEnabled = false;
  let redirectPath = resolvePostAuthPath({ isPaid: false, requestedPath: nextPath });

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      // SECURITY: Same generic error for all credential failures (including unconfirmed email)
      // to avoid account enumeration. Unverified users can open /verify-email and resend from there.
      return { error: "Invalid email or password" };
    }

    userId = data.user?.id;

    if (data.user?.id) {
      const { data: entitlement } = await supabase
        .from("billing_entitlements")
        .select("access_level, billing_status, current_period_end, lifetime_granted_at")
        .eq("user_id", data.user.id)
        .maybeSingle();

      const isActive = hasActiveEntitlement(entitlement);
      redirectPath = resolvePostAuthPath({ isPaid: isActive, requestedPath: nextPath });

      const userMeta = data.user.user_metadata as Record<string, unknown> | undefined;
      if (
        !isActive &&
        isDemoAuthUser(userMeta) &&
        pathnameOnly(nextPath) === "/demo"
      ) {
        redirectPath = "/demo/review";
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
    return {
      error: err instanceof Error ? err.message : "Unable to reach Supabase. Check your env vars.",
    };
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

  redirect(redirectPath);
}
