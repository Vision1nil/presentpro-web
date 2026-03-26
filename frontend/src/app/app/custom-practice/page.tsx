"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clearStaleSessionData } from "@/lib/storage/draftStorage";
import { resetSessionRecorder } from "@/lib/services/SessionRecorder";
import { resetSpeechService } from "@/lib/services/SpeechService";
import { getBillingStatus } from "@/lib/services/api";
import { BillingStatusResponse } from "@/lib/types/billing";
import styles from "./custom-practice.module.css";

const PRACTICE_CATEGORIES = [
  {
    id: "jobInterviewPrep",
    title: "Job Interview",
    desc: "Practice answering common interview questions and nail your next opportunity",
    eyebrow: "Students and job seekers",
  },
  {
    id: "highschool",
    title: "High School Competitions",
    desc: "Prepare for competitive events like DECA roleplay scenarios",
    eyebrow: "Structured roleplay practice",
    // For now, routes directly to DECA. In future, will show competition selector
    mode: "deca",
  },
  {
    id: "other",
    title: "Other",
    desc: "Input what you are presenting for and AI will give you general feedback",
    eyebrow: "Open-ended rehearsal",
    mode: "generalPresentation",
    premiumLocked: true,
  },
];

export default function SelfPracticePage() {
  const router = useRouter();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [billing, setBilling] = useState<BillingStatusResponse | null>(null);
  const [billingLoading, setBillingLoading] = useState(true);

  // Clear stale session data when entering landing page
  useEffect(() => {
    clearStaleSessionData();
    resetSessionRecorder();
    resetSpeechService();
  }, []);

  // Fetch billing status for premium checks
  useEffect(() => {
    getBillingStatus()
      .then(setBilling)
      .catch(console.error)
      .finally(() => setBillingLoading(false));
  }, []);

  const isPremium = ['premium', 'lifetime'].includes(billing?.entitlement.accessLevel || '');

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.kicker}>Custom Practice</div>
        <h1 className={styles.title}>What are you practicing for?</h1>
      </header>

      <div className={styles.grid}>
        {PRACTICE_CATEGORIES.map((category, index) => {
          const isHovered = hoveredIndex === index;
          const needsPremium = !!category.premiumLocked;
          const isCheckingAccess = needsPremium && billingLoading;
          const isLocked = needsPremium && !billingLoading && !isPremium;

          return (
            <div
              key={category.id}
              className={styles.cardWrapper}
            >
              <AnimatePresence>
                {isHovered && !isLocked && (
                  <motion.span
                    className={styles.hoverBackground}
                    layoutId="selfPracticeHoverBackground"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1, transition: { duration: 0.15 } }}
                    exit={{ opacity: 0, transition: { duration: 0.15, delay: 0.2 } }}
                  />
                )}
              </AnimatePresence>
              {isCheckingAccess ? (
                <div className={`${styles.card} ${styles.stateCard}`}>
                  <div className={styles.cardTopRow}>
                    <span className={styles.cardEyebrow}>{category.eyebrow}</span>
                    <span className={styles.cardMeta}>Checking access</span>
                  </div>
                  <div className={styles.cardContent}>
                    <h2 className={styles.cardTitle}>{category.title}</h2>
                    <p className={styles.cardDesc}>{category.desc}</p>
                  </div>
                  <div className={styles.cardFooter}>
                    <span className={styles.cardActionMuted}>Verifying your plan</span>
                  </div>
                </div>
              ) : isLocked ? (
                <button
                  type="button"
                  className={`${styles.card} ${styles.lockedCard}`}
                  onClick={() => router.push('/app/profile')}
                >
                  <div className={styles.cardTopRow}>
                    <span className={styles.cardEyebrow}>{category.eyebrow}</span>
                    <span className={styles.cardMeta}>Premium</span>
                  </div>
                  <div className={styles.cardContent}>
                    <h2 className={styles.cardTitle}>{category.title}</h2>
                    <p className={styles.cardDesc}>{category.desc}</p>
                    <p className={styles.cardNote}>
                      Upgrade to unlock custom topics and open-ended rehearsal.
                    </p>
                  </div>
                  <div className={styles.cardFooter}>
                    <span className={styles.cardAction}>View plans</span>
                  </div>
                </button>
              ) : (
                <Link
                  href={`/app/custom-practice/setup?mode=${category.mode ?? category.id}`}
                  className={`${styles.card} ${isHovered ? styles.cardHovered : ""}`}
                  onMouseEnter={() => setHoveredIndex(index)}
                  onMouseLeave={() => setHoveredIndex(null)}
                >
                  <div className={styles.cardTopRow}>
                    <span className={styles.cardEyebrow}>{category.eyebrow}</span>
                  </div>
                  <div className={styles.cardContent}>
                    <h2 className={styles.cardTitle}>{category.title}</h2>
                    <p className={styles.cardDesc}>{category.desc}</p>
                  </div>
                  <div className={styles.cardFooter}>
                    <span className={styles.cardAction}>Open practice setup</span>
                  </div>
                </Link>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
