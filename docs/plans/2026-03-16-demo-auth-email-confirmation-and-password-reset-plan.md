# Demo And Paid Auth Email Confirmation And Password Reset Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add production-ready auth email delivery through Supabase Auth + Resend SMTP, require email confirmation before demo access and before any authenticated paid-app access, and add shared password reset flows without adding pre-payment friction to the paid signup funnel.

**Architecture:** Keep Supabase Auth as the identity and token system, move delivery to custom SMTP backed by Resend, and split the flow by origin. Demo email/password signups continue to create unconfirmed users immediately and wait on `/demo/check-email`. Paid `/start-signup` collects only email, password, and legal acceptance before checkout; after successful payment the backend provisions the user in an unconfirmed state, sends a confirmation email through Supabase, lands the user on a post-payment verify screen, and blocks `/app/*` plus demo access until confirmation completes.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Supabase SSR/Auth, Express, Stripe, Jest, Node `tsx --test`, Resend SMTP, CSS Modules.

---

## Intent Summary

Problem statement:
- Demo email/password signup in [actions.ts](/Users/harshit/coding/presentpro-web/frontend/src/app/demo/auth/actions.ts) currently signs the user in immediately or falls back to a generic notice; it does not enforce email confirmation before demo start.
- The paid `/start-signup` funnel currently collects more data than necessary before checkout and the webhook provisions paid accounts as already confirmed in [billing.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/billing.ts), which is the opposite of the new product rule.
- The current checkout success flow in [page.tsx](/Users/harshit/coding/presentpro-web/frontend/src/app/checkout/success/page.tsx) assumes paid signup ends in immediate sign-in or login, not a mandatory post-payment verify screen.
- There is no shared password reset flow exposed from both `/login` and `/demo/auth`.
- The current email callback route in [route.ts](/Users/harshit/coding/presentpro-web/frontend/src/app/auth/callback/route.ts) is OAuth-specific and should stay that way.

User-visible outcome:
- Demo email/password users must confirm their email before they can access demo session routes.
- Paid `/start-signup` users can go straight to Stripe checkout without email confirmation friction.
- After payment, paid users land on a verify-email screen and cannot access any authenticated app routes until their email is confirmed.
- Demo access remains blocked for unverified users no matter whether the account originated from demo or paid signup.
- `/start-signup` collects only email, password, and legal acceptance before checkout; first name, last name, and date of birth are collected after payment via the existing profile-completion flow.
- Users can request a password reset from both `/login` and `/demo/auth`.
- Auth emails send through `PresentPro <auth@presentpro.coach>` via Resend SMTP.

Non-goals:
- Do not build a custom token issuance system with the Resend API.
- Do not redesign Stripe pricing, subscription lifecycle, or Google OAuth.
- Do not add pre-payment collection of first name, last name, or date of birth back into `/start-signup`.
- Do not put raw email addresses into URLs.
- Do not use a public email-state lookup endpoint that exposes confirmed-vs-unconfirmed account status.

Data flow summary:
- Demo email/password signup uses `supabase.auth.signUp(...)` with metadata describing the auth flow origin and a shared email confirmation callback.
- Demo pending email state is stored client-side only for UI display and resend/change-email affordances; the callback route must not depend on local storage to choose the post-confirmation destination.
- Paid `/start-signup` stores only minimal signup intent data before checkout: plan, email, encrypted password, legal acceptance timestamp, and a signup token for the checkout success bridge.
- After Stripe checkout succeeds, the billing webhook provisions entitlement, creates or updates the auth user in an unconfirmed state, sends a Supabase confirmation email using the admin confirmation-link flow, and marks the signup intent consumed.
- The checkout success bridge redirects paid signups to `/verify-email`, not `/app` or `/login`.
- Shared `/auth/confirm` verifies the Supabase token server-side, loads the authenticated user, reads trusted user metadata to determine whether the origin was demo or paid signup, and redirects accordingly.

Security implications:
- Email confirmation and recovery links must be verified server-side through Supabase token verification, not by trusting query params.
- Auth flow origin must come from trusted server-readable state such as `user_metadata`, not client-only local storage.
- Unverified users must be blocked server-side from `/app/*` and protected demo routes even if they already have a paid entitlement.
- Password reset and resend-confirmation entry points remain abuse-prone and require explicit rate limiting plus generic client-facing errors.

