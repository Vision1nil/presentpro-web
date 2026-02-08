# Unify Card Components Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Unify all practice selection cards across the app to use a consistent design based on the dashboard action cards (clean border, subtle hover, no icons, optional light badge).

**Architecture:** Create a reusable `PracticeCard` component that supports both horizontal (list) and vertical (grid) layouts. Update all card pages (custom-practice, drills, job-interview categories) to use this component with consistent styling - bordered cards with hover effects, no background highlight, optional badges with light styling instead of green fill.

**Tech Stack:** Next.js, TypeScript, CSS Modules, Framer Motion for animations

---

## Design Reference

### Target Card Style (from Dashboard)
- Clean white background (`var(--pp-surface)`)
- Subtle border (`1px solid var(--pp-border)`)
- Hover: border darkens to `rgba(21, 89, 21, 0.4)`
- Hover: subtle green overlay (`::before` pseudo-element with `var(--pp-primary-light)`)
- No icons
- Title + Description layout
- Arrow indicator on right

### Badge Styling (Light Variant)
- Remove green background fill
- Light border: `1px solid var(--pp-border)`
- Text color: `var(--pp-text-muted)`
- Background: transparent or very subtle `var(--pp-bg-subtle)`

---

## Task 1: Create Reusable PracticeCard Component

**Files:**
- Create: `frontend/src/components/ui/practice-card.tsx`
- Create: `frontend/src/components/ui/practice-card.module.css`

**Step 1: Create the PracticeCard component with TypeScript interface**

```typescript
"use client";

import { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import styles from "./practice-card.module.css";

export interface PracticeCardProps {
  href: string;
  title: string;
  description: string;
  badge?: string;
  disabled?: boolean;
  layout?: "horizontal" | "vertical";
  children?: ReactNode;
}

export function PracticeCard({
  href,
  title,
  description,
  badge,
  disabled = false,
  layout = "horizontal",
  children,
}: PracticeCardProps) {
  const cardContent = (
    <>
      <div className={styles.content}>
        <h3 className={styles.title}>{title}</h3>
        <p className={styles.description}>{description}</p>
        {badge && <span className={styles.badge}>{badge}</span>}
        {children}
      </div>
      <ChevronRight size={20} className={styles.arrow} />
    </>
  );

  const className = `${styles.card} ${styles[layout]} ${disabled ? styles.disabled : ""}`;

  if (disabled) {
    return (
      <div className={className} aria-disabled="true">
        {cardContent}
      </div>
    );
  }

  return (
    <Link href={href} className={className}>
      {cardContent}
    </Link>
  );
}

// Wrapper for grid layouts with hover background effect
export function PracticeCardWrapper({ children }: { children: ReactNode }) {
  return <div className={styles.wrapper}>{children}</div>;
}
```

**Step 2: Create the CSS module with unified styling**

```css
.wrapper {
  position: relative;
  padding: 8px;
}

.wrapper::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: var(--pp-radius);
  background: rgba(116, 192, 68, 0.08);
  opacity: 0;
  transition: opacity 0.15s ease;
  pointer-events: none;
}

.wrapper:has(.card:hover:not(.disabled))::before {
  opacity: 1;
}

.card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px 24px;
  border: 1px solid var(--pp-border);
  border-radius: var(--pp-radius);
  background: var(--pp-surface);
  text-decoration: none;
  color: inherit;
  position: relative;
  overflow: hidden;
  transition: border-color 0.15s ease;
  cursor: pointer;
}

.card::after {
  content: "";
  position: absolute;
  inset: 0;
  background: var(--pp-primary-light);
  opacity: 0;
  transition: opacity 0.15s ease;
  pointer-events: none;
}

.card:hover {
  border-color: rgba(21, 89, 21, 0.4);
}

.card:hover::after {
  opacity: 1;
}

.card.disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.card.disabled:hover {
  border-color: var(--pp-border);
}

.card.disabled:hover::after {
  opacity: 0;
}

/* Vertical layout for grids */
.vertical {
  flex-direction: column;
  align-items: flex-start;
  padding: 24px;
}

.vertical .arrow {
  position: absolute;
  top: 24px;
  right: 20px;
}

.content {
  position: relative;
  z-index: 1;
  flex: 1;
  min-width: 0;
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
  margin: 0 0 8px 0;
  line-height: 1.4;
}

.badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: 999px;
  border: 1px solid var(--pp-border);
  background: var(--pp-bg-subtle);
  font-size: 12px;
  font-weight: 500;
  color: var(--pp-text-muted);
}

.arrow {
  position: relative;
  z-index: 1;
  flex-shrink: 0;
  color: var(--pp-text-muted);
  transition: transform 0.2s ease, color 0.2s ease;
}

.card:hover .arrow {
  transform: translateX(4px);
  color: var(--pp-text);
}

.card.disabled .arrow {
  color: var(--pp-text-muted);
}

@media (max-width: 600px) {
  .card {
    padding: 16px 20px;
    gap: 12px;
  }

  .vertical {
    padding: 20px;
  }

  .title {
    font-size: 15px;
  }

  .description {
    font-size: 12px;
  }
}
```

**Step 3: Verify the component compiles**

Run: `cd frontend && npx tsc --noEmit --skipLibCheck 2>&1 | head -20`
Expected: No errors related to the new component

**Step 4: Commit**

```bash
git add frontend/src/components/ui/practice-card.tsx frontend/src/components/ui/practice-card.module.css
git commit -m "feat: add reusable PracticeCard component"
```

---

## Task 2: Update Custom Practice Page

**Files:**
- Modify: `frontend/src/app/app/custom-practice/page.tsx`
- Modify: `frontend/src/app/app/custom-practice/custom-practice.module.css`

