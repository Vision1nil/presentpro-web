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
const ALREADY_CONFIRMED_LOGIN_ERROR =
  "Email has already been confirmed. Please log in.";
const INVALID_OR_EXPIRED_TOKEN_ERROR = "Invalid or expired token";

export async function resendDemoConfirmation(
  email: string,
  resendToken: string | null | undefined
): Promise<ResendConfirmationResult> {
  if (!email || !email.includes("@")) {
    return { error: "Invalid email address." };
  }

  if (!resendToken) {
    return {
      error: "Confirmation resend is unavailable right now. Return to sign up and try again.",
    };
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
      sendDemoConfirmation(email, resendToken),
      EMAIL_ACTION_TIMEOUT_MS,
      "Demo confirmation resend request",
    );
    return { success: true };
  } catch (err) {
    if (err instanceof TimeoutError) {
      return { error: "Request timed out. Please try again." };
    }
    if (err instanceof Error && err.message === INVALID_OR_EXPIRED_TOKEN_ERROR) {
      return { error: err.message };
    }
    if (err instanceof Error && err.message === ALREADY_CONFIRMED_LOGIN_ERROR) {
      return { error: err.message };
    }
    console.error("[ResendDemoConfirmation] Unexpected error:", err);
    return { error: "Email service is temporarily unavailable. Please try again in a few minutes." };
  }
}
