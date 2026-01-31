# Dashboard UI Enhancement Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Enhance the dashboard with a hero welcome section, animated stats, 3D hover cards, recent sessions list, and light/dark theme toggle—while preserving the existing green-and-white design language using Inter + Satoshi fonts.

**Architecture:** Server Component dashboard fetches data, passes to Client Components for animations. Theme handled via `next-themes` with CSS variables. Animations use Framer Motion (already installed). New components added to `components/ui/` following existing CVA patterns.

**Tech Stack:** Next.js 14 App Router, Framer Motion 12, next-themes, Tailwind CSS 4, existing CSS variables system

---

## Pre-Implementation Setup

### Task 0: Install Dependencies

**Files:**
- Modify: `frontend/package.json`

**Step 1: Install next-themes for theme toggle**

```bash
cd frontend && npm install next-themes
```

**Step 2: Verify installation**

Run: `cat package.json | grep next-themes`
Expected: `"next-themes": "^0.x.x"`

**Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: add next-themes for dark mode support

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Phase 1: Theme System

### Task 1: Add Dark Theme CSS Variables

**Files:**
- Modify: `frontend/src/app/globals.css`

**Step 1: Add dark mode CSS variables**

Add after the existing `.pp-landing-dark` block (around line 91):

```css
.dark {
  --pp-bg: #0a0a0a;
  --pp-bg-subtle: #111111;
  --pp-surface: #141414;
  --pp-border: rgba(255, 255, 255, 0.12);

  --pp-text: rgba(255, 255, 255, 0.92);
  --pp-text-muted: rgba(255, 255, 255, 0.60);

  --pp-shadow: 0 14px 40px rgba(0, 0, 0, 0.45);
  --pp-shadow-soft: 0 10px 28px rgba(0, 0, 0, 0.35);

  /* Keep accent colors the same - green pops on dark */

  /* Tailwind/Shadcn tokens for dark */
  --background: 0 0% 4%;
  --foreground: 0 0% 95%;
  --card: 0 0% 7%;
  --card-foreground: 0 0% 95%;
  --muted: 0 0% 12%;
  --muted-foreground: 0 0% 65%;
  --border: 0 0% 18%;
  --input: 0 0% 18%;
}
```

**Step 2: Verify CSS syntax**

Run: `cd frontend && npm run build`
Expected: Build succeeds without CSS errors

**Step 3: Commit**

```bash
git add frontend/src/app/globals.css
git commit -m "feat: add dark theme CSS variables

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

### Task 2: Create Theme Provider

**Files:**
- Create: `frontend/src/components/theme-provider.tsx`

**Step 1: Create the ThemeProvider component**

```tsx
"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import { type ReactNode } from "react";

export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="light"
      enableSystem={false}
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}
```

**Step 2: Verify file created**

Run: `cat frontend/src/components/theme-provider.tsx | head -5`
Expected: Shows "use client" and import

**Step 3: Commit**

```bash
git add frontend/src/components/theme-provider.tsx
git commit -m "feat: add ThemeProvider component for dark mode

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

### Task 3: Create Theme Toggle Button

**Files:**
- Create: `frontend/src/components/ui/theme-toggle.tsx`

**Step 1: Create theme toggle button**

```tsx
"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <button
        className="pp-theme-toggle"
        aria-label="Toggle theme"
        disabled
      >
        <Sun size={18} />
      </button>
    );
  }

  return (
    <button
      className="pp-theme-toggle"
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
    >
      {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}
```

**Step 2: Add styles to globals.css**

Add at end of globals.css:

```css
.pp-theme-toggle {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  border: 1px solid var(--pp-border);
  background: var(--pp-surface);
  color: var(--pp-text-muted);
  cursor: pointer;
  transition: background 150ms ease, color 150ms ease, border-color 150ms ease;
}

.pp-theme-toggle:hover {
  background: var(--pp-bg-subtle);
  color: var(--pp-text);
  border-color: var(--pp-accent);
}

.pp-theme-toggle:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
```

**Step 3: Verify build**

Run: `cd frontend && npm run build`
Expected: Build succeeds

**Step 4: Commit**

