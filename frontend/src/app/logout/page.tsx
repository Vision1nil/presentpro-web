"use client";

import { clearClientUserState } from "@/lib/auth/clearClientUserState";
import { AnimatedGridPattern } from "@/components/ui/animated-grid-pattern";
import { Footer } from "@/components/site/Footer";
import { Topbar } from "@/components/site/Topbar";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useEffect } from "react";
import sharedStyles from "../auth.module.css";
import styles from "./logout.module.css";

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
    <div className="pp-grid-bg">
      <Topbar
        links={[
          { href: "/pricing", label: "Pricing" },
          { href: "/contact", label: "Contact" },
        ]}
      />
      <main className="pp-container">
        <div className={`${sharedStyles.wrap} ${sharedStyles.wrapWithGrid}`}>
          <div className={sharedStyles.gridBackdrop} aria-hidden>
            <AnimatedGridPattern
              numSquares={30}
              maxOpacity={0.08}
              duration={3}
              repeatDelay={1}
              className={sharedStyles.gridPattern}
            />
            <div className={sharedStyles.gridGlow} />
          </div>

          <section className={`${sharedStyles.panel} ${sharedStyles.panelLayer} ${styles.shell}`} aria-live="polite">
            <div className={styles.spinner} aria-hidden />
            <div className={styles.copy}>
              <h1 className={sharedStyles.title}>Signing you out</h1>
              <p className={sharedStyles.subtitle}>Clearing your session and sending you back to sign in.</p>
            </div>
          </section>
        </div>
      </main>
      <Footer className={sharedStyles.footerOffset} />
    </div>
  );
}
