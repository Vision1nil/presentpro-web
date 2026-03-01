import { Footer } from "@/components/site/Footer";
import { Topbar } from "@/components/site/Topbar";
import { WaitlistButtonLink } from "@/components/waitlist/WaitlistButtonLink";
import { Suspense } from "react";
import styles from "../auth.module.css";
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <div className="pp-grid-bg">
      <Topbar
        links={[
          { href: "/terms", label: "Terms" },
          { href: "/pricing", label: "Pricing" },
        ]}
        right={
          <WaitlistButtonLink variant="secondary" size="sm" source="login_topbar">
            Waitlist
          </WaitlistButtonLink>
        }
      />
      <main className="pp-container">
        <div className={styles.wrap}>
          <section className={styles.panel} aria-label="Sign in">
            <div className={styles.header}>
              <h1 className={styles.title}>Welcome back</h1>
              <p className={styles.subtitle}>
                Sign in to view your dashboard and practice insights.
              </p>
            </div>
            <div className={styles.body}>
              <Suspense fallback={<div className={styles.note}>Loading sign in...</div>}>
                <LoginForm />
              </Suspense>
              <div className={styles.note}>
                Privacy-first note: real-time coaching stays on-device when we add it.
                Any cloud/LLM features will be opt-in and post-session.
              </div>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
