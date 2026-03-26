"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { getBillingStatus, getPublicDecaCatalogSummary } from "@/lib/services/api";
import { BillingStatusResponse } from "@/lib/types/billing";
import styles from "./drills.module.css";

const staticDrillOptions = [
  {
    id: "deca",
    title: "DECA Drills",
    description: "Practice with official DECA roleplay scenarios across all career clusters.",
    eyebrow: "Competition practice",
    count: "Published scenarios",
    href: "/app/drills/deca",
    disabled: false,
    premiumLocked: false,
  },
  {
    id: "job-interview",
    title: "Job Interview Practice",
    description: "Prepare for behavioral and situational interview questions.",
    eyebrow: "Interview practice",
    count: "96 scenarios",
    href: "/app/drills/job-interview",
    disabled: false,
    premiumLocked: false,
  },
  {
    id: "ai-generated",
    title: "AI Generated Scenarios",
    description: "Custom scenarios tailored to your specific needs and goals.",
    eyebrow: "Adaptive practice",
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
        <div className={styles.kicker}>Drills</div>
        <h1 className={styles.title}>Choose Your Practice</h1>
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
                >
                  <div className={`${styles.card} ${styles.stateCard}`}>
                    <div className={styles.cardTopRow}>
                      <span className={styles.cardEyebrow}>{option.eyebrow}</span>
                      <span className={styles.cardCount}>{option.count}</span>
                    </div>
                    <div className={styles.cardContent}>
                      <h2 className={styles.cardTitle}>{option.title}</h2>
                      <p className={styles.cardDescription}>{option.description}</p>
                    </div>
                    <div className={styles.cardFooter}>
                      <span className={styles.cardActionMuted}>Verifying your plan</span>
                    </div>
                  </div>
                </motion.div>
              ) : isLocked ? (
                <motion.div
                  custom={index}
                  initial="hidden"
                  animate="visible"
                  variants={cardVariants}
                >
                  <div
                    className={`${styles.card} ${styles.lockedCard} ${isHovered ? styles.cardHovered : ""}`}
                    onClick={() => router.push('/app/profile')}
                    onMouseEnter={() => setHoveredIndex(index)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        router.push('/app/profile');
                      }
                    }}
                  >
                    <div className={styles.cardTopRow}>
                      <span className={styles.cardEyebrow}>{option.eyebrow}</span>
                      <span className={styles.cardCount}>{option.count}</span>
                    </div>
                    <div className={styles.cardContent}>
                      <h2 className={styles.cardTitle}>{option.title}</h2>
                      <p className={styles.cardDescription}>{option.description}</p>
                      <p className={styles.cardNote}>Upgrade to unlock unlimited scenario generation.</p>
                    </div>
                    <div className={styles.cardFooter}>
                      <span className={styles.cardAction}>View plans</span>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  custom={index}
                  initial="hidden"
                  animate="visible"
                  variants={cardVariants}
                >
                  <div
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
                    <div className={styles.cardTopRow}>
                      <span className={styles.cardEyebrow}>{option.eyebrow}</span>
                      <span className={styles.cardCount}>{option.count}</span>
                    </div>
                    <div className={styles.cardContent}>
                      <h2 className={styles.cardTitle}>{option.title}</h2>
                      <p className={styles.cardDescription}>{option.description}</p>
                    </div>
                    <div className={styles.cardFooter}>
                      <span className={styles.cardAction}>Open drill library</span>
                    </div>
                  </div>
                </motion.div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
