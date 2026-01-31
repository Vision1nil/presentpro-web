export class SupabaseConfigError extends Error {
  override name = "SupabaseConfigError";
}

function looksLikePlaceholder(value: string) {
  const v = value.trim();
  if (!v) return true;
  if (v.includes("your-project-ref")) return true;
  if (v === "sb_publishable_..." || v === "sb_secret_...") return true;
  if (v === "your-legacy-anon-jwt" || v === "your-legacy-service-role-jwt") return true;
  if (v === "your-project-ref") return true;
  return false;
}

export function getSupabaseUrl() {
  return process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "";
}

export function getSupabasePublicKey() {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.SUPABASE_ANON_KEY ??
    ""
  );
}

export function validateSupabaseClientEnv(): { ok: true } | { ok: false; reason: string } {
  const url = getSupabaseUrl();
  const key = getSupabasePublicKey();

  if (!url || looksLikePlaceholder(url)) {
    return {
      ok: false,
      reason:
        "Supabase URL is not configured. Set NEXT_PUBLIC_SUPABASE_URL in frontend/.env.local."
    };
  }

  if (!key || looksLikePlaceholder(key)) {
    return {
      ok: false,
      reason:
        "Supabase key is not configured. Set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY) in frontend/.env.local."
    };
  }

  return { ok: true };
}

export function assertSupabaseClientEnv() {
  const v = validateSupabaseClientEnv();
  if (!v.ok) throw new SupabaseConfigError(v.reason);
}