```bash
git add frontend/src/components/ui/theme-toggle.tsx frontend/src/app/globals.css
git commit -m "feat: add ThemeToggle button component

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

### Task 4: Integrate Theme Provider in Layout

**Files:**
- Modify: `frontend/src/app/layout.tsx`

**Step 1: Import and wrap with ThemeProvider**

Add import at top:
```tsx
import { ThemeProvider } from "@/components/theme-provider";
```

Wrap the `{children}` in the body with:
```tsx
<ThemeProvider>
  {children}
</ThemeProvider>
```

**Step 2: Add suppressHydrationWarning to html tag**

The html tag should have `suppressHydrationWarning` to prevent hydration mismatch from theme class:
```tsx
<html lang="en" suppressHydrationWarning>
```

**Step 3: Verify dev server works**

Run: `cd frontend && npm run dev`
Expected: No hydration errors in console

**Step 4: Commit**

```bash
git add frontend/src/app/layout.tsx
git commit -m "feat: integrate ThemeProvider in root layout

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

### Task 5: Add Theme Toggle to App Header

**Files:**
- Modify: `frontend/src/app/app/layout.tsx`

**Step 1: Import ThemeToggle**

```tsx
import { ThemeToggle } from "@/components/ui/theme-toggle";
```

**Step 2: Add ThemeToggle to the header nav area**

Find the header/nav section and add `<ThemeToggle />` near the user menu or sign out button.

**Step 3: Test toggle**

Run: `cd frontend && npm run dev`
Navigate to `/app` dashboard
Expected: Theme toggle visible, clicking switches between light/dark

**Step 4: Commit**

```bash
git add frontend/src/app/app/layout.tsx
git commit -m "feat: add theme toggle to app header

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Phase 2: Animated Components

### Task 6: Create Number Ticker Component

**Files:**
- Create: `frontend/src/components/ui/number-ticker.tsx`

**Step 1: Create the animated number component**

```tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { useInView, useMotionValue, useSpring } from "framer-motion";

interface NumberTickerProps {
  value: number;
  direction?: "up" | "down";
  delay?: number;
  decimalPlaces?: number;
  className?: string;
}

export function NumberTicker({
  value,
  direction = "up",
  delay = 0,
  decimalPlaces = 0,
  className = "",
}: NumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const motionValue = useMotionValue(direction === "down" ? value : 0);
  const springValue = useSpring(motionValue, {
    damping: 60,
    stiffness: 100,
  });
  const isInView = useInView(ref, { once: true, margin: "0px" });
  const [displayValue, setDisplayValue] = useState(
    direction === "down" ? value : 0
  );

  useEffect(() => {
    if (isInView) {
      const timer = setTimeout(() => {
        motionValue.set(direction === "down" ? 0 : value);
      }, delay * 1000);
      return () => clearTimeout(timer);
    }
  }, [motionValue, isInView, delay, value, direction]);

  useEffect(() => {
    const unsubscribe = springValue.on("change", (latest) => {
      setDisplayValue(parseFloat(latest.toFixed(decimalPlaces)));
    });
    return unsubscribe;
  }, [springValue, decimalPlaces]);

  return (
    <span ref={ref} className={className}>
      {displayValue.toLocaleString(undefined, {
        minimumFractionDigits: decimalPlaces,
        maximumFractionDigits: decimalPlaces,
      })}
    </span>
  );
}
```

**Step 2: Verify component compiles**

Run: `cd frontend && npm run build`
Expected: Build succeeds

**Step 3: Commit**

```bash
git add frontend/src/components/ui/number-ticker.tsx
git commit -m "feat: add NumberTicker animated counter component

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

### Task 7: Create 3D Card Component

**Files:**
- Create: `frontend/src/components/ui/card-3d.tsx`

**Step 1: Create the 3D tilt card component**

```tsx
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
```

**Step 2: Add 3D card styles to globals.css**

```css
.pp-card-3d-container {
  transform-style: preserve-3d;
}

.pp-card-3d {
  transform-style: preserve-3d;
  border-radius: var(--pp-radius);
  border: 1px solid var(--pp-border);
  background: var(--pp-surface);
  box-shadow: var(--pp-shadow-soft);
}

.pp-card-3d-content {
  padding: 16px;
  transform: translateZ(30px);
  transform-style: preserve-3d;
}

.pp-card-3d-title {
  font-weight: 800;
  letter-spacing: -0.01em;
  transform: translateZ(40px);
}

.pp-card-3d-desc {
  margin-top: 6px;
  color: var(--pp-text-muted);
  font-size: 13px;
  transform: translateZ(20px);
}
```

