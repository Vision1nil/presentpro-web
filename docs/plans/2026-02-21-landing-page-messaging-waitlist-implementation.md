# Landing Page Messaging Refresh (Waitlist-Early-Access) Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Update landing page messaging so every section reflects the current app state (conversation-based feedback, drill depth, improvements flow) while preserving early-access waitlist positioning.

**Architecture:** Keep the existing landing component structure and interaction patterns, then update content and small visual semantics in-place. Do not redesign layout hierarchy; only adjust copy/data models and minimal presentation details to ensure claims are accurate. Maintain waitlist CTA behavior and labels throughout landing components.

**Tech Stack:** Next.js App Router, React 19, TypeScript, CSS Modules, Tailwind utility classes, Framer Motion.

---

### Task 1: Confirm Landing Scope + Lock Non-Changes

**Files:**
- Modify: `docs/plans/2026-02-21-landing-page-messaging-waitlist-implementation.md`
- Verify only: `frontend/src/app/page.tsx`

**Step 1: Verify landing section composition before edits**

Run:
```bash
sed -n '1,220p' frontend/src/app/page.tsx
```
Expected: Sections render in order `LandingHero`, `LandingFeatures`, `LandingImprovementPlan`, `LandingPersonas`, `LandingPrivacyInfinity`, `LandingSignupCta`.

**Step 2: Lock explicit non-change requirement**

Record in implementation notes:
- `LandingSignupCta` remains unchanged (“leave it”).
- Top-level section order remains unchanged.

**Step 3: Commit planning checkpoint**

Run:
```bash
git add docs/plans/2026-02-21-landing-page-messaging-waitlist-implementation.md
git commit -m "docs: add landing messaging waitlist implementation plan"
```

---

### Task 2: Update Hero Right-Side Messaging (Keep Left Headline)

**Files:**
- Modify: `frontend/src/components/landing/LandingHero.tsx`
- Test: manual in browser

**Step 1: Keep left headline + waitlist CTA behavior unchanged**

Do not change:
- `your real-time coach.`
- Primary CTA label `Waitlist` (via `WaitlistButtonLink`).
- Secondary CTA `Sign in`.

**Step 2: Replace right badge text**

Update badge from:
- `Privacy-first`
To:
- `Feedback`

**Step 3: Replace right paragraph with locked copy**

Set body copy exactly to:
```tsx
Improve how you speak and what you say with feedback on delivery, talking points, along with a focused follow-up conversation.
```

**Step 4: Keep right link unchanged**

Keep:
- `Explore features →`
- `href="#features"`

**Step 5: Commit hero changes**

Run:
```bash
git add frontend/src/components/landing/LandingHero.tsx
git commit -m "feat: refresh landing hero right-side messaging"
```

---

### Task 3: Refresh Features Tabs Content (Practice / Track / Improve)

**Files:**
- Modify: `frontend/src/components/landing/LandingFeatures.tsx`
- Test: manual in browser

**Step 1: Keep tab structure and click behavior**

Preserve:
- `Practice`, `Track`, `Improve` phases.
- Existing clickable button rail behavior (`scrollToStage`).

**Step 2: Replace `Practice` stage content to match product reality**

Set two items only:
- `200+ drills` (DECA + interview library)
- `Custom practice` (fully customizable practice setup)

**Step 3: Replace `Track` stage content with two items**

Set two items only:
- `Video playback`
- `Progress trends`

**Step 4: Replace `Improve` stage content with two items**

Set two items only:
- `Refine talking points`
- `Coach conversation for next actions`

**Step 5: Keep section mechanics intact**

Do not alter:
- Intersection observer logic
- stage sentinel logic
- sticky + visual shell behavior

**Step 6: Commit features changes**

Run:
```bash
git add frontend/src/components/landing/LandingFeatures.tsx
git commit -m "feat: update landing feature tabs with current app capabilities"
```

---

### Task 4: Replace Improvement Section Copy + Card Semantics

**Files:**
- Modify: `frontend/src/components/landing/LandingImprovementPlan.tsx`
- Modify (if needed for visual parity): `frontend/src/components/landing/LandingImprovementPlan.module.css`
- Test: manual in browser

**Step 1: Remove stale/incorrect copy**

Remove:
- kicker text: `After every session`
- paragraph text starting with: `Phase 2 will add optional post-session coaching...`

**Step 2: Keep section title text**

Keep headline:
- `A plan that makes progress obvious`

**Step 3: Update left visual data model to “Top 3 weaknesses”**

Replace current row model with fields representing:
- weakness title
- short evidence line(s)
- score percent shown on right

Example target row structure:
```ts
type PlanRow = {
  title: string;
  evidence: string[];
  scorePercent: number;
  primary?: boolean;
};
```

**Step 4: Replace current fake metrics semantics**

Remove semantics like:
- “Target: under X”
- “OK” status
- “Next drill” footer line

Use semantics consistent with improvement analysis UI:
- top weakness titles
- evidence snippets
- score badges (e.g., `80%`, `60%`, `40%`)

**Step 5: Update right-side explanatory paragraph**

Replace with present-tense copy aligned to locked narrative:
- analyzes your 5 most recent sessions
- extracts top 3 weaknesses
- builds targeted improvement directions
- extendable into a 7-day plan through conversation

