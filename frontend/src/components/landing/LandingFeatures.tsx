"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import styles from "./LandingFeatures.module.css";

type Stage = {
  id: string;
  phase: string;
  title: string;
  items: Array<{ title: string; description: string }>;
  bg: string;
};

const stages: Stage[] = [
  {
    id: "while-you-practice",
    phase: "Practice",
    title: "Practice the exact speaking scenarios you need",
    items: [
      {
        title: "200+ drills",
        description: "Practice DECA and interview scenarios with a deep, ready-to-run library."
      },
      {
        title: "Custom practice",
        description: "Fully customize topics for the exact presentation or conversation you need."
      }
    ],
    bg: "transparent"
  },
  {
    id: "as-you-build",
    phase: "Track",
    title: "See progress over time",
    items: [
      {
        title: "Video playback",
        description: "Replay sessions to catch delivery habits you miss in the moment."
      },
      {
        title: "Progress trends",
        description: "Track sessions, time, and consistency so improvement is measurable."
      }
    ],
    bg: "transparent"
  },
  {
    id: "after-you-finish",
    phase: "Improve",
    title: "Turn feedback into next actions",
    items: [
      {
        title: "Refine talking points",
        description: "Identify what is weakening your message so your ideas land clearly."
      },
      {
        title: "Coach conversation for next actions",
        description: "Dig deeper with focused follow-up to decide exactly what to improve next."
      }
    ],
    bg: "transparent"
  }
];

function useStageObserver(count: number, setActive: (index: number) => void) {
  const sentinelsRef = useRef<Array<HTMLDivElement | null>>([]);
  const intersecting = useRef<Map<number, number>>(new Map());

  useEffect(() => {
    const nodes = sentinelsRef.current.slice(0, count).filter(Boolean) as HTMLDivElement[];
    if (nodes.length !== count) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const idx = Number(entry.target.getAttribute("data-stage-index") || "0");
          intersecting.current.set(idx, entry.isIntersecting ? entry.intersectionRatio : 0);
        }
        const best = Array.from(intersecting.current.entries()).sort((a, b) => b[1] - a[1])[0];
        if (best) setActive(best[0]);
      },
      { root: null, threshold: [0, 0.25, 0.5, 0.75, 1], rootMargin: "-45% 0px -45% 0px" }
    );

    for (const node of nodes) observer.observe(node);
    return () => observer.disconnect();
  }, [count, setActive]);

  return sentinelsRef;
}

export function LandingFeatures() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const sentinelsRef = useStageObserver(stages.length, setActiveIndex);

  const active = useMemo(() => stages[activeIndex] ?? stages[0], [activeIndex]);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        setIsVisible(entries.some((e) => e.isIntersecting));
      },
      { threshold: 0.05 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const scrollToStage = (index: number) => {
    const node = sentinelsRef.current[index];
    node?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <section
      id="features"
      ref={sectionRef}
      className={styles.section}
      style={{ "--pp-stage-bg": active.bg } as CSSProperties}
      aria-label="Features"
    >
      <div
        className={styles.stageBg}
        data-visible={isVisible ? "true" : "false"}
        aria-hidden
      />
      <div className="absolute left-0 right-0 top-0 skeleton-line opacity-70" aria-hidden />

      <div className={styles.sticky}>
        <div className="pp-container">
          <div className={styles.header}>
            <div className={styles.kicker}>Features</div>
          </div>

          <div className={styles.rail} role="tablist" aria-label="Feature stages">
            {stages.map((stage, index) => (
              <button
                key={stage.id}
                type="button"
                className={`${styles.railItem} ${index === activeIndex ? styles.railItemActive : ""}`}
                onClick={() => scrollToStage(index)}
                aria-current={index === activeIndex ? "true" : "false"}
              >
                <span className={styles.dot} aria-hidden />
                <span className={styles.phase}>{stage.phase}</span>
              </button>
            ))}
          </div>

          <div className={styles.content} role="tabpanel">
            <div className={styles.contentKicker}>{active.phase}</div>
            <h3 className={styles.contentTitle}>{active.title}</h3>
            <div className={styles.items}>
              {active.items.map((item) => (
                <div key={item.title} className={styles.item}>
                  <div className={styles.itemTitle}>{item.title}</div>
                  <div className={styles.itemBody}>{item.description}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className={styles.sentinels} aria-hidden>
        {stages.map((stage, index) => (
          <div
            key={stage.id}
            data-stage-index={index}
            className={styles.sentinel}
            ref={(node) => {
              sentinelsRef.current[index] = node;
            }}
          />
        ))}
      </div>

      <div className={styles.bottomLine} aria-hidden />
      <div className="absolute left-0 right-0 bottom-0 skeleton-line opacity-70" aria-hidden />
    </section>
  );
}
