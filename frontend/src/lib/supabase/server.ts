import { createServerClient } from "@supabase/ssr";
import type { SetAllCookies } from "@supabase/ssr";
import { cookies } from "next/headers";
import { assertSupabaseClientEnv, getSupabasePublicKey, getSupabaseUrl } from "./config";

export async function createSupabaseServerClient() {
  assertSupabaseClientEnv();
  const url = getSupabaseUrl();
  const key = getSupabasePublicKey();

  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: Parameters<SetAllCookies>[0]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // setAll can be called from Server Components where mutating cookies is not allowed.
        }
      }
    }
  });
}
