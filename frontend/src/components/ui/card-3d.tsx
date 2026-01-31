"use client";

import { cn } from "@/lib/utils";
import { useRef, useState, type ReactNode, type MouseEvent } from "react";

interface Card3DProps {
  children: ReactNode;
  className?: string;
  containerClassName?: string;
}

export function Card3D({ children, className, containerClassName }: Card3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [rotateX, setRotateX] = useState(0);
  const [rotateY, setRotateY] = useState(0);

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const { left, top, width, height } = containerRef.current.getBoundingClientRect();
    const x = (e.clientX - left - width / 2) / 25;
    const y = (e.clientY - top - height / 2) / 25;
    setRotateX(-y);
    setRotateY(x);
  };

  const handleMouseLeave = () => {
    setRotateX(0);
    setRotateY(0);
  };

  return (
    <div
      ref={containerRef}
      className={cn("pp-card-3d-container", containerClassName)}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        perspective: "1000px",
      }}
    >
      <div
        className={cn("pp-card-3d", className)}
        style={{
          transform: `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`,
          transition: "transform 150ms ease-out",
        }}
      >
        {children}
      </div>
    </div>
  );
}

export function Card3DContent({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("pp-card-3d-content", className)}>{children}</div>;
}

export function Card3DTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("pp-card-3d-title", className)}>{children}</div>;
}

export function Card3DDescription({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("pp-card-3d-desc", className)}>{children}</div>;
}
