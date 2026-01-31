"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import styles from "./self-practice.module.css";

export default function SelfPracticePage() {
  const router = useRouter();

  const handleStart = () => {
    router.push("/app/self-practice/setup");
  };

  return (
    <div className={styles.container}>
      <div className={styles.hero}>
        <div className={styles.glow} />
        <div className={styles.badge}>
          <span className={styles.badgeDot} />
          Privacy-First
        </div>
        <h1 className={styles.title}>Self Practice</h1>
        <p className={styles.subtitle}>
          Practice your presentations with real-time pose detection feedback.
          All processing happens on your device—no video leaves your browser.
        </p>

        <div className={styles.features}>
          <div className={styles.feature}>
            <div className={styles.featureIcon}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                <circle cx="12" cy="13" r="4"/>
              </svg>
            </div>
            <div className={styles.featureText}>
              <strong>Live Camera</strong>
              <span>Front-facing camera preview</span>
            </div>
          </div>
          <div className={styles.feature}>
            <div className={styles.featureIcon}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="5" r="3"/>
                <line x1="12" y1="8" x2="12" y2="16"/>
                <line x1="8" y1="21" x2="12" y2="16"/>
                <line x1="16" y1="21" x2="12" y2="16"/>
                <line x1="6" y1="12" x2="12" y2="12"/>
                <line x1="18" y1="12" x2="12" y2="12"/>
              </svg>
            </div>
            <div className={styles.featureText}>
              <strong>Pose Overlay</strong>
              <span>MediaPipe skeleton tracking</span>
            </div>
          </div>
          <div className={styles.feature}>
            <div className={styles.featureIcon}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
                <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                <line x1="12" y1="19" x2="12" y2="23"/>
                <line x1="8" y1="23" x2="16" y2="23"/>
              </svg>
            </div>
            <div className={styles.featureText}>
              <strong>Audio Recording</strong>
              <span>For post-session transcript</span>
            </div>
          </div>
          <div className={styles.feature}>
            <div className={styles.featureIcon}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/>
                <polyline points="12 6 12 12 16 14"/>
              </svg>
            </div>
            <div className={styles.featureText}>
              <strong>Timed Sessions</strong>
              <span>1-30 minute practice sessions</span>
            </div>
          </div>
        </div>

        <button className={styles.startBtn} onClick={handleStart}>
          Start Practice Session →
        </button>

        <p className={styles.footnote}>
          Works best in Chrome. Safari support is experimental.
        </p>
      </div>
    </div>
  );
}
