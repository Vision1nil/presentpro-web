import { Footer } from "@/components/site/Footer";
import { Topbar } from "@/components/site/Topbar";
import { ButtonLink } from "@/components/ui/button-link";
import Link from "next/link";
import styles from "../auth.module.css";
import { LoginForm } from "./LoginForm";

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolvedParams = await searchParams;
  const next = typeof resolvedParams.next === "string" ? resolvedParams.next : "/app";

  return (
    <div className="pp-grid-bg">
      <Topbar
        right={
          <ButtonLink href="/pricing" variant="secondary" size="sm">
            Start checkout
          </ButtonLink>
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
              <LoginForm />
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
