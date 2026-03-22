# Pricing, Auth, and Direct Purchase Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Remove beta/waitlist purchase blockers, make `/pricing` a direct-buy path, and add Supabase Google OAuth without breaking the existing Stripe signup flow.

**Architecture:** Keep the existing paid funnel shape: `/pricing` -> `/start-signup` -> Stripe Checkout -> `/checkout/success` -> authenticated app. Remove the old beta gate branches instead of forcing an env flag on forever, delete dead waitlist infrastructure, and change auth redirect defaults so unpaid users land on `/pricing` unless they explicitly asked for a `/demo/*` route. Add Google OAuth through Supabase PKCE with a dedicated `/auth/callback` route and shared frontend button UI.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Supabase SSR/Auth, Express, Stripe, Jest, Node `tsx --test`

---

## Intent Summary

Problem statement:
- `/pricing` still contains beta/demo-first logic and CTA copy that does not match a direct purchase flow.
- Backend billing routes still hard-block checkout and billing portal access behind `SIGNUPS_AND_BILLING_ENABLED`.
- The repo still contains dead waitlist UI/API code.
- Unpaid auth redirects still default to `/demo`, which conflicts with the requested direct-purchase funnel.
- Google OAuth cannot work yet because the repo does not contain a Supabase auth callback route.

User-visible outcome:
- Visitors can buy directly from `/pricing`.
- Existing users can upgrade from profile without beta blockers.
- New users can complete the Stripe purchase funnel without waitlist/demo detours.
- Users can sign in with Google through Supabase.

Non-goals:
- Do not redesign plan pricing, quotas, or Stripe product structure.
- Do not redesign the demo product area unless a redirect path explicitly needs to stop blocking purchase.
- Do not add Google OAuth to the pre-checkout `/start-signup` form in v1 unless the user explicitly wants social-auth-first purchasing.

Security implications:
- OAuth redirect handling must validate destination paths and exchange the auth code server-side.
- Billing/auth changes remain high risk because they touch entitlement and identity flow.
- Delete dead waitlist surface area instead of leaving stale public endpoints around.

Performance considerations:
- Keep pricing and auth logic simple; do not add extra round-trips in the hot purchase path.
- Reuse existing billing status calls and avoid duplicating entitlement checks.

Failure behavior summary:
- If Stripe is misconfigured, billing routes must still fail closed with existing `503` behavior.
- If Google OAuth setup is incomplete, the button should show a safe error or remain hidden behind env validation during rollout.
- OAuth callback should redirect to `/login?error=...` or `/pricing?error=...` on code exchange failure rather than looping.

## Manual Prerequisites For User

These dashboard actions must be completed before Task 5 verification:

1. In Supabase Dashboard, open `Authentication -> Providers -> Google`.
2. Enable the Google provider.
3. Copy the Supabase callback URL shown there. It will look like:

```text
https://<supabase-project-ref>.supabase.co/auth/v1/callback
```

4. In Google Cloud Console, open `APIs & Services -> Credentials`.
5. Create or update a `Web application` OAuth client.
6. Add authorized JavaScript origins:

```text
http://localhost:3000
https://<your-production-domain>
```

7. Add the Supabase callback URL from step 3 as an authorized redirect URI.
8. If the OAuth consent screen is still in testing mode, add the emails that need to test Google sign-in.
9. Paste the Google client ID and client secret into the Supabase Google provider settings and save.
10. In Supabase Dashboard, open `Authentication -> URL Configuration`.
11. Set the Site URL to the primary app URL.
12. Add redirect URLs for the app callback route that will be created in Task 5:

```text
http://localhost:3000/auth/callback
https://<your-production-domain>/auth/callback
```

13. Send the implementer confirmation of:
- the production domain to use for redirects
- whether local dev is still `http://localhost:3000`
- whether Google OAuth should appear on `/login` only or on both `/login` and `/demo/auth`

## Confirmations Needed Before Implementation

