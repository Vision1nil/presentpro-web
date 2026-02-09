# Stripe Billing, Paywall, and Premium Gating Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Ship backend-owned Stripe billing with paid-only app access, a public `/pricing` page, profile billing settings, premium feature gates, and Stripe promo-code support (including 100% off tester codes).

**Architecture:** Stripe is integrated only in `backend` (checkout, portal, webhook). Supabase stores billing entitlement state and monthly usage counters. Frontend reads billing status via backend APIs and enforces UX gates (pricing page, paywall page, locked premium cards), while backend enforces authoritative access checks across all protected operations (not just session creation). Webhook processing is the source of truth for entitlement state, with explicit idempotency and race-safe lifetime-claim enforcement.

**Tech Stack:** Next.js App Router, Express + TypeScript (ESM), Supabase Postgres + RLS, Stripe SDK, Jest + Supertest, Zod.

---

## Scope Lock (from product decisions)

- No free access: authenticated users without active paid entitlement are redirected to in-app billing/paywall.
- Public pricing: add separate `/pricing` page and include it in landing topbar navigation.
- Billing settings: available from profile page.
- Premium-only features:
- `Custom Practice -> Other` (mode `generalPresentation`) is premium-only.
- `Drills -> AI Generated Scenarios` is premium-only.
- Plans:
- Base monthly: `$15`, monthly reset caps.
- Base annual: `$120`, monthly reset caps.
- Premium monthly: `$30`, monthly reset caps.
- Premium annual: `$250`, monthly reset caps.
- Lifetime: one-time `$150`, perpetual access, monthly reset caps, first 100 successful purchases only.
- Promo codes: checkout must support Stripe promotion codes (`allow_promotion_codes: true`).

## Provisional Limits (until dedicated limits pass)

- Base: `500 minutes`, `75 sessions`, `10 chat messages` per month.
- Base: `1 improvement plan` per week.
- Premium (3x base): `1500 minutes`, `225 sessions`, `30 chat messages` per month.
- Premium: `3 improvement plans` per week.
- Lifetime (1.5x base): `750 minutes`, `113 sessions`, `15 chat messages` per month.
- Note: exact hard-cap enforcement can be expanded in follow-up; this plan implements storage + visibility + paywall + premium gates now.

## Locked Decisions for Execution

- Lifetime price is `$150`.
- Premium includes `3 improvement plans` weekly.
- No free access (paid entitlement required for `/app/*`).
- `/pricing` is public and linked from landing nav.
- Premium-only features use visible lock state with upgrade CTA (not hidden): `Other` and `AI scenarios`.

## Billing Invariants (authoritative definitions)

- Canonical active-entitlement predicate (backend + frontend must use the same logic):
  - Active if `access_level = 'lifetime'` and `lifetime_granted_at is not null`, OR
  - Active if `access_level in ('base', 'premium')` AND `billing_status in ('active', 'trialing')` AND (`current_period_end is null OR current_period_end > now()`).
- `isActive` is a computed response field, not a database column.
- Lifetime purchase cap is enforced at webhook-fulfillment time in a race-safe path; checkout pre-check is advisory UX only.
- Stripe webhooks are processed idempotently using persisted event IDs.

---

### Task 1: Add Stripe Dependencies and Billing Env Contracts

**Files:**
- Modify: `backend/package.json`
- Modify: `backend/src/env.ts`
- Create: `backend/src/__tests__/env.billing.test.ts`
- Modify: `backend/.env.example` (create if missing)

**Step 1: Write the failing test**

```ts
import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';

const ORIGINAL_ENV = { ...process.env };

beforeEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe('billing env validation', () => {
  it('requires Stripe plan IDs when STRIPE_SECRET_KEY is set', async () => {
    process.env.STRIPE_SECRET_KEY = 'sk_test_123';
    delete process.env.STRIPE_PRICE_BASE_MONTHLY;
    const { env } = await import('../env.js');
    expect(() => env()).toThrow();
  });
});
```

**Step 2: Run test to verify it fails**

Run: `cd backend && npm test -- src/__tests__/env.billing.test.ts`  
Expected: FAIL because billing-specific validation does not exist yet.

**Step 3: Write minimal implementation**

