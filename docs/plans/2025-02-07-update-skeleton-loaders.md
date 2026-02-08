# Skeleton Loader Updates Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Update skeleton loading states for Dashboard, Custom Practice, and Profile pages to accurately reflect what initially loads on each page.

**Architecture:** Analyze the actual page components and their layout structure, then update/create loading.tsx files that mirror the exact structure, dimensions, and content count.

**Tech Stack:** Next.js 15 App Router loading.tsx conventions, React, CSS Modules

---

## Current State Analysis

### Dashboard Page (`/app/page.tsx`)

**Data fetched (4 parallel requests):**
- `serverGetInsights()` - total sessions, time, words, filler words
- `serverGetProfile()` - firstName for greeting
- `serverGetRecentSessions(10)` - recent sessions list
- `serverGetActivityInsights(7, timezoneOffset)` - activity data, weekly count, streak

**Component structure:**
1. HeroWelcome - greeting with firstName + motivational subtitle
2. Practice section (sectionTitle "Practice" + SkewActionCards - 3 cards)
3. Insights section (sectionTitle "Insights"):
   - insightsGrid (2fr / 1fr):
     - chartCard: Activity Chart (header + 7-day bar chart)
     - PracticeGoal card (weekly progress + streak)
   - statsGrid (4 columns): Total Sessions, Practice Time, Avg WPM, Total Words
4. Recent Sessions section (sectionHeader with title + "View all" link):
   - Either empty state or RecentSessions list (up to 5 items)

