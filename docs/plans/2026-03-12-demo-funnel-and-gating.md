# Demo Funnel And Gating Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a public demo funnel that lets unauthenticated users configure a demo, forces auth only at demo start, allows exactly one unpaid demo session per user, keeps demo artifacts out of paid surfaces, and converts demo users into paid users through a dedicated demo pricing flow with post-upgrade profile completion.

**Architecture:** Keep demo routing and state separate from the paid `/app/*` shell while reusing existing session, transcript, coach notes, chat, and billing infrastructure where safe. Enforce demo eligibility, single-session limits, paid-user exclusion, artifact visibility, retention, and post-upgrade completion on the server; use client storage only for non-sensitive pre-auth wizard state handoff.

**Tech Stack:** Next.js App Router, React 19, TypeScript, Express, Supabase Auth/Postgres, Stripe, Jest, CSS Modules.

---

### Task 1: Add Demo State Schema And Retention Metadata

**Files:**
- Create: `backend/supabase/migrations/20260312120000_demo_funnel_state.sql`
- Modify: `backend/src/routes/__tests__/profile.test.ts`
- Modify: `backend/src/routes/__tests__/billing.test.ts`
- Modify: `backend/src/routes/profile.ts`

**Step 1: Write the failing tests**

Add backend assertions that profile reads can expose new internal demo fields for authenticated app code, and billing/profile flows tolerate the new shape without regression.

**Step 2: Run tests to verify they fail**

Run: `cd backend && npm test -- --runInBand src/routes/__tests__/profile.test.ts src/routes/__tests__/billing.test.ts`
Expected: FAIL because demo fields/schema support do not exist yet.

**Step 3: Write the minimal implementation**

Add migration support for:
- profile demo state fields (`demo_status`, `demo_session_id`, `demo_started_at`, `demo_completed_at`, `demo_expires_at`)
- practice-session demo markers (`is_demo`, `demo_retention_expires_at`)
- coach-note demo markers/retention updates if needed for cleanup

Update backend profile route typing/selects so internal code can safely fetch the new fields.

**Step 4: Run tests to verify they pass**

Run: `cd backend && npm test -- --runInBand src/routes/__tests__/profile.test.ts src/routes/__tests__/billing.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add backend/supabase/migrations/20260312120000_demo_funnel_state.sql backend/src/routes/profile.ts backend/src/routes/__tests__/profile.test.ts backend/src/routes/__tests__/billing.test.ts
git commit -m "feat: add demo funnel profile state"
```

### Task 2: Add Backend Demo Access Rules, Session Creation Rules, And Retention Cleanup

**Files:**
- Create: `backend/src/routes/demo.ts`
- Modify: `backend/src/routes/index.ts`
- Modify: `backend/src/routes/sessions.ts`
- Modify: `backend/src/routes/coach.ts`
- Modify: `backend/src/routes/coachChat.ts`
- Modify: `backend/src/routes/coachHistory.ts`
- Modify: `backend/src/services/improvementAnalysis.ts`
- Create: `backend/src/jobs/cleanupExpiredDemoArtifacts.ts`
- Modify: `backend/src/index.ts`
- Modify: `backend/src/__tests__/index.lifecycle.test.ts`
- Create: `backend/src/routes/__tests__/demo.test.ts`
- Modify: `backend/src/routes/__tests__/coach.test.ts`
- Modify: `backend/src/routes/__tests__/coachChat.test.ts`
- Modify: `backend/src/routes/__tests__/coachHistory.test.ts`
- Modify: `backend/src/routes/__tests__/sessions.test.ts`

**Step 1: Write the failing tests**

Cover:
- unpaid eligible user can fetch/create one demo session only
- paid users are rejected from demo endpoints
- second demo creation is rejected/reopens existing state
- demo sessions are excluded from coach history and improvement-analysis inputs
- demo coach chat hard-stops at 2 user turns / 4 total messages
- cleanup job deletes expired demo transcripts/notes/chat artifacts and preserves a valid “expired” shell state

**Step 2: Run tests to verify they fail**

Run: `cd backend && npm test -- --runInBand src/routes/__tests__/demo.test.ts src/routes/__tests__/sessions.test.ts src/routes/__tests__/coach.test.ts src/routes/__tests__/coachChat.test.ts src/routes/__tests__/coachHistory.test.ts src/__tests__/index.lifecycle.test.ts`
Expected: FAIL because demo route/cleanup/filtering logic does not exist.