**Step 6: Replace bullets with locked three-point flow**

Use exactly:
1. `Top 3 weaknesses from 5 recent sessions`
2. `Turn it into a 7-day plan through conversation`
3. `Use curated resources to improve faster`

**Step 7: Keep layout style intact**

Do not convert this section into screenshot/image-based content.
Keep current split layout and visual style, only update content semantics.

**Step 8: Commit improvement section changes**

Run:
```bash
git add frontend/src/components/landing/LandingImprovementPlan.tsx frontend/src/components/landing/LandingImprovementPlan.module.css
git commit -m "feat: align landing improvement section with real analysis flow"
```

---

### Task 5: Update Moments Statuses (No Layout Changes)

**Files:**
- Modify: `frontend/src/components/landing/LandingPersonas.tsx`
- Test: manual in browser

**Step 1: Keep existing moments list and copy structure**

Keep current five items and section UI.

**Step 2: Apply locked status updates**

Set:
- `Interviews` → `completed`
- `Presentations` → `completed`
- `Competitions` → `completed`
- `Pitches` → `in-progress`
- `Recordings` → `in-progress`

**Step 3: Keep relationship graph IDs untouched unless required**

Do not modify unrelated timeline fields unless status rendering requires it.

**Step 4: Commit moments updates**

Run:
```bash
git add frontend/src/components/landing/LandingPersonas.tsx
git commit -m "feat: update moments completion statuses on landing"
```

---

### Task 6: Repurpose Privacy Infinity Section to Performance Message

**Files:**
- Modify: `frontend/src/components/landing/LandingPrivacyInfinity.tsx`
- Modify: `frontend/src/components/ui/google-gemini-effect.tsx`
- Test: manual in browser

**Step 1: Replace section headline and description with locked copy**

Set title to:
- `Speak better, faster.`

Set description to:
- `Use 200+ drills, custom practice, and coach conversation to improve what you say and how you say it.`

**Step 2: Remove small top label text**

Current label in shared component is `Privacy`.
Update component API so label can be hidden/omitted in this section.

Implementation approach:
- Add optional prop, e.g. `kicker?: string`.
- Render kicker only when provided.
- Pass no kicker from `LandingPrivacyInfinity`.

**Step 3: Preserve waitlist CTA button behavior and label**

Keep in `GoogleGeminiEffect`:
- button component: `WaitlistOpenButton`
- label: `Waitlist`

**Step 4: Commit privacy section updates**

Run:
```bash
git add frontend/src/components/landing/LandingPrivacyInfinity.tsx frontend/src/components/ui/google-gemini-effect.tsx
git commit -m "feat: repurpose privacy section messaging for early-access value prop"
```

---

### Task 7: Verify Waitlist-First CTA Consistency

**Files:**
- Verify: `frontend/src/components/landing/LandingHero.tsx`
- Verify: `frontend/src/components/ui/google-gemini-effect.tsx`
- Verify (unchanged target): `frontend/src/components/landing/LandingSignupCta.tsx`

**Step 1: Confirm all landing CTA labels remain waitlist-oriented**

Expected:
- Hero primary CTA: `Waitlist`
- Infinity section CTA: `Waitlist`
- Bottom signup section remains as currently implemented (`Waitlist` + `Sign in`)

**Step 2: Ensure no CTA label is changed to `Sign up`/`Try it out`**

Run:
```bash
rg -n "Sign up|Try it out" frontend/src/components/landing frontend/src/components/ui/google-gemini-effect.tsx
```
Expected: no new landing CTA labels introduced by this work.

**Step 3: Commit if any required consistency fix was made**

Run (only if changes made):
```bash
git add <changed-files>
git commit -m "chore: enforce waitlist-first CTA labels on landing"
```

---

### Task 8: Verification Before Completion

**Files:**
- Verify landing components end-to-end in browser

**Step 1: Run frontend lint**

Run:
```bash
cd frontend && npm run lint
```
Expected: no lint errors.

**Step 2: Run frontend build**

Run:
```bash
cd frontend && npm run build
```
Expected: production build succeeds.

**Step 3: Manual QA checklist**

Run app:
```bash
./scripts/dev
```

Verify on desktop + mobile widths:
- Hero left headline unchanged; right badge/text updated.
- Features tabs clickable and each shows exactly two items.
- Improvement section has no “After every session” or “Phase 2 will add...” text.
- Improvement visual rows show weakness + evidence + percent scores.
- Moments statuses match locked completed/in-progress mapping.
- Infinity section shows “Speak better, faster.” + locked subheader; no top kicker.
- Waitlist CTA labels remain waitlist-first in all landing CTA surfaces.
- Bottom landing CTA section remains unchanged per decision.

**Step 4: Final commit (if verification required follow-up edits)**

Run:
```bash
git add frontend/src/components/landing frontend/src/components/ui/google-gemini-effect.tsx
git commit -m "chore: finalize landing messaging refresh verification fixes"
```

---

## Handoff Notes

- This plan intentionally avoids backend/database changes.
- This plan intentionally avoids introducing new frontend test frameworks.
- If any copy claim becomes uncertain during implementation, stop and confirm with the user before merging.
- Use @superpowers:verification-before-completion before declaring done.

