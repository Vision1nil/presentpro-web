"use server";

import { sendDemoConfirmation } from "@/lib/services/api";
import { validateSupabaseClientEnv } from "@/lib/supabase/config";
import { checkRateLimit, RESEND_CONFIRMATION_RATE_LIMIT } from "@/lib/utils/rateLimit";
import { getClientIP } from "@/lib/utils/serverHelpers";
import { TimeoutError, withTimeout } from "@/lib/utils/withTimeout";

export interface ResendConfirmationResult {
  error?: string;
  success?: boolean;
}

const EMAIL_ACTION_TIMEOUT_MS = 12000;

export async function resendDemoConfirmation(email: string): Promise<ResendConfirmationResult> {
  if (!email || !email.includes("@")) {
    return { error: "Invalid email address." };
  }

  const ip = await getClientIP();
  const ipRateLimit = checkRateLimit(`resend-demo:${ip}`, RESEND_CONFIRMATION_RATE_LIMIT);
  if (!ipRateLimit.allowed) {
    return {
      error: `Too many requests. Please try again in ${ipRateLimit.retryAfterSeconds} seconds.`,
    };
  }
  const emailRateLimit = checkRateLimit(
    `resend-demo:email:${email.toLowerCase()}`,
    RESEND_CONFIRMATION_RATE_LIMIT,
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
    await withTimeout(
      sendDemoConfirmation(email),
      EMAIL_ACTION_TIMEOUT_MS,
      "Demo confirmation resend request",
    );
    return { success: true };
  } catch (err) {
    if (err instanceof TimeoutError) {
      return { error: "Request timed out. Please try again." };
    }
    console.error("[ResendDemoConfirmation] Unexpected error:", err);
    return { error: "Email service is temporarily unavailable. Please try again in a few minutes." };
  }
}