**Step 3: Verify build**

Run: `cd frontend && npm run build`
Expected: Build succeeds

**Step 4: Commit**

```bash
git add frontend/src/components/ui/card-3d.tsx frontend/src/app/globals.css
git commit -m "feat: add Card3D component with mouse-tracking tilt effect

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

### Task 8: Create Shimmer Button Component

**Files:**
- Create: `frontend/src/components/ui/shimmer-button.tsx`

**Step 1: Create shimmer button**

```tsx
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
```

**Step 2: Add shimmer button styles to globals.css**

```css
.pp-shimmer-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 12px 24px;
  font-weight: 600;
  border-radius: var(--pp-radius-sm);
  border: none;
  background: var(--pp-accent);
  color: white;
  cursor: pointer;
  overflow: hidden;
  transition: transform 120ms ease, box-shadow 120ms ease;
}

.pp-shimmer-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 12px 28px rgba(84, 140, 49, 0.28);
}

.pp-shimmer-btn-content {
  position: relative;
  z-index: 1;
}

.pp-shimmer-btn-shimmer {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    90deg,
    transparent 0%,
    var(--shimmer-color) 50%,
    transparent 100%
  );
  background-size: 200% 100%;
  animation: pp-shimmer var(--shimmer-duration) linear infinite;
}

@keyframes pp-shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .pp-shimmer-btn-shimmer {
    animation: none;
  }
}
```

**Step 3: Verify build**

Run: `cd frontend && npm run build`
Expected: Build succeeds

**Step 4: Commit**

```bash
git add frontend/src/components/ui/shimmer-button.tsx frontend/src/app/globals.css
git commit -m "feat: add ShimmerButton with traveling light effect

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

### Task 9: Create Spotlight Card Component

**Files:**
- Create: `frontend/src/components/ui/card-spotlight.tsx`

**Step 1: Create spotlight card**

```tsx
"use client";

import { cn } from "@/lib/utils";
import { useRef, useState, type ReactNode, type MouseEvent } from "react";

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
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [opacity, setOpacity] = useState(0);

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!divRef.current) return;
    const rect = divRef.current.getBoundingClientRect();
    setPosition({ x: e.clientX - rect.left, y: e.clientY - rect.top });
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
        className="pp-card-spotlight-gradient"
        style={{
          opacity,
          background: `radial-gradient(400px circle at ${position.x}px ${position.y}px, ${spotlightColor}, transparent 40%)`,
        }}
      />
      <div className="pp-card-spotlight-content">{children}</div>
    </div>
  );
}
```

**Step 2: Add spotlight card styles**

```css
.pp-card-spotlight {
  position: relative;
  border-radius: var(--pp-radius);
  border: 1px solid var(--pp-border);
  background: var(--pp-surface);
  overflow: hidden;
}

.pp-card-spotlight-gradient {
  pointer-events: none;
  position: absolute;
  inset: 0;
  transition: opacity 300ms ease;
}

.pp-card-spotlight-content {
  position: relative;
  z-index: 1;
  padding: 16px;
}
```

**Step 3: Verify build**

Run: `cd frontend && npm run build`
Expected: Build succeeds

**Step 4: Commit**

```bash
git add frontend/src/components/ui/card-spotlight.tsx frontend/src/app/globals.css
git commit -m "feat: add CardSpotlight with cursor-following gradient

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Phase 3: Dashboard Enhancement

### Task 10: Create Hero Welcome Component

**Files:**
- Create: `frontend/src/components/dashboard/hero-welcome.tsx`
- Create: `frontend/src/components/dashboard/hero-welcome.module.css`

**Step 1: Create hero welcome client component**

```tsx
"use client";

import { NumberTicker } from "@/components/ui/number-ticker";
import styles from "./hero-welcome.module.css";
import { Flame } from "lucide-react";

interface HeroWelcomeProps {
  userName: string | null;
  streakDays: number;
  totalSessions: number;
}

