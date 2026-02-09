# Start-Signup Stripe-Confirmed Provisioning Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Refactor signup/paywall flow to `Pricing -> /start-signup -> Stripe Checkout -> /app`, with account + entitlement creation only after Stripe payment confirmation.

**Architecture:** Introduce a pre-checkout signup intent created from `/start-signup` (email, name, DOB, encrypted password, selected plan). Stripe Checkout references that intent in metadata. Webhook (`checkout.session.completed`) becomes the source of truth that provisions Supabase auth user, profile, and billing entitlement. A post-checkout bridge page signs the user in automatically and redirects to `/app`.

**Tech Stack:** Next.js App Router, Express + TypeScript, Supabase Auth/Admin + Postgres, Stripe Checkout/Webhooks, Jest, Tailwind/CSS modules.

---

**Implementation Notes**
- Use `@superpowers:test-driven-development` for every behavior change.
- Use `@superpowers:systematic-debugging` if webhook/sign-in race conditions appear.
- Use `@superpowers:verification-before-completion` before claiming done.

### Task 1: Add DB fields for pre-checkout signup intent payload

**Files:**
- Create: `backend/supabase/migrations/20260208235000_start_signup_intent_payload.sql`
- Modify: `backend/supabase/migrations/20260208130000_checkout_first_signup_intents.sql` (only if needed for comments/docs consistency)

**Step 1: Write failing DB assertions (manual SQL checklist)**
```sql
-- should fail now because columns do not exist yet
select first_name, last_name, date_of_birth, password_ciphertext, password_iv, signup_token_hash
from public.billing_signup_intents
limit 1;
```

**Step 2: Run SQL in Supabase SQL editor to verify it fails**
Run in SQL editor.
Expected: `column does not exist` error.

**Step 3: Write minimal migration**
```sql
alter table public.billing_signup_intents
  add column if not exists first_name text,
  add column if not exists last_name text,
  add column if not exists date_of_birth text,
  add column if not exists password_ciphertext text,
  add column if not exists password_iv text,
  add column if not exists signup_token_hash text,
  add column if not exists signup_token_expires_at timestamptz,
  add column if not exists signup_token_consumed_at timestamptz;

create index if not exists billing_signup_intents_signup_token_hash_idx
  on public.billing_signup_intents (signup_token_hash);
```

**Step 4: Re-run SQL checklist**
Expected: query succeeds and columns are selectable.

**Step 5: Commit**
```bash
git add backend/supabase/migrations/20260208235000_start_signup_intent_payload.sql
git commit -m "feat(billing): add start-signup intent payload columns"
```

### Task 2: Add encryption utility for temporary password storage

**Files:**
- Create: `backend/src/services/signupCrypto.ts`
- Create: `backend/src/services/__tests__/signupCrypto.test.ts`
- Modify: `backend/src/env.ts`

**Step 1: Write failing unit tests**
```ts
it('round-trips plaintext with encrypt/decrypt', () => {
  const encrypted = encryptSignupSecret('StrongPass1');
  expect(decryptSignupSecret(encrypted)).toBe('StrongPass1');
});
```

**Step 2: Run test to verify it fails**
Run: `cd backend && npm test -- --runInBand src/services/__tests__/signupCrypto.test.ts`
Expected: FAIL (`module/function missing`).

**Step 3: Write minimal implementation**
```ts
// AES-256-GCM using env().BILLING_SIGNUP_ENCRYPTION_KEY (base64, 32 bytes)
export function encryptSignupSecret(plain: string): { ciphertext: string; iv: string } { ... }
export function decryptSignupSecret(payload: { ciphertext: string; iv: string }): string { ... }
```

**Step 4: Re-run test**
Expected: PASS.

**Step 5: Commit**
```bash
git add backend/src/env.ts backend/src/services/signupCrypto.ts backend/src/services/__tests__/signupCrypto.test.ts
git commit -m "feat(billing): add encrypted signup secret utility"
```

### Task 3: Add backend endpoint to start signup and create Stripe session

**Files:**
- Modify: `backend/src/routes/billing.ts`
- Modify: `backend/src/routes/__tests__/billing.test.ts`

**Step 1: Write failing route tests**
```ts
it('POST /v1/billing/start-signup creates checkout + stores pending intent', async () => {
  // expect 200 and checkout url, metadata.signupIntentId present
});
it('rejects duplicate email already in profiles/auth', async () => {
  // expect 409
});
```

**Step 2: Run billing tests to verify failure**
Run: `cd backend && npm test -- --runInBand src/routes/__tests__/billing.test.ts`
Expected: FAIL on missing `/start-signup`.