**Step 3: Write the minimal implementation**

Implement:
- shared demo eligibility/state helpers
- demo router endpoints for state lookup, start/resume, and results access
- session/coach/chat/history/improvement filtering based on demo markers
- demo-specific chat cap override
- retention cleanup job for demo artifacts (notes/messages/transcript data after 3 months)
- demo video suppression in session persistence paths

**Step 4: Run tests to verify they pass**

Run: `cd backend && npm test -- --runInBand src/routes/__tests__/demo.test.ts src/routes/__tests__/sessions.test.ts src/routes/__tests__/coach.test.ts src/routes/__tests__/coachChat.test.ts src/routes/__tests__/coachHistory.test.ts src/__tests__/index.lifecycle.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add backend/src/routes/demo.ts backend/src/routes/index.ts backend/src/routes/sessions.ts backend/src/routes/coach.ts backend/src/routes/coachChat.ts backend/src/routes/coachHistory.ts backend/src/services/improvementAnalysis.ts backend/src/jobs/cleanupExpiredDemoArtifacts.ts backend/src/index.ts backend/src/__tests__/index.lifecycle.test.ts backend/src/routes/__tests__/demo.test.ts backend/src/routes/__tests__/sessions.test.ts backend/src/routes/__tests__/coach.test.ts backend/src/routes/__tests__/coachChat.test.ts backend/src/routes/__tests__/coachHistory.test.ts
git commit -m "feat: enforce backend demo session boundaries"
```

### Task 3: Add Post-Upgrade Profile Completion Gate

**Files:**
- Modify: `backend/src/routes/profile.ts`
- Modify: `backend/src/routes/billing.ts`
- Create: `backend/src/routes/__tests__/profileCompletionGate.test.ts`
- Modify: `frontend/middleware.ts`
- Modify: `frontend/src/app/app/layout.tsx`
- Modify: `frontend/src/app/app/profile/actions.ts`
- Modify: `frontend/src/lib/services/serverApi.ts`
- Modify: `frontend/src/lib/types/profile.ts`

**Step 1: Write the failing tests**

Cover:
- upgraded users with missing `first_name`, `last_name`, or `date_of_birth` are blocked from paid practice routes
- allowed safe exceptions remain reachable (`/app/profile`, billing-safe paths if needed)
- completion state clears once profile data is saved

**Step 2: Run tests to verify they fail**

Run: `cd backend && npm test -- --runInBand src/routes/__tests__/profileCompletionGate.test.ts`
Expected: FAIL because completion-gate behavior is missing.

**Step 3: Write the minimal implementation**

Add a paid-profile-completion guard contract surfaced from backend/profile data and enforced in frontend middleware/layout. Reuse existing profile update actions so the blocking modal can clear the gate after successful name/DOB submission.

**Step 4: Run tests to verify they pass**

Run: `cd backend && npm test -- --runInBand src/routes/__tests__/profileCompletionGate.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add backend/src/routes/profile.ts backend/src/routes/billing.ts backend/src/routes/__tests__/profileCompletionGate.test.ts frontend/middleware.ts frontend/src/app/app/layout.tsx frontend/src/app/app/profile/actions.ts frontend/src/lib/services/serverApi.ts frontend/src/lib/types/profile.ts
git commit -m "feat: add paid profile completion gate"
```

### Task 4: Build Public Demo Wizard And Demo Auth Gate

**Files:**
- Create: `frontend/src/app/demo/page.tsx`
- Create: `frontend/src/app/demo/demo.module.css`
- Create: `frontend/src/app/demo/DemoWizardClient.tsx`
- Create: `frontend/src/app/demo/auth/page.tsx`
- Create: `frontend/src/app/demo/auth/DemoAuthForm.tsx`
- Create: `frontend/src/app/demo/auth/actions.ts`
- Create: `frontend/src/lib/storage/demoFlowStorage.ts`
- Modify: `frontend/src/app/login/actions.ts`
- Modify: `frontend/src/app/login/LoginForm.tsx`
- Modify: `frontend/src/app/login/page.tsx`
- Modify: `frontend/src/components/landing/LandingHero.tsx`
- Modify: `frontend/src/components/landing/LandingSignupCta.tsx`
- Modify: `frontend/src/components/ui/google-gemini-effect.tsx`
- Modify: `frontend/src/app/pricing/PricingPageClient.tsx`
- Modify: `frontend/src/lib/__tests__/topbarSource.test.ts`

