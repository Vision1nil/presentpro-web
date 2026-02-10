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
  {
    id: "other",
    title: "Other",
    desc: "Input what you are presenting for and AI will give you general feedback",
    icon: "OT",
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
        <h1 className={styles.title}>What are you practicing for?</h1>
        <p className={styles.subtitle}>
          Choose a practice type to get started with personalized coaching
        </p>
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
                <div className={styles.lockedCard}>
                  <div className={styles.lockedContent}>
                    <div className={styles.lockedIcon}>
                      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <polyline points="12 6 12 12 16 14" />
                      </svg>
                    </div>
                    <h3 className={styles.lockedTitle}>Checking Access</h3>
                    <p className={styles.lockedDesc}>Verifying your plan...</p>
                  </div>
                </div>
              ) : isLocked ? (
                <div className={styles.lockedCard}>
                  <div className={styles.lockedContent}>
                    <div className={styles.lockedIcon}>
                      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                    </div>
                    <h3 className={styles.lockedTitle}>Custom Topics</h3>
                    <p className={styles.lockedDesc}>Upgrade to Premium to practice with your own custom topics</p>
                    <button 
                      className={styles.upgradeButton}
                      onClick={() => router.push('/app/profile')}
                    >
                      Upgrade to Premium
                    </button>
                  </div>
                </div>
              ) : (
                <Link
                  href={`/app/custom-practice/setup?mode=${category.mode ?? category.id}`}
                  className={`${styles.card} ${isHovered ? styles.cardHovered : ""}`}
                  onMouseEnter={() => setHoveredIndex(index)}
                  onMouseLeave={() => setHoveredIndex(null)}
                >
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
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
