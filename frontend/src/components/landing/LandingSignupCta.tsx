import { ButtonLink } from "@/components/ui/button-link";
import styles from "./LandingSignupCta.module.css";

export function LandingSignupCta() {
  return (
    <section className={styles.section} aria-label="Sign up call to action">
      <div className="pp-container">
        <div className={styles.card}>
          <div>
            <div className={styles.kicker}>Start now</div>
            <h2 className={styles.title}>Practice until your message is clear.</h2>
            <p className={styles.subtitle}>
              Start with a free demo account, get a shortened session, and upgrade when you are ready for the full practice flow.
            </p>
          </div>
          <div className={styles.actions}>
            <ButtonLink href="/demo" prefetch={false} size="lg" className={styles.primary}>
              Try PresentPro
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