**Issues with current loading.tsx:**
- Uses outdated CSS classes (`styles.grid`, `styles.actionsSection`, `styles.insightsSection` don't exist)
- Only shows 3 stat cards instead of 4
- Missing insightsGrid structure (Activity Chart + Practice Goal side by side)
- Missing "View all" link skeleton
- Layout doesn't match actual page

### Custom Practice Page (`/app/custom-practice/page.tsx`)

**Component structure:**
1. Header: Title "What are you practicing for?" + subtitle
2. Grid of 3 category cards (vertical list):
   - Job Interview
   - High School Competitions
   - Other

**Issues:**
- NO loading.tsx exists - needs to be created

### Profile Page (`/app/profile/page.tsx`)

**Data fetched:**
- `serverGetProfile()` - user profile data

**Component structure:**
1. Page header: "Profile" title
2. Two column layout (`layout` - 1.5fr / 1fr):
   - Left (mainColumn):
     - Personal Information section (sectionTitle + card with ProfileForm)
       - Email field (disabled with hint)
       - First/Last name row (2 fields)
       - Date of Birth field
       - Save Changes button
     - Account Security section (sectionTitle + securityCard)
       - Password row (label + "••••••••" + Change button)
   - Right (sidebarColumn):
     - Preferences section (sectionTitle + preferencesCard)
       - Toggle row (label + hint + toggle switch)
     - Session section (sectionTitle + signOutCard)
       - Sign Out button

**Issues with current loading.tsx:**
- Layout structure is mostly correct
- Account Security skeleton shows "Password" label but could be clearer
- Generally acceptable but minor refinements possible

---

## Task 1: Fix Dashboard Skeleton Loader

**Files:**
- Modify: `frontend/src/app/app/loading.tsx`
- Reference: `frontend/src/app/app/page.tsx`, `frontend/src/app/app/dashboard.module.css`

**Step 1: Update imports and structure**

```tsx
import { Skeleton } from "@/components/ui/skeleton";
import styles from "./dashboard.module.css";
import loadingStyles from "./loading.module.css";

export default function DashboardLoading() {
  return (
    <div className={styles.page}>
      {/* Hero Welcome Skeleton */}
      <div className={loadingStyles.hero}>
        <div className={loadingStyles.greeting}>
          <Skeleton height="32px" width="220px" />
        </div>
        <Skeleton height="16px" width="340px" style={{ marginTop: "8px" }} />
      </div>

      {/* Practice Section */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Practice</h2>
        <div className="grid grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className={loadingStyles.tile} style={{ padding: "20px" }}>
              <Skeleton height="20px" width="50%" style={{ marginBottom: "8px" }} />
              <Skeleton height="14px" width="80%" style={{ marginBottom: "16px" }} />
              <Skeleton height="28px" width="80px" />
            </div>
          ))}
        </div>
      </section>

      {/* Insights Section */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Insights</h2>
        
        {/* Activity Chart + Practice Goal */}
        <div className={styles.insightsGrid}>
          {/* Activity Chart Card */}
          <div className={styles.chartCard}>
            <div className={styles.cardHeader}>
              <Skeleton height="18px" width="80px" />
              <Skeleton height="14px" width="80px" />
            </div>
            {/* Bar chart skeleton */}
            <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", height: "120px", gap: "8px" }}>
              {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
                  <Skeleton height={`${20 + Math.random() * 60}px`} width="100%" borderRadius="4px" />
                  <Skeleton height="12px" width="24px" />
                </div>
              ))}
            </div>
          </div>

          {/* Practice Goal Card */}
          <div className={loadingStyles.tile} style={{ padding: "20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "16px" }}>
              <Skeleton height="16px" width="80px" />
              <Skeleton height="20px" width="80px" borderRadius="9999px" />
            </div>
            <div style={{ marginBottom: "16px" }}>
              <Skeleton height="40px" width="60px" style={{ marginBottom: "4px" }} />
              <Skeleton height="14px" width="50px" />
            </div>
            <Skeleton height="8px" width="100%" borderRadius="4px" />
          </div>
        </div>

        {/* Stats Grid - 4 cards */}
        <div className={styles.statsGrid}>
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className={loadingStyles.statCard}>
              <Skeleton height="12px" width="70%" style={{ marginBottom: "8px" }} />
              <Skeleton height="28px" width="50%" />
            </div>
          ))}
        </div>
      </section>

      {/* Recent Sessions Section */}
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Recent Sessions</h2>
          <Skeleton height="14px" width="50px" />
        </div>
        <div className={loadingStyles.sessionList}>
          {[1, 2, 3].map((i) => (
            <div key={i} className={loadingStyles.sessionItem}>
              <div className={loadingStyles.sessionMain}>
                <Skeleton height="14px" width="40%" />
                <Skeleton height="12px" width="60px" />
              </div>
              <div className={loadingStyles.sessionMeta}>
                <Skeleton height="12px" width="50px" />
                <Skeleton height="12px" width="50px" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
```

**Step 2: Verify the loading.module.css has necessary styles**

Check that these exist in `frontend/src/app/app/loading.module.css`:
- `.hero` - hero section padding
- `.greeting` - flex container for greeting
- `.tile` - card styling
- `.statCard` - stat card styling
- `.sessionList` - list container
- `.sessionItem` - session row
- `.sessionMain` - main content row
- `.sessionMeta` - meta info row

**Step 3: Test the skeleton**

Run: `cd frontend && npm run build`
Expected: Build succeeds without errors

---

## Task 2: Create Custom Practice Skeleton Loader

**Files:**
- Create: `frontend/src/app/app/custom-practice/loading.tsx`
- Reference: `frontend/src/app/app/custom-practice/page.tsx`, `frontend/src/app/app/custom-practice/custom-practice.module.css`

**Step 1: Create the loading.tsx file**

```tsx
import { Skeleton } from "@/components/ui/skeleton";
import styles from "./custom-practice.module.css";

export default function CustomPracticeLoading() {
  return (
    <div className={styles.container}>
      {/* Header */}
      <header className={styles.header}>
        <Skeleton height="40px" width="320px" style={{ margin: "0 auto" }} />
        <Skeleton height="18px" width="280px" style={{ margin: "12px auto 0" }} />
      </header>

      {/* Category Cards */}
      <div className={styles.grid}>
        {[1, 2, 3].map((i) => (
          <div key={i} className={styles.cardWrapper} style={{ padding: "8px" }}>
            <div 
              className={styles.card}
              style={{ 
                cursor: "default",
                background: "var(--pp-surface)",
              }}
            >
              <div className={styles.cardContent} style={{ flex: 1 }}>
                <Skeleton height="22px" width="140px" style={{ marginBottom: "6px" }} />
                <Skeleton height="14px" width="100%" />
              </div>
              <Skeleton height="20px" width="20px" style={{ flexShrink: 0 }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
```

**Step 2: Test the skeleton**

Run: `cd frontend && npm run build`
Expected: Build succeeds without errors

---

## Task 3: Review Profile Skeleton Loader

**Files:**
- Review: `frontend/src/app/app/profile/loading.tsx`
- Reference: `frontend/src/app/app/profile/page.tsx`, `frontend/src/app/app/profile/profile.module.css`

**Analysis:**
The current profile loading.tsx is already well-structured and matches the page layout. Minor improvements:

1. Add a "Profile" title skeleton in the header (currently only shows skeleton without context)
2. Ensure Account Security label matches actual component ("Password")

**Step 1: Minor refinements to profile loading.tsx**

```tsx
import { Skeleton } from "@/components/ui/skeleton";
import styles from "./profile.module.css";

export default function ProfileLoading() {
  return (
    <div className={styles.page}>
      {/* Page Header */}
      <div className={styles.header}>
        <Skeleton height="36px" width="120px" />
      </div>

      {/* Two Column Layout */}
      <div className={styles.layout}>
        {/* Left Column */}
        <div className={styles.mainColumn}>
          {/* Personal Information */}
          <section className={styles.section}>
            <Skeleton height="12px" width="140px" />
            <div className={styles.card}>
              <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                {/* Email Field */}
                <div>
                  <Skeleton height="13px" width="50px" style={{ marginBottom: "6px" }} />
                  <Skeleton height="42px" width="100%" borderRadius="var(--pp-radius-sm)" />
                  <Skeleton height="12px" width="120px" style={{ marginTop: "4px" }} />
                </div>

                {/* Name Row */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                  <div>
                    <Skeleton height="13px" width="70px" style={{ marginBottom: "6px" }} />
                    <Skeleton height="42px" width="100%" borderRadius="var(--pp-radius-sm)" />
                  </div>
                  <div>
                    <Skeleton height="13px" width="65px" style={{ marginBottom: "6px" }} />
                    <Skeleton height="42px" width="100%" borderRadius="var(--pp-radius-sm)" />
                  </div>
                </div>

                {/* Date of Birth */}
                <div>
                  <Skeleton height="13px" width="85px" style={{ marginBottom: "6px" }} />
                  <Skeleton height="42px" width="200px" borderRadius="var(--pp-radius-sm)" />
                </div>

                {/* Save Button */}
                <Skeleton height="38px" width="120px" borderRadius="var(--pp-radius)" />
              </div>
            </div>
          </section>

          {/* Account Security */}
          <section className={styles.section}>
            <Skeleton height="12px" width="120px" />
            <div className={styles.securityCard}>
              <div className={styles.securityItem}>
                <div>
                  <Skeleton height="14px" width="70px" style={{ marginBottom: "2px" }} />
                  <Skeleton height="13px" width="60px" />
                </div>
                <Skeleton height="32px" width="80px" borderRadius="var(--pp-radius)" />
              </div>
            </div>
          </section>
        </div>

        {/* Right Column */}
        <div className={styles.sidebarColumn}>
          {/* Preferences */}
          <section className={styles.section}>
            <Skeleton height="12px" width="90px" />
            <div className={styles.preferencesCard}>
              <div className={styles.preferenceItem}>
                <div style={{ flex: 1 }}>
                  <Skeleton height="14px" width="140px" style={{ marginBottom: "4px" }} />
                  <Skeleton height="13px" width="100%" />
                </div>
                <Skeleton height="24px" width="44px" borderRadius="9999px" />
              </div>
            </div>
          </section>

          {/* Sign Out */}
          <section className={styles.section}>
            <Skeleton height="12px" width="50px" />
            <div className={styles.signOutCard}>
              <Skeleton height="38px" width="100%" borderRadius="var(--pp-radius)" />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
```

Note: The current profile loading.tsx is already accurate. After review, no changes are necessary unless you want to add the "Profile" text as a static label instead of skeleton.

**Step 2: Verify build**

Run: `cd frontend && npm run build`
Expected: Build succeeds without errors

---

## Summary of Changes

| Page | File | Action | Key Changes |
|------|------|--------|-------------|
| Dashboard | `frontend/src/app/app/loading.tsx` | Rewrite | Fix layout to match page structure, add 4th stat card, add insightsGrid with Activity Chart + Practice Goal, add "View all" skeleton |
| Custom Practice | `frontend/src/app/app/custom-practice/loading.tsx` | Create | New file with header + 3 category card skeletons |
| Profile | `frontend/src/app/app/profile/loading.tsx` | Review | Already accurate - no changes needed |

---

## Testing Checklist

- [ ] Dashboard loading.tsx builds without errors
- [ ] Custom Practice loading.tsx builds without errors  
- [ ] Profile loading.tsx builds without errors
- [ ] All three skeletons visually match their respective page structures
- [ ] Skeletons display correct number of items (3 practice cards, 4 stats, 3 session items, etc.)
