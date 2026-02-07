"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { clearStaleSessionData } from "@/lib/storage/draftStorage";
import { resetSessionRecorder } from "@/lib/services/SessionRecorder";
import { resetSpeechService } from "@/lib/services/SpeechService";
import styles from "./custom-practice.module.css";

const PRACTICE_CATEGORIES = [
  {
    id: "jobInterviewPrep",
    title: "Job Interview",
    desc: "Practice answering common interview questions and nail your next opportunity",
    icon: "JI",
  },
  {
    id: "highschool",
    title: "High School Competitions",
    desc: "Prepare for competitive events like DECA roleplay scenarios",
    icon: "HS",
    // For now, routes directly to DECA. In future, will show competition selector
    mode: "deca",
  },
];

export default function SelfPracticePage() {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  // Clear stale session data when entering landing page
  useEffect(() => {
    clearStaleSessionData();
    resetSessionRecorder();
    resetSpeechService();
  }, []);

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.badge}>
          <span className={styles.badgeDot} />
          Custom Practice
        </div>
        <h1 className={styles.title}>What are you practicing for?</h1>
        <p className={styles.subtitle}>
          Choose a practice type to get started with personalized coaching
        </p>
      </header>

      <div className={styles.grid}>
        {PRACTICE_CATEGORIES.map((category, index) => {
          const isHovered = hoveredIndex === index;

          return (
            <div
              key={category.id}
              className={styles.cardWrapper}
            >
              <AnimatePresence>
                {isHovered && (
                  <motion.span
                    className={styles.hoverBackground}
                    layoutId="selfPracticeHoverBackground"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1, transition: { duration: 0.15 } }}
                    exit={{ opacity: 0, transition: { duration: 0.15, delay: 0.2 } }}
                  />
                )}
              </AnimatePresence>
              <Link
                href={`/app/custom-practice/setup?mode=${category.mode ?? category.id}`}
                className={`${styles.card} ${isHovered ? styles.cardHovered : ""}`}
                onMouseEnter={() => setHoveredIndex(index)}
                onMouseLeave={() => setHoveredIndex(null)}
              >
                <div className={styles.cardIcon}>{category.icon}</div>
                <div className={styles.cardContent}>
                  <h2 className={styles.cardTitle}>{category.title}</h2>
                  <p className={styles.cardDesc}>{category.desc}</p>
                </div>
                <div className={styles.cardArrow}>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M5 12h14" />
                    <path d="m12 5 7 7-7 7" />
                  </svg>
                </div>
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