Performance considerations:
- Keep the paid verification gate in middleware and narrow route handlers; do not add extra pre-payment round-trips to the Stripe funnel.
- Reuse the existing checkout-result bridge rather than adding a second polling channel for post-payment provisioning.
- Keep new server-side lookups narrow: confirmation status, entitlement state, and profile-completion state only.

Failure behavior summary:
- If Resend SMTP is misconfigured, signup/reset/confirmation actions fail safely with generic UI messages and server-side logs.
- If a confirmation or recovery token is expired or invalid, redirect to a recoverable screen with resend/reset options instead of a dead end.
- If local demo pending-email state is missing, `/demo/check-email` degrades to generic copy and a change-email path rather than crashing.
- If paid provisioning succeeds but confirmation email dispatch fails, keep the entitlement, route the user to `/verify-email`, and offer resend rather than silently granting app access.

## Locked Product Decisions

- Keep **Supabase Auth + Resend SMTP**, not a custom Resend API auth pipeline.
- `/signup` remains non-material and can continue redirecting to `/pricing`.
- Require email confirmation before **demo session access**.
- Require email confirmation before **any `/app/*` access** for paid signups created through `/start-signup`.
- Do **not** require email confirmation before reaching **Stripe checkout** in `/start-signup`.
- Do **not** require email confirmation for **Google auth** before checkout initiation, but if the resulting account is unverified after paid provisioning it still cannot access `/app/*`.
- `/start-signup` collects only **email**, **password**, and **legal acceptance** before checkout.
- Collect **first name**, **last name**, and **date of birth** after payment through the existing paid profile-completion path.
- Demo access must stay blocked for unverified users regardless of whether the account started in demo or paid signup.
- Use one shared email confirmation callback route.
- Keep `/auth/callback` dedicated to OAuth code exchange.
- Add password reset entry points on both `/login` and `/demo/auth`.
- Use a dedicated post-payment verify screen for paid signups.
- Do not put raw email in the URL.
- Add app-layer rate limiting for resend confirmation and forgot-password requests.

## Implementation Stance

- Remove the previously proposed public `auth-support` endpoint. The product can tolerate generic existing-account messaging; the security cost of exposing confirmed-vs-unconfirmed state publicly is too high.
- Use trusted user metadata such as `auth_flow_origin: "demo" | "paid_signup"` to decide post-confirmation redirects in `/auth/confirm`.
- Keep demo pending-email storage client-side only for UI convenience. Do not depend on it for security, routing, or confirmation success detection.
- For paid post-checkout confirmation, do not rely on `admin.createUser(... email_confirm: false)` alone. It creates an unconfirmed user but does not send the verification email; the plan must use the Supabase admin confirmation-link flow so the email is actually delivered.
- Reuse the existing `billing_signup_intents` + checkout result token bridge so the paid success page can safely show verify-email UI without requiring an auth session.
- Reuse the existing `requires_profile_completion` behavior after confirmation instead of inventing a second profile-onboarding system.

## Manual Prerequisites For User

These dashboard actions must be completed before final verification:

1. In Resend, keep the verified domain `presentpro.coach` active.
2. In Supabase Dashboard, open `Authentication -> Email`.
3. Enable custom SMTP using Resend SMTP credentials from the Resend dashboard.
4. Set the sender to:

```text
PresentPro <auth@presentpro.coach>
```

5. In Supabase Dashboard, configure auth email templates for:
- confirmation
- recovery

6. Update template links so they target the shared app confirmation route created in this plan.
7. In Supabase `Authentication -> URL Configuration`, include the local and production variants of:
- `/auth/confirm`
- `/reset-password`
- `/demo/check-email`
- `/verify-email`

## Task 1: Add Shared Auth Email Flow Helpers And Focused Tests

**Files:**
- Create: `frontend/src/lib/auth/authEmailRedirects.ts`
- Create: `frontend/src/lib/auth/authFlowMetadata.ts`
- Create: `frontend/src/lib/auth/demoPendingEmailStorage.ts`
- Create: `frontend/src/lib/__tests__/authEmailRedirects.test.ts`
- Create: `frontend/src/lib/__tests__/authFlowMetadata.test.ts`
- Create: `frontend/src/lib/__tests__/demoPendingEmailStorage.test.ts`
- Verify context: `frontend/src/lib/demo/wizardStorage.ts`
- Verify context: `frontend/src/lib/auth/resolvePostAuthPath.ts`

