# Landing Page Content Refresh Plan (State-Accurate Messaging)

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Update landing page content to reflect the current shipped product state, shifting emphasis away from “real-time privacy-first coach” messaging and toward drills, conversational feedback, custom practice creation, and clear user personas.

**Architecture:** Keep the existing landing page component structure and visual system, but rewrite section copy and content hierarchy. Reposition privacy as a supporting trust point, not the primary value proposition.

**Tech Stack:** Next.js App Router, React components in `frontend/src/components/landing/*`, Tailwind/CSS modules.

---

## Scope

- **In scope:** Landing page content strategy, copy hierarchy, section-by-section messaging updates, claim guardrails.
- **Out of scope (for this plan doc):** Code implementation, component redesign, animation rewrites, pricing page updates.

---

## Source-of-Truth Product Facts (Verified in Repo)

1. Drill inventory is currently represented as:
- `135 DECA scenarios`
- `96 Job Interview scenarios`
- Combined library: **231 scenarios** (safe to market as “200+ drills”)

Evidence:
- `frontend/src/app/app/drills/page.tsx`
- `frontend/src/lib/data/deca-roleplays.ts` (`135` entries)
- `frontend/src/lib/data/interview-scenarios.ts` (`96` entries)

2. Conversational coaching exists in multiple places:
- Session-level coach chat (`/app/session/[sessionId]`)
- Chat after coach notes on transcript flow
- Improvements topic chat + plan follow-up conversation

Evidence:
- `frontend/src/components/coach/ChatInterface.tsx`
- `frontend/src/app/app/custom-practice/transcript/page.tsx`
- `frontend/src/app/app/improvements/chat/page.tsx`
- `frontend/src/app/app/improvements/plan/page.tsx`

3. Custom practice/topic creation is present:
- Custom practice setup supports user-entered topic + optional PDF ingestion.

Evidence:
- `frontend/src/app/app/custom-practice/page.tsx`
- `frontend/src/app/app/custom-practice/setup/page.tsx`

4. AI-generated scenarios appear positioned as premium but currently presented as still being built on the dedicated page.

Evidence:
- `frontend/src/app/app/drills/page.tsx`
- `frontend/src/app/app/drills/ai-scenarios/page.tsx`

---

## Current Landing Gaps to Correct

1. Overweighted messaging on privacy and “real-time coach” (hero + privacy section + CTA).
2. Underrepresented high-value features now live: drill depth, post-session AI conversation, improvement planning, chat continuity/history.
3. `LandingImprovementPlan` copy is future-tense (“Phase 2 will add...”) while features are now live.
4. Persona section can better align to explicit user groups and practical use cases.

Affected files (future implementation):
- `frontend/src/components/landing/LandingHero.tsx`
- `frontend/src/components/landing/LandingFeatures.tsx`
- `frontend/src/components/landing/LandingImprovementPlan.tsx`
- `frontend/src/components/landing/LandingPersonas.tsx`
- `frontend/src/components/landing/LandingPrivacyInfinity.tsx`
- `frontend/src/components/landing/LandingSignupCta.tsx`

---

## Messaging Strategy Options

### Option A (Recommended): Feature-First Performance Positioning
- Lead with: “Practice with structure. Improve with conversation.”
- Emphasize: 200+ drills, post-session coaching conversations, custom practice.
- Keep privacy as a compact trust line.
- Best for balancing clarity + conversion.

### Option B: Persona-First Positioning
- Lead with user types (students, interview candidates, DECA competitors, professionals).
- Feature proof appears under each persona.
- Best for relatability; weaker for rapid feature comprehension.

### Option C: Workflow-First Positioning
- Lead with journey: Choose drill/topic → run session → review insights → continue conversation.
- Best for product comprehension; less punchy as a hero message.

**Recommendation:** Option A, with lightweight workflow cues inside sections.

---

## Proposed Section-by-Section Content Plan

### 1) Hero (`LandingHero`)

**Shift from:** “real-time coach / privacy-first”