```ts
const schema = z.object({
  // existing keys...
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_PRICE_BASE_MONTHLY: z.string().optional(),
  STRIPE_PRICE_BASE_ANNUAL: z.string().optional(),
  STRIPE_PRICE_PREMIUM_MONTHLY: z.string().optional(),
  STRIPE_PRICE_PREMIUM_ANNUAL: z.string().optional(),
  STRIPE_PRICE_LIFETIME: z.string().optional(),
  STRIPE_LIFETIME_MAX_PURCHASES: z.coerce.number().int().positive().default(100),
  APP_BASE_URL: z.string().url().optional(),
});

export function env(): Env {
  const parsed = schema.parse(process.env);
  if (parsed.STRIPE_SECRET_KEY) {
    const required = [
      parsed.STRIPE_WEBHOOK_SECRET,
      parsed.STRIPE_PRICE_BASE_MONTHLY,
      parsed.STRIPE_PRICE_BASE_ANNUAL,
      parsed.STRIPE_PRICE_PREMIUM_MONTHLY,
      parsed.STRIPE_PRICE_PREMIUM_ANNUAL,
      parsed.STRIPE_PRICE_LIFETIME,
      parsed.APP_BASE_URL,
    ];
    if (required.some((v) => !v)) {
      throw new Error('Stripe is enabled but required billing env vars are missing');
    }
  }
  return parsed;
}
```

**Step 4: Run test to verify it passes**

Run: `cd backend && npm test -- src/__tests__/env.billing.test.ts`  
Expected: PASS.

**Step 5: Commit**

```bash
git add backend/package.json backend/src/env.ts backend/src/__tests__/env.billing.test.ts backend/.env.example
git commit -m "feat(billing): add Stripe env contracts and validation"
```

---

### Task 2: Add Billing Schema and RLS Migration

**Files:**
- Create: `backend/supabase/migrations/20260208110000_billing_entitlements_and_usage.sql`

**Step 1: Write the migration SQL**

```sql
create table if not exists public.billing_entitlements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  plan_code text not null default 'none',
  access_level text not null default 'none',
  billing_status text not null default 'inactive',
  interval text not null default 'none',
  cancel_at_period_end boolean not null default false,
  current_period_start timestamptz,
  current_period_end timestamptz,
  lifetime_granted_at timestamptz,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.billing_usage_monthly (
  user_id uuid not null references auth.users(id) on delete cascade,
  period_start date not null,
  minutes_used integer not null default 0,
  sessions_used integer not null default 0,
  chat_messages_used integer not null default 0,
  transcript_tokens_used integer not null default 0,
  storage_bytes_used bigint not null default 0,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (user_id, period_start)
);

create table if not exists public.billing_lifetime_claims (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stripe_checkout_session_id text unique not null,
  granted_at timestamptz not null default now()
);

create table if not exists public.billing_webhook_events (
  stripe_event_id text primary key,
  event_type text not null,
  processed_at timestamptz not null default now()
);

alter table public.billing_entitlements enable row level security;
alter table public.billing_usage_monthly enable row level security;
alter table public.billing_lifetime_claims enable row level security;
alter table public.billing_webhook_events enable row level security;

drop policy if exists "billing_entitlements_select_own" on public.billing_entitlements;
create policy "billing_entitlements_select_own"
on public.billing_entitlements for select to authenticated
using (user_id = auth.uid());

drop policy if exists "billing_usage_monthly_select_own" on public.billing_usage_monthly;
create policy "billing_usage_monthly_select_own"
on public.billing_usage_monthly for select to authenticated
using (user_id = auth.uid());

-- Intentionally no authenticated policies for:
-- - billing_lifetime_claims
-- - billing_webhook_events
-- Backend admin client writes/reads these tables.
```

**Step 2: Apply migration in Supabase**

Run: apply in Supabase SQL editor in filename order.  
Expected: SUCCESS with tables + policies created.

**Step 3: Verify schema manually**

Run: check table definitions in Supabase Table Editor.  
Expected: columns and PK/unique constraints present.

**Step 4: Commit**

```bash
git add backend/supabase/migrations/20260208110000_billing_entitlements_and_usage.sql
git commit -m "feat(db): add billing entitlement and monthly usage tables"
```

---

### Task 3: Implement Billing Plan Definitions and Entitlement Math

**Files:**
- Create: `backend/src/services/billingPlans.ts`
- Create: `backend/src/services/__tests__/billingPlans.test.ts`

**Step 1: Write the failing test**

