import { ButtonLink } from "@/components/ui/button-link";
import styles from "./LandingSignupCta.module.css";

export function LandingSignupCta() {
  return (
    <section className={styles.section} aria-label="Sign up call to action">
      <div className="pp-container">
        <div className={styles.card}>
          <div>
            <div className={styles.kicker}>Start now</div>
            <h2 className={styles.title}>Build the habit. Keep it private.</h2>
            <p className={styles.subtitle}>
              Create an account to access the dashboard and start tracking practice sessions.
            </p>
          </div>
          <div className={styles.actions}>
            <ButtonLink href="/pricing" size="lg" className={styles.primary}>
              Create account
            </ButtonLink>
            <ButtonLink href="/login" prefetch={false} variant="secondary" size="lg" className={styles.secondary}>
              Sign in
            </ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}
