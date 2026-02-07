"use client";

import { Flame, Target } from "lucide-react";
import styles from "./practice-goal.module.css";
import { NumberTicker } from "@/components/ui/number-ticker";

interface PracticeGoalProps {
  current: number;
  target: number;
  weekLabel?: string;
  streakDays?: number;
}

export function PracticeGoal({
  current,
  target,
  weekLabel = "This week",
  streakDays = 0,
}: PracticeGoalProps) {
  const isComplete = current >= target;
  const displayCurrent = current;
  
  // Progress bar fills up to 100% then stays there
  const progress = Math.min((current / target) * 100, 100);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <div className={styles.icon}>
            <Target size={18} />
          </div>
          <span className={styles.label}>{weekLabel}</span>
        </div>
        {streakDays > 0 && (
          <div className={styles.streak} aria-label={`${streakDays} day streak`}>
            <Flame size={14} className={styles.streakIcon} />
            <NumberTicker value={streakDays} className={styles.streakValue} />
            <span className={styles.streakLabel}>day streak</span>
          </div>
        )}
      </div>
      
      <div className={styles.main}>
        <div className={styles.numbers}>
          <span className={`${styles.current} ${isComplete ? styles.complete : ""}`}>
            {displayCurrent}
          </span>
          <span className={styles.separator}>/</span>
          <span className={styles.target}>{target}</span>
        </div>
        <div className={styles.sublabel}>sessions</div>
      </div>

      <div className={styles.progressBar}>
        <div 
          className={`${styles.progressFill} ${isComplete ? styles.progressComplete : ""}`}
          style={{ width: `${progress}%` }}
        />
      </div>

      {isComplete && (
        <div className={styles.badge}>Goal reached!</div>
      )}
    </div>
  );
}