```ts
import { describe, it, expect } from '@jest/globals';
import { getPlanByCode } from '../billingPlans.js';

describe('billingPlans', () => {
  it('maps premium monthly to premium access and 3x limits', () => {
    const plan = getPlanByCode('premium_monthly');
    expect(plan.accessLevel).toBe('premium');
    expect(plan.limits.minutes).toBe(1500);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `cd backend && npm test -- src/services/__tests__/billingPlans.test.ts`  
Expected: FAIL because file/service not created.

**Step 3: Write minimal implementation**

```ts
export type PlanCode =
  | 'none'
  | 'base_monthly'
  | 'base_annual'
  | 'premium_monthly'
  | 'premium_annual'
  | 'lifetime';

export const PLAN_DEFINITIONS = {
  base_monthly: { accessLevel: 'base', interval: 'month', limits: { minutes: 500, sessions: 75, chatMessages: 10 } },
  base_annual: { accessLevel: 'base', interval: 'year', limits: { minutes: 500, sessions: 75, chatMessages: 10 } },
  premium_monthly: { accessLevel: 'premium', interval: 'month', limits: { minutes: 1500, sessions: 225, chatMessages: 30 } },
  premium_annual: { accessLevel: 'premium', interval: 'year', limits: { minutes: 1500, sessions: 225, chatMessages: 30 } },
  lifetime: { accessLevel: 'lifetime', interval: 'lifetime', limits: { minutes: 750, sessions: 113, chatMessages: 15 } },
} as const;

export function getPlanByCode(code: PlanCode) {
  if (code === 'none') return { accessLevel: 'none', interval: 'none', limits: { minutes: 0, sessions: 0, chatMessages: 0 } };
  return PLAN_DEFINITIONS[code];
}
```

**Step 4: Run test to verify it passes**

Run: `cd backend && npm test -- src/services/__tests__/billingPlans.test.ts`  
Expected: PASS.

**Step 5: Commit**

```bash
git add backend/src/services/billingPlans.ts backend/src/services/__tests__/billingPlans.test.ts
git commit -m "feat(billing): define plan codes and entitlement limits"
```

---

### Task 4: Add Stripe Service + Checkout/Portal/Webhook Logic

**Files:**
- Create: `backend/src/services/stripe.ts`
- Create: `backend/src/routes/billing.ts`
- Modify: `backend/src/routes/index.ts`
- Modify: `backend/src/index.ts`
- Create: `backend/src/routes/__tests__/billing.test.ts`

**Step 1: Write failing route tests**

```ts
it('returns checkout URL for authenticated users', async () => {
  const res = await request(app)
    .post('/v1/billing/checkout')
    .set('Authorization', 'Bearer valid-token')
    .send({ planCode: 'base_monthly' });
  expect(res.status).toBe(200);
  expect(res.body.url).toContain('https://checkout.stripe.com');
});
```

```ts
it('rejects lifetime checkout when 100 claims reached', async () => {
  // mock lifetime claim count = 100
  expect(res.status).toBe(409);
});
```

**Step 2: Run tests to verify they fail**

Run: `cd backend && npm test -- src/routes/__tests__/billing.test.ts`  
Expected: FAIL because billing route/service is missing.

**Step 3: Write minimal implementation**

```ts
// POST /v1/billing/checkout
// - auth required
// - validate planCode enum
// - ensure user has Stripe customer
// - if lifetime: advisory pre-check count < STRIPE_LIFETIME_MAX_PURCHASES
// - create Stripe Checkout Session:
//   mode: subscription (base/premium) OR payment (lifetime)
//   allow_promotion_codes: true
//   success_url: `${APP_BASE_URL}/app/billing?checkout=success`
//   cancel_url: `${APP_BASE_URL}/pricing?checkout=cancel`
// - include metadata userId + planCode

// POST /v1/billing/portal
// - auth required
// - create Stripe Billing Portal session for customer

