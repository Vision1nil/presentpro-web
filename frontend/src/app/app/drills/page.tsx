"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { getBillingStatus, getPublicDecaCatalogSummary } from "@/lib/services/api";
import { BillingStatusResponse } from "@/lib/types/billing";
import styles from "./drills.module.css";

const staticDrillOptions = [
  {
    id: "deca",
    title: "DECA Drills",
    description: "Practice with official DECA roleplay scenarios across all career clusters.",
    count: "Published scenarios",
    href: "/app/drills/deca",
    disabled: false,
    premiumLocked: false,
  },
  {
    id: "job-interview",
    title: "Job Interview Practice",
    description: "Prepare for behavioral and situational interview questions.",
    count: "96 scenarios",
    href: "/app/drills/job-interview",
    disabled: false,
    premiumLocked: false,
  },
  {
    id: "ai-generated",
    title: "AI Generated Scenarios",
    description: "Custom scenarios tailored to your specific needs and goals.",
    count: "Unlimited",
    href: "/app/drills/ai-scenarios",
    disabled: false,
    premiumLocked: true,
  },
];

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: i * 0.1,
      duration: 0.4,
      ease: [0.25, 0.46, 0.45, 0.94] as const,
    },
  }),
};

export default function DrillsPage() {
  const router = useRouter();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [billing, setBilling] = useState<BillingStatusResponse | null>(null);
  const [billingLoading, setBillingLoading] = useState(true);
  const [decaScenarioCount, setDecaScenarioCount] = useState("Published scenarios");

  // Fetch billing status for premium checks
  useEffect(() => {
    getBillingStatus()
      .then(setBilling)
      .catch(console.error)
      .finally(() => setBillingLoading(false));
  }, []);

  useEffect(() => {
    getPublicDecaCatalogSummary()
      .then((summary) => {
        setDecaScenarioCount(`${summary.total} scenario${summary.total === 1 ? "" : "s"}`);
      })
      .catch((error) => {
        console.error("[DrillsPage] Failed to load DECA scenario count:", error);
      });
  }, []);

  const isPremium = ['premium', 'lifetime'].includes(billing?.entitlement.accessLevel || '');
  const drillOptions = staticDrillOptions.map((option) =>
    option.id === "deca"
      ? { ...option, count: decaScenarioCount }
      : option
  );

  const handleCardClick = (option: typeof drillOptions[0]) => {
    if (!option.disabled && (!option.premiumLocked || isPremium)) {
      router.push(option.href);
    }
  };

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1 className={styles.title}>Choose Your Practice</h1>
        <p className={styles.subtitle}>
          Select a drill type to sharpen your presentation and interview skills.
        </p>
      </header>

      <div className={styles.grid}>
        {drillOptions.map((option, index) => {
          const needsPremium = !!option.premiumLocked;
          const isCheckingAccess = needsPremium && billingLoading;
          const isLocked = needsPremium && !billingLoading && !isPremium;
          const isHovered = hoveredIndex === index && !option.disabled && !isLocked;

          return (
            <div
              key={option.id}
              className={styles.cardWrapper}
            >
              <AnimatePresence>
                {isHovered && (
                  <motion.span
                    className={styles.hoverBackground}
                    layoutId="drillsHoverBackground"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1, transition: { duration: 0.15 } }}
                    exit={{ opacity: 0, transition: { duration: 0.15, delay: 0.2 } }}
                  />
                )}
              </AnimatePresence>
              {isCheckingAccess ? (
                <motion.div
                  custom={index}
                  initial="hidden"
                  animate="visible"
                  variants={cardVariants}
                  className={styles.lockedScenario}
                >
                  <div className={styles.lockedContent}>
                    <span className={styles.lockIcon}>
                      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <polyline points="12 6 12 12 16 14" />
                      </svg>
                    </span>
                    <h3 className={styles.lockedTitle}>Checking Access</h3>
                    <p className={styles.lockedDesc}>Verifying your plan...</p>
                  </div>
                </motion.div>
              ) : isLocked ? (
                <motion.div
                  custom={index}
                  initial="hidden"
                  animate="visible"
                  variants={cardVariants}
                  className={styles.lockedScenario}
                >
                  <div className={styles.lockedContent}>
                    <span className={styles.lockIcon}>
                      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                    </span>
                    <h3 className={styles.lockedTitle}>AI-Generated Scenarios</h3>
                    <p className={styles.lockedDesc}>Create unlimited practice scenarios with AI</p>
                    <button 
                      className={styles.upgradeButton}
                      onClick={() => router.push('/app/profile')}
                    >
                      Upgrade to Premium
                    </button>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  custom={index}
                  initial="hidden"
                  animate="visible"
                  variants={cardVariants}
                  onClick={() => handleCardClick(option)}
                  onMouseEnter={() => {
                    if (!option.disabled) {
                      setHoveredIndex(index);
                    }
                  }}
                  onMouseLeave={() => setHoveredIndex(null)}
                  className={`${styles.card} ${option.disabled ? styles.cardDisabled : ""} ${isHovered ? styles.cardHovered : ""}`}
                  role="button"
                  tabIndex={option.disabled ? -1 : 0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleCardClick(option);
                    }
                  }}
                  aria-disabled={option.disabled}
                >
                  <div className={styles.cardContent}>
                    <div className={styles.cardTitleRow}>
                      <h2 className={styles.cardTitle}>{option.title}</h2>
                      <span className={styles.cardCount}>
                        {option.count}
                      </span>
                    </div>
                    <p className={styles.cardDescription}>{option.description}</p>
                  </div>

                  <ChevronRight size={24} className={styles.cardArrow} />
                </motion.div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
