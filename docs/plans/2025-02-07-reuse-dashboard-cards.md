# Reuse Dashboard Action Cards Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Reuse the dashboard's `ActionCards` component pattern (same styling, RippleLink, hover effects) across all practice selection pages, just resized for each context.

**Architecture:** 
- Create a generic `SelectableCard` component using the same pattern as dashboard's `actionCard` 
- Support optional badge (light style)
- Support horizontal (list) and grid layouts
- No icons, consistent border + hover overlay styling

**Tech Stack:** Next.js, TypeScript, CSS Modules, RippleLink

---

## Reference: Dashboard Card Style

From `action-cards.tsx` + `dashboard.module.css`:
- Border: `1px solid var(--pp-border)`
- Hover: `border-color: rgba(21, 89, 21, 0.4)` + `::before` overlay with `var(--pp-primary-light)`
- Padding: `20px`
- Title: `16px` font, weight 600
- Description: `13px` font, muted color
- Uses `RippleLink` for click effect

---

## Task 1: Create Reusable SelectableCard Component

**Files:**
- Create: `frontend/src/components/ui/selectable-card.tsx`
- Create: `frontend/src/components/ui/selectable-card.module.css`

**Step 1: Create component**

```typescript
"use client";

import { ReactNode } from "react";
import { RippleLink } from "./ripple-link";
import styles from "./selectable-card.module.css";

export interface SelectableCardProps {
  href: string;
  title: string;
  description: string;
  badge?: string;
  disabled?: boolean;
  children?: ReactNode;
}

export function SelectableCard({
  href,
  title,
  description,
  badge,
  disabled = false,
  children,
}: SelectableCardProps) {
  if (disabled) {
    return (
      <div className={`${styles.card} ${styles.disabled}`} aria-disabled="true">
        <div className={styles.content}>
          <h3 className={styles.title}>{title}</h3>
          <p className={styles.description}>{description}</p>
          {badge && <span className={styles.badge}>{badge}</span>}
          {children}
        </div>
      </div>
    );
  }

  return (
    <RippleLink
      href={href}
      rippleColor="rgba(116,192,68,0.3)"
      className={styles.card}
    >
      <div className={styles.content}>
        <h3 className={styles.title}>{title}</h3>
        <p className={styles.description}>{description}</p>
        {badge && <span className={styles.badge}>{badge}</span>}
        {children}
      </div>
    </RippleLink>
  );
}
```

**Step 2: Create CSS module (same pattern as dashboard)**

```css
.card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 20px;
  border: 1px solid var(--pp-border);
  border-radius: var(--pp-radius);
  background: var(--pp-surface);
  text-decoration: none;
  color: inherit;
  position: relative;
  overflow: hidden;
  transition: border-color 150ms ease, transform 120ms ease;
  width: 100%;
}

.card::before {
  content: "";
  position: absolute;
  inset: 0;
  background: var(--pp-primary-light);
  opacity: 0;
  transition: opacity 150ms ease;
}

.card:hover {
  border-color: rgba(21, 89, 21, 0.4);
}

.card:hover::before {
  opacity: 1;
}

.card.disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.card.disabled:hover {
  border-color: var(--pp-border);
}

.card.disabled:hover::before {
  opacity: 0;
}

.content {
  position: relative;
  z-index: 1;
  min-width: 0;
  flex: 1;
}

.title {
  font-family: var(--pp-font-display), ui-sans-serif, system-ui, sans-serif;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--pp-text);
  margin: 0 0 4px 0;
}

.description {
  font-size: 13px;
  color: var(--pp-text-muted);
  margin: 0;
  line-height: 1.4;
}

.badge {
  display: inline-flex;
  align-items: center;
  margin-top: 8px;
  padding: 3px 10px;
  border-radius: 999px;
  border: 1px solid var(--pp-border);
  background: var(--pp-bg-subtle);
  font-size: 12px;
  font-weight: 500;
  color: var(--pp-text-muted);
}
```

**Step 3: Verify build**

Run: `cd frontend && npx tsc --noEmit --skipLibCheck 2>&1 | grep -i "selectable" | head -5`
Expected: No errors

**Step 4: Commit**

```bash
git add frontend/src/components/ui/selectable-card.tsx frontend/src/components/ui/selectable-card.module.css
git commit -m "feat: add SelectableCard component matching dashboard style"
```

---

## Task 2: Update Custom Practice Page