// POST /v1/billing/webhook
// - verify Stripe signature using raw request body
// - idempotency gate: insert event.id into billing_webhook_events first
//   (if conflict -> return 200 already processed)
// - handle checkout.session.completed, customer.subscription.updated,
//   customer.subscription.deleted, invoice.paid, invoice.payment_failed
// - for lifetime checkout.session.completed: enforce max claims atomically
//   (single transaction path before granting entitlement)
// - upsert billing_entitlements row
// - map Stripe priceId -> planCode
```

**Step 4: Wire raw body safely**

```ts
// backend/src/index.ts
app.use('/v1/billing/webhook', express.raw({ type: 'application/json' }));
app.use(express.json({ limit: '10mb' }));
```

**Step 5: Run tests to verify they pass**

Run: `cd backend && npm test -- src/routes/__tests__/billing.test.ts`  
Expected: PASS.

**Step 6: Commit**

```bash
git add backend/src/services/stripe.ts backend/src/routes/billing.ts backend/src/routes/index.ts backend/src/index.ts backend/src/routes/__tests__/billing.test.ts
git commit -m "feat(billing): add Stripe checkout, portal, webhook, and entitlement sync"
```

---

### Task 5: Add Billing Status Endpoint and Monthly Usage Snapshot

**Files:**
- Modify: `backend/src/routes/billing.ts`
- Create: `backend/src/services/billingUsage.ts`
- Create: `backend/src/services/__tests__/billingUsage.test.ts`

**Step 1: Write failing test**

```ts
it('returns entitlement + usage + limits for current month', async () => {
  const res = await request(app)
    .get('/v1/billing/status')
    .set('Authorization', 'Bearer valid-token');
  expect(res.status).toBe(200);
  expect(res.body.entitlement.planCode).toBeDefined();
  expect(res.body.usage.minutesUsed).toBeGreaterThanOrEqual(0);
});
```

**Step 2: Run test to verify it fails**

Run: `cd backend && npm test -- src/services/__tests__/billingUsage.test.ts src/routes/__tests__/billing.test.ts`  
Expected: FAIL because status payload is incomplete.

**Step 3: Write minimal implementation**

```ts
// GET /v1/billing/status
// returns:
// {
//   entitlement: { isActive, accessLevel, planCode, interval, currentPeriodEnd, cancelAtPeriodEnd },
//   limits: { minutes, sessions, chatMessages },
//   usage: { periodStart, minutesUsed, sessionsUsed, chatMessagesUsed, transcriptTokensUsed, storageBytesUsed },
//   premiumFeatures: { customPracticeOther: boolean, aiGeneratedScenarios: boolean }
// }
// NOTE: isActive is computed from billing_status + access_level + period fields
// using the Billing Invariants section above (not from a DB is_active column).
```

**Step 4: Run tests to verify they pass**

Run: `cd backend && npm test -- src/services/__tests__/billingUsage.test.ts src/routes/__tests__/billing.test.ts`  
Expected: PASS.

**Step 5: Commit**

```bash
git add backend/src/routes/billing.ts backend/src/services/billingUsage.ts backend/src/services/__tests__/billingUsage.test.ts
git commit -m "feat(billing): expose billing status with monthly usage and limits"
```

---

### Task 6: Enforce Paid Access and Premium Feature Authorization in Backend

**Files:**
- Create: `backend/src/middleware/billingAccess.ts`
- Modify: `backend/src/routes/sessions.ts`
- Modify: `backend/src/routes/index.ts`
- Modify: paid-protected route files under `backend/src/routes/` as needed
- Modify: `backend/src/routes/__tests__/sessions.test.ts`

**Step 1: Write failing test for premium-only mode**

```ts
it('rejects generalPresentation session for non-premium users', async () => {
  const res = await request(app)
    .post('/v1/sessions')
    .set('Authorization', 'Bearer base-user-token')
    .send({ mode: 'generalPresentation', durationSeconds: 300 });
  expect(res.status).toBe(403);
});
```

**Step 2: Run test to verify it fails**

Run: `cd backend && npm test -- src/routes/__tests__/sessions.test.ts`  
Expected: FAIL because route allows all authenticated users.

**Step 3: Write minimal implementation**

```ts
// billingAccess.ts
export async function requireActivePaidAccess(req, res, next) { /* computes active entitlement from status/period */ }
export async function requirePremiumAccess(req, res, next) { /* checks access_level in ('premium', 'lifetime') */ }

// apply requireActivePaidAccess to paid-protected backend operations
// (not only POST /sessions), with explicit allowlist for billing endpoints
// required to recover access (checkout, portal, status, webhook).

// sessions.ts
if (mode === 'generalPresentation') {
  // enforce premium/lifetime before insert
  // return 403 with upgradeRequired=true
}
```

**Step 4: Run test to verify it passes**

Run: `cd backend && npm test -- src/routes/__tests__/sessions.test.ts`  
Expected: PASS.

**Step 5: Commit**

```bash
git add backend/src/middleware/billingAccess.ts backend/src/routes/sessions.ts backend/src/routes/__tests__/sessions.test.ts
git commit -m "feat(authz): enforce paid access and premium-only generalPresentation mode"
```

---

### Task 7: Add Frontend Billing API Client Methods

**Files:**
- Modify: `frontend/src/lib/services/api.ts`
- Modify: `frontend/src/lib/services/serverApi.ts`
- Create: `frontend/src/lib/types/billing.ts`

**Step 1: Add client contracts**

```ts
export type PlanCode = 'none' | 'base_monthly' | 'base_annual' | 'premium_monthly' | 'premium_annual' | 'lifetime';

