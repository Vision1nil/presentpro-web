"use client";

import { cn } from "@/lib/utils";

const bgColors = ["#0d3d0d", "#155915", "#1a6b1a", "#1f7a1f"];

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
  return (
    <div
      className={cn(
        "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 py-6",
        className
      )}
    >
      {items.map((item, idx) => {
        const bgColor = bgColors[idx % bgColors.length];

        return (
          <div
            key={item.id}
            className="group relative transition-all duration-500 cursor-pointer"
            onClick={item.onClick}
          >
            {/* Skewed background panel */}
            <span
              className="absolute top-0 left-[24px] w-[calc(50%-12px)] h-full transform skew-x-[15deg] transition-all duration-500 group-hover:skew-x-0 group-hover:left-[4px] group-hover:w-[calc(100%-8px)] group-hover:h-[calc(100%+6px)]"
              style={{ backgroundColor: bgColor }}
            />

            {/* Card content */}
            <div className="relative z-20 left-0 block h-full p-5 bg-[rgba(255,255,255,0.95)] backdrop-blur-[10px] shadow-lg text-[var(--pp-text)] transition-all duration-500 group-hover:left-[-6px] group-hover:p-6 border border-[var(--pp-border)] hover:border-[rgba(21,89,21,0.3)]">
              {item.badges && item.badges.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-3">
                  {item.badges.map((badge, badgeIdx) => (
                    <span
                      key={badgeIdx}
                      className={cn(
                        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
                        badge.color || "bg-[var(--pp-accent)]/10 text-[var(--pp-accent-2)]"
                      )}
                    >
                      {badge.label}
                    </span>
                  ))}
                </div>
              )}
              <h4 className="text-[var(--pp-text)] font-bold tracking-tight text-lg">
                {item.title}
              </h4>
              <p className="mt-2 text-[var(--pp-text-muted)] tracking-wide leading-relaxed text-sm">
                {item.description}
              </p>
            </div>
          </div>
        );
      })}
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
