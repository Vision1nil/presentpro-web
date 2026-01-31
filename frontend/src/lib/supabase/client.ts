import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabasePublicKey, getSupabaseUrl, validateSupabaseClientEnv } from "./config";

let browserClient: SupabaseClient | null = null;

export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (typeof window === "undefined") return null;

  const envCheck = validateSupabaseClientEnv();
  if (!envCheck.ok) return null;

  if (browserClient) return browserClient;

  const url = getSupabaseUrl();
  const key = getSupabasePublicKey();

  browserClient = createBrowserClient(url, key);
  return browserClient;
}

