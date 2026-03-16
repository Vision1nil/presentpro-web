"use server";

import { headers } from "next/headers";
import { getRecoveryRedirectUrl } from "@/lib/auth/authEmailRedirects";
import { validateSupabaseClientEnv } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit, FORGOT_PASSWORD_RATE_LIMIT } from "@/lib/utils/rateLimit";

function getAppBaseUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL || process.env.APP_BASE_URL || "http://localhost:3000";
}

async function getClientIP(): Promise<string> {
  const headersList = await headers();
  const forwardedFor = headersList.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIP = forwardedFor.split(",")[0].trim();
    if (firstIP) return firstIP;
  }
  const realIP = headersList.get("x-real-ip");
  if (realIP) return realIP;
  return "unknown";
}

export interface PasswordResetResult {
  error?: string;
  success?: boolean;
}

export async function requestPasswordReset(email: string): Promise<PasswordResetResult> {
  if (!email || !email.includes("@")) {
    return { error: "Enter a valid email address." };
  }

  const rateLimitResult = checkRateLimit(
    `forgot-pw:${await getClientIP()}`,
    FORGOT_PASSWORD_RATE_LIMIT,
  );
  if (!rateLimitResult.allowed) {
    return {
      error: `Too many requests. Please try again in ${rateLimitResult.retryAfterSeconds} seconds.`,
    };
  }

  const envCheck = validateSupabaseClientEnv();
  if (!envCheck.ok) {
    return { error: "Service temporarily unavailable." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const redirectTo = getRecoveryRedirectUrl(getAppBaseUrl());
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo,
    });

    if (error) {
      console.error("[PasswordReset] Error:", error.message);
    }

    // Always return success: true to avoid account enumeration
    return { success: true };
  } catch (err) {
    console.error("[PasswordReset] Unexpected error:", err);
    return { error: "Unable to send reset email. Please try again." };
  }
}
