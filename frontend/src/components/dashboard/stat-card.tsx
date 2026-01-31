"use client";

import { NumberTicker } from "@/components/ui/number-ticker";
import { cn } from "@/lib/utils";
import styles from "./stat-card.module.css";

interface StatCardProps {
  label: string;
  value: number | string;
  suffix?: string;
  animate?: boolean;
  highlight?: boolean;
}

export function StatCard({ label, value, suffix, animate = true, highlight = false }: StatCardProps) {
  const isNumeric = typeof value === "number";

  return (
    <div className={cn(styles.card, highlight && styles.highlight)}>
      <div className={styles.label}>{label}</div>
      <div className={styles.value}>
        {isNumeric && animate ? (
          <NumberTicker value={value} delay={0.1} />
        ) : (
          value
        )}
        {suffix && <span className={styles.suffix}>{suffix}</span>}
      </div>
    </div>
  );
}