**Step 3: Write minimal endpoint**
```ts
billingRouter.post('/start-signup', coachLimiter, async (req, res, next) => {
  // validate plan + email + first/last + dob + password
  // encrypt password and generate signup token hash
  // insert billing_signup_intents(status='pending_checkout')
  // create Stripe checkout with metadata.signupIntentId + customer_email
  // success_url: /checkout/success?session_id={CHECKOUT_SESSION_ID}&st=<token>
});
```

**Step 4: Re-run billing tests**
Expected: PASS for new start-signup tests.

**Step 5: Commit**
```bash
git add backend/src/routes/billing.ts backend/src/routes/__tests__/billing.test.ts
git commit -m "feat(billing): add start-signup checkout endpoint"
```

### Task 4: Provision account in webhook after confirmed payment

**Files:**
- Modify: `backend/src/routes/billing.ts`
- Modify: `backend/src/routes/__tests__/billing.test.ts`

**Step 1: Write failing webhook tests**
```ts
it('webhook checkout.session.completed provisions auth user + profile + entitlement for signup intent', async () => {
  // expect createUser called, profiles upsert called, entitlement active
});
it('marks intent status consumed and stores created_user_id', async () => {
  // expect update called with consumed_at and user id
});
```

**Step 2: Run billing tests and verify failure**
Run: `cd backend && npm test -- --runInBand src/routes/__tests__/billing.test.ts`
Expected: FAIL on provisioning expectations.

**Step 3: Write minimal webhook provisioning**
```ts
async function handlePublicCheckoutCompleted(session, supabase, planCode) {
  // load intent by metadata.signupIntentId
  // decrypt password
  // createUser(email, password, email_confirm: true, user_metadata)
  // upsert profiles(id,email,first_name,last_name,date_of_birth)
  // upsert billing_entitlements(active)
  // mark billing_signup_intents as consumed + created_user_id
}
```

**Step 4: Re-run billing tests**
Expected: PASS.

**Step 5: Commit**
```bash
git add backend/src/routes/billing.ts backend/src/routes/__tests__/billing.test.ts
git commit -m "feat(billing): provision user in webhook after confirmed payment"
```

### Task 5: Add checkout success bridge endpoint for automatic sign-in

**Files:**
- Modify: `backend/src/routes/billing.ts`
- Modify: `backend/src/routes/__tests__/billing.test.ts`

**Step 1: Write failing tests**
```ts
it('GET /v1/billing/checkout-result/:sessionId returns pending until provisioning complete', async () => { ... });
it('returns magic link/auth redirect once provisioning is ready and token is valid', async () => { ... });
```

**Step 2: Run billing tests and verify failure**
Run: `cd backend && npm test -- --runInBand src/routes/__tests__/billing.test.ts`
Expected: FAIL on missing route/behavior.

**Step 3: Write minimal endpoint**
```ts
billingRouter.get('/checkout-result/:sessionId', async (req, res) => {
  // verify signup token, intent status
  // if pending -> { ready:false }
  // if consumed -> generate supabase admin magic link (redirectTo /app), return { ready:true, redirectUrl }
});
```

**Step 4: Re-run billing tests**
Expected: PASS.

**Step 5: Commit**
```bash
git add backend/src/routes/billing.ts backend/src/routes/__tests__/billing.test.ts
git commit -m "feat(billing): add checkout success bridge status endpoint"
```

### Task 6: Build `/start-signup` page and wire pricing plan selection

**Files:**
- Create: `frontend/src/app/start-signup/page.tsx`
- Create: `frontend/src/app/start-signup/start-signup.module.css`
- Modify: `frontend/src/app/pricing/page.tsx`
- Modify: `frontend/src/lib/services/api.ts`
- Modify: `frontend/src/lib/types/billing.ts`

**Step 1: Write failing UI behavior checks (manual + compile)**
Run: `cd frontend && npm run build`
Expected: FAIL after adding new API type usage stubs.

**Step 2: Add minimal frontend API contract**
```ts
export interface StartSignupCheckoutRequest { planCode; email; firstName; lastName; dateOfBirth; password; }
export async function startSignupCheckout(payload: StartSignupCheckoutRequest): Promise<{ url: string }> { ... }
```

**Step 3: Implement `/start-signup` page**
```tsx
// Minimal header: only PresentPro brand
// Form fields: email, firstName, lastName, dateOfBirth, password, confirmPassword
// Submit -> startSignupCheckout -> redirect to Stripe url
```