export function HeroWelcome({ userName, streakDays, totalSessions }: HeroWelcomeProps) {
  const greeting = getGreeting();
  const displayName = userName || "there";

  return (
    <div className={styles.hero}>
      <div className={styles.greeting}>
        <span className={styles.greetingText}>{greeting},</span>
        <span className={styles.userName}>{displayName}</span>
      </div>
      <p className={styles.subtitle}>
        {totalSessions === 0
          ? "Ready to start your presentation journey?"
          : "Keep up the momentum. Every session builds confidence."}
      </p>
      {streakDays > 0 && (
        <div className={styles.streak}>
          <Flame size={20} className={styles.streakIcon} />
          <NumberTicker value={streakDays} className={styles.streakNumber} />
          <span className={styles.streakLabel}>day streak</span>
        </div>
      )}
    </div>
  );
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}
```

**Step 2: Create hero welcome styles**

```css
.hero {
  padding: 24px 0 18px;
}

.greeting {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: baseline;
}

.greetingText {
  font-family: var(--pp-font-display), ui-serif, Georgia, serif;
  font-size: 32px;
  font-weight: 500;
  letter-spacing: -0.03em;
  color: var(--pp-text-muted);
}

.userName {
  font-family: var(--pp-font-display), ui-serif, Georgia, serif;
  font-size: 32px;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: var(--pp-text);
}

.subtitle {
  margin: 8px 0 0;
  color: var(--pp-text-muted);
  max-width: 50ch;
}

.streak {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 16px;
  padding: 8px 14px;
  border-radius: 999px;
  background: rgba(116, 192, 68, 0.10);
  border: 1px solid rgba(116, 192, 68, 0.20);
}

.dark .streak {
  background: rgba(116, 192, 68, 0.15);
  border-color: rgba(116, 192, 68, 0.25);
}

.streakIcon {
  color: #f59e0b;
}

.streakNumber {
  font-family: var(--pp-font-display), ui-serif, Georgia, serif;
  font-size: 20px;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.streakLabel {
  font-size: 14px;
  color: var(--pp-text-muted);
}

@media (max-width: 560px) {
  .greetingText,
  .userName {
    font-size: 26px;
  }
}
```

**Step 3: Verify build**

Run: `cd frontend && npm run build`
Expected: Build succeeds

**Step 4: Commit**

```bash
git add frontend/src/components/dashboard/hero-welcome.tsx frontend/src/components/dashboard/hero-welcome.module.css
git commit -m "feat: add HeroWelcome component with animated streak counter

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

### Task 11: Create Recent Sessions Component

**Files:**
- Create: `frontend/src/components/dashboard/recent-sessions.tsx`
- Create: `frontend/src/components/dashboard/recent-sessions.module.css`

**Step 1: Create recent sessions component**

```tsx
"use client";

import { formatDuration } from "@/lib/format";
import { formatDistanceToNow } from "@/lib/format-date";
import styles from "./recent-sessions.module.css";
import { Clock, Mic } from "lucide-react";

export interface RecentSession {
  id: string;
  created_at: string;
  duration_seconds: number | null;
  word_count: number | null;
  subject: string | null;
  mode: string | null;
}

interface RecentSessionsProps {
  sessions: RecentSession[];
}

export function RecentSessions({ sessions }: RecentSessionsProps) {
  if (sessions.length === 0) {
    return null;
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.title}>Recent Sessions</span>
      </div>
      <ul className={styles.list}>
        {sessions.map((session) => {
          const wpm =
            session.duration_seconds && session.word_count
              ? Math.round((session.word_count / session.duration_seconds) * 60)
              : null;

          return (
            <li key={session.id} className={styles.item}>
              <div className={styles.itemMain}>
                <span className={styles.itemSubject}>
                  {session.subject || session.mode || "Practice session"}
                </span>
                <span className={styles.itemTime}>
                  {formatDistanceToNow(session.created_at)}
                </span>
              </div>
              <div className={styles.itemMeta}>
                {session.duration_seconds && (
                  <span className={styles.metaItem}>
                    <Clock size={14} />
                    {formatDuration(session.duration_seconds)}
                  </span>
                )}
                {wpm && (
                  <span className={styles.metaItem}>
                    <Mic size={14} />
                    {wpm} WPM
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
```

**Step 2: Create format-date utility**

Create `frontend/src/lib/format-date.ts`:

```ts
export function formatDistanceToNow(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
```

**Step 3: Create recent sessions styles**

```css
.container {
  margin-top: 14px;
}

.header {
  margin-bottom: 10px;
}

.title {
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--pp-text-muted);
  opacity: 0.7;
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.item {
  padding: 12px;
  border-radius: var(--pp-radius-sm);
  border: 1px solid var(--pp-border);
  background: var(--pp-surface);
  transition: border-color 150ms ease;
}

.item:hover {
  border-color: rgba(116, 192, 68, 0.30);
}

.itemMain {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12px;
}

.itemSubject {
  font-weight: 600;
  font-size: 14px;
}

.itemTime {
  font-size: 12px;
  color: var(--pp-text-muted);
}

.itemMeta {
  margin-top: 6px;
  display: flex;
  gap: 14px;
}

.metaItem {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--pp-text-muted);
}
```

**Step 4: Verify build**

Run: `cd frontend && npm run build`
Expected: Build succeeds

**Step 5: Commit**

```bash
git add frontend/src/components/dashboard/recent-sessions.tsx frontend/src/components/dashboard/recent-sessions.module.css frontend/src/lib/format-date.ts
git commit -m "feat: add RecentSessions component with session history list

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

### Task 12: Create Animated Stat Card Component

**Files:**
- Create: `frontend/src/components/dashboard/stat-card.tsx`
- Create: `frontend/src/components/dashboard/stat-card.module.css`

**Step 1: Create stat card with animated number**

```tsx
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
```

**Step 2: Create stat card styles**

```css
.card {
  border-radius: var(--pp-radius);
  border: 1px solid var(--pp-border);
  background: var(--pp-surface);
  padding: 14px;
  transition: border-color 150ms ease, box-shadow 150ms ease;
}

.card:hover {
  border-color: rgba(116, 192, 68, 0.20);
  box-shadow: 0 8px 20px rgba(13, 13, 13, 0.06);
}

.dark .card:hover {
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.25);
}

