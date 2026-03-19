"use server";

import { signupDemoUser } from "@/lib/services/api";
import { validateSupabaseClientEnv } from "@/lib/supabase/config";
import { isNextRedirectError } from "@/lib/utils/isNextRedirectError";
import { AUTH_RATE_LIMIT, checkRateLimit } from "@/lib/utils/rateLimit";
import { getClientIP } from "@/lib/utils/serverHelpers";
import { normalizeDemoWizardState } from "@/lib/demo/wizardState";

const PASSWORD_MIN_LENGTH = 8;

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
    let wizardState: ReturnType<typeof normalizeDemoWizardState> | undefined;
    const wizardStateRaw = formData.get("wizardState");
    if (typeof wizardStateRaw === "string") {
      try {
        wizardState = normalizeDemoWizardState(JSON.parse(wizardStateRaw) as unknown);
      } catch {
        wizardState = undefined;
      }
    }

    // Backend creates user with admin.createUser(email_confirm: false) + sends confirmation.
    // wizardState stored in user_metadata so it survives the email confirmation flow.
    await signupDemoUser({
      email,
      password,
      acceptedTerms: true,
      wizardState: wizardState
        ? {
            track: wizardState.track,
            decaEventCode: wizardState.decaEventCode,
            interviewCluster: wizardState.interviewCluster,
            interviewMode: wizardState.interviewMode,
            savedAt: wizardState.savedAt,
          }
        : undefined,
    });

    return {
      pendingEmail: email,
      nextPath,
    };
  } catch (error) {
    if (isNextRedirectError(error)) throw error;
    const message = error instanceof Error ? error.message : "Unable to continue right now. Please try again.";
    if (message.includes("already exists")) {
      return { error: "An account with that email already exists. Try signing in or reset your password." };
    }
    return { error: message };
  }
}
