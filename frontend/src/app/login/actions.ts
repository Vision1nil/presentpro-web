"use server";

import { validateSupabaseClientEnv } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isNextRedirectError } from "@/lib/utils/isNextRedirectError";
import { redirect } from "next/navigation";

function safeNextPath(value: unknown) {
  const raw = typeof value === "string" ? value : "";
  if (!raw) return "/app";
  if (!raw.startsWith("/app")) return "/app";
  return raw;
}

export async function login(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const nextPath = safeNextPath(formData.get("next"));

  const v = validateSupabaseClientEnv();
  if (!v.ok) {
    redirect(`/login?error=${encodeURIComponent(v.reason)}&next=${encodeURIComponent(nextPath)}`);
  }

  try {
    const supabase = createSupabaseServerClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      const message = encodeURIComponent(error.message);
      redirect(`/login?error=${message}&next=${encodeURIComponent(nextPath)}`);
    }
  } catch (err) {
    if (isNextRedirectError(err)) throw err;
    const message =
      err instanceof Error ? err.message : "Unable to reach Supabase. Check your env vars.";
    redirect(`/login?error=${encodeURIComponent(message)}&next=${encodeURIComponent(nextPath)}`);
  }

  redirect(nextPath);
}