.highlight {
  border-color: rgba(116, 192, 68, 0.25);
  background: rgba(116, 192, 68, 0.04);
}

.dark .highlight {
  background: rgba(116, 192, 68, 0.08);
}

.label {
  font-size: 12px;
  font-weight: 700;
  color: var(--pp-text-muted);
}

.value {
  margin-top: 6px;
  font-family: var(--pp-font-display), ui-serif, Georgia, serif;
  font-size: 26px;
  font-weight: 700;
  letter-spacing: -0.03em;
}

.suffix {
  font-size: 14px;
  font-weight: 500;
  color: var(--pp-text-muted);
  margin-left: 4px;
}
```

**Step 3: Verify build**

Run: `cd frontend && npm run build`
Expected: Build succeeds

**Step 4: Commit**

```bash
git add frontend/src/components/dashboard/stat-card.tsx frontend/src/components/dashboard/stat-card.module.css
git commit -m "feat: add StatCard component with animated number ticker

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

### Task 13: Update Dashboard Page with New Components

**Files:**
- Modify: `frontend/src/app/app/page.tsx`
- Modify: `frontend/src/app/app/dashboard.module.css`

**Step 1: Fetch user profile and recent sessions data**

Add to imports:
```tsx
import { HeroWelcome } from "@/components/dashboard/hero-welcome";
import { RecentSessions, type RecentSession } from "@/components/dashboard/recent-sessions";
import { StatCard } from "@/components/dashboard/stat-card";
import { Card3D, Card3DContent, Card3DTitle, Card3DDescription } from "@/components/ui/card-3d";
import { CardSpotlight } from "@/components/ui/card-spotlight";
```

Add data fetching after the insights query:
```tsx
// Fetch user profile for name
const { data: profile } = await supabase
  .from("profiles")
  .select("full_name")
  .eq("id", user.id)
  .single();

// Fetch recent sessions
const { data: recentSessionsData } = await supabase
  .from("practice_sessions")
  .select("id, created_at, duration_seconds, word_count, subject, mode")
  .eq("user_id", user.id)
  .order("created_at", { ascending: false })
  .limit(5);

const recentSessions: RecentSession[] = recentSessionsData || [];

// Calculate streak (simplified: consecutive days with sessions)
const streakDays = calculateStreak(recentSessions);
```

Add streak calculation function:
```tsx
function calculateStreak(sessions: RecentSession[]): number {
  if (sessions.length === 0) return 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let streak = 0;
  let checkDate = new Date(today);

  const sessionDates = new Set(
    sessions.map((s) => {
      const d = new Date(s.created_at);
      d.setHours(0, 0, 0, 0);
      return d.getTime();
    })
  );

  // Check if practiced today or yesterday to start streak
  if (!sessionDates.has(today.getTime())) {
    checkDate.setDate(checkDate.getDate() - 1);
    if (!sessionDates.has(checkDate.getTime())) {
      return 0;
    }
  }

  // Count consecutive days
  while (sessionDates.has(checkDate.getTime())) {
    streak++;
    checkDate.setDate(checkDate.getDate() - 1);
  }

  return streak;
}
```

