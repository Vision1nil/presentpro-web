"use client";

import { cn } from "@/lib/utils";
import { type ReactNode, type ButtonHTMLAttributes } from "react";

interface ShimmerButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  shimmerColor?: string;
  shimmerSize?: string;
  shimmerDuration?: string;
}

export function ShimmerButton({
  children,
  className,
  shimmerColor = "rgba(116, 192, 68, 0.5)",
  shimmerSize = "0.1em",
  shimmerDuration = "2s",
  ...props
}: ShimmerButtonProps) {
  return (
    <button
      className={cn("pp-shimmer-btn", className)}
      style={
        {
          "--shimmer-color": shimmerColor,
          "--shimmer-size": shimmerSize,
          "--shimmer-duration": shimmerDuration,
        } as React.CSSProperties
      }
      {...props}
    >
      <span className="pp-shimmer-btn-content">{children}</span>
      <span className="pp-shimmer-btn-shimmer" />
    </button>
  );
}
