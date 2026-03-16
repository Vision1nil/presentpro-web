"use server";

import { headers } from "next/headers";
import { getConfirmationRedirectUrl } from "@/lib/auth/authEmailRedirects";
import { validateSupabaseClientEnv } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isNextRedirectError } from "@/lib/utils/isNextRedirectError";
import { AUTH_RATE_LIMIT, checkRateLimit } from "@/lib/utils/rateLimit";

const PASSWORD_MIN_LENGTH = 8;

function getAppBaseUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL || process.env.APP_BASE_URL || "http://localhost:3000";
}

function isExistingAccountError(message: string | null | undefined): boolean {
  if (!message) return false;
  const normalized = message.toLowerCase();
  return (
    normalized.includes("already registered") ||
    normalized.includes("already been registered") ||
    normalized.includes("user already registered") ||
    normalized.includes("already exists")
  );
}

function safeDemoNextPath(value: unknown): string {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return "/demo/session";
  return raw === "/demo" || raw.startsWith("/demo/") ? raw : "/demo/session";
}

function validatePassword(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    return "Password must include uppercase, lowercase, and a number.";
  }
  return null;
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

export interface DemoAuthActionResult {
  error?: string;
  notice?: string;
  pendingEmail?: string;
  nextPath?: string;
}

export async function continueDemoAuth(formData: FormData): Promise<DemoAuthActionResult | void> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const nextPath = safeDemoNextPath(formData.get("next"));
  const acceptedTerms = formData.get("acceptedTerms") === "on";

  if (!email) {
    return { error: "Enter a valid email." };
  }

  const passwordError = validatePassword(password);
  if (passwordError) {
    return { error: passwordError };
  }

  if (!acceptedTerms) {
    return { error: "You must accept the Terms and Privacy Policy to continue." };
  }

  const rateLimitResult = checkRateLimit(`demo-auth:${await getClientIP()}`, AUTH_RATE_LIMIT);
  if (!rateLimitResult.allowed) {
    return {
      error: `Too many attempts. Please try again in ${rateLimitResult.retryAfterSeconds} seconds.`,
    };
  }

  const envCheck = validateSupabaseClientEnv();
  if (!envCheck.ok) {
    return { error: envCheck.reason };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const acceptedAt = new Date().toISOString();
    const emailRedirectTo = getConfirmationRedirectUrl(getAppBaseUrl());
    const signUpResult = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo,
        data: {
          demo_signup: true,
          auth_flow_origin: "demo",
          terms_privacy_accepted_at: acceptedAt,
        },
      },
    });

    if (signUpResult.error && isExistingAccountError(signUpResult.error.message)) {
      return {
        error: "An account with that email already exists. Try signing in or reset your password.",
      };
    }

    if (signUpResult.error) {
      return { error: "Unable to continue with that email and password." };
    }

    return {
      pendingEmail: email,
      nextPath,
    };
  } catch (error) {
    if (isNextRedirectError(error)) throw error;
    return { error: "Unable to continue right now. Please try again." };
  }
}
