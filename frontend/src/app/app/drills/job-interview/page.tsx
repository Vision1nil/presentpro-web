"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, ChevronRight, Briefcase, TrendingUp, Lightbulb, Code, LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { INTERVIEW_CATEGORIES, InterviewCategoryInfo } from "@/lib/types/drills";
import styles from "./jobInterview.module.css";

// Map icon names to Lucide components
const iconMap: Record<string, LucideIcon> = {
  briefcase: Briefcase,
  "trending-up": TrendingUp,
  lightbulb: Lightbulb,
  code: Code,
};

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.4,
      ease: [0.25, 0.46, 0.45, 0.94] as const,
    },
  },
};

export default function JobInterviewCategoryPage() {
  const router = useRouter();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const handleCategorySelect = (category: InterviewCategoryInfo) => {
    router.push(`/app/drills/job-interview/${category.id}`);
  };

  return (
    <div className={styles.container}>
      <Link href="/app/drills" className={styles.backLink}>
        <ArrowLeft size={16} />
        Back to Drills
      </Link>

      <header className={styles.header}>
        <div className={styles.badge}>
          <span className={styles.badgeDot} />
          Job Interview Practice
        </div>
        <h1 className={styles.title}>Select Category</h1>
        <p className={styles.subtitle}>
          Choose an interview category that matches your career goals.
        </p>
      </header>

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className={styles.categoryGrid}
      >
        {INTERVIEW_CATEGORIES.map((category, idx) => {
          const Icon = iconMap[category.icon] || Briefcase;

          return (
            <div
              key={category.id}
              className={styles.categoryCardWrapper}
            >
              <AnimatePresence>
                {hoveredIndex === idx && (
                  <motion.span
                    className={styles.hoverBackground}
                    layoutId="categoryHoverBackground"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1, transition: { duration: 0.15 } }}
                    exit={{ opacity: 0, transition: { duration: 0.15, delay: 0.2 } }}
                  />
                )}
              </AnimatePresence>
              <motion.div
                variants={itemVariants}
                onClick={() => handleCategorySelect(category)}
                onMouseEnter={() => {
                  setHoveredIndex(idx);
                  router.prefetch(`/app/drills/job-interview/${category.id}`);
                }}
                onMouseLeave={() => setHoveredIndex(null)}
                className={`${styles.categoryCard} ${hoveredIndex === idx ? styles.categoryCardHovered : ""}`}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleCategorySelect(category);
                  }
                }}
              >
                <div className={styles.categoryIcon}>
                  <Icon size={24} />
                </div>
                <div className={styles.categoryContent}>
                  <h2 className={styles.categoryName}>{category.name}</h2>
                  <p className={styles.categoryDescription}>{category.description}</p>
                  <span className={styles.categoryCount}>12 scenarios</span>
                </div>
                <ChevronRight size={24} className={styles.categoryArrow} />
              </motion.div>
            </div>
          );
        })}
      </motion.div>
    </div>
  );
}
