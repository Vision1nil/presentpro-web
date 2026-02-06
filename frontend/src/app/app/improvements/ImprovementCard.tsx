"use client";

import Link from "next/link";
import { TopIssue, ImprovementMode } from "@/lib/types/improvements";
import styles from "./improvements.module.css";

interface ImprovementCardProps {
  issue: TopIssue;
  mode: ImprovementMode;
}

/**
 * Truncates text to a maximum length, adding ellipsis if needed.
 */
function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trim() + "...";
}

/**
 * Returns the appropriate CSS class for a score badge based on the score value.
 * - Low (0-39): red
 * - Mid (40-69): yellow
 * - High (70-100): green
 */
function getScoreClass(score: number): string {
  if (score < 40) return styles.scoreLow;
  if (score < 70) return styles.scoreMid;
  return styles.scoreHigh;
}

/**
 * ImprovementCard displays a single improvement issue with:
 * - Title and description
 * - Score badge (color-coded)
 * - Evidence snippets (max 3)
 *
 * Clicking navigates to the chat page for that topic.
 */
export function ImprovementCard({ issue, mode }: ImprovementCardProps) {
  const evidenceToShow = issue.evidence.slice(0, 3);
  // Score is already 1-100 from backend
  const scorePercentage = Math.round(issue.score);

  return (
    <Link
      href={`/app/improvements/chat?mode=${mode}&topic=${issue.id}`}
      className={styles.card}
    >
      <div className={styles.cardHeader}>
        <h3 className={styles.cardTitle}>{issue.title}</h3>
        <span className={`${styles.scoreBadge} ${getScoreClass(scorePercentage)}`}>
          {scorePercentage}%
        </span>
      </div>

      <p className={styles.cardDescription}>{issue.description}</p>

      {evidenceToShow.length > 0 && (
        <div className={styles.evidenceSection}>
          <p className={styles.evidenceLabel}>Evidence from sessions</p>
          <div className={styles.evidenceList}>
            {evidenceToShow.map((evidence, index) => (
              <div key={index} className={styles.evidenceItem}>
                <span className={styles.evidenceQuote}>
                  {truncateText(evidence, 100)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <ArrowIcon className={styles.cardArrow} />
    </Link>
  );
}

function ArrowIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M4.167 10h11.666M10 4.167L15.833 10 10 15.833"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default ImprovementCard;
