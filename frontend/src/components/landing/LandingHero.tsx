import { ButtonLink } from "@/components/ui/button-link";
import { WaitlistButtonLink } from "@/components/waitlist/WaitlistButtonLink";
import styles from "./LandingHero.module.css";

const focusAreas = [
  { label: "Structure", score: 62, note: "Clear start, weak middle" },
  { label: "Detail", score: 48, note: "Needs stronger examples" }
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
              improve without relying on others to give you feedback.
            </p>

            <div className={styles.ctaRow}>
              <WaitlistButtonLink
                size="lg"
                className={styles.ctaPrimary}
                source="landing_hero_beta"
              >
                Try PresentPro
              </WaitlistButtonLink>
              <ButtonLink
                href="#improvement-plan"
                size="lg"
                className={styles.ctaSecondary}
              >
                See how feedback works
              </ButtonLink>
            </div>
          </div>

          <div className={styles.visualWrap}>
            <div className={styles.visualPanel}>
              <div className={styles.panelHeader}>
                <div>
                  <div className={styles.panelKicker}>Sample feedback</div>
                  <div className={styles.panelTitle}>Session diagnostic</div>
                </div>
              </div>

              <div className={styles.metrics}>
                {focusAreas.map((area) => (
                  <div key={area.label} className={styles.metricCard}>
                    <div className={styles.metricHeader}>
                      <div className={styles.metricLabel}>{area.label}</div>
                      <div className={styles.metricScore}>{area.score}/100</div>
                    </div>
                    <div className={styles.metricTrack} aria-hidden>
                      <span
                        className={styles.metricFill}
                        style={{ width: `${area.score}%` }}
                      />
                    </div>
                    <div className={styles.metricNote}>{area.note}</div>
                  </div>
                ))}
              </div>

              <div className={styles.insightCard}>
                <div className={styles.insightLabel}>Top issue</div>
                <p className={styles.insightText}>
                  Your opening is strong, especially your mention of a
                  personalized pamphlet for customers. But the{" "}
                  <span className={styles.insightUnderline}>example lacks depth.</span>{" "}
                  A stronger answer would explain what the pamphlet includes,{" "}
                  <span className={styles.insightUnderline}>
                    how it helps the customer
                  </span>
                  , and why it would lead to better engagement or sales.
                </p>
              </div>

              <div className={styles.nextStep}>
                <div className={styles.nextStepLabel}>Fix next</div>
                <div className={styles.nextStepText}>
                  For each idea, explain the execution, the customer benefit, and the business impact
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