1. `/pricing` does not currently contain a separate “demo section” CTA in [PricingPageClient.tsx](/Users/harshit/coding/presentpro-web/frontend/src/app/pricing/PricingPageClient.tsx). Confirm which exact element should change beyond the plan-card CTA.
Recommendation: use `Buy Now` anywhere on `/pricing` that currently routes a purchase-intent user into demo/signup.

2. Confirm Google button scope.
Recommendation: add `Continue with Google` to [LoginForm.tsx](/Users/harshit/coding/presentpro-web/frontend/src/app/login/LoginForm.tsx) and [DemoAuthClient.tsx](/Users/harshit/coding/presentpro-web/frontend/src/app/demo/auth/DemoAuthClient.tsx), but do not put Google OAuth on [start-signup/page.tsx](/Users/harshit/coding/presentpro-web/frontend/src/app/start-signup/page.tsx) in v1 because that flow currently depends on collecting password/DOB before checkout.

### Task 1: Remove `/pricing` Beta Branches And Update CTA Copy

**Files:**
- Modify: `frontend/src/app/pricing/PricingPageClient.tsx`
- Modify: `frontend/src/lib/__tests__/topbarSource.test.ts`
- Verify context: `frontend/src/app/pricing/page.tsx`

**Step 1: Write the failing source test**

Add assertions in `frontend/src/lib/__tests__/topbarSource.test.ts` that:
- `/pricing` no longer imports or references `isSignupsAndBillingEnabled`
- `/pricing` no longer renders `Try PresentPro`
- `/pricing` renders `Buy Now`
- `/pricing` no longer pushes purchase intent to `/demo`

Example assertion shape:

```ts
assert.doesNotMatch(pricingPageSource, /isSignupsAndBillingEnabled/);
assert.doesNotMatch(pricingPageSource, /Try PresentPro/);
assert.match(pricingPageSource, /Buy Now/);
assert.doesNotMatch(pricingPageSource, /router\.push\(['"]\/demo['"]\)/);
```

**Step 2: Run test to verify it fails**

Run:

```bash
cd frontend && npx tsx --test src/lib/__tests__/topbarSource.test.ts
```

Expected: FAIL because the current file still contains beta gating and `Try PresentPro`.

**Step 3: Write minimal implementation**

In `frontend/src/app/pricing/PricingPageClient.tsx`:
- remove `isSignupsAndBillingEnabled` import and all flag-driven branches
- always allow unauthenticated users to go to `/start-signup?plan=...`
- keep signed-in users on the checkout-session path
- change purchase CTA text to `Buy Now`
- change promo/footer copy so it no longer references demo-first upgrade behavior

Minimal target shape:

```ts
const isDisabled = loading !== null || isCheckingPlan || disabledReason !== null;

if (signedIn) {
  const { url } = await createCheckoutSession(planCode);
  window.location.href = url;
} else {
  router.push(`/start-signup?plan=${encodeURIComponent(planCode)}`);
}
```

**Step 4: Run test to verify it passes**

Run:

```bash
cd frontend && npx tsx --test src/lib/__tests__/topbarSource.test.ts
```

Expected: PASS

**Step 5: Commit**

```bash
git add frontend/src/app/pricing/PricingPageClient.tsx frontend/src/lib/__tests__/topbarSource.test.ts
git commit -m "feat: open direct purchase flow from pricing"
```

### Task 2: Remove Billing Availability Gates From Frontend And Backend

**Files:**
- Modify: `frontend/src/app/start-signup/page.tsx`
- Modify: `frontend/src/app/app/profile/BillingCard.tsx`
- Modify: `backend/src/routes/billing.ts`
- Modify: `backend/src/routes/__tests__/billing.test.ts`
- Modify: `frontend/.env.example`
- Modify: `backend/.env.example`
- Delete: `frontend/src/lib/featureFlags.ts` if no references remain after cleanup

**Step 1: Write the failing tests**

Update `backend/src/routes/__tests__/billing.test.ts` so the old `returns 403 when signup and checkout are paused` test is replaced with coverage for the new invariant:
- authenticated checkout works when Stripe is configured
- start-signup works when Stripe is configured
- billing portal still returns `503` if Stripe is not configured

