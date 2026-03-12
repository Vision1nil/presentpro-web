"use client";

import Link from "next/link";

const cards = [
  {
    id: "custom-practice",
    title: "Custom Practice",
    desc: "Practice with your own prompts and scenarios.",
    href: "/app/custom-practice",
  },
  {
    id: "drills",
    title: "Drills",
    desc: "Structured scenarios for DECA and interviews.",
    href: "/app/drills",
  },
  {
    id: "improvements",
    title: "Improvements",
    desc: "AI-powered feedback and coaching insights.",
    href: "/app/improvements",
  },
];

export function SkewActionCards() {
  return (
    <div className="grid grid-cols-3 gap-3">
      {cards.map(({ id, title, desc, href }) => (
        <div
          key={id}
          className="group relative transition-all duration-500"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-none"
          >
            <span
              className="absolute top-0 left-[40px] h-full w-[calc(50%-20px)] transform skew-x-[15deg] transition-all duration-500 group-hover:left-0 group-hover:w-full group-hover:skew-x-0"
              style={{ backgroundColor: "var(--pp-primary)" }}
            />
          </div>

          {/* Content */}
          <Link
            href={href}
            className="relative z-20 block h-full rounded-none border border-[var(--pp-border)] bg-[rgba(255,255,255,0.95)] p-5 text-[var(--pp-text)] shadow-lg backdrop-blur-[10px] transition-all duration-500 transform-gpu hover:border-[rgba(21,89,21,0.3)] group-hover:-translate-x-[8px] group-hover:-translate-y-[8px] group-hover:p-6"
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