**Step 2: Update the JSX structure**

Replace the current return with:
```tsx
return (
  <div>
    <HeroWelcome
      userName={profile?.full_name || null}
      streakDays={streakDays}
      totalSessions={insights.total_sessions}
    />

    <div className={styles.grid}>
      {/* Actions Section */}
      <div className={styles.actionsSection}>
        <div className={styles.sectionTitle}>Start</div>
        <div className={styles.buttonGrid}>
          <Card3D containerClassName={styles.cardContainer}>
            <Link href="/app/self-practice" className={`${styles.tile} ${styles.primaryTile}`}>
              <Card3DContent>
                <Card3DTitle>Self Practice</Card3DTitle>
                <Card3DDescription>
                  Start a solo session with real-time feedback.
                </Card3DDescription>
              </Card3DContent>
            </Link>
          </Card3D>

          <CardSpotlight className={styles.tile}>
            <Link href="/app/drills" className={styles.tileLink}>
              <div className={styles.tileTitle}>Drills</div>
              <div className={styles.tileDesc}>Quick guided warmups.</div>
            </Link>
          </CardSpotlight>

          <CardSpotlight className={styles.tile}>
            <Link href="/app/profile" className={styles.tileLink}>
              <div className={styles.tileTitle}>Profile</div>
              <div className={styles.tileDesc}>Your info + coach notes.</div>
            </Link>
          </CardSpotlight>
        </div>
      </div>

      {/* Insights Section */}
      <div className={styles.insightsSection}>
        <div className={styles.sectionTitle}>Insights</div>
        <div className={styles.statsGrid}>
          <StatCard
            label="Total Sessions"
            value={insights.total_sessions}
            highlight={insights.total_sessions > 0}
          />
          <StatCard
            label="Practice Time"
            value={formatDuration(insights.total_seconds)}
            animate={false}
          />
          <StatCard
            label="Avg WPM"
            value={averageWpm ?? "—"}
            animate={typeof averageWpm === "number"}
          />
        </div>

        {insightsError ? (
          <div className={styles.empty}>
            <div style={{ fontWeight: 750 }}>
              Insights aren't available yet.
            </div>
            <div style={{ marginTop: 6 }}>
              Run the Supabase migrations, then refresh.
            </div>
          </div>
        ) : !hasSessions ? (
          <div className={styles.empty}>
            <div style={{ fontWeight: 750 }}>
              No sessions yet—your first one can be short.
            </div>
            <ButtonLink href="/app/self-practice" size="lg" className={styles.emptyCta}>
              Start Self Practice
            </ButtonLink>
          </div>
        ) : (
          <RecentSessions sessions={recentSessions} />
        )}
      </div>
    </div>
  </div>
);
```

**Step 3: Update dashboard styles**

Replace dashboard.module.css content:
```css
.grid {
  margin-top: 8px;
  display: grid;
  grid-template-columns: 1.2fr 0.8fr;
  gap: 18px;
  align-items: start;
}

@media (max-width: 900px) {
  .grid {
    grid-template-columns: 1fr;
  }
}

.sectionTitle {
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--pp-text-muted);
  opacity: 0.7;
  margin-bottom: 12px;
}

.actionsSection,
.insightsSection {
  padding: 18px;
  border-radius: var(--pp-radius);
  border: 1px solid var(--pp-border);
  background: var(--pp-bg);
}

.buttonGrid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

@media (max-width: 560px) {
  .buttonGrid {
    grid-template-columns: 1fr;
  }
}

.cardContainer {
  grid-column: span 2;
}

@media (max-width: 560px) {
  .cardContainer {
    grid-column: span 1;
  }
}

.tile {
  display: block;
  text-decoration: none;
  border-radius: var(--pp-radius);
}

.tileLink {
  display: block;
  text-decoration: none;
  color: inherit;
}

.primaryTile {
  border-color: rgba(116, 192, 68, 0.25);
  background: rgba(116, 192, 68, 0.06);
}

.dark .primaryTile {
  background: rgba(116, 192, 68, 0.10);
}

.tileTitle {
  font-weight: 800;
  letter-spacing: -0.01em;
}

.tileDesc {
  margin-top: 6px;
  color: var(--pp-text-muted);
  font-size: 13px;
}

.statsGrid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

@media (max-width: 560px) {
  .statsGrid {
    grid-template-columns: 1fr 1fr;
  }
}

.empty {
  margin-top: 14px;
  border-radius: var(--pp-radius);
  border: 1px dashed var(--pp-border);
  padding: 16px;
  color: var(--pp-text-muted);
  font-size: 14px;
}

.emptyCta {
  margin-top: 12px;
}
```