Also extend `frontend/src/lib/__tests__/topbarSource.test.ts` or a new source test so `start-signup/page.tsx` no longer renders a `Signup is paused` panel.

Example backend expectation:

```ts
expect(res.status).toBe(200);
expect(res.body.url).toBe('https://checkout.stripe.com/test_session');
```

**Step 2: Run tests to verify they fail**

Run:

```bash
cd backend && npm test -- --runInBand billing.test.ts
cd frontend && npx tsx --test src/lib/__tests__/topbarSource.test.ts
```

Expected:
- backend test fails because route still returns beta `403`
- frontend test fails because start-signup still has the paused-state branch

**Step 3: Write minimal implementation**

Implement:
- remove `SIGNUPS_AND_BILLING_ENABLED` checks from `backend/src/routes/billing.ts`
- remove the paused-state branch from `frontend/src/app/start-signup/page.tsx`
- remove the disabled/beta messaging from `frontend/src/app/app/profile/BillingCard.tsx`
- delete `frontend/src/lib/featureFlags.ts` if it becomes unused
- remove `NEXT_PUBLIC_SIGNUPS_AND_BILLING_ENABLED` and `SIGNUPS_AND_BILLING_ENABLED` from env examples

Minimal backend target:

```ts
if (!isStripeEnabled()) {
  res.status(503).json({ error: 'Billing is not configured' });
  return;
}
```

**Step 4: Run tests to verify they pass**

Run:

```bash
cd backend && npm test -- --runInBand billing.test.ts
cd frontend && npx tsx --test src/lib/__tests__/topbarSource.test.ts
```

Expected: PASS

**Step 5: Commit**

```bash
git add backend/src/routes/billing.ts backend/src/routes/__tests__/billing.test.ts frontend/src/app/start-signup/page.tsx frontend/src/app/app/profile/BillingCard.tsx frontend/.env.example backend/.env.example
git add -u frontend/src/lib/featureFlags.ts
git commit -m "feat: remove beta billing gates"
```

### Task 3: Delete Dead Waitlist Surface Area

**Files:**
- Delete: `backend/src/routes/waitlist.ts`
- Modify: `backend/src/routes/index.ts`
- Delete: `backend/src/routes/__tests__/waitlist.test.ts`
- Modify: `backend/src/routes/__tests__/billing.test.ts`
- Modify: `frontend/src/lib/services/api.ts`
- Delete: `frontend/src/lib/types/waitlist.ts`
- Delete: `frontend/src/components/waitlist/WaitlistButtonLink.tsx`
- Delete: `frontend/src/components/waitlist/WaitlistModal.module.css`
- Delete: `frontend/src/components/waitlist/WaitlistModal.tsx`
- Delete: `frontend/src/components/waitlist/WaitlistOpenButton.tsx`
- Delete: `frontend/src/components/waitlist/WaitlistProvider.tsx`

**Step 1: Write the failing regression test**

Add or tighten source assertions so no frontend waitlist import path remains and no backend route index mounts `/waitlist`.

Example assertions:

```ts
assert.doesNotMatch(pricingPageSource, /waitlist/i);
expect(indexSource).not.toMatch(/v1Router\.use\('\/waitlist'/);
```

If needed, add a tiny backend route-index source test instead of relying on runtime coverage.

**Step 2: Run tests to verify they fail**

Run:

```bash
cd frontend && npx tsx --test src/lib/__tests__/topbarSource.test.ts
cd backend && npm test -- --runInBand waitlist.test.ts billing.test.ts
```

Expected: FAIL because the route and dead client API/types still exist.

**Step 3: Write minimal implementation**

Implement:
- unmount `/v1/waitlist` in `backend/src/routes/index.ts`
- delete the waitlist route and test
- remove `submitWaitlistEntry` and waitlist types from frontend API layer
- delete the unused waitlist component directory
- remove stale waitlist mocks from backend route tests if they become unnecessary

**Step 4: Run tests to verify they pass**

Run:

```bash
cd frontend && npx tsx --test src/lib/__tests__/topbarSource.test.ts
cd backend && npm test -- --runInBand billing.test.ts
```

Expected: PASS

**Step 5: Commit**

```bash
git add backend/src/routes/index.ts backend/src/routes/__tests__/billing.test.ts frontend/src/lib/services/api.ts frontend/src/lib/__tests__/topbarSource.test.ts
git add -u backend/src/routes/waitlist.ts backend/src/routes/__tests__/waitlist.test.ts frontend/src/lib/types/waitlist.ts frontend/src/components/waitlist
git commit -m "chore: remove waitlist code paths"
```

### Task 4: Change Auth Redirect Defaults From Demo-First To Pricing-First

**Files:**
- Modify: `frontend/src/lib/auth/resolvePostAuthPath.ts`
- Modify: `frontend/src/app/login/actions.ts`
- Modify: `frontend/src/app/demo/auth/actions.ts`
- Modify: `frontend/middleware.ts`
- Modify: `frontend/src/lib/__tests__/authRedirects.test.ts`

**Step 1: Write the failing tests**

Update `frontend/src/lib/__tests__/authRedirects.test.ts` so unpaid users:
- still keep explicit `/demo/*` requests
- default to `/pricing` for non-demo requests
- do not get forced to `/demo` after normal login

Example assertions:

```ts
assert.equal(
  resolvePostAuthPath({ isPaid: false, requestedPath: "/app/history" }),
  "/pricing"
);

assert.equal(
  resolvePostAuthPath({ isPaid: false, requestedPath: "/pricing" }),
  "/pricing"
);
```

**Step 2: Run test to verify it fails**

Run:

```bash
cd frontend && npx tsx --test src/lib/__tests__/authRedirects.test.ts
```

Expected: FAIL because unpaid users currently default to `/demo`.

**Step 3: Write minimal implementation**

Implement:
- change `resolvePostAuthPath()` default unpaid destination to `/pricing`
- keep `/demo/*` passthrough for explicit demo flows
- update middleware redirect behavior for authenticated users hitting `/login` or `/signup` so unpaid users go to `/pricing`, not `/demo`
- keep protected demo route behavior unchanged

Minimal target:

```ts
if (params.isPaid) {
  return requestedPath.startsWith("/app") ? requestedPath : "/app";
}

if (isSafeDemoPath) {
  return requestedPath;
}

return "/pricing";
```

**Step 4: Run test to verify it passes**

Run:

```bash
cd frontend && npx tsx --test src/lib/__tests__/authRedirects.test.ts
```

Expected: PASS

**Step 5: Commit**

```bash
git add frontend/src/lib/auth/resolvePostAuthPath.ts frontend/src/app/login/actions.ts frontend/src/app/demo/auth/actions.ts frontend/middleware.ts frontend/src/lib/__tests__/authRedirects.test.ts
git commit -m "feat: route unpaid auth users to pricing"
```

### Task 5: Add Supabase Google OAuth With A Safe Callback Route

**Files:**
- Create: `frontend/src/app/auth/callback/route.ts`
- Create: `frontend/src/components/auth/GoogleOAuthButton.tsx`
- Modify: `frontend/src/app/login/LoginForm.tsx`
- Modify: `frontend/src/app/demo/auth/DemoAuthClient.tsx` if approved
- Modify: `frontend/src/app/auth.module.css`
- Modify: `frontend/src/app/demo/auth/auth.module.css` if approved
- Create: `frontend/src/lib/__tests__/googleOAuthSource.test.ts`

**Step 1: Write the failing source tests**

Create `frontend/src/lib/__tests__/googleOAuthSource.test.ts` with assertions that:
- login form renders `Continue with Google`
- the shared button calls `supabase.auth.signInWithOAuth({ provider: "google" })`
- callback route exists and exchanges the auth code for a session

Example assertion shape:

```ts
assert.match(loginFormSource, /Continue with Google/);
assert.match(buttonSource, /signInWithOAuth\\(\\{\\s*provider: ['"]google['"]/);
assert.match(callbackRouteSource, /exchangeCodeForSession/);
```

