"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import styles from "./LandingImprovementPlan.module.css";

type PlanRow = {
  title: string;
  subtitle: string;
  progress: number;
  primary?: boolean;
};

const rows: PlanRow[] = [
  { title: "Reduce filler words", subtitle: "12 detected → Target: under 5", progress: 38, primary: true },
  { title: "Consistent pacing", subtitle: "145 WPM (target: 130–160)", progress: 82 },
  { title: "Practice frequency", subtitle: "2 sessions/week → Target: 4", progress: 46 }
];

const bullets = [
  { num: 1, title: "Ranked focus areas", desc: "Know what matters most after each session." },
  { num: 2, title: "Targeted drills", desc: "Short exercises designed for your weak spots." },
  { num: 3, title: "Measurable goals", desc: "Clear targets so improvement is obvious." }
];

function useEnteredViewport() {
  const ref = useRef<HTMLElement | null>(null);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || entered) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const any = entries.some((e) => e.isIntersecting);
        if (any) {
          setEntered(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [entered]);

  return { ref, entered };
}

export function LandingImprovementPlan() {
  const { ref, entered } = useEnteredViewport();
  const [stage, setStage] = useState<"idle" | "scan" | "fill">("idle");

  useEffect(() => {
    if (!entered) return;
    setStage("scan");
    const t1 = window.setTimeout(() => setStage("fill"), 950);
    return () => window.clearTimeout(t1);
  }, [entered]);

  const barWidth = useMemo(() => (stage === "fill" ? 1 : 0), [stage]);

  return (
    <section ref={ref} className={styles.section} aria-label="Improvement plan">
      <div className="pp-container">
        <div className={styles.grid}>
          <div className={styles.cardWrap}>
            <div className={`${styles.card} ${entered ? styles.cardVisible : ""}`}>
              <div className={styles.cardHeader}>
                <div>
                  <div className={styles.cardTitle}>Your Improvement Plan</div>
                  <div className={styles.cardSub}>5 minute practice session</div>
                </div>
                <div className={styles.cardChip}>Just now</div>
              </div>

              <div className={`${styles.scan} ${stage === "scan" ? styles.scanRun : ""}`} aria-hidden />

              <div className={styles.rows}>
                {rows.map((row) => (
                  <div
                    key={row.title}
                    className={`${styles.row} ${row.primary ? styles.rowPrimary : ""}`}
                  >
                    <div className={styles.rowTop}>
                      <div className={styles.rowName}>{row.title}</div>
                      {row.primary ? <div className={styles.rank}>#1</div> : <div className={styles.ok}>OK</div>}
                    </div>
                    <div className={styles.barTrack}>
                      <div
                        className={styles.bar}
                        style={{
                          transform: `scaleX(${row.progress * barWidth / 100})`
                        }}
                      />
                    </div>
                    <div className={styles.rowSub}>{row.subtitle}</div>
                  </div>
                ))}
              </div>

              <div className={styles.cardFooter}>
                <div className={styles.nextLabel}>Next drill:</div>
                <div className={styles.nextDrill}>2 minute pause practice →</div>
              </div>
            </div>
          </div>

          <div className={styles.copy}>
            <div className={styles.kicker}>After every session</div>
            <h2 className={styles.title}>A plan that makes progress obvious</h2>
            <p className={styles.lede}>
              Phase 2 will add optional post-session coaching. The goal: not just
              stats, but a roadmap with ranked focus areas, targeted drills, and
              measurable goals.
            </p>

            <div className={styles.bullets}>
              {bullets.map((b) => (
                <div key={b.num} className={styles.bullet}>
                  <div className={styles.bulletNum}>{b.num}</div>
                  <div>
                    <div className={styles.bulletTitle}>{b.title}</div>
                    <div className={styles.bulletDesc}>{b.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

