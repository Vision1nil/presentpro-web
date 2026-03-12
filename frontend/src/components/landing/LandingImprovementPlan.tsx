"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./LandingImprovementPlan.module.css";

type PlanRow = {
  title: string;
  evidence: string[];
  scorePercent: number;
  primary?: boolean;
};

const rows: PlanRow[] = [
  {
    title: "Unclear presentation structure",
    evidence: [
      "Your key points were hard to follow in multiple sessions.",
      "Transitions between ideas often felt abrupt or incomplete."
    ],
    scorePercent: 80,
    primary: true
  },
  {
    title: "Limited supporting detail",
    evidence: [
      "Main claims were repeated without enough concrete examples.",
      "Explanations often ended before the point was fully developed."
    ],
    scorePercent: 60
  },
  {
    title: "Inconsistent session focus",
    evidence: [
      "Several runs drifted away from the main objective.",
      "Practice time was spent on setup instead of message execution."
    ],
    scorePercent: 40
  }
];

const bullets = [
  {
    num: 1,
    title: "Top 3 weaknesses from 5 recent sessions",
    desc: "See the strongest patterns surfaced from your most recent practice runs."
  },
  {
    num: 2,
    title: "Turn it into a 7-day plan through conversation",
    desc: "Use coach conversation to convert analysis into focused next actions."
  },
  {
    num: 3,
    title: "Use curated resources to improve faster",
    desc: "Go deeper with a compiled library of guides, videos, and practice resources."
  }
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

  return (
    <section
      id="improvement-plan"
      ref={ref}
      className={styles.section}
      aria-label="Improvement plan"
    >
      <div className="pp-container">
        <div className={styles.grid}>
          <div className={styles.cardWrap}>
            <div className={`${styles.card} ${entered ? styles.cardVisible : ""}`}>
              <div className={styles.cardHeader}>
                <div>
                  <div className={styles.cardTitle}>Top Areas to Improve</div>
                  <div className={styles.cardSub}>Based on your 5 most recent sessions</div>
                </div>
                <div className={styles.cardChip}>Updated</div>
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
                      <div className={styles.rank}>{row.scorePercent}%</div>
                    </div>

                    <div className={styles.evidenceLabel}>Evidence from sessions</div>
                    <div className={styles.evidenceList}>
                      {row.evidence.map((line) => (
                        <div key={line} className={styles.evidenceItem}>
                          {line}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className={styles.copy}>
            <h2 className={styles.title}>A plan that shows what to fix next</h2>
            <p className={styles.lede}>
              PresentPro looks across recent sessions, finds the patterns that
              keep weakening your message, and turns them into focused next
              steps you can expand into a focused 7-day plan through
              conversation to become a better speaker.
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
