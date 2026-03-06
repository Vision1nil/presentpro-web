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
            <h2 className={styles.title}>Practice until your message is clear.</h2>
            <p className={styles.subtitle}>
              Join the waitlist for early access to structured speaking practice for presentations, interviews, demos, and more.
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
