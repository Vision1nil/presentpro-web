"use client";

import { clearClientUserState } from "@/lib/auth/clearClientUserState";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useEffect } from "react";

export default function LogoutPage() {
  useEffect(() => {
    let active = true;

    async function clearLocalSession() {
      try {
        await clearClientUserState();
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          await supabase.auth.signOut({ scope: "local" });
        }
      } finally {
        if (active) {
          window.location.replace("/login?logged_out=1");
        }
      }
    }

    clearLocalSession();
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="pp-container" style={{ paddingTop: 64, paddingBottom: 64 }}>
      <p>Signing you out...</p>
    </main>
  );
}
