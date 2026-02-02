"use client";

import { cn } from "@/lib/utils";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";

export interface HoverEffectItem {
  id: string;
  title: string;
  description: string;
  badges?: { label: string; color?: string }[];
  onClick?: () => void;
}

export function HoverEffect({
  items,
  className,
}: {
  items: HoverEffectItem[];
  className?: string;
}) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  return (
    <div
      className={cn(
        "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 py-6",
        className
      )}
    >
      {items.map((item, idx) => (
        <div
          key={item.id}
          className="relative group block p-2 h-full w-full cursor-pointer"
        >
          <AnimatePresence>
            {hoveredIndex === idx && (
              <motion.span
                className="absolute inset-0 h-full w-full block rounded-[var(--pp-radius)]"
                style={{
                  background: "rgba(116, 192, 68, 0.08)",
                }}
                layoutId="hoverBackground"
                initial={{ opacity: 0 }}
                animate={{
                  opacity: 1,
                  transition: { duration: 0.15 },
                }}
                exit={{
                  opacity: 0,
                  transition: { duration: 0.15, delay: 0.2 },
                }}
              />
            )}
          </AnimatePresence>
          <HoverCard
            className={cn(
              "transition-colors duration-200",
              hoveredIndex === idx && "border-[var(--pp-accent)]"
            )}
            onMouseEnter={() => setHoveredIndex(idx)}
            onMouseLeave={() => setHoveredIndex(null)}
            onClick={item.onClick}
          >
            {item.badges && item.badges.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-3">
                {item.badges.map((badge, badgeIdx) => (
                  <span
                    key={badgeIdx}
                    className={cn(
                      "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
                      badge.color || "bg-[var(--pp-mint)] text-[var(--pp-ink)]"
                    )}
                  >
                    {badge.label}
                  </span>
                ))}
              </div>
            )}
            <HoverCardTitle>{item.title}</HoverCardTitle>
            <HoverCardDescription>{item.description}</HoverCardDescription>
          </HoverCard>
        </div>
      ))}
    </div>
  );
}

export function HoverCard({
  className,
  children,
  onMouseEnter,
  onMouseLeave,
  onClick,
}: {
  className?: string;
  children: React.ReactNode;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  onClick?: () => void;
}) {
  return (
    <div
      className={cn(
        "rounded-[var(--pp-radius)] h-full w-full p-4 overflow-hidden",
        "bg-[var(--pp-surface)] border border-[var(--pp-border)]",
        "relative z-0",
        className
      )}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onClick={onClick}
    >
      <div className="relative z-[1]">
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

export function HoverCardTitle({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <h4
      className={cn(
        "text-[var(--pp-text)] font-bold tracking-tight text-lg",
        className
      )}
    >
      {children}
    </h4>
  );
}

export function HoverCardDescription({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <p
      className={cn(
        "mt-3 text-[var(--pp-text-muted)] tracking-wide leading-relaxed text-sm",
        className
      )}
    >
      {children}
    </p>
  );
}