**Step 1: Write the failing tests**

Add focused tests for:
- trusted auth-flow origin parsing and validation
- building safe confirmation and recovery destinations
- masking and reading/writing pending demo email state without using the URL
- ensuring demo pending-email state is display-only and does not encode routing authority

**Step 2: Run tests to verify they fail**

Run:

```bash
cd frontend && npx tsx --test src/lib/__tests__/authEmailRedirects.test.ts src/lib/__tests__/authFlowMetadata.test.ts src/lib/__tests__/demoPendingEmailStorage.test.ts
```

Expected: FAIL because the helper modules do not exist yet.

**Step 3: Write the minimal implementation**

Implement:
- a helper that centralizes safe auth-email callback destinations
- a helper for trusted `auth_flow_origin` metadata values
- a small pending-email storage helper used only by the demo check-email UI

Keep the demo storage payload narrow:

```ts
type PendingDemoEmailState = {
  email: string;
  nextPath: string;
  savedAt: number;
};
```

Do not store the password.

**Step 4: Run tests to verify they pass**

Run:

```bash
cd frontend && npx tsx --test src/lib/__tests__/authEmailRedirects.test.ts src/lib/__tests__/authFlowMetadata.test.ts src/lib/__tests__/demoPendingEmailStorage.test.ts
```

Expected: PASS

**Step 5: Commit**

```bash
git add frontend/src/lib/auth/authEmailRedirects.ts frontend/src/lib/auth/authFlowMetadata.ts frontend/src/lib/auth/demoPendingEmailStorage.ts frontend/src/lib/__tests__/authEmailRedirects.test.ts frontend/src/lib/__tests__/authFlowMetadata.test.ts frontend/src/lib/__tests__/demoPendingEmailStorage.test.ts
git commit -m "feat: add auth email flow helper primitives"
```

## Task 2: Refactor Demo Email/Password Signup Into A Confirmation-Gated Flow

**Files:**
- Modify: `frontend/src/app/demo/auth/actions.ts`
- Modify: `frontend/src/app/demo/auth/DemoAuthClient.tsx`
- Modify: `frontend/src/app/demo/auth/auth.module.css`
- Modify: `frontend/src/lib/utils/rateLimit.ts`
- Create: `frontend/src/lib/__tests__/demoAuthEmailSource.test.ts`
- Verify context: `frontend/src/app/login/actions.ts`
- Verify context: `frontend/src/lib/demo/wizardStorage.ts`

**Step 1: Write the failing test**

Add focused coverage for:
- new demo email/password signup storing pending demo email state and routing to `/demo/check-email`
- demo signups writing `auth_flow_origin: "demo"` metadata
- existing-account handling staying generic and offering reset/resend paths without a public email-state lookup
- demo Google auth remaining available and not blocked by confirmation-specific logic
- resend/reset rate-limit constants existing

**Step 2: Run test to verify it fails**

Run:

```bash
cd frontend && npx tsx --test src/lib/__tests__/demoAuthEmailSource.test.ts
```

Expected: FAIL because the current flow still signs in immediately or returns a generic notice.

**Step 3: Write the minimal implementation**

Refactor [actions.ts](/Users/harshit/coding/presentpro-web/frontend/src/app/demo/auth/actions.ts) so that it:
- still validates email, password, and legal acceptance server-side
- calls `supabase.auth.signUp(...)` with demo metadata and the shared confirmation redirect target
- stores pending demo email state for the follow-up page
- redirects new demo email/password users to `/demo/check-email`
- never auto-starts the demo session before email confirmation

Keep the client aligned with the new result shapes:
- password reset entry point stays available
- resend-confirmation messaging lives on `/demo/check-email`
- no sign-in shortcut is introduced for unverified users

**Step 4: Run test to verify it passes**

Run:

```bash
cd frontend && npx tsx --test src/lib/__tests__/demoAuthEmailSource.test.ts src/lib/__tests__/authEmailRedirects.test.ts src/lib/__tests__/demoPendingEmailStorage.test.ts
```

Expected: PASS

**Step 5: Commit**

```bash
git add frontend/src/app/demo/auth/actions.ts frontend/src/app/demo/auth/DemoAuthClient.tsx frontend/src/app/demo/auth/auth.module.css frontend/src/lib/utils/rateLimit.ts frontend/src/lib/__tests__/demoAuthEmailSource.test.ts
git commit -m "feat: gate demo password signup behind email confirmation"
```

