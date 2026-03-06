import { ButtonLink } from "@/components/ui/button-link";
import { WaitlistButtonLink } from "@/components/waitlist/WaitlistButtonLink";
import { DashboardMock } from "./DashboardMock";
import styles from "./LandingHero.module.css";

export function LandingHero() {
  return (
    <section className={styles.hero} aria-label="PresentPro landing hero">
      <div className="pp-container">
        <div className={styles.grid}>
          <div className={styles.left}>
            <h1 className={styles.headline}>
              <span className={styles.line}>your</span>
              <span className={styles.line}>
                <span className={styles.accent}>speaking</span>
              </span>
              <span className={styles.line}>coach.</span>
            </h1>
            <div className={styles.ctaRow}>
              <WaitlistButtonLink size="lg" className={styles.ctaPrimary} source="landing_hero">
                Waitlist
              </WaitlistButtonLink>
              <ButtonLink
                href="/login"
                prefetch={false}
                variant="secondary"
                size="lg"
                className={styles.ctaSecondary}
              >
                Sign in
              </ButtonLink>
            </div>

          </div>

          <div className={styles.center} aria-hidden>
            <div className={styles.orbit}>
              <div className={styles.ringOuter} />
              <div className={styles.ringInner} />
              <div className={styles.glow} />
            </div>
            <div className={styles.mock}>
              <DashboardMock />
            </div>
          </div>

          <div className={styles.right}>
            <div className={styles.badge}>
              <span className={styles.pulse} aria-hidden />
              Feedback
            </div>
            <p className={styles.body}>
              Practice with structure, sharpen your talking points, and get
              feedback that helps you articulate clearly instead of rambling.
            </p>
            <a className={styles.link} href="#features">
              Explore features →
            </a>
          </div>
        </div>

        <div className={styles.footer}>
          <div className={styles.kicker}>
            <span className={styles.kickerDot} aria-hidden />
            Presentations • Interviews • Demos
          </div>
          <div className={styles.kicker}>
            Organize your thoughts. Speak clearly.
          </div>
        </div>
      </div>
      <div className={styles.bottomLine} aria-hidden />
    </section>
  );
}