**Files:**
- Modify: `frontend/src/app/app/custom-practice/page.tsx`
- Modify: `frontend/src/app/app/custom-practice/custom-practice.module.css`

**Step 1: Replace page content**

```typescript
"use client";

import { useEffect } from "react";
import { clearStaleSessionData } from "@/lib/storage/draftStorage";
import { resetSessionRecorder } from "@/lib/services/SessionRecorder";
import { resetSpeechService } from "@/lib/services/SpeechService";
import { SelectableCard } from "@/components/ui/selectable-card";
import styles from "./custom-practice.module.css";

const PRACTICE_CATEGORIES = [
  {
    id: "jobInterviewPrep",
    title: "Job Interview",
    description: "Practice answering common interview questions and nail your next opportunity",
    href: "/app/custom-practice/setup?mode=jobInterviewPrep",
  },
  {
    id: "highschool",
    title: "High School Competitions",
    description: "Prepare for competitive events like DECA roleplay scenarios",
    href: "/app/custom-practice/setup?mode=deca",
  },
  {
    id: "other",
    title: "Other",
    description: "Input what you are presenting for and AI will give you general feedback",
    href: "/app/custom-practice/setup?mode=other",
  },
];

export default function SelfPracticePage() {
  useEffect(() => {
    clearStaleSessionData();
    resetSessionRecorder();
    resetSpeechService();
  }, []);

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1 className={styles.title}>What are you practicing for?</h1>
        <p className={styles.subtitle}>
          Choose a practice type to get started with personalized coaching
        </p>
      </header>

      <div className={styles.grid}>
        {PRACTICE_CATEGORIES.map((category) => (
          <SelectableCard
            key={category.id}
            href={category.href}
            title={category.title}
            description={category.description}
          />
        ))}
      </div>
    </div>
  );
}
```

**Step 2: Simplify CSS module**

```css
.container {
  min-height: calc(100vh - 200px);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 48px 20px;
}

.header {
  text-align: center;
  margin-bottom: 32px;
}

.title {
  margin: 0;
  font-family: var(--pp-font-display), ui-sans-serif, system-ui, sans-serif;
  font-weight: 900;
  letter-spacing: -0.04em;
  line-height: 1.1;
  font-size: 36px;
  color: var(--pp-text);
}

.subtitle {
  margin: 12px 0 0 0;
  color: var(--pp-text-muted);
  font-size: 15px;
  max-width: 42ch;
}

.grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  max-width: 600px;
}

@media (max-width: 600px) {
  .container {
    padding: 24px 16px;
  }

  .title {
    font-size: 28px;
  }
}
```

**Step 3: Commit**

```bash
git add frontend/src/app/app/custom-practice/
git commit -m "refactor: custom-practice uses SelectableCard component"
```

---

## Task 3: Update Drills Page

**Files:**
- Modify: `frontend/src/app/app/drills/page.tsx`
- Modify: `frontend/src/app/app/drills/drills.module.css`

**Step 1: Replace page content**

```typescript
"use client";

import { SelectableCard } from "@/components/ui/selectable-card";
import styles from "./drills.module.css";

const drillOptions = [
  {
    id: "deca",
    title: "DECA Drills",
    description: "Practice with official DECA roleplay scenarios across all career clusters.",
    badge: "170 scenarios",
    href: "/app/drills/deca",
    disabled: false,
  },
  {
    id: "job-interview",
    title: "Job Interview Practice",
    description: "Prepare for behavioral and situational interview questions.",
    badge: "96 scenarios",
    href: "/app/drills/job-interview",
    disabled: false,
  },
  {
    id: "ai-generated",
    title: "AI Generated Scenarios",
    description: "Custom scenarios tailored to your specific needs and goals.",
    badge: "Coming soon",
    href: "#",
    disabled: true,
  },
];

export default function DrillsPage() {
  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1 className={styles.title}>Choose Your Practice</h1>
        <p className={styles.subtitle}>
          Select a drill type to sharpen your presentation and interview skills.
        </p>
      </header>

      <div className={styles.grid}>
        {drillOptions.map((option) => (
          <SelectableCard
            key={option.id}
            href={option.href}
            title={option.title}
            description={option.description}
            badge={option.badge}
            disabled={option.disabled}
          />
        ))}
      </div>
    </div>
  );
}
```

**Step 2: Simplify CSS module**