## Task 3: Build `/demo/check-email` And Shared Password-Reset Entry Points

**Files:**
- Create: `frontend/src/app/demo/check-email/page.tsx`
- Create: `frontend/src/app/demo/check-email/DemoCheckEmailClient.tsx`
- Create: `frontend/src/app/demo/check-email/actions.ts`
- Create: `frontend/src/app/demo/check-email/check-email.module.css`
- Modify: `frontend/src/app/login/LoginForm.tsx`
- Create: `frontend/src/app/forgot-password/page.tsx`
- Create: `frontend/src/app/forgot-password/ForgotPasswordClient.tsx`
- Create: `frontend/src/app/forgot-password/actions.ts`
- Create: `frontend/src/lib/__tests__/demoCheckEmailSource.test.ts`
- Create: `frontend/src/lib/__tests__/passwordResetSource.test.ts`
- Verify context: `frontend/src/app/demo/auth/page.tsx`

**Step 1: Write the failing tests**

Add focused coverage for:
- masked email rendering on `/demo/check-email`
- resend confirmation action and cooldown copy
- change-email navigation back to `/demo/auth` with prior email available and password omitted
- forgot-password entry points appearing on both `/login` and `/demo/auth`
- forgot-password request action calling the shared recovery flow

**Step 2: Run tests to verify they fail**

Run:

```bash
cd frontend && npx tsx --test src/lib/__tests__/demoCheckEmailSource.test.ts src/lib/__tests__/passwordResetSource.test.ts
```

Expected: FAIL because these pages and actions do not exist.

**Step 3: Write the minimal implementation**

Implement:
- a dedicated `/demo/check-email` holding screen that reads pending demo email state from storage
- generic fallback copy when storage is missing
- resend confirmation, resend cooldown, change-email, and forgot-password affordances
- shared forgot-password request flow reused by both login surfaces

Use [wizardStorage.ts](/Users/harshit/coding/presentpro-web/frontend/src/lib/demo/wizardStorage.ts) to preserve demo setup. Do not duplicate setup state in the URL.

**Step 4: Run tests to verify they pass**

Run:

```bash
cd frontend && npx tsx --test src/lib/__tests__/demoCheckEmailSource.test.ts src/lib/__tests__/passwordResetSource.test.ts src/lib/__tests__/demoPendingEmailStorage.test.ts
```

Expected: PASS

**Step 5: Commit**

```bash
git add frontend/src/app/demo/check-email/page.tsx frontend/src/app/demo/check-email/DemoCheckEmailClient.tsx frontend/src/app/demo/check-email/actions.ts frontend/src/app/demo/check-email/check-email.module.css frontend/src/app/login/LoginForm.tsx frontend/src/app/forgot-password/page.tsx frontend/src/app/forgot-password/ForgotPasswordClient.tsx frontend/src/app/forgot-password/actions.ts frontend/src/lib/__tests__/demoCheckEmailSource.test.ts frontend/src/lib/__tests__/passwordResetSource.test.ts
git commit -m "feat: add demo check email and forgot password entry points"
```

## Task 4: Add Shared Confirmation And Reset-Password Completion Routes

**Files:**
- Create: `frontend/src/app/auth/confirm/route.ts`
- Modify: `frontend/src/app/auth/callback/route.ts`
- Create: `frontend/src/app/reset-password/page.tsx`
- Create: `frontend/src/app/reset-password/ResetPasswordClient.tsx`
- Create: `frontend/src/app/reset-password/actions.ts`
- Create: `frontend/src/lib/__tests__/authConfirmRouteSource.test.ts`
- Modify: `frontend/src/lib/__tests__/passwordResetSource.test.ts`
- Verify context: `frontend/src/lib/supabase/server.ts`

**Step 1: Write the failing tests**

Add route-focused coverage for:
- `token_hash` and `type=signup` redirecting to `/demo/check-email` when `auth_flow_origin` is `demo`
- `token_hash` and `type=signup` redirecting to `/verify-email` when `auth_flow_origin` is `paid_signup`
- `type=recovery` redirecting to `/reset-password`
- invalid token requests redirecting to safe recoverable paths with generic errors
- `/auth/callback` remaining dedicated to OAuth code exchange

**Step 2: Run tests to verify they fail**

Run:

```bash
cd frontend && npx tsx --test src/lib/__tests__/authConfirmRouteSource.test.ts src/lib/__tests__/passwordResetSource.test.ts
```

Expected: FAIL because the email confirmation route does not exist.

**Step 3: Write the minimal implementation**

Implement a dedicated email-token route at [route.ts](/Users/harshit/coding/presentpro-web/frontend/src/app/auth/confirm/route.ts) that:
- validates and verifies `token_hash` plus `type` through Supabase
- loads the authenticated user after verification
- reads trusted metadata to determine whether the origin was demo or paid signup
- redirects:
  - demo confirmation -> `/demo/check-email?verified=1`
  - paid confirmation -> `/verify-email?verified=1`
  - recovery -> `/reset-password`

Leave [route.ts](/Users/harshit/coding/presentpro-web/frontend/src/app/auth/callback/route.ts) focused on OAuth code exchange.

**Step 4: Run tests to verify they pass**

Run:

```bash
cd frontend && npx tsx --test src/lib/__tests__/authConfirmRouteSource.test.ts src/lib/__tests__/passwordResetSource.test.ts
```

Expected: PASS

**Step 5: Commit**

```bash
git add frontend/src/app/auth/confirm/route.ts frontend/src/app/auth/callback/route.ts frontend/src/app/reset-password/page.tsx frontend/src/app/reset-password/ResetPasswordClient.tsx frontend/src/app/reset-password/actions.ts frontend/src/lib/__tests__/authConfirmRouteSource.test.ts frontend/src/lib/__tests__/passwordResetSource.test.ts
git commit -m "feat: add shared auth confirm and reset password routes"
```

## Task 5: Make `/start-signup` Minimal Before Checkout

**Files:**
- Modify: `frontend/src/app/start-signup/page.tsx`
- Modify: `frontend/src/lib/types/billing.ts`
- Modify: `frontend/src/lib/services/api.ts`
- Modify: `backend/src/routes/billing.ts`
- Modify: `backend/src/routes/__tests__/billing.test.ts`
- Create: `frontend/src/lib/__tests__/startSignupSource.test.ts`
- Verify context: `backend/supabase/migrations/20260208110000_billing_tables_and_functions.sql`

**Step 1: Write the failing tests**

Add focused coverage for:
- `/start-signup` collecting only email, password, confirm password, and legal acceptance
- `StartSignupSchema` no longer requiring first name, last name, or date of birth
- billing signup intents still storing the encrypted password, plan, email, and legal timestamp needed for checkout completion

**Step 2: Run tests to verify they fail**

Run:

```bash
cd frontend && npx tsx --test src/lib/__tests__/startSignupSource.test.ts
cd backend && npm test -- --runInBand src/routes/__tests__/billing.test.ts
```

Expected: FAIL because the current paid signup flow still requires profile details before checkout.

**Step 3: Write the minimal implementation**

Refactor the paid pre-checkout flow so that:
- [page.tsx](/Users/harshit/coding/presentpro-web/frontend/src/app/start-signup/page.tsx) collects only minimal credentials and legal acceptance
- [billing.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/billing.ts) validates the smaller request shape
- the signup intent continues to persist only the data needed to finish paid account provisioning after checkout

Do not add a migration unless implementation proves one is required; the existing `billing_signup_intents` columns for first name, last name, and date of birth are already nullable.

**Step 4: Run tests to verify they pass**

Run:

```bash
cd frontend && npx tsx --test src/lib/__tests__/startSignupSource.test.ts
cd backend && npm test -- --runInBand src/routes/__tests__/billing.test.ts
```

Expected: PASS

**Step 5: Commit**

```bash
git add frontend/src/app/start-signup/page.tsx frontend/src/lib/types/billing.ts frontend/src/lib/services/api.ts backend/src/routes/billing.ts backend/src/routes/__tests__/billing.test.ts frontend/src/lib/__tests__/startSignupSource.test.ts
git commit -m "feat: minimize paid signup fields before checkout"
```

## Task 6: Change Paid Post-Checkout Provisioning To Require Verification

**Files:**
- Modify: `backend/src/routes/billing.ts`
- Modify: `backend/src/routes/__tests__/billing.test.ts`
- Modify: `frontend/src/app/checkout/success/page.tsx`
- Modify: `frontend/src/lib/services/api.ts`
- Modify: `frontend/src/lib/types/billing.ts`
- Create: `frontend/src/app/verify-email/page.tsx`
- Create: `frontend/src/app/verify-email/VerifyEmailClient.tsx`
- Create: `frontend/src/app/verify-email/actions.ts`
- Create: `frontend/src/lib/__tests__/checkoutSuccessSource.test.ts`
- Create: `frontend/src/lib/__tests__/verifyEmailSource.test.ts`

