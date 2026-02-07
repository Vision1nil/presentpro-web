"use client";

import styles from "./hero-welcome.module.css";

interface HeroWelcomeProps {
  firstName: string | null;
  totalSessions: number;
}

export function HeroWelcome({ firstName, totalSessions }: HeroWelcomeProps) {
  return (
    <div className={styles.hero}>
      <div className={styles.greeting}>
        <span className={styles.userName}>
          {firstName ? `Good morning, ${firstName}` : "Good morning"}
        </span>
      </div>
      <p className={styles.subtitle}>
        {totalSessions === 0
          ? "Ready to start your presentation journey?"
          : "Keep up the momentum. Every session builds confidence."}
      </p>
    </div>
  );
}
