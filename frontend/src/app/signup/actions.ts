"use server";

import { validateSupabaseClientEnv } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isNextRedirectError } from "@/lib/utils/isNextRedirectError";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export async function signup(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  const v = validateSupabaseClientEnv();
  if (!v.ok) {
    redirect(`/signup?error=${encodeURIComponent(v.reason)}`);
  }

  try {
    const supabase = createSupabaseServerClient();
    const origin = headers().get("origin") ?? "http://localhost:3000";
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${origin}/login`
      }
    });

    if (error) {
      const message = encodeURIComponent(error.message);
      redirect(`/signup?error=${message}`);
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

  redirect(
    "/login?success=" +
      encodeURIComponent("Account created. Check your email to confirm, then sign in.")
  );
}
