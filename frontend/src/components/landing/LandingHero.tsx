import { ButtonLink } from "@/components/ui/button-link";
import styles from "./LandingHero.module.css";

const focusAreas = [
  { label: "Structure", score: 82, note: "Clear start, weak middle" },
  { label: "Detail", score: 71, note: "Needs stronger examples" }
];

export function LandingHero() {
  return (
    <section className={styles.hero} aria-label="PresentPro landing hero">
      <div className="pp-container">
        <div className={styles.grid}>
          <div className={styles.copy}>
            <div className={styles.eyebrow}> Feedback that shows what to fix</div>
            <h1 className={styles.headline}>
              Learn how to level up your communication
            </h1>
            <p className={styles.body}>
              PresentPro analyzes your practice runs for structure, clarity,
              detail, and focus, then shows you what to fix next so you can
              improve without relying on others to give you feedback.
            </p>

            <div className={styles.ctaRow}>
              <div className={styles.ctaPrimaryGroup}>
                <ButtonLink
                  href="/demo"
                  size="lg"
                  className={styles.ctaPrimary}
                >
                  Try PresentPro
                </ButtonLink>
                <div className={styles.ctaHint}>NO PAYMENT REQUIRED</div>
              </div>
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
                  Strong opening, but your pamphlet example is too
                  surface-level. Explain what it includes, how it helps the
                  customer, and why it would improve results.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className={styles.bottomLine} aria-hidden />
    </section>
  );
}
