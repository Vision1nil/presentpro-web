# Usage Limits + Frontend Stripe Alignment Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Enforce tier-based usage limits in backend (sessions, minutes, coach chat totals/per-session, improvements throttles), align frontend pricing/limit copy, and harden billing table write-deny posture with explicit policies/grants.

**Architecture:** Treat `backend/src/services/billingPlans.ts` as the single limit source. Enforce limits at route boundaries (`sessions`, `coachChat`, `improvements`) using usage counters persisted in Supabase. Keep pricing UI copy in sync with canonical limits. Add explicit RLS deny policies and privilege revokes for `billing_entitlements` and `billing_usage_monthly` so write denial is explicit, not implicit.

**Tech Stack:** Express + TypeScript, Supabase Postgres/RLS, Next.js frontend pricing/profile UI, Jest.

---

## Finalized Limit Matrix (Implement Exactly)

- **Base**
- Minutes/month: `500`
- Sessions/month (any camera practice session): `75`
- Coach chat: `10` messages per session
- Coach chat monthly total: `500` messages
- Message accounting rule: one user send consumes `2` (user + assistant)
- Improvements: create new plan `1/week`
- Improvements analysis refresh: `1/day`

- **Premium**
- Minutes/month: `1500`
- Sessions/month: `225`
- Coach chat: `20` messages per session
- Coach chat monthly total: `1500` messages
- Improvements: create new plan `3/week` (confirm from current product copy; keep unless product owner changes)
- Improvements analysis refresh: `1/day`
- Feature gates: includes premium-only modes/features

- **Lifetime**
- Minutes/month: `750`
- Sessions/month: `115`
- Coach chat: `15` messages per session
- Coach chat monthly total: `750` messages
- Improvements: create new plan `2/week`
- Improvements analysis refresh: `1/day`
- Feature gates: includes premium-only modes/features

---

### Task 1: Extend Canonical Plan Limits Model

**Files:**
- Modify: `backend/src/services/billingPlans.ts`
- Modify: `backend/src/services/billingUsage.ts`
- Modify: `frontend/src/lib/types/billing.ts`

**Step 1: Add explicit limit fields in plan model**

Add fields to canonical limits shape:
- `chatMessagesPerSession`
- `chatMessagesMonthlyTotal`
- `improvementPlansPerWeek`
- `improvementAnalysisRefreshesPerDay`

Keep legacy fields (`minutes`, `sessions`, `chatMessages`) temporarily if needed for compatibility, then migrate usage to explicit fields.

**Step 2: Update plan values**

Set plan values to the finalized matrix above, including:
- premium per-session chat `20`
- lifetime sessions `115`
- lifetime monthly chat total `750`

**Step 3: Expose updated fields in billing status response**

Ensure `/v1/billing/status` reflects new fields so frontend/UI logic can consume them.

**Step 4: Update/extend unit tests**

- `backend/src/services/__tests__/billingPlans.test.ts`
- `backend/src/services/__tests__/billingUsage.test.ts`

Add assertions for new fields and updated numbers.

---

### Task 2: Add Explicit Billing Write-Deny Hardening (DB)

**Files:**
- Create: `backend/supabase/migrations/YYYYMMDDhhmmss_billing_entitlements_usage_write_deny_hardening.sql`

**Step 1: Add explicit deny policies for authenticated writes**

For both tables:
- `public.billing_entitlements`
- `public.billing_usage_monthly`

Create explicit `FOR ALL TO authenticated USING (false) WITH CHECK (false)` deny policies (or split by command if preferred) while preserving existing `SELECT own` policies.

**Step 2: Revoke write privileges from authenticated role**

Add explicit revokes:
- `REVOKE INSERT, UPDATE, DELETE ON public.billing_entitlements FROM authenticated;`
- `REVOKE INSERT, UPDATE, DELETE ON public.billing_usage_monthly FROM authenticated;`

Keep backend service-role/admin workflow unaffected.

**Step 3: Keep select grants/policies intact**

Ensure users can still read their own entitlement/usage via existing select policies.

**Step 4: Add migration notes to runbook**

Update docs if needed to note the new hardening migration must run in order.

---

### Task 3: Enforce Session + Minute Caps on Session Creation

**Files:**
- Modify: `backend/src/routes/sessions.ts`
- Modify: `backend/src/services/billingUsage.ts`
- Test: `backend/src/routes/__tests__/sessions.test.ts`

**Step 1: Pre-check monthly usage before insert**

On `POST /v1/sessions`:
- fetch billing status
- block if `minutesUsed >= minutesLimit`
- block if `sessionsUsed >= sessionsLimit`