**Step 1: Write the failing tests**

Add focused coverage for:
- webhook provisioning creating paid users in an unconfirmed state
- webhook provisioning attaching `auth_flow_origin: "paid_signup"` metadata
- confirmation email dispatch occurring after paid provisioning
- checkout result redirecting to `/verify-email` instead of `/app` or a generic login success
- `/verify-email` rendering paid post-checkout verify copy plus resend affordances

**Step 2: Run tests to verify they fail**

Run:

```bash
cd backend && npm test -- --runInBand src/routes/__tests__/billing.test.ts
cd frontend && npx tsx --test src/lib/__tests__/checkoutSuccessSource.test.ts src/lib/__tests__/verifyEmailSource.test.ts
```

Expected: FAIL because paid provisioning currently confirms the user immediately and the success page still assumes sign-in/app access.

**Step 3: Write the minimal implementation**

Update the paid provisioning flow so that:
- webhook-created users are unconfirmed
- entitlement is still provisioned immediately after payment
- the backend uses a Supabase admin confirmation-email flow to actually send the verification email
- duplicate existing-account handling branches on server-known confirmation state:
  - existing confirmed account -> send user to login/sign-in copy
  - existing unconfirmed account -> resend confirmation and send user to `/verify-email`
- the checkout result bridge redirects paid signups to `/verify-email` with enough safe context to render masked-email copy without exposing raw email in the URL

Do not silently grant `/app` access to an unverified paid user.

**Step 4: Run tests to verify they pass**

Run:

```bash
cd backend && npm test -- --runInBand src/routes/__tests__/billing.test.ts
cd frontend && npx tsx --test src/lib/__tests__/checkoutSuccessSource.test.ts src/lib/__tests__/verifyEmailSource.test.ts
```

Expected: PASS

**Step 5: Commit**

```bash
git add backend/src/routes/billing.ts backend/src/routes/__tests__/billing.test.ts frontend/src/app/checkout/success/page.tsx frontend/src/lib/services/api.ts frontend/src/lib/types/billing.ts frontend/src/app/verify-email/page.tsx frontend/src/app/verify-email/VerifyEmailClient.tsx frontend/src/app/verify-email/actions.ts frontend/src/lib/__tests__/checkoutSuccessSource.test.ts frontend/src/lib/__tests__/verifyEmailSource.test.ts
git commit -m "feat: require post-payment email verification for paid signup"
```

## Task 7: Enforce Unverified-User Gating And Align Post-Verification Profile Completion

**Files:**
- Modify: `frontend/middleware.ts`
- Modify: `frontend/src/app/app/layout.tsx`
- Modify: `frontend/src/app/app/ProfileCompletionModal.tsx`
- Modify: `frontend/src/app/demo/auth/page.tsx`
- Modify: `frontend/src/app/signup/page.tsx` only if copy needs cleanup
- Modify: `frontend/src/lib/__tests__/authRedirects.test.ts`
- Modify: `AGENTS.md` only if a new critical runbook/doc is added during implementation

**Step 1: Write the failing tests**

Add focused coverage for:
- authenticated but unverified users being redirected away from `/app/*`
- authenticated but unverified users being redirected away from protected demo routes
- authenticated and verified paid users reaching `/app` and then being prompted for missing profile fields via the existing completion path
- verified users with incomplete profiles not being able to bypass the profile-completion guard

**Step 2: Run tests to verify they fail**

Run:

```bash
cd frontend && npx tsx --test src/lib/__tests__/authRedirects.test.ts src/lib/__tests__/verifyEmailSource.test.ts
```

Expected: FAIL because middleware and app layout do not yet distinguish verified vs unverified users.

**Step 3: Write the minimal implementation**

Update middleware and app-shell defense-in-depth so that:
- unverified users may access only the safe recovery/verification surfaces
- `/app/*` redirects to `/verify-email` until email confirmation completes
- protected demo routes redirect to `/demo/check-email` or `/verify-email` as appropriate
- once a paid user verifies, the existing profile-completion requirement becomes the next gate for missing first name, last name, and date of birth

