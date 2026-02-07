"use client";

import Link from "next/link";

const cards = [
  {
    id: "custom-practice",
    title: "Custom Practice",
    desc: "Practice with your own prompts and scenarios.",
    href: "/app/custom-practice",
    bgColor: "#0d3d0d",
  },
  {
    id: "drills",
    title: "Drills",
    desc: "Structured scenarios for DECA and interviews.",
    href: "/app/drills",
    bgColor: "#155915",
  },
  {
    id: "improvements",
    title: "Improvements",
    desc: "AI-powered feedback and coaching insights.",
    href: "/app/improvements",
    bgColor: "#1a6b1a",
  },
];

export function SkewActionCards() {
  return (
    <div className="grid grid-cols-3 gap-3">
      {cards.map(({ id, title, desc, href, bgColor }) => (
        <div
          key={id}
          className="group relative transition-all duration-500"
        >
          {/* Skewed background panels - solid dark green */}
          <span
            className="absolute top-0 left-[40px] w-[calc(50%-20px)] h-full transform skew-x-[15deg] transition-all duration-500 group-hover:skew-x-0 group-hover:left-[4px] group-hover:w-[calc(100%-8px)] group-hover:h-[calc(100%+6px)]"
            style={{ backgroundColor: bgColor }}
          />

          {/* Content */}
          <Link
            href={href}
            className="relative z-20 left-0 block h-full p-5 bg-[rgba(255,255,255,0.95)] backdrop-blur-[10px] shadow-lg text-[var(--pp-text)] transition-all duration-500 group-hover:left-[-8px] group-hover:p-6 border border-[var(--pp-border)] hover:border-[rgba(21,89,21,0.3)]"
          >
            <h2 className="text-lg font-semibold mb-2 font-[family-name:var(--pp-font-display)]">{title}</h2>
            <p className="text-sm leading-relaxed mb-4 text-[var(--pp-text-muted)]">{desc}</p>
            <span className="inline-block text-sm font-semibold text-[var(--pp-primary)] px-3 py-1.5 border border-[var(--pp-primary)] hover:bg-[var(--pp-primary)] hover:text-white transition-all">
              Start →
            </span>
          </Link>
        </div>
      ))}
    </div>
  );
}
