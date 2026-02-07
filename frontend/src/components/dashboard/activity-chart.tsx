"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import styles from "./activity-chart.module.css";

interface ActivityDataPoint {
  day: string;
  value: number;
  fullDate?: string;
}

interface ActivityChartProps {
  data: ActivityDataPoint[];
  maxValue?: number;
}

export function ActivityChart({ data, maxValue }: ActivityChartProps) {
  const calculatedMax = maxValue ?? Math.max(...data.map(d => d.value), 1);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  
  const barVariants = {
    hidden: { scaleY: 0, opacity: 0 },
    visible: (i: number) => ({
      scaleY: 1,
      opacity: 1,
      transition: {
        delay: i * 0.05,
        duration: 0.4,
        ease: [0.4, 0, 0.2, 1] as const,
      },
    }),
  };

  return (
    <div className={styles.chart} role="img" aria-label="Activity chart">
      {data.map((item, index) => {
        const heightPercent = calculatedMax > 0 
          ? (item.value / calculatedMax) * 100 
          : 0;
        const isHovered = hoveredIndex === index;
        
        return (
          <div 
            key={item.day} 
            className={styles.barContainer}
            onMouseEnter={() => setHoveredIndex(index)}
            onMouseLeave={() => setHoveredIndex(null)}
          >
            <div className={styles.barWrapper}>
              <motion.div
                className={`${styles.bar} ${item.value > 0 ? styles.barActive : ""} ${isHovered ? styles.barHovered : ""}`}
                style={{ height: `${Math.max(heightPercent, 4)}%` }}
                custom={index}
                initial="hidden"
                animate="visible"
                variants={barVariants}
              />
              
              {/* Tooltip */}
              <AnimatePresence>
                {isHovered && (
                  <motion.div
                    className={styles.tooltip}
                    initial={{ opacity: 0, y: 4, scale: 0.95, x: "-50%" }}
                    animate={{ opacity: 1, y: 0, scale: 1, x: "-50%" }}
                    exit={{ opacity: 0, y: 4, scale: 0.95, x: "-50%" }}
                    transition={{ duration: 0.15 }}
                  >
                    <span className={styles.tooltipValue}>{item.value}</span>
                    <span className={styles.tooltipLabel}>
                      {item.value === 1 ? "session" : "sessions"}
                    </span>
                    {item.fullDate && (
                      <span className={styles.tooltipDate}>{item.fullDate}</span>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <span className={styles.dayLabel}>{item.day}</span>
          </div>
        );
      })}
    </div>
  );
}