**Step 1: Write the failing tests**

Add focused tests for route-copy/link expectations and any new storage utility behavior that can be covered cheaply. Prefer frontend unit assertions over broad end-to-end scaffolding.

**Step 2: Run tests to verify they fail**

Run: `cd frontend && npm test -- --runInBand src/lib/__tests__/topbarSource.test.ts`
Expected: FAIL because demo route/auth surface and CTA rewiring do not exist yet.

**Step 3: Write the minimal implementation**

Implement:
- public `/demo` configurator with only approved options
- localStorage handoff for non-sensitive pre-auth demo config
- `/demo/auth` signup/sign-in flow with terms checkbox and Terms nav link
- login redirect behavior for unpaid users into demo state
- replace user-facing waitlist CTAs with `Try PresentPro`

**Step 4: Run tests to verify they pass**

Run: `cd frontend && npm test -- --runInBand src/lib/__tests__/topbarSource.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add frontend/src/app/demo/page.tsx frontend/src/app/demo/demo.module.css frontend/src/app/demo/DemoWizardClient.tsx frontend/src/app/demo/auth/page.tsx frontend/src/app/demo/auth/DemoAuthForm.tsx frontend/src/app/demo/auth/actions.ts frontend/src/lib/storage/demoFlowStorage.ts frontend/src/app/login/actions.ts frontend/src/app/login/LoginForm.tsx frontend/src/app/login/page.tsx frontend/src/components/landing/LandingHero.tsx frontend/src/components/landing/LandingSignupCta.tsx frontend/src/components/ui/google-gemini-effect.tsx frontend/src/app/pricing/PricingPageClient.tsx frontend/src/lib/__tests__/topbarSource.test.ts
git commit -m "feat: add demo funnel entry and auth"
```

### Task 5: Build Protected Demo Session, Results, And Pricing Surfaces

**Files:**
- Create: `frontend/src/app/demo/session/page.tsx`
- Create: `frontend/src/app/demo/results/page.tsx`
- Create: `frontend/src/app/demo/pricing/page.tsx`
- Create: `frontend/src/app/demo/results/DemoUpgradeModal.tsx`
- Create: `frontend/src/app/demo/results/DemoUpgradePanel.tsx`
- Create: `frontend/src/app/demo/results/demoResults.module.css`
- Modify: `frontend/src/app/app/custom-practice/session/page.tsx`
- Modify: `frontend/src/app/app/custom-practice/transcript/page.tsx`
- Modify: `frontend/src/components/coach/ChatInterface.tsx`
- Modify: `frontend/src/lib/services/api.ts`
- Modify: `frontend/src/lib/services/serverApi.ts`
- Modify: `frontend/src/lib/types/coach.ts`
- Modify: `frontend/src/lib/types/practice.ts`
- Modify: `frontend/src/lib/types/billing.ts`

**Step 1: Write the failing tests**

Add regression coverage where practical for demo-specific contracts in local utilities/types and any existing source-based tests. Keep route rendering/manual verification notes in the plan for the rest.

**Step 2: Run tests to verify they fail**

Run: `cd frontend && npm test -- --runInBand src/lib/__tests__/topbarSource.test.ts`
Expected: FAIL or remain insufficient until demo result/pricing wiring exists.

**Step 3: Write the minimal implementation**

Implement:
- protected demo session route that reuses existing session UI and approved timing rules
- protected demo results route that reuses transcript/notes/chat UI patterns with demo-safe behavior
- blocking upgrade modal + persistent upgrade panel
- protected `/demo/pricing` authenticated upgrade flow using existing checkout endpoint
- demo-aware chat lock in the UI once the backend-reported limit is reached

**Step 4: Run tests to verify they pass**

