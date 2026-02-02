import { createClient } from "@supabase/supabase-js";
import { env } from "./env";

/**
 * Creates a Supabase client using the service role key (admin privileges).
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

