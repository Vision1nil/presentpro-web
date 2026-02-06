# UI Refactor: Desktop-First Layout & Visual Cleanup

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Refactor the logged-in app from a narrow, center-focused mobile-app feel to a wider, Vercel-style desktop web app with clean, minimal components.

**Architecture:** Keep top nav, widen the container from 1100px to 1280px, remove per-page max-width caps, tighten border-radius from 16px to 8px, replace Card3D/CardSpotlight with simple bordered divs, standardize all icons on Lucide, reduce font-weight heaviness. Work in phases: shell first, then page-by-page.

**Tech Stack:** Next.js 14, CSS Modules, Tailwind, Lucide React, Framer Motion (kept for subtle transitions only)

---

## Phase 1: Shell & Design Tokens

### Task 1: Update Global CSS Variables

**Files:**
- Modify: `frontend/src/app/globals.css`

**Step 1: Update design tokens**

In `globals.css`, update these CSS variables in `:root`:

```css
/* Change these values */
--pp-radius: 8px;       /* was 16px */
--pp-radius-sm: 6px;    /* was 12px */
--pp-container: 1280px;  /* was 1100px */
```

Also update in `.dark` block if `--pp-radius` is referenced there (it isn't currently, but verify).

**Step 2: Remove Card3D and CardSpotlight global CSS**

Delete these class blocks from `globals.css`:
- `.pp-card-3d-container` (line ~267)
- `.pp-card-3d` (line ~271)
- `.pp-card-3d-content` (line ~280)
- `.pp-card-3d-title` (line ~286)
- `.pp-card-3d-desc` (line ~293)
- `.pp-shimmer-btn` and all `.pp-shimmer-btn-*` classes (lines ~299-351)
- `.pp-card-spotlight` (line ~353)
- `.pp-card-spotlight-gradient` (line ~362)
- `.pp-card-spotlight-content` (line ~369)
- `@keyframes pp-shimmer` (lines ~338-345)

**Step 3: Verify the app still loads**

Run: `cd frontend && npm run dev`
Check: localhost:3000/app loads without CSS errors in console.

**Step 4: Commit**

```bash
git add frontend/src/app/globals.css
git commit -m "refactor: update design tokens - wider container, tighter radius, remove vibe-coded card CSS"
```

---

### Task 2: Update App Shell Layout

**Files:**
- Modify: `frontend/src/app/app/app.module.css`
- Modify: `frontend/src/app/app/layout.tsx`

**Step 1: Tighten the top nav**

In `app.module.css`, change:

```css
.topInner {
  height: 52px;   /* was 64px */
  /* rest stays the same */
}

.navLink {
  padding: 6px 10px;    /* was 10px 12px */
  border-radius: 6px;   /* was 12px */
  font-weight: 500;     /* was 650 */
  font-size: 13px;      /* was 14px */
}

.signOutBtn {
  border-radius: 6px;   /* was 14px */
  padding: 6px 12px;    /* was 10px 14px */
  font-weight: 600;     /* was 700 */
  font-size: 13px;      /* was 14px */
}

.main {
  padding: 24px 0 40px 0;  /* was 26px 0 60px 0 */
}
```

**Step 2: Update mobile menu border-radius**

In `app.module.css`:

```css
.mobileButton {
  /* ... */
  border-radius: 6px;  /* was 999px */
}

.mobilePanel {
  /* ... */
  border-radius: 8px;  /* was 18px */
}

.mobileLinks .navLink {
  border-radius: 6px;  /* was 14px */
}
```

**Step 3: No changes needed to layout.tsx** - the structure is fine, just the CSS needed updating.

**Step 4: Verify nav looks tighter and cleaner**

Run the dev server, check that the top nav is shorter and links are more compact.

**Step 5: Commit**

```bash
git add frontend/src/app/app/app.module.css
git commit -m "refactor: tighten app shell - shorter nav bar, smaller radius, lighter font weights"
```

---

### Task 3: Delete Card3D and CardSpotlight Components

**Files:**
- Delete: `frontend/src/components/ui/card-3d.tsx`
- Delete: `frontend/src/components/ui/card-spotlight.tsx`

**Step 1: Delete both files**

Remove `frontend/src/components/ui/card-3d.tsx` and `frontend/src/components/ui/card-spotlight.tsx`.

**Step 2: Verify no other imports exist**

Search for `card-3d` and `card-spotlight` imports across the codebase. The only consumers should be `frontend/src/app/app/page.tsx` (dashboard) which we'll update in Task 5.

**Step 3: Commit**

```bash
git add -u frontend/src/components/ui/card-3d.tsx frontend/src/components/ui/card-spotlight.tsx
git commit -m "refactor: remove Card3D and CardSpotlight vibe-coded components"
```

---

## Phase 2: Dashboard Page

### Task 4: Update Hero Welcome Component

**Files:**
- Modify: `frontend/src/components/dashboard/hero-welcome.module.css`

**Step 1: Reduce font weight heaviness**

```css
.greetingText {
  font-size: 28px;     /* was 32px */
  font-weight: 400;    /* was 500 */
}

.userName {
  font-size: 28px;     /* was 32px */
  font-weight: 700;    /* was 800 */
}

.streak {
  border-radius: 6px;  /* was 999px */
}

.streakNumber {
  font-size: 16px;     /* was 20px */
  font-weight: 700;    /* was 800 */
}
```

**Step 2: Update mobile breakpoint accordingly**

```css
@media (max-width: 560px) {
  .greetingText,
  .userName {
    font-size: 22px;   /* was 26px */
  }
}
```

**Step 3: Commit**

```bash
git add frontend/src/components/dashboard/hero-welcome.module.css
git commit -m "refactor: clean up hero welcome - lighter weights, tighter sizing"
```

---

### Task 5: Refactor Dashboard Page - Replace Vibe-Coded Cards

**Files:**
- Modify: `frontend/src/app/app/page.tsx`
- Modify: `frontend/src/app/app/dashboard.module.css`

**Step 1: Update dashboard.module.css for wider, cleaner layout**

Replace the entire `dashboard.module.css` with:

```css
.grid {
  margin-top: 8px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  align-items: start;
}

@media (max-width: 900px) {
  .grid {
    grid-template-columns: 1fr;
  }
}

.sectionTitle {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--pp-text-muted);
  margin-bottom: 12px;
}

.actionsSection,
.insightsSection {
  padding: 16px;
  border-radius: var(--pp-radius);
  border: 1px solid var(--pp-border);
  background: var(--pp-surface);
}

.buttonGrid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

@media (max-width: 560px) {
  .buttonGrid {
    grid-template-columns: 1fr;
  }
}

.tile {
  display: block;
  padding: 14px;
  border-radius: var(--pp-radius);
  border: 1px solid var(--pp-border);
  background: var(--pp-bg);
  text-decoration: none;
  color: inherit;
  transition: border-color 0.15s ease;
}

.tile:hover {
  border-color: var(--pp-text-muted);
}

.primaryTile {
  grid-column: span 2;
  border-color: rgba(116, 192, 68, 0.25);
}

.primaryTile:hover {
  border-color: var(--pp-accent);
}

@media (max-width: 560px) {
  .primaryTile {
    grid-column: span 1;
  }
}

.tileTitle {
  font-weight: 600;
  font-size: 14px;
  letter-spacing: -0.01em;
}

.tileDesc {
  margin-top: 4px;
  color: var(--pp-text-muted);
  font-size: 13px;
}

.statsGrid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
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

**Step 2: Replace Card3D/CardSpotlight in page.tsx**

Replace the imports and JSX in `frontend/src/app/app/page.tsx`. Remove these imports:

```typescript
import { Card3D, Card3DContent, Card3DTitle, Card3DDescription } from "@/components/ui/card-3d";
import { CardSpotlight } from "@/components/ui/card-spotlight";
```

Replace the actions section JSX (lines ~184-216) with plain `<Link>` elements using the `.tile` class:

```tsx
<div className={styles.buttonGrid}>
  <Link href="/app/self-practice" className={`${styles.tile} ${styles.primaryTile}`}>
    <div className={styles.tileTitle}>Self Practice</div>
    <div className={styles.tileDesc}>Start a solo session with real-time feedback.</div>
  </Link>

  <Link href="/app/drills" className={styles.tile}>
    <div className={styles.tileTitle}>Drills</div>
    <div className={styles.tileDesc}>Quick guided warmups.</div>
  </Link>

  <Link href="/app/profile" className={styles.tile}>
    <div className={styles.tileTitle}>Profile</div>
    <div className={styles.tileDesc}>Your info + coach notes.</div>
  </Link>

  <Link href="/app/improvements" className={styles.tile}>
    <div className={styles.tileTitle}>Improvements</div>
    <div className={styles.tileDesc}>AI-powered insights.</div>
  </Link>
</div>
```

**Step 3: Update StatCard styling**

Modify `frontend/src/components/dashboard/stat-card.module.css` - reduce font weights and radius:

```css
/* Update .card border-radius to use var(--pp-radius) which is now 8px */
/* Update .value font-weight from 800 to 700 */
/* Update .label font-weight from 800 to 600 */
```

**Step 4: Verify dashboard renders with clean cards**

Check localhost:3000/app - cards should be flat bordered rectangles, no 3D tilt or spotlight glow.

**Step 5: Commit**

```bash
git add frontend/src/app/app/page.tsx frontend/src/app/app/dashboard.module.css frontend/src/components/dashboard/stat-card.module.css
git commit -m "refactor: dashboard - replace vibe-coded cards with clean bordered tiles"
```

---

## Phase 3: Drills Page

### Task 6: Clean Up Drills Page

**Files:**
- Modify: `frontend/src/app/app/drills/page.tsx`
- Modify: `frontend/src/app/app/drills/drills.module.css`

**Step 1: Remove centered layout and narrow max-width**

In `drills.module.css`, update:

```css
.container {
  min-height: calc(100vh - 200px);
  display: flex;
  flex-direction: column;
  padding: 0;
  /* REMOVE: align-items: center, max-width: 720px, margin: 0 auto */
}

.header {
  text-align: left;     /* was center */
  margin-bottom: 24px;  /* was 40px */
}
```

**Step 2: Remove the green badge/dot at top and simplify header**

In `drills.module.css`, simplify:

```css
.badge {
  display: none;  /* Remove the green "DRILLS" pill badge entirely */
}

.title {
  font-weight: 700;   /* was 900 */
  font-size: 24px;     /* was 36px */
}

.subtitle {
  max-width: none;    /* was 42ch */
}
```

**Step 3: Replace green icon boxes with inline Lucide icons**

In `drills.module.css`:

```css
.iconArea {
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border-radius: var(--pp-radius);
  display: grid;
  place-items: center;
  color: var(--pp-text-muted);
  background: var(--pp-bg-subtle);
  /* REMOVED: color: white, background: var(--pp-accent) */
}

.card {
  padding: 16px;        /* was 24px */
  border-radius: var(--pp-radius);
  border: 1px solid var(--pp-border);  /* was 2px */
}

.cardTitle {
  font-weight: 600;    /* was 800 */
  font-size: 15px;     /* was 18px */
}

.cardCount {
  background: var(--pp-bg-subtle);     /* was rgba(116, 192, 68, 0.12) */
  color: var(--pp-text-muted);         /* was var(--pp-accent-2) */
  font-weight: 600;                    /* was 700 */
}
```

**Step 4: In page.tsx, remove the badge JSX**

Remove the `<div className={styles.badge}>` block from the header in `drills/page.tsx`.

**Step 5: Keep Framer Motion stagger animation** - it's subtle and fine.

**Step 6: Remove the layoutId hover background animation**

In `drills/page.tsx`, remove the `<AnimatePresence>` block containing `hoverBackground` and the `hoveredIndex` state. Replace with simple CSS `:hover` on the card (already handled by `.card:hover` in CSS).

Remove these from `drills.module.css`:
- `.hoverBackground`
- `.cardWrapper:has(...)` rule
- `.cardHovered` class

Update `page.tsx`: remove `hoveredIndex` state, `onMouseEnter`/`onMouseLeave` handlers, and the `AnimatePresence`/`motion.span` block.

**Step 7: Verify drills page looks clean and left-aligned**

**Step 8: Commit**

```bash
git add frontend/src/app/app/drills/page.tsx frontend/src/app/app/drills/drills.module.css
git commit -m "refactor: drills page - left-aligned, wider layout, clean icons and cards"
```

---

## Phase 4: History Page

### Task 7: Widen History Page

**Files:**
- Modify: `frontend/src/app/app/history/history.module.css`

**Step 1: Remove narrow max-width and update styles**

```css
.container {
  /* REMOVE: max-width: 800px; margin: 0 auto; */
  padding: 0;
}

.title {
  font-weight: 700;    /* was 800 */
  font-size: 24px;     /* was 1.75rem */
}

.toolbar {
  border-radius: var(--pp-radius);
}

.searchInput {
  border-radius: var(--pp-radius-sm);
}

.filterTab {
  border-radius: var(--pp-radius-sm);  /* was 999px */
}

.filterTabActive {
  background: var(--pp-bg-subtle);          /* was rgba(116, 192, 68, 0.12) */
  border-color: var(--pp-text-muted);       /* was var(--pp-accent) */
  color: var(--pp-text);                    /* was var(--pp-accent-2) */
}

.badge {
  border-radius: var(--pp-radius-sm);  /* was 999px */
  background: var(--pp-bg-subtle);     /* was rgba(116, 192, 68, 0.12) */
  color: var(--pp-text-muted);         /* was var(--pp-accent-2) */
}

.card {
  border: 1px solid var(--pp-border);  /* was 2px */
  border-radius: var(--pp-radius);
}

.card:hover {
  border-color: var(--pp-text-muted);  /* was var(--pp-accent) */
  transform: none;                      /* was translateY(-2px) */
}

.limitBadge {
  border-radius: var(--pp-radius-sm);  /* was 999px */
}
```

**Step 2: Verify history page uses full container width**

**Step 3: Commit**

```bash
git add frontend/src/app/app/history/history.module.css
git commit -m "refactor: history page - wider layout, cleaner badges and cards"
```

---

## Phase 5: Improvements Page

### Task 8: Widen Improvements Page

**Files:**
- Modify: `frontend/src/app/app/improvements/improvements.module.css`

**Step 1: Remove narrow max-width**

```css
.pageContainer {
  /* REMOVE: max-width: 900px; margin: 0 auto; */
  padding: 0 0 48px;
}

.pageTitle {
  font-weight: 700;    /* was 800 */
  font-size: 24px;     /* was 2rem */
}

.chatContainer {
  /* REMOVE: max-width: 900px; margin: 0 auto; */
}
```

**Step 2: Clean up the green-tinted mode toggle**

```css
.modeToggleBtnActive {
  background: var(--pp-bg-subtle);   /* was rgba(116, 192, 68, 0.15) */
  color: var(--pp-text);             /* was var(--pp-accent) */
}

.modeTogglePill {
  border-radius: var(--pp-radius);
}

.modeToggleBtn {
  border-radius: calc(var(--pp-radius) - 2px);
}
```

**Step 3: Clean the plan card gradient**

```css
.planCard {
  background: var(--pp-surface);     /* was linear-gradient(...) */
  border: 1px solid var(--pp-border); /* was rgba(116, 192, 68, 0.2) */
}
```

**Step 4: Clean score badges**

The score badges (`.scoreLow`, `.scoreMid`, `.scoreHigh`) are fine as-is since they use semantic colors for severity.

**Step 5: Verify improvements page fills width**

**Step 6: Commit**

```bash
git add frontend/src/app/app/improvements/improvements.module.css
git commit -m "refactor: improvements page - wider layout, clean mode toggle and plan card"
```

---

## Phase 6: Profile Page

### Task 9: Widen Profile Page

**Files:**
- Modify: `frontend/src/app/app/profile/profile.module.css`

**Step 1: Remove narrow max-width, align with app styling**

```css
.wrap {
  display: grid;
  gap: 32px;
  /* REMOVE: max-width: 680px; */
  max-width: 720px; /* Profile forms shouldn't be ultra-wide, but wider than before */
}

.title {
  font-size: 24px;     /* was 40px - way too big */
  font-weight: 700;    /* implicit from display font */
  letter-spacing: -0.02em;  /* was -0.04em */
}

.sectionTitle {
  font-size: 18px;     /* was 22px */
}

.card {
  border-radius: var(--pp-radius);
  padding: 20px;       /* was 24px */
}

.saveBtn {
  border-radius: var(--pp-radius);  /* was 14px, now 8px via variable */
  padding: 10px 20px;              /* was 12px 24px */
  font-weight: 600;                /* was 700 */
}

.noteSubject {
  border-radius: var(--pp-radius-sm);  /* was 999px */
}
```

**Step 2: Verify profile page looks consistent with rest of app**

**Step 3: Commit**

```bash
git add frontend/src/app/app/profile/profile.module.css
git commit -m "refactor: profile page - consistent sizing, typography, and radius"
```

---

## Phase 7: Stat Card & Recent Sessions Cleanup

### Task 10: Clean Up Stat Card and Recent Sessions Styling

**Files:**
- Modify: `frontend/src/components/dashboard/stat-card.module.css`
- Modify: `frontend/src/components/dashboard/recent-sessions.module.css`

**Step 1: Read both files and update**

For `stat-card.module.css`: reduce any font-weight > 700 to 700, ensure border-radius uses `var(--pp-radius)`.

For `recent-sessions.module.css`: ensure border-radius uses `var(--pp-radius)`, reduce any excessive font weights.

**Step 2: Verify dashboard stat cards and recent sessions look clean**

**Step 3: Commit**

```bash
git add frontend/src/components/dashboard/stat-card.module.css frontend/src/components/dashboard/recent-sessions.module.css
git commit -m "refactor: stat cards and recent sessions - consistent radius and weights"
```

---

## Phase 8: Final Verification

### Task 11: Full Visual Verification

**Step 1: Visit every logged-in page and verify consistency**

- `/app` (dashboard)
- `/app/drills`
- `/app/history`
- `/app/improvements`
- `/app/profile`
- `/app/self-practice`

Check for:
- No remaining 999px pill border-radius (except toggle switches which are fine)
- No Card3D or CardSpotlight remnants
- No green icon boxes (drills should use subtle gray background)
- No font-weight 800+ except for the app brand name
- Content fills the wider 1280px container
- Pages don't have their own restrictive max-widths

**Step 2: Check for any import errors or console warnings**

Run: `cd frontend && npm run build`
Verify: No build errors.

**Step 3: Final commit if any fixups needed**

```bash
git add -A
git commit -m "refactor: final ui cleanup pass"
```
