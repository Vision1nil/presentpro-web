import { createClient } from "@supabase/supabase-js";
import { env } from "./env";

export function createSupabaseAdminClient() {
  const e = env();
  const url = e.SUPABASE_URL;
  const key = e.SUPABASE_SECRET_KEY ?? e.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });
}