**Step 4: Test the dashboard**

Run: `cd frontend && npm run dev`
Navigate to `/app` dashboard
Expected:
- Hero section with greeting and name
- 3D tilt on Self Practice card
- Spotlight effect on Drills/Profile cards
- Animated stat numbers
- Recent sessions list (if sessions exist)
- Theme toggle works

**Step 5: Commit**

```bash
git add frontend/src/app/app/page.tsx frontend/src/app/app/dashboard.module.css
git commit -m "feat: integrate enhanced dashboard with hero, 3D cards, animated stats

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Phase 4: Polish

### Task 14: Add Page Transitions

**Files:**
- Create: `frontend/src/app/app/template.tsx`

**Step 1: Create page transition template**

```tsx
"use client";

import { motion } from "framer-motion";
import { type ReactNode } from "react";

export default function Template({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ease: "easeOut", duration: 0.3 }}
    >
      {children}
    </motion.div>
  );
}
```

**Step 2: Test page transitions**

Run: `cd frontend && npm run dev`
Navigate between pages in `/app/*`
Expected: Subtle fade-in animation on page load

**Step 3: Commit**

```bash
git add frontend/src/app/app/template.tsx
git commit -m "feat: add subtle page transition animation

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

### Task 15: Final Testing and Cleanup

**Step 1: Run full build**

Run: `cd frontend && npm run build`
Expected: Build succeeds without errors

**Step 2: Run linter**

Run: `cd frontend && npm run lint`
Expected: No lint errors (or fix any that appear)

**Step 3: Test both themes**

Run: `cd frontend && npm run dev`
- Test light mode: all components visible and styled correctly
- Test dark mode: toggle works, colors adapt properly

**Step 4: Test responsive breakpoints**

- Desktop (>900px): 2-column layout
- Tablet (560-900px): Single column, 2-column button grid
- Mobile (<560px): Single column, single-column button grid

**Step 5: Final commit**

```bash
git add -A
git commit -m "chore: final cleanup and verification

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Summary

| Task | Description | Files Changed |
|------|-------------|---------------|
| 0 | Install next-themes | package.json |
| 1 | Dark theme CSS variables | globals.css |
| 2 | ThemeProvider component | theme-provider.tsx |
| 3 | ThemeToggle button | theme-toggle.tsx, globals.css |
| 4 | Integrate ThemeProvider | layout.tsx |
| 5 | Add toggle to header | app/layout.tsx |
| 6 | NumberTicker component | number-ticker.tsx |
| 7 | Card3D component | card-3d.tsx, globals.css |
| 8 | ShimmerButton component | shimmer-button.tsx, globals.css |
| 9 | CardSpotlight component | card-spotlight.tsx, globals.css |
| 10 | HeroWelcome component | hero-welcome.tsx, hero-welcome.module.css |
| 11 | RecentSessions component | recent-sessions.tsx, recent-sessions.module.css, format-date.ts |
| 12 | StatCard component | stat-card.tsx, stat-card.module.css |
| 13 | Update dashboard page | page.tsx, dashboard.module.css |
| 14 | Page transitions | template.tsx |
| 15 | Final testing | verification only |

**Components NOT included (deemed too complex for current scope):**
- Bento Grid layout (would require full redesign)
- Timeline component (overkill for 5 recent sessions)
- Sparkles/Confetti celebrations (future enhancement)
- Aurora/Particle backgrounds (performance concern)
- Expandable cards (unnecessary complexity)

**Design preservation:**
- Keeps Inter + Satoshi fonts
- Keeps green (#74c044) accent color
- Keeps existing border radius (16px/12px)
- Keeps existing shadow styles
- Extends CSS variables for dark mode rather than replacing
