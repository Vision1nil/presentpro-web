import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env.js";

/**
 * Singleton Supabase admin client
 *
 * SECURITY WARNING:
 * This client BYPASSES ALL Row Level Security (RLS) policies!
 * Authorization must be enforced at the application layer by:
 * 1. Always using authMiddleware to authenticate users
 * 2. Filtering ALL queries by the authenticated user's ID (req.user.id)
 * 3. NEVER trusting user-provided IDs in request body/params for authorization
 * 4. Verifying ownership before any data access or modification
 *
 * See individual route files for security implementation details.
 */
let adminClient: SupabaseClient | null = null;

/**
 * Returns a singleton Supabase admin client.
 * Creates the client on first call, reuses it thereafter.
 *
 * @returns Supabase client with admin privileges or null if not configured
 */
export function getSupabaseAdminClient(): SupabaseClient | null {
  if (!adminClient) {
    const e = env();
    const url = e.SUPABASE_URL;
    const key = e.SUPABASE_SECRET_KEY ?? e.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) {
      return null;
    }
    adminClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });
  }
  return adminClient;
}

/**
 * @deprecated Use getSupabaseAdminClient() instead for better performance.
 * This function is kept for backward compatibility but now uses the singleton internally.
 */
export function createSupabaseAdminClient(): SupabaseClient | null {
  return getSupabaseAdminClient();
}
