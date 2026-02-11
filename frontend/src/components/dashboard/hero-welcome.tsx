"use client";

import { useEffect, useState } from "react";

import styles from "./hero-welcome.module.css";

interface HeroWelcomeProps {
  firstName: string | null;
  totalSessions: number;
}

function getGreetingByHour(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function HeroWelcome({ firstName, totalSessions }: HeroWelcomeProps) {
  const [greeting, setGreeting] = useState("Good morning");

  useEffect(() => {
    setGreeting(getGreetingByHour(new Date().getHours()));
  }, []);

  return (
    <div className={styles.hero}>
      <div className={styles.greeting}>
        <span className={styles.userName}>
          {firstName ? `${greeting}, ${firstName}` : greeting}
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
