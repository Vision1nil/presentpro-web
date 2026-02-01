"use client";

import { motion } from "framer-motion";
import { BookOpen, Briefcase, Sparkles, ArrowLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./drills.module.css";

const drillOptions = [
  {
    id: "deca",
    title: "DECA Drills",
    description: "Practice with official DECA roleplay scenarios across all career clusters.",
    count: "170 scenarios",
    icon: BookOpen,
    color: "green" as const,
    href: "/app/drills/deca",
    disabled: false,
  },
  {
    id: "job-interview",
    title: "Job Interview Practice",
    description: "Prepare for behavioral and situational interview questions.",
    count: "48 scenarios",
    icon: Briefcase,
    color: "blue" as const,
    href: "/app/drills/job-interview",
    disabled: false,
  },
  {
    id: "ai-generated",
    title: "AI Generated Scenarios",
    description: "Custom scenarios tailored to your specific needs and goals.",
    count: "Coming soon",
    icon: Sparkles,
    color: "purple" as const,
    href: "/app/drills/ai-scenarios",
    disabled: true,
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

  const handleCardClick = (option: typeof drillOptions[0]) => {
    if (!option.disabled) {
      router.push(option.href);
    }
  };

  return (
    <div className={styles.container}>
      <Link href="/app" className={styles.backLink}>
        <ArrowLeft size={16} />
        Back to Dashboard
      </Link>

      <header className={styles.header}>
        <div className={styles.badge}>
          <span className={styles.badgeDot} />
          Drills
        </div>
        <h1 className={styles.title}>Choose Your Practice</h1>
        <p className={styles.subtitle}>
          Select a drill type to sharpen your presentation and interview skills.
        </p>
      </header>

      <div className={styles.grid}>
        {drillOptions.map((option, index) => {
          const Icon = option.icon;
          const colorClass = option.color === "green" ? "Green" : option.color === "blue" ? "Blue" : "Purple";

          return (
            <motion.div
              key={option.id}
              custom={index}
              initial="hidden"
              animate="visible"
              variants={cardVariants}
              onClick={() => handleCardClick(option)}
              className={`${styles.card} ${styles[`card${colorClass}`]} ${option.disabled ? styles.cardDisabled : ""}`}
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
              <div className={`${styles.iconArea} ${styles[`icon${colorClass}`]}`}>
                <Icon size={28} />
              </div>

              <div className={styles.cardContent}>
                <h2 className={styles.cardTitle}>{option.title}</h2>
                <p className={styles.cardDescription}>{option.description}</p>
                <span className={`${styles.cardCount} ${styles[`cardCount${colorClass}`]}`}>
                  {option.count}
                </span>
              </div>

              <ChevronRight size={24} className={styles.cardArrow} />
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
