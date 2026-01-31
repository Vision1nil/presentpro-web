"use client";

import { NumberTicker } from "@/components/ui/number-ticker";
import styles from "./hero-welcome.module.css";
import { Flame } from "lucide-react";

interface HeroWelcomeProps {
  userName: string | null;
  streakDays: number;
  totalSessions: number;
}

export function HeroWelcome({ userName, streakDays, totalSessions }: HeroWelcomeProps) {
  const greeting = getGreeting();

  return (
    <div className={styles.hero}>
      <div className={styles.greeting}>
        {userName ? (
          <>
            <span className={styles.greetingText}>{greeting},</span>
            <span className={styles.userName}>{userName}</span>
          </>
        ) : (
          <span className={styles.userName}>{greeting}</span>
        )}
      </div>
      <p className={styles.subtitle}>
        {totalSessions === 0
          ? "Ready to start your presentation journey?"
          : "Keep up the momentum. Every session builds confidence."}
      </p>
      {streakDays > 0 && (
        <div className={styles.streak}>
          <Flame size={20} className={styles.streakIcon} />
          <NumberTicker value={streakDays} className={styles.streakNumber} />
          <span className={styles.streakLabel}>day streak</span>
        </div>
      )}
    </div>
  );
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}