**Step 4: Update pricing CTA**
```tsx
// pricing subscribe click -> router.push(`/start-signup?plan=${selectedPlanCode}`)
```

**Step 5: Commit**
```bash
git add frontend/src/app/start-signup/page.tsx frontend/src/app/start-signup/start-signup.module.css frontend/src/app/pricing/page.tsx frontend/src/lib/services/api.ts frontend/src/lib/types/billing.ts
git commit -m "feat(frontend): add start-signup page and pricing handoff"
```

### Task 7: Add `/checkout/success` auto-redirect page and retire `/complete-account` flow

**Files:**
- Create: `frontend/src/app/checkout/success/page.tsx`
- Modify: `frontend/src/lib/services/api.ts`
- Modify: `frontend/src/app/complete-account/page.tsx`

**Step 1: Write failing compile check for new endpoint client**
Run: `cd frontend && npm run build`
Expected: FAIL before API function/page implementation.

**Step 2: Add checkout-result API client**
```ts
export async function getCheckoutResult(sessionId: string, signupToken: string): Promise<{ready:boolean; redirectUrl?:string}> { ... }
```

**Step 3: Implement success bridge page**
```tsx
// read session_id + st from query
// poll getCheckoutResult every 1-2s up to timeout
// on ready + redirectUrl -> window.location.href = redirectUrl
// fallback message + button to /login
```

**Step 4: Convert `/complete-account` page to redirect/fallback**
```tsx
// if accessed directly, redirect to /pricing (or informational fallback)
```

**Step 5: Commit**
```bash
git add frontend/src/app/checkout/success/page.tsx frontend/src/lib/services/api.ts frontend/src/app/complete-account/page.tsx
git commit -m "feat(frontend): add checkout success bridge and retire complete-account"
```

### Task 8: Update middleware/paywall and finalize verification

**Files:**
- Modify: `frontend/middleware.ts`
- Modify: `frontend/src/app/app/layout.tsx`
- Modify: `backend/src/middleware/billingAccess.ts`
- Modify: `docs/plans/2026-02-08-stripe-billing-paywall-plan.md` (append refactor notes)

**Step 1: Write failing behavior checks**
Run: `cd backend && npm test -- --runInBand src/routes/__tests__/billing.test.ts`
Expected: Add test for unpaid access redirecting to `/pricing`; should fail if behavior diverges.

**Step 2: Apply minimal policy changes**
```ts
// /app requires active entitlement
// keep redirects to /pricing
// ensure no setup paths live under /app
```

**Step 3: Run full verification**
Run: `cd backend && npm test`
Expected: all suites PASS.

**Step 4: Run frontend verification**
Run: `cd frontend && npm run lint && npm run build`
Expected: lint clean, build success.

**Step 5: Commit**
```bash
git add frontend/middleware.ts frontend/src/app/app/layout.tsx backend/src/middleware/billingAccess.ts docs/plans/2026-02-08-stripe-billing-paywall-plan.md
git commit -m "refactor(billing): enforce start-signup to stripe-confirmed provisioning flow"
```

### Task 9: Operator runbook and env contract update

**Files:**
- Modify: `backend/.env.example` (or equivalent env docs in repo)
- Modify: `README.md`

**Step 1: Write failing checklist (manual)**
- Missing `BILLING_SIGNUP_ENCRYPTION_KEY` should fail startup when Stripe is enabled.

**Step 2: Implement env documentation and validation**
```env
BILLING_SIGNUP_ENCRYPTION_KEY=<base64-32-byte-key>
```
```ts
// backend/src/env.ts -> require key when STRIPE_SECRET_KEY is present
```

**Step 3: Verify backend startup behavior**
Run: `cd backend && npm test -- --runInBand src/__tests__/env.billing.test.ts`
Expected: PASS with updated env rules.

**Step 4: Verify docs consistency**
Run: `grep -n "BILLING_SIGNUP_ENCRYPTION_KEY" README.md backend/.env.example`
Expected: key documented in both places.

**Step 5: Commit**
```bash
git add backend/src/env.ts backend/.env.example README.md
git commit -m "docs(env): document encryption key for start-signup flow"
```

---

## Final Verification Gate

Run all:
```bash
cd backend && npm test
cd frontend && npm run lint && npm run build
```

Expected:
- Backend tests all pass.
- Frontend lint/build pass.
- Manual flow works:
  1. `/pricing` select plan -> `/start-signup?plan=...`
  2. submit form -> Stripe checkout
  3. pay -> `/checkout/success?...`
  4. auto redirect/auth -> `/app`
  5. user has active entitlement and no free access path.