Run: `cd frontend && npm test -- --runInBand src/lib/__tests__/topbarSource.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add frontend/src/app/demo/session/page.tsx frontend/src/app/demo/results/page.tsx frontend/src/app/demo/pricing/page.tsx frontend/src/app/demo/results/DemoUpgradeModal.tsx frontend/src/app/demo/results/DemoUpgradePanel.tsx frontend/src/app/demo/results/demoResults.module.css frontend/src/app/app/custom-practice/session/page.tsx frontend/src/app/app/custom-practice/transcript/page.tsx frontend/src/components/coach/ChatInterface.tsx frontend/src/lib/services/api.ts frontend/src/lib/services/serverApi.ts frontend/src/lib/types/coach.ts frontend/src/lib/types/practice.ts frontend/src/lib/types/billing.ts
git commit -m "feat: add protected demo session and conversion surfaces"
```

### Task 6: Finish Cross-Surface Filtering, Manual Verification, And Cleanup

**Files:**
- Modify: `frontend/src/app/app/history/page.tsx`
- Modify: `frontend/src/app/app/improvements/page.tsx`
- Modify: `frontend/src/app/app/profile/page.tsx`
- Modify: `frontend/src/app/app/profile/ProfileForm.tsx`
- Modify: `frontend/src/app/app/profile/profile.module.css`
- Modify: `frontend/src/lib/services/api.ts`
- Modify: `backend/src/routes/improvements.ts`
- Modify: `backend/src/routes/coachHistory.ts`
- Modify: `AGENTS.md` (only if a new critical doc/reference is added)
- Modify: `docs/plans/2026-03-12-demo-funnel-and-gating.md`

**Step 1: Write the failing tests**

Add or extend tests to prove demo artifacts are absent from normal paid surfaces where backend coverage exists. For frontend-only hiding, document manual verification steps alongside any source assertions.

**Step 2: Run tests to verify they fail**

Run: `cd backend && npm test -- --runInBand src/routes/__tests__/coachHistory.test.ts src/routes/__tests__/improvements.test.ts`
Expected: FAIL if demo filtering is incomplete.

**Step 3: Write the minimal implementation**

Close remaining gaps:
- hide demo artifacts from history/improvements/profile-paid views
- add blocking name/DOB completion modal on the paid side
- update plan doc with actual commands/runbook evidence notes

**Step 4: Run tests to verify they pass**

Run: `cd backend && npm test -- --runInBand src/routes/__tests__/coachHistory.test.ts src/routes/__tests__/improvements.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add frontend/src/app/app/history/page.tsx frontend/src/app/app/improvements/page.tsx frontend/src/app/app/profile/page.tsx frontend/src/app/app/profile/ProfileForm.tsx frontend/src/app/app/profile/profile.module.css frontend/src/lib/services/api.ts backend/src/routes/improvements.ts backend/src/routes/coachHistory.ts docs/plans/2026-03-12-demo-funnel-and-gating.md
git commit -m "feat: finish demo filtering and completion gating"
```

### Task 7: Full Verification

**Files:**
- Modify: `docs/plans/2026-03-12-demo-funnel-and-gating.md`

**Step 1: Run backend targeted verification**

Run: `cd backend && npm test -- --runInBand src/routes/__tests__/demo.test.ts src/routes/__tests__/sessions.test.ts src/routes/__tests__/coach.test.ts src/routes/__tests__/coachChat.test.ts src/routes/__tests__/coachHistory.test.ts src/routes/__tests__/improvements.test.ts src/routes/__tests__/profile.test.ts src/routes/__tests__/profileCompletionGate.test.ts src/__tests__/index.lifecycle.test.ts`
Expected: PASS

**Step 2: Run frontend verification**

Run: `cd frontend && npm run lint`
Expected: PASS

**Step 3: Run builds**

Run: `cd backend && npm run build`
Expected: PASS

Run: `cd frontend && npm run build`
Expected: PASS

**Step 4: Manual verification**

Check:
- public `/demo` wizard
- `/demo/auth` signup/sign-in
- unpaid login redirect to demo
- paid login redirect to paid app
- one-demo-session enforcement
- demo results upgrade modal/panel
- `/demo/pricing` checkout redirect
- post-upgrade name/DOB blocking flow
- demo artifacts absent from history/improvements

**Step 5: Update plan with evidence**

Record the exact commands run, outputs observed, and any residual risks.
