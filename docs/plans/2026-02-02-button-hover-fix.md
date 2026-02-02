# Button Hover State Fix Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix the hover/active state detection on buttons and cards throughout the app so hover feedback appears when users enter the visible button area, not the invisible padding area.

**Architecture:** The current pattern uses wrapper elements with padding for the animated hover background, but attaches mouse events to the wrapper instead of the visible card. The fix moves hover detection to the actual visible card element while keeping the animated background in the wrapper.

**Tech Stack:** Next.js 14, TypeScript, CSS Modules, Framer Motion

---

### Task 1: Fix Drills Page Card Hover Detection

**Files:**
- Modify: `frontend/src/app/app/drills/page.tsx`
- Modify: `frontend/src/app/app/drills/drills.module.css`

**Step 1: Add CSS fallback for instant hover**

```css
.hoverBackground {
  opacity: 0;
  transition: opacity 0.15s ease;
}

.cardWrapper:has(.card:hover:not(.cardDisabled)) .hoverBackground {
  opacity: 1;
}
```

**Step 2: Move mouse events from wrapper to card**

```tsx
<div key={option.id} className={styles.cardWrapper}>
  {/* AnimatePresence stays same */}
  <motion.div
    onMouseEnter={() => {
      if (!option.disabled) {
        setHoveredIndex(index);
        router.prefetch(option.href);
      }
    }}
    onMouseLeave={() => setHoveredIndex(null)}
    /* rest of props */
  >
```

**Step 3: Commit**

```bash
git add frontend/src/app/app/drills/page.tsx frontend/src/app/app/drills/drills.module.css
git commit -m "fix(drills): move hover detection to visible card element"
```

---

### Task 2: Fix DECA Page Hover Detection

**Files:**
- Modify: `frontend/src/app/app/drills/deca/page.tsx`
- Modify: `frontend/src/app/app/drills/deca/deca.module.css`

**Step 1: Update CSS**

```css
.hoverBackground {
  opacity: 0;
  transition: opacity 0.15s ease;
}

.clusterCardWrapper:has(.clusterCard:hover) .hoverBackground,
.eventCardWrapper:has(.eventCard:hover) .hoverBackground {
  opacity: 1;
}
```

**Step 2: Move events from wrappers to cards (both cluster and event cards)**

**Step 3: Commit**

```bash
git add frontend/src/app/app/drills/deca/page.tsx frontend/src/app/app/drills/deca/deca.module.css
git commit -m "fix(deca): move hover detection to visible card elements"
```

---

### Task 3: Fix Job Interview Category Page

**Files:**
- Modify: `frontend/src/app/app/drills/job-interview/page.tsx`
- Modify: `frontend/src/app/app/drills/job-interview/jobInterview.module.css`

**Step 1: Update CSS**

```css
.categoryCardWrapper:has(.categoryCard:hover) .hoverBackground {
  opacity: 1;
}
```

**Step 2: Move events to category cards**

**Step 3: Commit**

```bash
git add frontend/src/app/app/drills/job-interview/page.tsx frontend/src/app/app/drills/job-interview/jobInterview.module.css
git commit -m "fix(job-interview): move hover detection to visible card elements"
```

---

### Task 4: Fix Self-Practice Page

**Files:**
- Modify: `frontend/src/app/app/self-practice/page.tsx`
- Modify: `frontend/src/app/app/self-practice/self-practice.module.css`

**Step 1: Update CSS**

```css
.cardWrapper:has(.card:hover) .hoverBackground {
  opacity: 1;
}
```

**Step 2: Move events to Link component**

**Step 3: Commit**

```bash
git add frontend/src/app/app/self-practice/page.tsx frontend/src/app/app/self-practice/self-practice.module.css
git commit -m "fix(self-practice): move hover detection to visible card elements"
```

---

### Task 5: Fix Setup Page Option Cards

**Files:**
- Modify: `frontend/src/app/app/self-practice/setup/page.tsx`
- Modify: `frontend/src/app/app/self-practice/setup/setup.module.css`

**Step 1: Update CSS**

```css
.optionWrapper:has(.optionCard:hover:not(.selected)) .optionHoverBackground {
  opacity: 1;
}
```

**Step 2: Move events to option buttons (mode, DECA cluster, interview cluster options)**

**Step 3: Commit**

```bash
git add frontend/src/app/app/self-practice/setup/page.tsx frontend/src/app/app/self-practice/setup/setup.module.css
git commit -m "fix(setup): move hover detection to visible option buttons"
```

---

### Task 6: Fix card-hover-effect.tsx Component

**Files:**
- Modify: `frontend/src/components/ui/card-hover-effect.tsx`

**Step 1: Update HoverCard to accept mouse events**

```tsx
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
      className={cn(/* existing classes */)}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onClick={onClick}
    >
      {/* content */}
    </div>
  );
}
```

**Step 2: Move events from wrapper to HoverCard**

**Step 3: Commit**

```bash
git add frontend/src/components/ui/card-hover-effect.tsx
git commit -m "fix(card-hover-effect): move hover detection to visible card element"
```

---

### Task 7: Final Testing

Test hover behavior on all affected pages:
- `/app/drills`
- `/app/drills/deca`
- `/app/drills/deca/[eventCode]`
- `/app/drills/job-interview`
- `/app/drills/job-interview/[category]`
- `/app/self-practice`
- `/app/self-practice/setup`

Verify:
1. Hover state appears immediately when entering visible card
2. Keyboard navigation still works
3. Touch interactions work on mobile