Do not collapse verification gating and profile-completion gating into a single state flag; they are separate concerns.

**Step 4: Run tests to verify they pass**

Run:

```bash
cd frontend && npx tsx --test src/lib/__tests__/authRedirects.test.ts src/lib/__tests__/verifyEmailSource.test.ts src/lib/__tests__/demoCheckEmailSource.test.ts
```

Expected: PASS

**Step 5: Commit**

```bash
git add frontend/middleware.ts frontend/src/app/app/layout.tsx frontend/src/app/app/ProfileCompletionModal.tsx frontend/src/app/demo/auth/page.tsx frontend/src/app/signup/page.tsx frontend/src/lib/__tests__/authRedirects.test.ts AGENTS.md
git commit -m "feat: gate app and demo access on email verification"
```

## Task 8: Run Final Verification And Align Copy

**Files:**
- Modify: `frontend/.env.example` only if new frontend env docs are actually required
- Modify: `backend/.env.example` only if new backend env docs are actually required
- Modify: `AGENTS.md` only if a new critical runbook/doc is added during implementation

**Step 1: Write the final verification note**

Document the manual verification paths required for:
- demo signup -> check email -> confirm -> demo session access
- paid start-signup -> checkout -> verify-email screen -> confirm -> `/app` -> profile completion
- password reset from both `/login` and `/demo/auth`
- unverified paid user blocked from `/app/*` and protected demo routes

**Step 2: Run the full verification set**

Run:

```bash
cd frontend && npm run lint
cd frontend && npx tsx --test src/lib/__tests__/authEmailRedirects.test.ts src/lib/__tests__/authFlowMetadata.test.ts src/lib/__tests__/demoPendingEmailStorage.test.ts src/lib/__tests__/demoAuthEmailSource.test.ts src/lib/__tests__/demoCheckEmailSource.test.ts src/lib/__tests__/passwordResetSource.test.ts src/lib/__tests__/authConfirmRouteSource.test.ts src/lib/__tests__/startSignupSource.test.ts src/lib/__tests__/checkoutSuccessSource.test.ts src/lib/__tests__/verifyEmailSource.test.ts src/lib/__tests__/authRedirects.test.ts
cd backend && npm test -- --runInBand src/routes/__tests__/billing.test.ts
cd backend && npm run build
cd frontend && npm run build
```

Expected:
- frontend lint passes
- focused frontend tests pass
- backend billing route tests pass
- both builds pass

**Step 3: Commit**

```bash
git add frontend/.env.example backend/.env.example AGENTS.md
git commit -m "chore: align auth rollout notes and verification"
```

## Manual Verification Checklist

1. Demo email/password signup on `/demo/auth` creates an unconfirmed account and redirects to `/demo/check-email`.
2. `/demo/check-email` shows a masked email and does not leak raw email through the URL.
3. Demo resend confirmation works and enforces the cooldown timer.
4. Demo change-email returns to `/demo/auth` with the prior email prefilled and password empty.
5. Clicking the demo confirmation link returns to `/demo/check-email` in a verified state.
6. Demo users cannot enter `/demo/session` until email confirmation completes.
7. `/start-signup` collects only email, password, confirm password, and legal acceptance before checkout.
8. Paid checkout succeeds without requiring email confirmation first.
9. After checkout, the paid success flow lands on `/verify-email`, not `/app`.
10. Paid unverified users cannot access `/app/*`.
11. Paid unverified users also cannot access protected demo routes.
12. Clicking the paid confirmation link returns to `/verify-email` in a verified state and then allows `/app` access.
13. After paid verification, users with missing first name, last name, or date of birth are prompted through the existing profile-completion path.
14. Forgot-password entry points are visible on both `/login` and `/demo/auth`.
15. Recovery email links land on `/reset-password`.
16. Successful password reset returns to `/login` with a success banner.
17. Google auth still routes through the existing OAuth callback path and does not regress checkout behavior.

## Rollback Notes

- If paid post-checkout verification causes unacceptable conversion loss, revert the paid webhook provisioning changes and restore confirmed-user creation while keeping the demo verification flow intact.
- If `/verify-email` introduces regressions, keep entitlement provisioning but redirect paid signups to `/login` with a clear verification-required banner as the temporary fallback.
- If confirmation email dispatch fails in production, do not silently bypass verification. Keep users on resend-capable verify screens until SMTP is stable.