**Step 2: Run test to verify it fails**

Run:

```bash
cd frontend && npx tsx --test src/lib/__tests__/googleOAuthSource.test.ts
```

Expected: FAIL because none of these files exist yet.

**Step 3: Write minimal implementation**

Implement a shared button component that:
- gets the browser Supabase client
- calls `supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo } })`
- uses `window.location.origin + "/auth/callback?next=..."` as the redirect target

Implement callback route:
- read `code` and `next` from the request URL
- create the server Supabase client
- call `exchangeCodeForSession(code)`
- validate `next` using the same safe-path rules as existing auth flows
- redirect paid users to `/app` or requested `/app/*`
- redirect unpaid users to `/pricing` unless `next` is an approved `/demo/*` path

Minimal target shape:

```ts
const supabase = await createSupabaseServerClient();
if (code) {
  await supabase.auth.exchangeCodeForSession(code);
}
return NextResponse.redirect(new URL(safeNextPath, request.url));
```

**Step 4: Run tests to verify they pass**

Run:

```bash
cd frontend && npx tsx --test src/lib/__tests__/googleOAuthSource.test.ts
cd frontend && npx tsx --test src/lib/__tests__/authRedirects.test.ts
```

Expected: PASS

**Step 5: Commit**

```bash
git add frontend/src/app/auth/callback/route.ts frontend/src/components/auth/GoogleOAuthButton.tsx frontend/src/app/login/LoginForm.tsx frontend/src/app/auth.module.css frontend/src/lib/__tests__/googleOAuthSource.test.ts
git add frontend/src/app/demo/auth/DemoAuthClient.tsx frontend/src/app/demo/auth/auth.module.css
git commit -m "feat: add google oauth sign in"
```

### Task 6: End-To-End Verification And Review Checklist

**Files:**
- Verify: `frontend/src/app/pricing/PricingPageClient.tsx`
- Verify: `frontend/src/app/start-signup/page.tsx`
- Verify: `frontend/src/app/login/LoginForm.tsx`
- Verify: `frontend/src/app/auth/callback/route.ts`
- Verify: `backend/src/routes/billing.ts`
- Verify: `frontend/middleware.ts`

**Step 1: Run targeted automated verification**

Run:

```bash
cd frontend && npx tsx --test src/lib/__tests__/topbarSource.test.ts src/lib/__tests__/authRedirects.test.ts src/lib/__tests__/googleOAuthSource.test.ts
cd backend && npm test -- --runInBand billing.test.ts
```

Expected: PASS

**Step 2: Run broader safety checks**

Run:

```bash
cd frontend && npm run lint
cd frontend && npm run build
cd backend && npm run build
```

Expected: PASS

**Step 3: Manual verification**

Check these flows:
- logged-out user on `/pricing` clicks `Buy Now` and lands on `/start-signup?plan=...`
- logged-in unpaid user on `/pricing` clicks `Buy Now` and is sent to Stripe Checkout
- logged-in unpaid user visiting `/login` is redirected to `/pricing`
- explicit demo request `/demo/auth?next=/demo/session` still lands in demo
- Google sign-in from `/login` returns to the correct destination after `/auth/callback`
- profile billing upgrade modal starts checkout directly without beta messaging

**Step 4: Run the engineering review checklist**

Review against:
- `docs/engineering/ARCHITECTURE_IMPLEMENTATION_GUIDE.md`
- `docs/engineering/SECURITY_AND_AI_SAFETY_STANDARD.md`
- `docs/engineering/PERFORMANCE_AND_COMPLEXITY_STANDARD.md`
- `docs/engineering/ENGINEERING_PUSHBACK_AND_REVIEW_STANDARD.md`

Record:
- commands executed
- manual paths checked
- residual risks
- whether Google OAuth was enabled on `/login` only or also `/demo/auth`

**Step 5: Commit**

```bash
git add .
git commit -m "test: verify direct purchase and google auth rollout"
```
