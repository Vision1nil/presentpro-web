"use server";

import { headers } from "next/headers";
import { getConfirmationRedirectUrl } from "@/lib/auth/authEmailRedirects";
import { validateSupabaseClientEnv } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit, RESEND_CONFIRMATION_RATE_LIMIT } from "@/lib/utils/rateLimit";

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

export interface ResendConfirmationResult {
  error?: string;
  success?: boolean;
}

export async function resendPaidConfirmation(email: string): Promise<ResendConfirmationResult> {
  if (!email || !email.includes("@")) {
    return { error: "Invalid email address." };
  }

  const rateLimitResult = checkRateLimit(
    `resend-confirm:${await getClientIP()}`,
    RESEND_CONFIRMATION_RATE_LIMIT,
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
    const emailRedirectTo = getConfirmationRedirectUrl(getAppBaseUrl());
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo },
    });

    if (error) {
      console.error("[ResendPaidConfirmation] Error:", error.message);
    }

    // Always return success to avoid account enumeration
    return { success: true };
  } catch (err) {
    console.error("[ResendPaidConfirmation] Unexpected error:", err);
    return { error: "Unable to resend confirmation email. Please try again." };
  }
}
