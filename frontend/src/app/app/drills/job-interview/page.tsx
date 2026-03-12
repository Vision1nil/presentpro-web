"use client";

import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { INTERVIEW_CATEGORIES, InterviewCategoryInfo } from "@/lib/types/drills";
import styles from "./jobInterview.module.css";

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

  const handleCategorySelect = (category: InterviewCategoryInfo) => {
    router.push(`/app/drills/job-interview/${category.id}`);
  };

  return (
    <div className={styles.container}>
      <Link href="/app/drills" prefetch={false} className={styles.backLink}>
        <ArrowLeft size={16} />
        Back to Drills
      </Link>

      <header className={styles.header}>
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
        {INTERVIEW_CATEGORIES.map((category) => {
          return (
            <motion.div
              key={category.id}
              variants={itemVariants}
              className="group relative transition-all duration-500"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden rounded-none"
              >
                <span
                  className="absolute top-0 left-[40px] h-full w-[calc(50%-20px)] transform skew-x-[15deg] transition-all duration-500 group-hover:left-0 group-hover:w-full group-hover:skew-x-0"
                  style={{ backgroundColor: "var(--pp-primary)" }}
                />
              </div>

              {/* Card content */}
              <div
                onClick={() => handleCategorySelect(category)}
                className="relative z-20 block h-full rounded-none border border-[var(--pp-border)] bg-[rgba(255,255,255,0.95)] p-6 text-[var(--pp-text)] shadow-lg backdrop-blur-[10px] transition-all duration-500 transform-gpu cursor-pointer hover:border-[rgba(21,89,21,0.3)] group-hover:-translate-x-[8px] group-hover:-translate-y-[8px] group-hover:p-7"
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleCategorySelect(category);
                  }
                }}
              >
                <h2 className="text-lg font-semibold mb-2 font-[family-name:var(--pp-font-display)]">{category.name}</h2>
                <p className="text-sm leading-relaxed mb-4 text-[var(--pp-text-muted)]">{category.description}</p>
                <span className="inline-block text-sm font-semibold text-[var(--pp-primary)] px-3 py-1.5 border border-[var(--pp-primary)] hover:bg-[var(--pp-primary)] hover:text-white transition-all">
                  Continue →
                </span>
              </div>
            </motion.div>
          );
        })}
      </motion.div>
    </div>
  );
}