**Step 1: Replace the card implementation with PracticeCard component**

Replace the entire content of the page with:

```typescript
"use client";

import { useEffect } from "react";
import { clearStaleSessionData } from "@/lib/storage/draftStorage";
import { resetSessionRecorder } from "@/lib/services/SessionRecorder";
import { resetSpeechService } from "@/lib/services/SpeechService";
import { PracticeCard, PracticeCardWrapper } from "@/components/ui/practice-card";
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
  // Clear stale session data when entering landing page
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
          <PracticeCardWrapper key={category.id}>
            <PracticeCard
              href={category.href}
              title={category.title}
              description={category.description}
            />
          </PracticeCardWrapper>
        ))}
      </div>
    </div>
  );
}
```

**Step 2: Simplify the CSS module**

Replace the CSS module content with:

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
  gap: 0;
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

**Step 3: Verify the page renders correctly**

Run: `cd frontend && npm run build 2>&1 | grep -E "(error|warn|Custom)" | head -10`
Expected: No errors related to custom-practice page

**Step 4: Commit**

```bash
git add frontend/src/app/app/custom-practice/
git commit -m "refactor: update custom-practice cards to use unified PracticeCard"
```

---

## Task 3: Update Drills Page (Choose Your Practice)

**Files:**
- Modify: `frontend/src/app/app/drills/page.tsx`
- Modify: `frontend/src/app/app/drills/drills.module.css`

**Step 1: Replace with PracticeCard component**

Replace the entire file content:

```typescript
"use client";

import { PracticeCard, PracticeCardWrapper } from "@/components/ui/practice-card";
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
          <PracticeCardWrapper key={option.id}>
            <PracticeCard
              href={option.href}
              title={option.title}
              description={option.description}
              badge={option.badge}
              disabled={option.disabled}
            />
          </PracticeCardWrapper>
        ))}
      </div>
    </div>
  );
}
```

**Step 2: Simplify the CSS module**

Replace with:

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
  gap: 0;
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

**Step 3: Verify build**

Run: `cd frontend && npm run build 2>&1 | grep -E "error.*drills" | head -5`
Expected: No errors

**Step 4: Commit**

```bash
git add frontend/src/app/app/drills/page.tsx frontend/src/app/app/drills/drills.module.css
git commit -m "refactor: update drills page cards to unified design"
```

---

## Task 4: Update Job Interview Category Page

**Files:**
- Modify: `frontend/src/app/app/drills/job-interview/page.tsx`
- Modify: `frontend/src/app/app/drills/job-interview/jobInterview.module.css`

**Step 1: Replace with PracticeCard component (vertical layout)**

Replace the entire file:

```typescript
"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { INTERVIEW_CATEGORIES } from "@/lib/types/drills";
import { PracticeCard, PracticeCardWrapper } from "@/components/ui/practice-card";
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
          <PracticeCardWrapper key={category.id}>
            <PracticeCard
              href={`/app/drills/job-interview/${category.id}`}
              title={category.name}
              description={category.description}
              badge="24 scenarios"
              layout="vertical"
            />
          </PracticeCardWrapper>
        ))}
      </div>
    </div>
  );
}
```

**Step 2: Simplify the CSS module**

Replace with:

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
  gap: 0;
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

**Step 3: Verify build**

Run: `cd frontend && npm run build 2>&1 | grep -E "error.*job-interview" | head -5`
Expected: No errors

**Step 4: Commit**

```bash
git add frontend/src/app/app/drills/job-interview/
git commit -m "refactor: update job-interview category cards, remove icons"
```

---

## Task 5: Check and Update DECA Page (if similar)

**Files:**
- Check: `frontend/src/app/app/drills/deca/page.tsx`

**Step 1: Check if DECA page has similar card styling**

Run: `head -100 frontend/src/app/app/drills/deca/page.tsx`

If the DECA page has a similar grid layout with cards, apply the same PracticeCard pattern. If it uses a different design (like a list), note it for future work.

**Step 2: If update needed, apply same pattern as job-interview**

Replace cards with PracticeCard component using `layout="vertical"`.

**Step 3: Commit if changed**

```bash
git add frontend/src/app/app/drills/deca/
git commit -m "refactor: update deca category cards to unified design"
```

---

## Task 6: Final Verification

**Step 1: Build the entire frontend to ensure no errors**

Run: `cd frontend && npm run build 2>&1 | tail -20`
Expected: Build completes successfully

**Step 2: Run lint to check for any issues**

Run: `cd frontend && npm run lint 2>&1 | head -30`
Expected: No errors related to our changes

**Step 3: Verify visually (if dev server available)**

Run: `./scripts/dev &`
Navigate to:
- http://localhost:3000/app/custom-practice
- http://localhost:3000/app/drills
- http://localhost:3000/app/drills/job-interview

Verify:
- [ ] Cards have consistent border style
- [ ] No icons on job interview categories
- [ ] Badges are light/subtle (not green filled)
- [ ] Hover effects work consistently
- [ ] Arrows show on hover

**Step 4: Final commit**

```bash
git status
git add -A
git commit -m "refactor: unify all practice cards to consistent dashboard style"
```

---

## Summary of Changes

| Page | Before | After |
|------|--------|-------|
| `/app/custom-practice` | Custom card with hover background wrapper | PracticeCard component, no icons |
| `/app/drills` | Cards with green count badges | PracticeCard with light badges |
| `/app/drills/job-interview` | Cards with icons in green circles | PracticeCard vertical layout, no icons |
| `/app/drills/deca` | (check) | (update if needed) |

All cards now use:
- 1px border with subtle hover darkening
- No background color fills
- Light/subtle badge styling (optional)
- Consistent arrow hover animation
- No icons on category cards
