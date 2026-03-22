"use server";

import { getConfirmationRedirectUrl } from "@/lib/auth/authEmailRedirects";
import { validateSupabaseClientEnv } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit, RESEND_CONFIRMATION_RATE_LIMIT } from "@/lib/utils/rateLimit";
import { getAppBaseUrl, getClientIP } from "@/lib/utils/serverHelpers";
import { TimeoutError, withTimeout } from "@/lib/utils/withTimeout";

export interface ResendConfirmationResult {
  error?: string;
  success?: boolean;
}

const EMAIL_ACTION_TIMEOUT_MS = 12000;
const ALREADY_CONFIRMED_LOGIN_ERROR =
  "Email has already been confirmed. Please log in.";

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

function isAlreadyConfirmedAuthError(error: unknown): boolean {
  const description = describeAuthError(error).toLowerCase();
  return description.includes("already") && description.includes("confirm");
}

export async function resendPaidConfirmation(email: string): Promise<ResendConfirmationResult> {
  if (!email || !email.includes("@")) {
    return { error: "Invalid email address." };
  }

  const ip = await getClientIP();
  const ipRateLimit = checkRateLimit(`resend-confirm:${ip}`, RESEND_CONFIRMATION_RATE_LIMIT);
  if (!ipRateLimit.allowed) {
    return {
      error: `Too many requests. Please try again in ${ipRateLimit.retryAfterSeconds} seconds.`,
    };
  }
  const emailRateLimit = checkRateLimit(
    `resend-confirm:email:${email.toLowerCase()}`,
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
    const supabase = await createSupabaseServerClient();
    const emailRedirectTo = getConfirmationRedirectUrl(getAppBaseUrl());
    const { error } = await withTimeout(
      supabase.auth.resend({
        type: "signup",
        email,
        options: { emailRedirectTo },
      }),
      EMAIL_ACTION_TIMEOUT_MS,
      "Paid confirmation resend request",
    );

    if (error) {
      if (isAlreadyConfirmedAuthError(error)) {
        return { error: ALREADY_CONFIRMED_LOGIN_ERROR };
      }
      console.error("[ResendPaidConfirmation] Supabase auth.resend failed:", describeAuthError(error));
      return { error: "Email service is temporarily unavailable. Please try again in a few minutes." };
    }

    return { success: true };
  } catch (err) {
    if (err instanceof TimeoutError) {
      return { error: "Request timed out. Please try again." };
    }
    console.error("[ResendPaidConfirmation] Unexpected error:", err);
    return { error: "Unable to resend confirmation email. Please try again." };
  }
}

export async function resendPaidConfirmationFromCheckout(
  sessionId: string,
  signupToken: string,
): Promise<ResendConfirmationResult> {
  if (!sessionId || !signupToken) {
    return { error: "Unable to resend confirmation email right now." };
  }

  const ip = await getClientIP();
  const ipRateLimit = checkRateLimit(`resend-confirm-checkout:${ip}`, RESEND_CONFIRMATION_RATE_LIMIT);
  if (!ipRateLimit.allowed) {
    return {
      error: `Too many requests. Please try again in ${ipRateLimit.retryAfterSeconds} seconds.`,
    };
  }

  try {
    const response = await withTimeout(
      fetch(
        `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000"}/v1/billing/resend-confirmation`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId, signupToken }),
          cache: "no-store",
        },
      ),
      EMAIL_ACTION_TIMEOUT_MS,
      "Checkout confirmation resend request",
    );
    if (!response.ok) {
      const payload = await response.json().catch(() => ({ error: "Failed to resend confirmation email" }));
      return { error: payload.error || "Failed to resend confirmation email" };
    }
    return { success: true };
  } catch (err) {
    if (err instanceof TimeoutError) {
      return { error: "Request timed out. Please try again." };
    }
    if (err instanceof Error && err.message === ALREADY_CONFIRMED_LOGIN_ERROR) {
      return { error: err.message };
    }
    console.error("[ResendPaidConfirmationCheckout] Unexpected error:", err);
    return { error: "Unable to resend confirmation email. Please try again." };
  }
}
