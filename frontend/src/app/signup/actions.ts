"use server";

import { validateSupabaseClientEnv } from "@/lib/supabase/config";
import { isSignupsAndBillingEnabled } from "@/lib/featureFlags";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isNextRedirectError } from "@/lib/utils/isNextRedirectError";
import { checkRateLimit, SIGNUP_RATE_LIMIT } from "@/lib/utils/rateLimit";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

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

// SECURITY: Server-side password validation requirements
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_REQUIREMENTS = {
  minLength: PASSWORD_MIN_LENGTH,
  requireUppercase: true,
  requireLowercase: true,
  requireNumber: true,
};

function validatePassword(password: string): { valid: boolean; message: string } {
  if (password.length < PASSWORD_REQUIREMENTS.minLength) {
    return { valid: false, message: `Password must be at least ${PASSWORD_REQUIREMENTS.minLength} characters` };
  }
  if (PASSWORD_REQUIREMENTS.requireUppercase && !/[A-Z]/.test(password)) {
    return { valid: false, message: "Password must contain at least one uppercase letter" };
  }
  if (PASSWORD_REQUIREMENTS.requireLowercase && !/[a-z]/.test(password)) {
    return { valid: false, message: "Password must contain at least one lowercase letter" };
  }
  if (PASSWORD_REQUIREMENTS.requireNumber && !/[0-9]/.test(password)) {
    return { valid: false, message: "Password must contain at least one number" };
  }
  return { valid: true, message: "" };
}

const ALLOWED_PLAN_CODES = new Set([
  "base_monthly",
  "base_annual",
  "premium_monthly",
  "premium_annual",
  "lifetime",
]);

export async function signup(formData: FormData) {
  if (!isSignupsAndBillingEnabled()) {
    redirect("/pricing?waitlist=1");
  }

  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const firstName = String(formData.get("firstName") ?? "").trim();
  const lastName = String(formData.get("lastName") ?? "").trim();
  const rawPlanCode = String(formData.get("planCode") ?? "").trim();
  const selectedPlanCode = ALLOWED_PLAN_CODES.has(rawPlanCode) ? rawPlanCode : "";

  // SECURITY: Rate limit signup attempts to prevent abuse and spam accounts
  // Uses stricter limits than login (3 attempts/minute vs 5)
  const clientIP = await getClientIP();
  const rateLimitKey = `signup:${clientIP}`;
  const rateLimitResult = checkRateLimit(rateLimitKey, SIGNUP_RATE_LIMIT);

  if (!rateLimitResult.allowed) {
    const message = `Too many signup attempts. Please try again in ${rateLimitResult.retryAfterSeconds} seconds.`;
    redirect(`/signup?error=${encodeURIComponent(message)}`);
  }

  // SECURITY: Server-side password validation (client-side can be bypassed)
  const passwordValidation = validatePassword(password);
  if (!passwordValidation.valid) {
    redirect(`/signup?error=${encodeURIComponent(passwordValidation.message)}`);
  }

  const v = validateSupabaseClientEnv();
  if (!v.ok) {
    redirect(`/signup?error=${encodeURIComponent(v.reason)}`);
  }

  try {
    const supabase = await createSupabaseServerClient();
    const origin = (await headers()).get("origin") ?? "http://localhost:3000";
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${origin}/login`,
        data: {
          first_name: firstName || undefined,
          last_name: lastName || undefined,
        },
      }
    });

    if (error) {
      // SECURITY: Use generic error message to prevent account enumeration
      // Don't reveal if email already exists or other specific errors
      const message = encodeURIComponent("Unable to create account. Please try again or use a different email.");
      redirect(`/signup?error=${message}`);
    }

    if (data.session && selectedPlanCode) {
      redirect(`/pricing?plan=${encodeURIComponent(selectedPlanCode)}&autostart=1`);
    }

    if (data.session) {
      redirect("/app");
    }
  } catch (err) {
    if (isNextRedirectError(err)) throw err;
    const message =
      err instanceof Error ? err.message : "Unable to reach Supabase. Check your env vars.";
    redirect(`/signup?error=${encodeURIComponent(message)}`);
  }

  const nextPath = selectedPlanCode
    ? `/pricing?plan=${encodeURIComponent(selectedPlanCode)}&autostart=1`
    : "/app";

  redirect(
    `/login?success=${encodeURIComponent(
      "Account created. Check your email to confirm, then sign in."
    )}&next=${encodeURIComponent(nextPath)}`
  );
}