export interface BillingStatusResponse {
  entitlement: { isActive: boolean; accessLevel: string; planCode: PlanCode; currentPeriodEnd: string | null; cancelAtPeriodEnd: boolean };
  limits: { minutes: number; sessions: number; chatMessages: number };
  usage: { periodStart: string; minutesUsed: number; sessionsUsed: number; chatMessagesUsed: number; transcriptTokensUsed: number; storageBytesUsed: number };
  premiumFeatures: { customPracticeOther: boolean; aiGeneratedScenarios: boolean };
}
```

**Step 2: Add API calls**

```ts
export async function getBillingStatus(): Promise<BillingStatusResponse> {}
export async function createCheckoutSession(planCode: PlanCode): Promise<{ url: string }> {}
export async function createBillingPortalSession(): Promise<{ url: string }> {}
```

**Step 3: Verify typecheck/lint**

Run: `cd frontend && npm run lint`  
Expected: PASS.

**Step 4: Commit**

```bash
git add frontend/src/lib/services/api.ts frontend/src/lib/services/serverApi.ts frontend/src/lib/types/billing.ts
git commit -m "feat(frontend): add typed billing API clients"
```

---

### Task 8: Build Public `/pricing` Page and Landing Nav Link

**Files:**
- Create: `frontend/src/app/pricing/page.tsx`
- Create: `frontend/src/app/pricing/pricing.module.css`
- Modify: `frontend/src/app/page.tsx`
- Modify: `frontend/src/components/site/Topbar.tsx` (only if default links are overridden)

**Step 1: Implement pricing page with plan cards**

```tsx
// Cards: Base, Premium, Lifetime
// Toggle: monthly/yearly for base+premium
// CTA:
// - logged out -> /signup?next=/pricing
// - logged in -> call /v1/billing/checkout then redirect to url
// Include badge: "Lifetime deal limited to first 100 purchases"
```

**Step 2: Add Pricing to landing nav**

```tsx
// NOTE: Topbar default links already include /pricing.
// If landing passes explicit links, include /pricing there too.
<Topbar links={[
  { href: "#features", label: "Features" },
  { href: "#personas", label: "Built for" },
  { href: "/pricing", label: "Pricing" }
]} />
// Keep right CTA as Sign up button.
```

**Step 3: Run lint**

Run: `cd frontend && npm run lint`  
Expected: PASS.

**Step 4: Commit**

```bash
git add frontend/src/app/pricing/page.tsx frontend/src/app/pricing/pricing.module.css frontend/src/app/page.tsx frontend/src/components/site/Topbar.tsx
git commit -m "feat(marketing): add public pricing page and landing nav link"
```

---

### Task 9: Add In-App Billing Page and Profile Billing Settings

**Files:**
- Create: `frontend/src/app/app/billing/page.tsx`
- Create: `frontend/src/app/app/billing/billing.module.css`
- Create: `frontend/src/app/app/profile/BillingCard.tsx`
- Modify: `frontend/src/app/app/profile/page.tsx`
- Modify: `frontend/src/app/app/profile/profile.module.css`

**Step 1: Build `/app/billing` paywall page**

```tsx
// Shows current plan/status + limits/usage bars
// Shows plan options and checkout buttons
// If active plan, show "Manage billing" button (portal session)
```

**Step 2: Add BillingCard in profile**

```tsx
// Summary:
// - plan name
// - renewal date
// Buttons:
// - "Manage billing" (portal)
// - "View plans" (/pricing)
```

**Step 3: Run lint**

Run: `cd frontend && npm run lint`  
Expected: PASS.

**Step 4: Commit**

```bash
git add frontend/src/app/app/billing/page.tsx frontend/src/app/app/billing/billing.module.css frontend/src/app/app/profile/BillingCard.tsx frontend/src/app/app/profile/page.tsx frontend/src/app/app/profile/profile.module.css
git commit -m "feat(app): add in-app billing page and profile billing settings card"
```

---

### Task 10: Enforce No-Free Paywall and Add Premium Locked UI States

**Files:**
- Modify: `frontend/middleware.ts`
- Modify: `frontend/src/app/app/custom-practice/page.tsx`
- Modify: `frontend/src/app/app/drills/page.tsx`
- Modify: `frontend/src/app/app/drills/drills.module.css`
- Modify: `frontend/src/app/app/custom-practice/custom-practice.module.css`

**Step 1: Add middleware paywall redirect**

```ts
// for authenticated /app/*:
// - allowlist: /app/billing, /app/profile
// - query billing_entitlements (RLS) for user
// - compute active using Billing Invariants predicate
// - if not active redirect to /app/billing
```

**Step 2: Add locked CTA UX**

```tsx
// Custom Practice "Other":
// - visible to all paid users
// - locked state for non-premium: "Upgrade to Premium"
// - CTA to /app/billing or /pricing