Return structured upgrade response (`upgradeRequired`, redirect) consistent with existing paywall behavior.

**Step 2: Increment usage after successful session creation**

On success:
- increment sessions by `1`
- increment minutes by intended session duration (in minutes, deterministic conversion)

**Step 3: Verify base natural max coach-notes behavior**

Document/test invariant: base users can create at most `75` camera sessions/month, therefore max `75` coach-note threads/month.

---

### Task 4: Enforce Coach Chat Per-Session + Monthly Total Caps

**Files:**
- Modify: `backend/src/routes/coachChat.ts`
- Modify: `backend/src/services/billingUsage.ts`
- Test: `backend/src/routes/__tests__/coachChat.test.ts`

**Step 1: Replace hardcoded chat caps with plan-aware checks**

Remove reliance on global `CHAT_LIMITS.MAX_MESSAGES` for authorization logic.
Use plan fields:
- per-session cap (`10/20/15`)
- monthly total (`500/1500/750`)

**Step 2: Apply message accounting rule**

Each user send consumes `2` monthly messages.
Block request if next send would exceed monthly total.

**Step 3: Persist monthly chat usage atomically**

Update usage counters in a way that avoids lost updates under concurrency.
If needed, implement SQL-side increment RPC and call it from backend.

---

### Task 5: Enforce Improvements Daily/Weekly Limits

**Files:**
- Modify: `backend/src/routes/improvements.ts`
- Optionally modify/create: `backend/src/services/billingUsage.ts` or dedicated usage service
- Test: `backend/src/routes/__tests__/improvements*.test.ts`
- Migration (if new table needed): `backend/supabase/migrations/YYYYMMDDhhmmss_feature_usage_counters.sql`

**Step 1: Add feature usage counters (daily/weekly buckets)**

Track:
- `improvement_analysis_refresh` (daily)
- `improvement_plan_create` (weekly)

**Step 2: Gate endpoints**

- `/v1/improvements/analysis/refresh` -> plan daily cap (`1/day`)
- create-plan action in improvements flow -> weekly cap (`base 1`, `premium 3`, `lifetime 2`)

**Step 3: Keep read/open behavior unrestricted**

Users can open improvements page/chat/history within existing auth access; only rate-limited actions are blocked.

---

### Task 6: Premium Feature Gating Consistency

**Files:**
- Modify: `backend/src/routes/sessions.ts`
- Modify: relevant premium-feature routes when implemented
- Test: extend route tests

**Step 1: Keep premium-only feature flags enforced server-side**

- `generalPresentation` requires premium/lifetime
- `aiGeneratedScenarios` route (when implemented) must enforce premium/lifetime in backend, not frontend only

---

### Task 7: Frontend Pricing/Profile Copy Alignment (No Live Stripe changes yet)

**Files:**
- Modify: `frontend/src/app/pricing/page.tsx`
- Modify: `frontend/src/app/app/profile/BillingCard.tsx`

**Step 1: Update displayed plan pricing/limits**

- Base annual: `$150/year` and visible monthly equivalent `~$12.50/month`
- Premium chat copy: `20`
- Lifetime sessions copy: `115`
- Lifetime monthly total chat copy: `750` where shown

**Step 2: Keep copy aligned to backend billing status fields**

Avoid hardcoded mismatches where possible.

---

### Task 8: End-to-End Verification

**Files:**
- Tests only (no new feature files)

**Step 1: Backend tests**

Run targeted suites:
- billing services
- sessions route
- coach chat route
- improvements route

**Step 2: Frontend checks**

Run lint/build for frontend touched files.

**Step 3: Manual smoke checks**

- base user exceeding 500 minutes is blocked on new session creation with upgrade prompt
- base user hitting 10 messages in one coach chat session is blocked
- base user hitting 500 monthly coach messages is blocked
- improvements refresh/day and plan-create/week limits enforce correctly

---

## Risks / Design Notes

- Existing `recordUsage` is read-modify-write and race-prone; avoid for high-contention counters.
- Keep backward-compatible response fields for frontend already expecting `limits.chatMessages`.
- Because workspace has unrelated uncommitted changes, only stage files listed above.

---

## Suggested Commits

1. `feat(billing): extend plan limits model and update tier values`
2. `chore(db): harden billing write deny policies and grants`
3. `feat(usage): enforce session and minute caps on session creation`
4. `feat(coach-chat): enforce per-session and monthly message caps`
5. `feat(improvements): enforce daily refresh and weekly plan creation caps`
6. `chore(frontend): sync pricing and profile billing copy with new limits`
7. `test: add coverage for usage cap enforcement`
