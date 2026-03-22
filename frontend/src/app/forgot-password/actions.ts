"use server";

import { getRecoveryRedirectUrl } from "@/lib/auth/authEmailRedirects";
import { validateSupabaseClientEnv } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit, FORGOT_PASSWORD_RATE_LIMIT } from "@/lib/utils/rateLimit";
import { getAppBaseUrl, getClientIP } from "@/lib/utils/serverHelpers";
import { TimeoutError, withTimeout } from "@/lib/utils/withTimeout";

export interface PasswordResetResult {
  error?: string;
  success?: boolean;
}

const EMAIL_ACTION_TIMEOUT_MS = 12000;

function describeAuthError(error: unknown): string {
  if (!error) return "unknown";
  if (typeof error === "string") return error;
  if (typeof error === "object") {
    const maybe = error as { message?: unknown; code?: unknown; status?: unknown; name?: unknown };
    const parts = [
      typeof maybe.name === "string" ? maybe.name : null,
      typeof maybe.code === "string" ? `code=${maybe.code}` : null,
      typeof maybe.status === "number" ? `status=${maybe.status}` : null,
      typeof maybe.message === "string" && maybe.message ? maybe.message : null,
    ].filter(Boolean);
    if (parts.length > 0) return parts.join(" ");
    try {
      return JSON.stringify(error);
    } catch {
      return "unserializable";
    }
  }
  return String(error);
}

export async function requestPasswordReset(email: string): Promise<PasswordResetResult> {
  if (!email || !email.includes("@")) {
    return { error: "Enter a valid email address." };
  }

  const ip = await getClientIP();
  const ipRateLimit = checkRateLimit(`forgot-pw:${ip}`, FORGOT_PASSWORD_RATE_LIMIT);
  if (!ipRateLimit.allowed) {
    return {
      error: `Too many requests. Please try again in ${ipRateLimit.retryAfterSeconds} seconds.`,
    };
  }
  const emailRateLimit = checkRateLimit(
    `forgot-pw:email:${email.toLowerCase()}`,
    FORGOT_PASSWORD_RATE_LIMIT,
  );
  if (!emailRateLimit.allowed) {
    return {
      error: `Too many requests. Please try again in ${emailRateLimit.retryAfterSeconds} seconds.`,
    };
  }

  const envCheck = validateSupabaseClientEnv();
  if (!envCheck.ok) {
    return { error: "Service temporarily unavailable." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const redirectTo = getRecoveryRedirectUrl(getAppBaseUrl());
    const { error } = await withTimeout(
      supabase.auth.resetPasswordForEmail(email, {
        redirectTo,
      }),
      EMAIL_ACTION_TIMEOUT_MS,
      "Password reset email request",
    );

    if (error) {
      console.error("[PasswordReset] Supabase resetPasswordForEmail failed:", describeAuthError(error));
      return { error: "Email service is temporarily unavailable. Please try again in a few minutes." };
    }

    // Return generic success to avoid account enumeration.
    return { success: true };
  } catch (err) {
    if (err instanceof TimeoutError) {
      return { error: "Request timed out. Please try again." };
    }
    console.error("[PasswordReset] Unexpected error:", err);
    return { error: "Unable to send reset email. Please try again." };
  }
}