```css
.container {
  min-height: calc(100vh - 200px);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 48px 20px;
  max-width: 720px;
  margin: 0 auto;
}

.header {
  text-align: left;
  margin-bottom: 32px;
  align-self: flex-start;
  width: 100%;
}

.title {
  margin: 0;
  font-family: var(--pp-font-display), ui-sans-serif, system-ui, sans-serif;
  font-weight: 900;
  letter-spacing: -0.04em;
  line-height: 1.1;
  font-size: 36px;
  color: var(--pp-text);
}

.subtitle {
  margin: 12px 0 0 0;
  color: var(--pp-text-muted);
  font-size: 15px;
  max-width: 42ch;
}

.grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
}

@media (max-width: 600px) {
  .container {
    padding: 24px 16px;
  }

  .title {
    font-size: 28px;
  }
}
```

**Step 3: Commit**

```bash
git add frontend/src/app/app/drills/page.tsx frontend/src/app/app/drills/drills.module.css
git commit -m "refactor: drills page uses SelectableCard component"
```

---

## Task 4: Update Job Interview Category Page

**Files:**
- Modify: `frontend/src/app/app/drills/job-interview/page.tsx`
- Modify: `frontend/src/app/app/drills/job-interview/jobInterview.module.css`

**Step 1: Replace page content (2x2 grid, no icons)**

```typescript
"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { INTERVIEW_CATEGORIES } from "@/lib/types/drills";
import { SelectableCard } from "@/components/ui/selectable-card";
import styles from "./jobInterview.module.css";

export default function JobInterviewCategoryPage() {
  return (
    <div className={styles.container}>
      <Link href="/app/drills" className={styles.backLink}>
        <ArrowLeft size={16} />
        Back to Drills
      </Link>

      <header className={styles.header}>
        <h1 className={styles.title}>Select Category</h1>
        <p className={styles.subtitle}>
          Choose an interview category that matches your career goals.
        </p>
      </header>

      <div className={styles.grid}>
        {INTERVIEW_CATEGORIES.map((category) => (
          <SelectableCard
            key={category.id}
            href={`/app/drills/job-interview/${category.id}`}
            title={category.name}
            description={category.description}
            badge="24 scenarios"
          />
        ))}
      </div>
    </div>
  );
}
```

**Step 2: Simplify CSS module (2x2 grid)**

```css
.container {
  min-height: calc(100vh - 200px);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 48px 20px;
  max-width: 800px;
  margin: 0 auto;
}

.backLink {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  color: var(--pp-text-muted);
  margin-bottom: 24px;
  align-self: flex-start;
  transition: color 0.2s ease;
  text-decoration: none;
}

.backLink:hover {
  color: var(--pp-text);
}

.header {
  text-align: center;
  margin-bottom: 32px;
}

.title {
  margin: 0;
  font-family: var(--pp-font-display), ui-sans-serif, system-ui, sans-serif;
  font-weight: 900;
  letter-spacing: -0.04em;
  line-height: 1.1;
  font-size: 36px;
  color: var(--pp-text);
}

.subtitle {
  margin: 12px 0 0 0;
  color: var(--pp-text-muted);
  font-size: 15px;
  max-width: 42ch;
}

.grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  width: 100%;
}

@media (max-width: 600px) {
  .container {
    padding: 24px 16px;
  }

  .title {
    font-size: 28px;
  }

  .grid {
    grid-template-columns: 1fr;
  }
}
```

**Step 3: Commit**

```bash
git add frontend/src/app/app/drills/job-interview/
git commit -m "refactor: job-interview categories use SelectableCard, remove icons"
```

---

## Task 5: Final Verification

**Step 1: Build check**

Run: `cd frontend && npm run build 2>&1 | tail -10`
Expected: Build succeeds

**Step 2: Lint check**

Run: `cd frontend && npm run lint 2>&1 | head -20`
Expected: No errors

**Step 3: Visual check (if running dev)**

Pages to verify:
- `/app/custom-practice` - single column, dashboard-style cards
- `/app/drills` - single column, dashboard-style cards with light badges
- `/app/drills/job-interview` - 2x2 grid, no icons, light badges

**Step 4: Final commit**

```bash
git status
git add -A
git commit -m "refactor: unify all practice cards using dashboard ActionCards pattern"
```

---

## Summary

All pages now use the same card component pattern as the dashboard:
- Same border style (`1px solid var(--pp-border)`)
- Same hover effect (border darkens + subtle green overlay)
- Same RippleLink click effect
- Badges restyled to light/subtle (border + muted text)
- No icons on any cards
- Just different layouts (single column vs 2x2 grid)
