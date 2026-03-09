import { ButtonLink } from "@/components/ui/button-link";
import { WaitlistButtonLink } from "@/components/waitlist/WaitlistButtonLink";
import styles from "./LandingHero.module.css";

const focusAreas = [
  { label: "Structure", score: 62, tone: "Needs work" },
  { label: "Clarity", score: 74, tone: "Improving" },
  { label: "Detail", score: 48, tone: "Too thin" },
  { label: "Focus", score: 57, tone: "Drifting" }
];

export function LandingHero() {
  return (
    <section className={styles.hero} aria-label="PresentPro landing hero">
      <div className="pp-container">
        <div className={styles.grid}>
          <div className={styles.copy}>
            <div className={styles.eyebrow}>Presentation feedback that shows what to fix</div>
            <h1 className={styles.headline}>
              Find out exactly what&apos;s weakening your presentation
            </h1>
            <p className={styles.body}>
              PresentPro analyzes your practice runs for structure, clarity,
              detail, and focus, then shows you what to fix next so you can
              improve without needing a coach in the room.
            </p>

            <div className={styles.ctaRow}>
              <ButtonLink
                href="#improvement-plan"
                size="lg"
                className={styles.ctaPrimary}
              >
                See sample feedback
              </ButtonLink>
              <WaitlistButtonLink
                size="lg"
                variant="outline"
                className={styles.ctaSecondary}
                source="landing_hero_beta"
              >
                Join the beta
              </WaitlistButtonLink>
            </div>
          </div>

          <div className={styles.visualWrap}>
            <div className={styles.visualGlow} aria-hidden />
            <div className={styles.visualPanel}>
              <div className={styles.panelHeader}>
                <div>
                  <div className={styles.panelKicker}>Sample feedback</div>
                  <div className={styles.panelTitle}>Session diagnostic</div>
                </div>
                <div className={styles.panelBadge}>Needs focus</div>
              </div>

              <div className={styles.metrics}>
                {focusAreas.map((area) => (
                  <div key={area.label} className={styles.metricCard}>
                    <div className={styles.metricTop}>
                      <span className={styles.metricLabel}>{area.label}</span>
                      <span className={styles.metricTone}>{area.tone}</span>
                    </div>
                    <div className={styles.metricTrack} aria-hidden>
                      <span
                        className={styles.metricFill}
                        style={{ width: `${area.score}%` }}
                      />
                    </div>
                    <div className={styles.metricScore}>{area.score}/100</div>
                  </div>
                ))}
              </div>

              <div className={styles.insightCard}>
                <div className={styles.insightLabel}>Top issue</div>
                <p className={styles.insightText}>
                  Your opening creates momentum, but the middle loses structure
                  once the supporting example ends, so the core point lands too
                  late.
                </p>
              </div>

              <div className={styles.nextStep}>
                <div className={styles.nextStepLabel}>Fix next</div>
                <div className={styles.nextStepText}>
                  Rebuild the middle into 3 tighter beats: claim, example,
                  takeaway.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className={styles.bottomLine} aria-hidden />
    </section>
  );
}
