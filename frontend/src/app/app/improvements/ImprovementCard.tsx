"use client";

import { TopIssue } from "@/lib/types/improvements";
import styles from "./improvements.module.css";

interface ImprovementCardProps {
  issue: TopIssue;
  index: number;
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
 * Display-only card for a single issue.
 */
export function ImprovementCard({ issue, index }: ImprovementCardProps) {
  const evidenceToShow = issue.evidence.slice(0, 3);
  // Score is already 1-100 from backend
  const scorePercentage = Math.round(issue.score);
  const issueNumber = String(index + 1).padStart(2, "0");

  return (
    <article className={styles.card}>
      <div className={styles.cardHeader}>
        <div className={styles.cardHeading}>
          <span className={styles.cardIndex}>Issue {issueNumber}</span>
          <h3 className={styles.cardTitle}>{issue.title}</h3>
        </div>
        <div className={styles.cardScoreBlock}>
          <span className={styles.scoreLabel}>Pattern score</span>
          <span className={`${styles.scoreBadge} ${getScoreClass(scorePercentage)}`}>
            {scorePercentage}%
          </span>
        </div>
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
    </article>
  );
}

export default ImprovementCard;
