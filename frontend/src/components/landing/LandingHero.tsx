import { ButtonLink } from "@/components/ui/button-link";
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
                <span className={styles.accent}>real-time</span>
              </span>
              <span className={styles.line}>coach.</span>
            </h1>
            <div className={styles.ctaRow}>
              <ButtonLink href="/signup" size="lg" className={styles.ctaPrimary}>
                Create account
              </ButtonLink>
              <ButtonLink
                href="/login"
                variant="secondary"
                size="lg"
                className={styles.ctaSecondary}
              >
                Sign in
              </ButtonLink>
            </div>
            <div className={styles.subnote}>
              Phase 1: clean dashboard + practice tracking. Phase 2: on-device,
              real-time coaching.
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
              Privacy-first
            </div>
            <p className={styles.body}>
              Practice like it’s real, keep it private. PresentPro is designed so
              real-time feedback stays on-device. Any future cloud transcription or
              LLM coaching is opt-in and post-session.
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
          <div className={styles.kicker}>100% privacy-first roadmap</div>
        </div>
      </div>
      <div className={styles.bottomLine} aria-hidden />
    </section>
  );
}
