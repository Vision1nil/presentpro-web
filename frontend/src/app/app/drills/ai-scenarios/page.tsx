"use client";

import { ArrowLeft, Sparkles } from "lucide-react";
import Link from "next/link";
import styles from "../drills.module.css";

export default function AIScenariosDrillPage() {
  return (
    <div className={styles.container}>
      <Link href="/app/drills" className={styles.backLink}>
        <ArrowLeft size={16} />
        Back to Drills
      </Link>

      <header className={styles.header}>
        <div
          className={styles.badge}
          style={{
            background: "rgba(139, 92, 246, 0.10)",
            borderColor: "rgba(139, 92, 246, 0.18)",
          }}
        >
          <span
            className={styles.badgeDot}
            style={{ background: "#8b5cf6" }}
          />
          Coming Soon
        </div>
        <h1 className={styles.title}>AI Generated Scenarios</h1>
        <p className={styles.subtitle}>
          Get personalized practice scenarios tailored to your role, industry,
          and skill level with adaptive difficulty that grows with you.
        </p>
      </header>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "24px",
          padding: "48px 32px",
          borderRadius: "var(--pp-radius)",
          border: "2px dashed rgba(139, 92, 246, 0.3)",
          background: "rgba(139, 92, 246, 0.05)",
          width: "100%",
          textAlign: "center",
        }}
      >
        <div
          style={{
            width: "72px",
            height: "72px",
            borderRadius: "16px",
            background: "rgba(139, 92, 246, 0.15)",
            display: "grid",
            placeItems: "center",
            color: "#8b5cf6",
          }}
        >
          <Sparkles size={36} />
        </div>
        <div>
          <h2
            style={{
              fontFamily: "var(--pp-font-display), ui-sans-serif, system-ui, sans-serif",
              fontWeight: 800,
              fontSize: "20px",
              letterSpacing: "-0.02em",
              color: "var(--pp-text)",
              margin: "0 0 12px 0",
            }}
          >
            Intelligent Practice Awaits
          </h2>
          <p
            style={{
              fontSize: "14px",
              color: "var(--pp-text-muted)",
              margin: 0,
              maxWidth: "36ch",
              lineHeight: 1.6,
            }}
          >
            We&apos;re building AI-powered scenarios that adapt to your
            experience level and help you practice the situations that matter
            most to your career.
          </p>
        </div>
      </div>
    </div>
  );
}
