import { ButtonLink } from "@/components/ui/button-link";
import { WaitlistButtonLink } from "@/components/waitlist/WaitlistButtonLink";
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
              Join the waitlist for access while private beta is active.
            </p>
          </div>
          <div className={styles.actions}>
            <WaitlistButtonLink size="lg" className={styles.primary} source="landing_signup_cta">
              Waitlist
            </WaitlistButtonLink>
            <ButtonLink href="/login" prefetch={false} variant="secondary" size="lg" className={styles.secondary}>
              Sign in
            </ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}