**Shift to:**
- Core promise: measurable speaking improvement via practice + conversational feedback.
- Proof point line: “200+ drills across DECA + interview + custom practice topics.”
- Secondary support: “Post-session AI conversation to go deeper on your feedback.”

**Copy direction (draft):**
- Headline: “Practice with structure. Improve through conversation.”
- Right-side body: short feature summary instead of privacy-first-heavy paragraph.
- Footer kicker: replace “100% privacy-first” with outcome + breadth signal.

### 2) Features Rail (`LandingFeatures`)

Replace current stage content with three feature pillars:

1. `Drills Library`
- 200+ scenarios (from 135 + 96)
- DECA and interview coverage

2. `Conversational Feedback`
- Generate coach notes after sessions
- Ask follow-up questions and keep context

3. `Custom Practice`
- Bring your own topics
- Optional PDF prompt/context input

### 3) Improvement Section (`LandingImprovementPlan`)

**Critical correction:** remove future-tense “Phase 2 will add...” language.

Update to present-tense product value:
- ranked improvement areas,
- actionable plan,
- follow-up conversation for iteration.

### 4) Personas (`LandingPersonas`)

Refine persona copy to clearly communicate who this is for today:
- DECA competitors
- Job/internship candidates
- Students presenting in class/capstone
- Founders/professionals pitching or demoing
- Async/video submission practice users

### 5) Privacy/Trust Section (`LandingPrivacyInfinity`)

Keep this section but reposition as supporting confidence/trust copy:
- concise line about post-session processing and user control
- no headline-level dominance over core feature value

### 6) Final CTA (`LandingSignupCta`)

From “Build the habit. Keep it private.”
To action tied to drills + conversation outcomes:
- e.g., “Start with a drill. Keep improving with your coach conversation.”

---

## Content Guardrails (Do / Don’t)

### Do
- Use claims directly backed by current app behavior.
- Prefer “200+ drills” or “231 scenarios” over vague “many drills.”
- Emphasize post-session conversational feedback and plan iteration.
- Keep privacy language present but short and non-dominant.

### Don’t
- Lead with “real-time AI feedback” as primary claim.
- Overstate AI-generated scenarios as fully shipped if still soft-launch/coming-soon.
- Use future-tense for features already implemented.

---

## Decisions Required From You (No Assumptions)

1. Drill number on landing:
- A) “200+ drills”
- B) “231 drills”

2. AI-generated scenarios wording:
- A) Mention as “coming soon / in progress”
- B) Mention as premium capability without “coming soon” qualifier

3. Primary audience in hero proof line (pick first emphasis):
- A) DECA + interview first
- B) Interview + DECA first
- C) Include general presentation first

4. Tone preference:
- A) Direct and performance-focused
- B) More aspirational
- C) Hybrid

---

## Implementation Tasks (After Approval)

### Task 1: Finalize message matrix
- Build approved copy matrix per section (headline, subhead, proof points, CTA).
- Lock claim language for drill count and AI scenario status.

### Task 2: Update landing component copy
- Edit text content in the six landing components listed above.
- Preserve component structure unless copy overflow requires minor layout tuning.

### Task 3: QA for consistency
- Verify all landing claims match app state and pricing language.
- Ensure no stale “Phase 2 future” language remains.

### Task 4: Final review pass
- Check desktop/mobile line breaks and readability.
- Validate tone consistency from hero to CTA.

---

## Acceptance Criteria

- Landing page no longer positions privacy/real-time claims as primary value proposition.
- Landing clearly communicates:
  - drill depth (200+),
  - conversational post-session feedback,
  - custom practice creation,
  - target user groups.
- No copy conflicts with current in-app behavior.
- No future-tense roadmap language for already-live functionality.

---

## Risks

1. AI-generated scenarios positioning conflict between pricing language and in-app “building” screen.
2. Over-compressing copy may hide important differentiation across drills vs custom practice.
3. If persona section stays abstract, users may still miss concrete “who this is for” alignment.

---

## Suggested Next Step

After you answer the 4 decision items above, we can produce a final copy deck per section before touching code.
