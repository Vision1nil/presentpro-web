"use server";

import { redirect } from "next/navigation";
import { sessionHasRecoveryAuthentication } from "@/lib/auth/recoverySession";
import { validateSupabaseClientEnv } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isNextRedirectError } from "@/lib/utils/isNextRedirectError";

const PASSWORD_MIN_LENGTH = 8;

function validatePassword(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    return "Password must include uppercase, lowercase, and a number.";
  }
  return null;
}

export interface UpdatePasswordResult {
  error?: string;
}

export async function updatePassword(
  password: string,
  confirmPassword: string,
): Promise<UpdatePasswordResult | void> {
  if (password !== confirmPassword) {
    return { error: "Passwords do not match." };
  }

  const passwordError = validatePassword(password);
  if (passwordError) {
    return { error: passwordError };
  }

  const envCheck = validateSupabaseClientEnv();
  if (!envCheck.ok) {
    return { error: "Service temporarily unavailable." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return { error: "Unable to update password. Please use the link from your email." };
    }

    const {
      data: { session },
    } = await supabase.auth.getSession();
    const token = session?.access_token;
    if (!token || !sessionHasRecoveryAuthentication(token)) {
      return {
        error: "Password reset is only available through the email recovery link. Change your password in account settings while signed in.",
      };
    }

    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      console.error("[ResetPassword] Error:", error.message);
      return { error: "Unable to update password. The link may have expired." };
    }

    redirect("/login?success=password_updated");
  } catch (err) {
    if (isNextRedirectError(err)) throw err;
    console.error("[ResetPassword] Unexpected error:", err);
    return { error: "Unable to update password. Please try again." };
  }
}