// Drills "AI Generated Scenarios":
// - visible locked card for non-premium
// - no dead "coming soon"; show premium lock messaging
```

**Step 3: Run lint and smoke**

Run: `cd frontend && npm run lint`  
Expected: PASS.

**Step 4: Commit**

```bash
git add frontend/middleware.ts frontend/src/app/app/custom-practice/page.tsx frontend/src/app/app/drills/page.tsx frontend/src/app/app/drills/drills.module.css frontend/src/app/app/custom-practice/custom-practice.module.css
git commit -m "feat(gating): enforce paid paywall and premium locked states"
```

---

### Task 11: End-to-End Verification and Docs

**Files:**
- Modify: `README.md` (or `docs/` setup doc used by team)
- Modify: `docs/AAAAAA_bugs.md` (optional cross-link to billing work item status)

**Step 1: Run backend tests**

Run: `cd backend && npm test`  
Expected: PASS.

**Step 2: Run frontend lint/build**

Run: `cd frontend && npm run lint && npm run build`  
Expected: PASS.

**Step 3: Manual flow checklist**

Run these manual checks:
- logged-out user can open `/pricing`.
- logged-in user without entitlement gets redirected to `/app/billing`.
- checkout with promo code works (`allow_promotion_codes` visible in Stripe Checkout).
- webhook updates entitlement and app access opens.
- replaying the same Stripe webhook event does not duplicate writes or change state twice.
- lifetime claim cap is enforced at fulfillment even under concurrent checkouts.
- non-premium users see locked “Other” and locked “AI Scenarios”.
- premium users can access both.

**Step 4: Commit**

```bash
git add README.md docs/AAAAAA_bugs.md
git commit -m "docs: add Stripe billing setup and verification checklist"
```

---

## Stripe Dashboard Setup Steps (Manual)

1. Create products/prices in Stripe (test mode first):
- `Base Monthly` recurring monthly `$15`.
- `Base Annual` recurring yearly `$120`.
- `Premium Monthly` recurring monthly `$30`.
- `Premium Annual` recurring yearly `$250`.
- `Lifetime` one-time `$150`.

2. Copy each `price_xxx` ID into backend env:
- `STRIPE_PRICE_BASE_MONTHLY`
- `STRIPE_PRICE_BASE_ANNUAL`
- `STRIPE_PRICE_PREMIUM_MONTHLY`
- `STRIPE_PRICE_PREMIUM_ANNUAL`
- `STRIPE_PRICE_LIFETIME`

3. Set backend secrets/env:
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `APP_BASE_URL` (frontend origin)
- `STRIPE_LIFETIME_MAX_PURCHASES=100`

4. Configure webhook endpoint in Stripe:
- URL: `https://<backend-domain>/v1/billing/webhook`
- Events:
- `checkout.session.completed`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.paid`
- `invoice.payment_failed`

5. Configure Stripe Billing Portal:
- enable subscription cancel, payment method update, invoice history.

6. Create tester promo codes (100% off):
- Stripe Dashboard -> Products/Discounts -> create Coupon (`100% off`).
- Create Promotion Code(s) from that coupon.
- Checkout already supports this through `allow_promotion_codes: true`.

7. Go-live checklist:
- switch to live keys + live webhook secret.
- recreate products/prices in live mode and update live env vars.
- run live smoke test with low-risk internal account.

---

## Notes for Execution Session

- Skill refs during implementation: `@test-driven-development`, `@verification-before-completion`, `@requesting-code-review`.
- Keep commits small and task-scoped.
- Do not add usage-limit hard stops beyond this plan’s gates without explicit follow-up scope.
