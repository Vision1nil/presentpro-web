"use client";

import { cn } from "@/lib/utils";
import { useEffect, useRef, useState, type ReactNode, type MouseEvent } from "react";

interface CardSpotlightProps {
  children: ReactNode;
  className?: string;
  spotlightColor?: string;
}

export function CardSpotlight({
  children,
  className,
  spotlightColor = "rgba(116, 192, 68, 0.15)",
}: CardSpotlightProps) {
  const divRef = useRef<HTMLDivElement>(null);
  const gradientRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const pendingPositionRef = useRef<{ x: number; y: number } | null>(null);
  const [opacity, setOpacity] = useState(0);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const flushPendingPosition = () => {
    rafRef.current = null;
    const pending = pendingPositionRef.current;
    if (!pending || !gradientRef.current) return;

    gradientRef.current.style.setProperty("--pp-spotlight-x", `${pending.x}px`);
    gradientRef.current.style.setProperty("--pp-spotlight-y", `${pending.y}px`);
    pendingPositionRef.current = null;
  };

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!divRef.current) return;
    const rect = divRef.current.getBoundingClientRect();
    pendingPositionRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(flushPendingPosition);
    }
  };

  const handleMouseEnter = () => setOpacity(1);
  const handleMouseLeave = () => setOpacity(0);

  return (
    <div
      ref={divRef}
      className={cn("pp-card-spotlight", className)}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div
        ref={gradientRef}
        className="pp-card-spotlight-gradient"
        style={{
          opacity,
          background: `radial-gradient(400px circle at var(--pp-spotlight-x, 0px) var(--pp-spotlight-y, 0px), ${spotlightColor}, transparent 40%)`,
        }}
      />
      <div className="pp-card-spotlight-content">{children}</div>
    </div>
  );
}
