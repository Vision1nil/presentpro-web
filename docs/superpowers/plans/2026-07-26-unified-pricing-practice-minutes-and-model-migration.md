# Unified Pricing, Practice Minutes, and Model Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Base/Premium sales and feature gates with one all-features product sold weekly, monthly, quarterly, or as capped Lifetime access; make Practice Minutes the only customer-visible usage unit; retain a private, server-authoritative compute-cost ledger; and migrate every AI workload to the approved current model catalog with bounded, direct provider execution.

**Architecture:** Keep legacy Stripe prices and entitlement rows readable while introducing a versioned catalog, additive entitlement fields, durable purchase intents, protected Lifetime inventory, and a dual-dimension grant/action ledger. Every billable operation receives a server quote, atomically reserves public Practice Minutes and private compute credits, commits once at the logical action boundary, and releases on failure. Provider attempts write actual cost telemetry independently of the one customer charge. Frontend code renders only server-owned public catalog/status/quote/history data; private compute fields never cross a public serializer.

**Tech Stack:** Next.js 15, React 19, TypeScript, Express, Zod, Supabase Postgres/RLS, Stripe, Jest/ts-jest, Node test runner, Google Gemini, OpenAI, AssemblyAI.

## Global Constraints

- The new sellable plan codes are `standard_weekly`, `standard_monthly`, `standard_quarterly`, and `lifetime`. All four grant `featureAccess: "all"`.
- Launch catalog version `2026-07-26.v1` starts with:

| Offer | Price | Included Practice Minutes | Public renewal |
|---|---:|---:|---|
| Weekly | $10 | 275 | Each paid weekly period |
| Monthly | $25 | 750 | Each paid monthly period |
| Three-month | $60 | 1,800 | Each paid three-month period |
| Lifetime | Existing $150 one-time price | 275 | Every 30 days from `access_anchor_at` |
| Top-up Small | $10 | 275 | Never expires |
| Top-up Medium | $25 | 750 | Never expires |
| Top-up Large | $50 | 1,500 | Never expires |

- Included grants expire at the next successful paid-period boundary and do not roll over. Lifetime grants expire at their next 30-day boundary. Top-up grants do not expire. Allocation consumes the included grant with the earliest expiry before non-expiring top-ups.
- The Lifetime cap is global: `granted + refund_pending + refund_failed + unexpired held <= 100`. A hold lasts 30 minutes. Existing successful Lifetime claims count as granted inventory.
- Lifetime access is perpetual even if its recurring allowance is exhausted. It can use the same top-ups as every other paid entitlement.
- Legacy `base_monthly`, `base_annual`, `premium_monthly`, and `premium_annual` subscriptions remain active on their existing Stripe prices and access periods. Their public compatibility grants begin at the current public limits—500 every 30 days from `access_anchor_at` for Base and 1,500 every 30 days for Premium—while shadow telemetry calibrates private budgets. Annual customers do not wait a year or receive 12 grants up front. Existing Lifetime owners begin with 750 public Practice Minutes per 30 days; only newly sold Lifetime uses 275. Do not mutate historical Stripe subscriptions or silently move a customer to a new price.
- The words `credit` and `credits` are forbidden in customer billing copy, JSON keys, pricing, meters, confirmations, receipts, payment history, top-up descriptions, and customer-visible errors. “Credit card” remains valid payment terminology. Internal tables, server types, logs with restricted access, and code may use `compute_credit`.
- One internal compute credit represents USD $0.01 of normalized provider cost. Perform cost arithmetic in integer USD millionths and round the final action debit up to a whole internal compute credit. Never expose this definition or balance to clients.
- New Lifetime keeps the approved private allowance of 75 compute credits per 30-day grant while its public allowance is 275 Practice Minutes. Catalog activation must prove every enabled action’s p95 private-credit-to-public-minute ratio fits the most restrictive active grant ratio; an action that fails this invariant stays disabled rather than creating a hidden mid-period exhaustion state.
- Initial private grant amounts are 275/750/1,800 compute credits for new weekly/monthly/three-month plans, 75 for new Lifetime, 450/750 for legacy Base/Premium, 250 for existing Lifetime, and 275/750/1,500 for the three top-ups. These values are server-only catalog data. Activation may replace them only in a new version after the p95 gate; it may not mutate an active version.
- A catalog version cannot become sellable unless modeled gross margin is between 60% and 70% after Stripe percentage/fixed fees and p95 provider cost. Recurring plans use one paid period. Lifetime uses a documented 60-grant underwriting horizon, global cap, and monthly cohort-liability report. Perpetual positive compute cost cannot mathematically guarantee a fixed margin over an unbounded lifetime, so the system must stop future Lifetime sales when the 60-grant forecast or observed cohort reserve falls below 60%; it must never revoke existing Lifetime access or promised grants.
- Provider retry, schema repair, tool rounds, and one permitted fallback are attempts inside one logical action. Record all attempt cost, but commit the customer’s Practice Minutes and internal allowance only once.
- Timed practice charges `ceil(serverTrustedElapsedSeconds / 60)`. The start operation reserves the selected maximum duration; finalization commits trusted elapsed minutes and releases the remainder.
- Initial AI-only public equivalents in catalog `2026-07-26.v1` are:

| Action code | Public quote |
|---|---:|
| `coach_message` | 10 Practice Minutes |
| `improvement_topic_chat_reply` | 10 Practice Minutes |
| `improvement_plan_chat_reply` | 10 Practice Minutes |
| `ai_interview_scenario` | 20 Practice Minutes |
| `ai_deca_scenario` | 30 Practice Minutes |
| `improvement_analysis_create` | 20 Practice Minutes |
| `improvement_analysis_refresh` | 20 Practice Minutes |
| `improvement_plan_create` | 20 Practice Minutes |
| `improvement_plan_regenerate` | 20 Practice Minutes |
| `interview_question_tweak` | 5 Practice Minutes |
| `pdf_ai_fallback` | 4 Practice Minutes per page, minimum 4 |

  Pre-launch benchmarks may raise these values or reduce/disable a workload by creating `2026-07-26.v2`; they may not edit an activated version in place. Customer confirmation always shows the exact Practice Minutes charge before execution.
- Session transcription, feedback, repair, fallback, label generation, and durable session enrichment are one timed-practice action. They do not create separate public debits or confirmations.
- Public insufficient-balance errors use HTTP `402` with `code: "practice_minutes_required"`. Expired/tampered quotes use `409 practice_minutes_quote_invalid`; same idempotency key with another fingerprint uses `409 idempotency_key_reused`; disabled/unpriced actions use `503 practice_minutes_pricing_unavailable`.
- `Idempotency-Key` is a required UUID for checkout creation, quotes that create server state, and billable executions. The server hashes a JCS/RFC 8785 canonical request with SHA-256 and never trusts a client-supplied price, minute amount, user ID, provider, or model.
- Additive migrations land before new writers. Compatibility readers land before any new catalog is activated. Old columns and old price mappings remain through the observation window and are removed only by a separately approved cleanup plan.
- All user-scoped backend reads derive `user_id` from the verified token and filter by it. Every new table denies direct authenticated writes; security-definer functions use a fixed `search_path`, revoke `PUBLIC` execution, and grant only the service role.

### Required TDD execution granularity

Each individual case named in a “Cover” sentence is one 2–5 minute red/green microtask, not a batch:

1. add only that case’s failing assertion/fixture;
2. run the smallest named test file and observe the expected failure;
3. add the minimum production/schema code for that case;
4. rerun that test file and observe green;
5. continue to the next named case.

Parent checkboxes track completion of the case list. Do not write a whole test matrix and then a whole implementation. Migration steps follow the same rule: create one table/index/policy/function, run its isolated database assertion, then continue. Commit only after every microtask in the parent task is green.

The multi-file commands later in each task are task-level gates. During a red/green microtask, run only the owning file below:

| Task/case family | Smallest owning test file |
|---|---|
| 1 backend catalog / legacy plan | `billingCatalog.test.ts` / `billingPlans.test.ts` |
| 1 frontend contract / presentation catalog | `billingContracts.test.ts` / `planCatalog.test.ts` |
| 2 environment mode or price field / entitlement dual-read | `env.billing.test.ts` / `billingPlans.test.ts` |
| 3 each grant, reserve, commit, release, lease, or race invariant | `practiceMinuteLedger.test.ts` |
| 4 each quote/idempotency case / each margin case | `billingActionQuotes.test.ts` / `billingCatalog.test.ts` |
| 5 each intent, Checkout replay, hold, or final-slot case | `billingPurchases.test.ts` |
| 6 each event lease, fulfillment, refund, or outbox case | `billingFulfillment.test.ts` |
| 7 each public serializer/authz case / transition case | `billingPublicContract.test.ts` / `billing.test.ts` |
| 8 timed session / nested transcription / feedback / label | `sessions.test.ts` / `transcribe.test.ts` / `coach.test.ts` / `sessionLabel.test.ts` |
| 9 one action route at a time | the route’s same-named test file |
| 10 model/rate / provider execution policy | `aiModelCatalog.test.ts` / `aiExecution.test.ts` |
| 11 one migrated workload at a time / browser streaming | the same-named route or service test / `liveTranscriptService.test.ts` |
| 12 attempt event / Gemini cost / OpenAI cost | `usageCostEvents.test.ts` / `geminiUsageCost.test.ts` / `openaiUsageCost.test.ts` |
| 13 one reconciler / scheduler lifecycle case | `billingMaintenance.test.ts` / job `billingMaintenance.test.ts` |
| 14 one public UI/source surface at a time | the corresponding named source test; terminology only in `billingPublicTerminology.test.ts` |
| 15 controller / one action wiring row | `practiceMinuteConfirmation.test.ts` |
| 16 backend choices / frontend admin source / manifest | `adminDecaCatalog.test.ts` / `adminImportPlanSource.test.ts` / `admin.test.ts` |
| 17 backend config/doc source / frontend public source | `env.billing.test.ts` or `billingSource.test.ts` / `unifiedPricingSource.test.ts` |

## Target Architecture and Ownership

### Public contracts

Create `backend/src/types/billing.ts` and mirror its public shapes in `frontend/src/lib/types/billing.ts`:

```ts
export type SellablePlanCode =
  | 'standard_weekly'
  | 'standard_monthly'
  | 'standard_quarterly'
  | 'lifetime';

export type LegacyPlanCode =
  | 'base_monthly'
  | 'base_annual'
  | 'premium_monthly'
  | 'premium_annual';

export type EntitlementPlanCode = SellablePlanCode | LegacyPlanCode | 'none';
export type FeatureAccess = 'none' | 'all';
export type PurchaseKind = 'plan' | 'lifetime' | 'topup';
export type TopupCode =
  | 'practice_minutes_275'
  | 'practice_minutes_750'
  | 'practice_minutes_1500';
export type CustomerActionCode =
  | 'timed_practice'
  | 'coach_message'
  | 'improvement_topic_chat_reply'
  | 'improvement_plan_chat_reply'
  | 'ai_interview_scenario'
  | 'ai_deca_scenario'
  | 'improvement_analysis_create'
  | 'improvement_analysis_refresh'
  | 'improvement_plan_create'
  | 'improvement_plan_regenerate'
  | 'interview_question_tweak'
  | 'pdf_ai_fallback';

export interface PracticeMinuteQuote {
  quoteId: string;
  action: CustomerActionCode;
  practiceMinutes: number;
  pricing: { unit: 'fixed' | 'elapsed_minute' | 'page'; quantity: number };
  catalogVersion: string;
  expiresAt: string;
}

export interface PracticeMinuteBalance {
  available: number;
  includedAvailable: number;
  topupAvailable: number;
  renewsAt: string | null;
}

export interface PublicPlanCatalogEntry {
  code: SellablePlanCode;
  displayName: 'Weekly' | 'Monthly' | 'Three-month' | 'Lifetime';
  priceCents: number;
  currency: 'usd';
  practiceMinutes: number;
  interval: 'week' | 'month' | 'quarter' | 'lifetime';
  featureAccess: 'all';
}

export interface PublicTopupCatalogEntry {
  code: TopupCode;
  displayName: string;
  priceCents: number;
  currency: 'usd';
  practiceMinutes: number;
  expires: false;
}

export interface PublicPaymentRecord {
  id: string;
  productDescription: string;
  practiceMinutes: number | null;
  amountGrossCents: number;
  amountRefundedCents: number;
  currency: 'usd';
  status: 'paid' | 'partially_refunded' | 'refunded' | 'failed';
  receiptUrl: string | null;
  hostedInvoiceUrl: string | null;
  occurredAt: string;
}

export type BillingEntitlementStatus =
  | 'inactive'
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'canceled'
  | 'unpaid';

export interface ActionQuoteResponse {
  quote: PracticeMinuteQuote;
  balance: PracticeMinuteBalance;
  balanceAfterConfirmation: number;
}

export interface PurchaseIntentResponse {
  purchaseIntentId: string;
  statusToken: string;
  state: 'created' | 'held' | 'checkout_created' | 'paid' | 'failed' | 'expired';
  expiresAt: string;
}

export interface CheckoutSessionResponse {
  purchaseIntentId: string;
  checkoutUrl: string;
}

export interface PurchaseIntentStatusResponse {
  purchaseIntentId: string;
  state: 'created' | 'held' | 'checkout_created' | 'paid' | 'failed' | 'expired' | 'refunded';
  paymentRecord: PublicPaymentRecord | null;
}

export interface PaymentHistoryPage {
  records: PublicPaymentRecord[];
  nextCursor: string | null;
}

export interface SubscriptionTransitionResponse {
  state: 'scheduled' | 'unchanged';
  currentPlanCode: EntitlementPlanCode;
  nextPlanCode: SellablePlanCode | null;
  effectiveAt: string | null;
}
```

Maintain `docs/contracts/billing-public-contract-fixtures.json` with one valid example of each public response. Backend serializer tests and frontend parser/type tests must both consume this fixture so a renamed/added key cannot drift silently.

`BillingStatusResponse`, quote responses, and payment history must not contain a compute-credit field. The private counterpart lives only in backend service modules:

```ts
export interface PrivateActionPrice {
  action: CustomerActionCode;
  catalogVersion: string;
  publicPracticeMinutes: number;
  privateComputeCredits: number;
  maxProviderCostMillionthsUsd: number;
}
```

### Database ownership

- `billing_entitlements` remains the compatibility projection of access.
- `billing_subjects` preserves a pseudonymous billing identity after account deletion by using `user_id uuid references auth.users(id) on delete set null` and a non-PII `subject_key`.
- `billing_minute_grants`, `billing_actions`, `billing_action_allocations`, and `billing_ledger_events` are the authoritative dual-dimension usage ledger.
- `billing_action_quotes` freezes the catalog version, request fingerprint, public price, and private price used by execution.
- `billing_purchase_intents`, `billing_lifetime_inventory`, `billing_payment_records`, `billing_webhook_events`, and `billing_stripe_commands` own payment state, inventory, history, webhook leases, and recoverable Stripe side effects.
- `billing_catalog_versions`, `billing_plan_catalog`, `billing_action_catalog`, and `billing_stripe_price_mappings` are immutable once activated.
- `billing_offer_controls` is the mutable emergency sales switch layered over immutable catalogs; `billing_lifetime_cohort_snapshots` records the monthly 60-grant liability forecast that can close new Lifetime sales.
- `usage_cost_events` owns actual provider-attempt cost and is not an entitlement ledger.

### Logical action flow

```text
authenticated request
  -> server catalog quote + canonical request fingerprint
  -> atomic public-minute/private-credit reserve
  -> direct primary provider attempt
  -> at most one eligible fallback inside the same action
  -> durable application result
  -> one atomic commit; or release on terminal failure
  -> reconciler repairs expired or interrupted reservations
```

## Exact File Map

### Create

- `backend/src/types/billing.ts`
- `backend/src/services/billingCatalog.ts`
- `backend/src/services/practiceMinuteLedger.ts`
- `backend/src/services/billingPurchases.ts`
- `backend/src/services/billingFulfillment.ts`
- `backend/src/services/billingMaintenance.ts`
- `backend/src/services/aiModelCatalog.ts`
- `backend/src/services/aiExecution.ts`
- `backend/src/services/aiBenchmark.ts`
- `backend/src/jobs/billingMaintenance.ts`
- `backend/src/services/__tests__/billingCatalog.test.ts`
- `backend/src/services/__tests__/practiceMinuteLedger.test.ts`
- `backend/src/services/__tests__/billingPurchases.test.ts`
- `backend/src/services/__tests__/billingFulfillment.test.ts`
- `backend/src/services/__tests__/billingMaintenance.test.ts`
- `backend/src/services/__tests__/aiModelCatalog.test.ts`
- `backend/src/services/__tests__/aiExecution.test.ts`
- `backend/src/services/__tests__/aiBenchmark.test.ts`
- `backend/src/routes/__tests__/billingPublicContract.test.ts`
- `backend/src/routes/__tests__/billingActionQuotes.test.ts`
- `backend/src/jobs/__tests__/billingMaintenance.test.ts`
- `backend/src/scripts/syncBillingCatalog.ts`
- `backend/src/scripts/verifyBillingLedger.ts`
- `backend/src/scripts/benchmarkAiCatalog.ts`
- `docs/contracts/billing-public-contract-fixtures.json`
- `backend/supabase/migrations/20260726120000_unified_entitlements_and_catalog.sql`
- `backend/supabase/migrations/20260726121000_practice_minutes_dual_ledger.sql`
- `backend/supabase/migrations/20260726122000_purchase_intents_lifetime_inventory_payments_and_outbox.sql`
- `backend/supabase/migrations/20260726123000_provider_attempt_costs.sql`
- `frontend/src/components/billing/PracticeMinuteBalance.tsx`
- `frontend/src/components/billing/PracticeMinuteConfirmationDialog.tsx`
- `frontend/src/components/billing/PaymentHistory.tsx`
- `frontend/src/components/billing/TopupPicker.tsx`
- `frontend/src/lib/billing/idempotency.ts`
- `frontend/src/lib/billing/practiceMinuteConfirmation.ts`
- `frontend/src/lib/__tests__/billingPublicTerminology.test.ts`
- `frontend/src/lib/__tests__/billingContracts.test.ts`
- `frontend/src/lib/__tests__/practiceMinuteConfirmation.test.ts`
- `frontend/src/lib/__tests__/unifiedPricingSource.test.ts`
- `frontend/src/lib/__tests__/liveTranscriptService.test.ts`
- `frontend/src/lib/__tests__/transcriptionTimeoutSource.test.ts`
- `docs/runbooks/unified-billing-rollout-and-rollback.md`

### Modify

- Root: `package.json`, `package-lock.json`, `README.md`, `AGENTS.md`
- Backend configuration/bootstrap: `backend/.env.example`, `backend/package.json`, `backend/src/env.ts`, `backend/src/index.ts`
- Backend billing: `backend/src/services/billingPlans.ts`, `backend/src/services/billingUsage.ts`, `backend/src/services/stripe.ts`, `backend/src/middleware/billingAccess.ts`, `backend/src/routes/billing.ts`, `backend/src/routes/index.ts`
- Backend billing tests: `backend/src/__tests__/env.billing.test.ts`, `backend/src/services/__tests__/billingPlans.test.ts`, `backend/src/services/__tests__/billingUsage.test.ts`, `backend/src/routes/__tests__/billing.test.ts`, `backend/src/routes/__tests__/billingSource.test.ts`, `backend/src/routes/__tests__/admin.test.ts`, `backend/src/__tests__/index.lifecycle.test.ts`
- Backend AI services: `backend/src/services/aiProvider.ts`, `backend/src/services/aiScenarioGeneration.ts`, `backend/src/services/decaCatalogGeneration.ts`, `backend/src/services/improvementAnalysis.ts`, `backend/src/services/assemblyai.ts`, `backend/src/services/assemblyaiStreaming.ts`, `backend/src/services/geminiCost.ts`, `backend/src/services/geminiUsageCost.ts`, `backend/src/services/openaiCost.ts`, `backend/src/services/openaiUsageCost.ts`, `backend/src/services/usageCostEvents.ts`, `backend/src/services/transcriptionCostDebug.ts`, `backend/src/gemini.ts`, `backend/src/openai.ts`
- Backend AI routes: `backend/src/routes/admin.ts`, `backend/src/routes/aiScenarios.ts`, `backend/src/routes/coach.ts`, `backend/src/routes/coachChat.ts`, `backend/src/routes/improvements.ts`, `backend/src/routes/interviewQuestions.ts`, `backend/src/routes/pdf.ts`, `backend/src/routes/sessionLabel.ts`, `backend/src/routes/sessions.ts`, `backend/src/routes/transcribe.ts`
- Frontend transcription transport: `frontend/src/lib/services/LiveTranscriptService.ts`, `frontend/src/lib/services/api.ts`
- Backend AI tests: every matching test under `backend/src/services/__tests__/` and `backend/src/routes/__tests__/`, specifically `aiProvider.test.ts`, `aiScenarioGeneration.test.ts`, `aiScenarioGenerationRuntime.test.ts`, `assemblyai.test.ts`, `assemblyaiStreaming.test.ts`, `decaCatalogGeneration.test.ts`, `geminiCost.test.ts`, `geminiUsageCost.test.ts`, `openaiCost.test.ts`, `openaiUsageCost.test.ts`, `usageCostEvents.test.ts`, `aiScenarios.test.ts`, `coach.test.ts`, `coachChat.test.ts`, `improvements.test.ts`, `interviewQuestions.test.ts`, `pdf.test.ts`, `sessionLabel.test.ts`, `sessions.test.ts`, and `transcribe.test.ts`
- Frontend contracts/services: `frontend/src/lib/types/billing.ts`, `frontend/src/lib/types/coach.ts`, `frontend/src/lib/types/drills.ts`, `frontend/src/lib/types/improvements.ts`, `frontend/src/lib/services/api.ts`, `frontend/src/lib/services/serverApi.ts`, `frontend/src/lib/billing/planCatalog.ts`, `frontend/src/lib/billing/planTransitions.ts`, `frontend/src/lib/billing/entitlement.ts`, `frontend/src/lib/billing/checkoutErrors.ts`
- Frontend auth/access: `frontend/middleware.ts`, `frontend/src/app/app/layout.tsx`, `frontend/src/app/login/actions.ts`, `frontend/src/app/login/LoginForm.tsx`, `frontend/src/app/signup/actions.ts`, `frontend/src/app/start-signup/page.tsx`, `frontend/src/app/auth/callback/route.ts`, `frontend/src/lib/auth/resolvePostAuthPath.ts`
- Frontend billing UI: `frontend/src/app/pricing/PricingPageClient.tsx`, `frontend/src/app/pricing/pricing.module.css`, `frontend/src/app/demo/pricing/DemoPricingClient.tsx`, `frontend/src/app/app/profile/BillingCard.tsx`, `frontend/src/app/app/profile/profile.module.css`, `frontend/src/app/app/billing/page.tsx`, `frontend/src/app/app/billing/billing.module.css`, `frontend/src/app/checkout/success/page.tsx`
- Frontend billable actions: `frontend/src/components/coach/ChatInterface.tsx`, `frontend/src/app/app/drills/ai-scenarios/AIScenarioWizard.tsx`, `frontend/src/app/app/improvements/page.tsx`, `frontend/src/app/app/improvements/ChatInterface.tsx`, `frontend/src/app/app/improvements/chat/page.tsx`, `frontend/src/app/app/improvements/plan/page.tsx`, `frontend/src/app/app/drills/prepare/page.tsx`, `frontend/src/app/app/custom-practice/setup/page.tsx`, `frontend/src/app/app/custom-practice/session/page.tsx`, `frontend/src/app/app/custom-practice/session/hooks/useSessionFinalization.ts`
- Frontend admin model UI: `frontend/src/app/app/admin/AdminClient.tsx`, `frontend/src/lib/types/adminDecaCatalog.ts`
- Frontend feature unlocks: `frontend/src/app/app/custom-practice/page.tsx`, `frontend/src/app/app/drills/page.tsx`
- Frontend source tests: `frontend/src/lib/__tests__/planCatalog.test.ts`, `authRedirects.test.ts`, `checkoutSuccessSource.test.ts`, `demoPricingModalSource.test.ts`, `googleOAuthSource.test.ts`, `startSignupSource.test.ts`, `adminImportPlanSource.test.ts`, `topbarSource.test.ts`
- Documentation/legal: `docs/runbooks/production-auth-and-infra-setup.md`, `frontend/src/lib/content/legal.ts`

## Task 1: Establish the Catalog and Public Type Contract

**Files:**
- Create: `backend/src/types/billing.ts`
- Create: `backend/src/services/billingCatalog.ts`
- Create: `backend/src/services/__tests__/billingCatalog.test.ts`
- Modify: `backend/src/services/billingPlans.ts`
- Modify: `backend/src/services/__tests__/billingPlans.test.ts`
- Create: `docs/contracts/billing-public-contract-fixtures.json`
- Modify: `frontend/src/lib/types/billing.ts`
- Modify: `frontend/src/lib/billing/planCatalog.ts`
- Modify: `frontend/src/lib/__tests__/planCatalog.test.ts`
- Create: `frontend/src/lib/__tests__/billingContracts.test.ts`

- [ ] **Step 1: Add failing catalog tests**

Assert the exact four sellable plans, three top-ups, prices, public/private allowances, reset rules, all-feature access, legacy compatibility limits, immutable version behavior, and absence of customer-visible credit keys. Parse every shared public-contract fixture as the corresponding backend and frontend type.

- [ ] **Step 2: Run the focused tests and confirm the expected failures**

Run: `cd backend && npm test -- --runInBand src/services/__tests__/billingCatalog.test.ts src/services/__tests__/billingPlans.test.ts`

Run: `cd frontend && npm run test:unit`

Expected: missing unified plan types/catalog entries and legacy-only frontend plan assertions fail.

- [ ] **Step 3: Add the exact catalog interfaces and version**

Use the public types in “Public contracts.” Add:

```ts
export interface InternalPlanCatalogEntry extends PublicPlanCatalogEntry {
  code: SellablePlanCode;
  displayName: 'Weekly' | 'Monthly' | 'Three-month' | 'Lifetime';
  priceCents: 1000 | 2500 | 6000 | 15000;
  currency: 'usd';
  practiceMinutes: 275 | 750 | 1800;
  privateComputeCredits: 75 | 275 | 750 | 1800;
  interval: 'week' | 'month' | 'quarter' | 'lifetime';
  featureAccess: 'all';
}

export interface InternalTopupCatalogEntry extends PublicTopupCatalogEntry {
  privateComputeCredits: 275 | 750 | 1500;
}

export interface LegacyGrantDefinition {
  code: LegacyPlanCode | 'existing_lifetime';
  publicPracticeMinutes: 500 | 750 | 1500;
  privateComputeCredits: 250 | 450 | 750;
  intervalDays: 30;
}

export const ACTIVE_BILLING_CATALOG_VERSION = '2026-07-26.v1';
```

Keep `getPlanByCode()` able to resolve legacy rows, but make `getSellablePlan()` reject legacy and `none` codes.

- [ ] **Step 4: Make the frontend catalog a projection of public server-compatible constants**

Delete Base/Premium feature lists, monthly/annual toggles, and customer quota categories from the catalog shape. Preserve legacy display labels for existing account status only; never return legacy codes from `getSellablePlans()`.

- [ ] **Step 5: Re-run focused tests**

Run: `cd backend && npm test -- --runInBand src/services/__tests__/billingCatalog.test.ts src/services/__tests__/billingPlans.test.ts`

Run: `cd frontend && npm run test:unit`

Expected: all focused catalog tests pass.

- [ ] **Step 6: Commit**

```bash
git add backend/src/types/billing.ts backend/src/services/billingCatalog.ts backend/src/services/billingPlans.ts backend/src/services/__tests__/billingCatalog.test.ts backend/src/services/__tests__/billingPlans.test.ts docs/contracts/billing-public-contract-fixtures.json frontend/src/lib/types/billing.ts frontend/src/lib/billing/planCatalog.ts frontend/src/lib/__tests__/planCatalog.test.ts frontend/src/lib/__tests__/billingContracts.test.ts
git commit -m "feat: define unified billing catalog"
```

## Task 2: Add Additive Entitlement and Immutable Catalog Storage

**Files:**
- Create: `backend/supabase/migrations/20260726120000_unified_entitlements_and_catalog.sql`
- Create: `backend/src/scripts/syncBillingCatalog.ts`
- Modify: `backend/package.json`
- Modify: `backend/.env.example`
- Modify: `backend/src/env.ts`
- Modify: `backend/src/services/billingPlans.ts`
- Modify: `backend/src/services/__tests__/billingPlans.test.ts`
- Modify: `backend/src/middleware/billingAccess.ts`
- Test: `backend/src/__tests__/env.billing.test.ts`
- Test: `backend/src/routes/__tests__/billing.test.ts`

- [ ] **Step 1: Add failing configuration and compatibility tests**

Cover new price IDs, retained legacy price IDs, full-set validation, duplicate Stripe price rejection, catalog-version mismatch rejection, and a legacy entitlement whose old columns alone still grant all current features.

- [ ] **Step 2: Run the tests and confirm failure**

Run: `cd backend && npm test -- --runInBand src/__tests__/env.billing.test.ts src/routes/__tests__/billing.test.ts`

Expected: FAIL because unified environment fields, mode validation, and compatibility readers do not exist.

- [ ] **Step 3: Add the migration**

Add nullable compatibility columns to `billing_entitlements`:

```sql
feature_access text check (feature_access in ('none', 'all')),
entitlement_kind text check (entitlement_kind in ('subscription', 'lifetime', 'admin_grant')),
entitlement_source text check (entitlement_source in ('stripe', 'admin', 'legacy_backfill')),
catalog_version text,
access_anchor_at timestamptz
```

Create immutable `billing_catalog_versions`, `billing_plan_catalog`, `billing_action_catalog`, and environment-specific `billing_stripe_price_mappings`. `billing_plan_catalog` stores both public Practice Minutes and the exact private grant amounts from Global Constraints; `billing_action_catalog` stores public quote, private p95 debit, rate version, and enablement. Add mutable `billing_offer_controls` and append-only `billing_lifetime_cohort_snapshots` for automatic Lifetime sale closure. Enforce unique `(catalog_version, code)`, unique `stripe_price_id`, and a trigger that rejects update/delete once a version is `active`. Deny authenticated writes and add service-role-only policies.

Backfill `feature_access = 'all'` for active Base/Premium/Lifetime rows, derive entitlement kind/source/anchor without altering `access_level`, `plan_code`, or Stripe IDs, and leave inactive rows as `none`.

- [ ] **Step 4: Add exact Stripe catalog configuration**

Add `STRIPE_PRICE_STANDARD_WEEKLY`, `STRIPE_PRICE_STANDARD_MONTHLY`, `STRIPE_PRICE_STANDARD_QUARTERLY`, `STRIPE_PRICE_TOPUP_275`, `STRIPE_PRICE_TOPUP_750`, and `STRIPE_PRICE_TOPUP_1500`. Retain all four legacy subscription variables plus `STRIPE_PRICE_LIFETIME`. The sync script must retrieve each Stripe Price/Product, verify USD amount and recurring/payment mode against Task 1, and require receipt/invoice descriptions `PresentPro Weekly — 275 Practice Minutes`, `PresentPro Monthly — 750 Practice Minutes`, `PresentPro Three-month — 1,800 Practice Minutes`, `PresentPro Lifetime — 275 Practice Minutes every 30 days`, or `PresentPro Top-up — N Practice Minutes`. Reject any active Product/Price customer description containing the prohibited billing term, then upsert the mapping before activation.

Add and parse:

```text
BILLING_UNIFIED_CATALOG_MODE=off|shadow|active
BILLING_ACTION_CHARGING_MODE=off|shadow|enforce
AI_MODEL_CATALOG_MODE=shadow|active
```

`off` preserves legacy reads/writes and rejects new-product routes; `shadow` dual-writes idempotent catalog/ledger projections but keeps legacy access/usage authoritative; `active` makes the unified catalog authoritative. Action `shadow` records quotes/reservation simulations without decrementing spendable grants; `enforce` uses atomic ledger mutations. AI `shadow` resolves/logs the proposed route but executes the existing safe policy once; `active` executes the new catalog. Configuration tests cover every transition and reject unsafe `active` combinations.

- [ ] **Step 5: Add dual-read entitlement resolution**

Resolve new rows from `feature_access`; resolve legacy rows from old `access_level` and status. Never write a new standard code until the catalog sync and migration verification succeed.

- [ ] **Step 6: Run tests and a migration static check**

Run: `cd backend && npm test -- --runInBand src/__tests__/env.billing.test.ts src/routes/__tests__/billing.test.ts`

Run: `rg -n "drop column|drop table|alter column.*not null" backend/supabase/migrations/20260726120000_unified_entitlements_and_catalog.sql`

Expected: tests pass and the destructive-pattern scan returns no matches.

- [ ] **Step 7: Commit**

```bash
git add backend/supabase/migrations/20260726120000_unified_entitlements_and_catalog.sql backend/src/scripts/syncBillingCatalog.ts backend/package.json backend/.env.example backend/src/env.ts backend/src/services/billingPlans.ts backend/src/services/__tests__/billingPlans.test.ts backend/src/middleware/billingAccess.ts backend/src/__tests__/env.billing.test.ts backend/src/routes/__tests__/billing.test.ts
git commit -m "feat: add unified entitlement compatibility schema"
```

## Task 3: Add the Atomic Practice-Minute and Private-Compute Ledger

**Files:**
- Create: `backend/supabase/migrations/20260726121000_practice_minutes_dual_ledger.sql`
- Create: `backend/src/services/practiceMinuteLedger.ts`
- Create: `backend/src/services/__tests__/practiceMinuteLedger.test.ts`
- Create: `backend/src/scripts/verifyBillingLedger.ts`
- Modify: `backend/src/services/billingUsage.ts`
- Modify: `backend/package.json`

- [ ] **Step 1: Add failing service tests**

Test earliest-expiry allocation, included-before-top-up ordering, simultaneous public/private insufficiency, idempotent replay, fingerprint conflict, lease heartbeat, partial commit after timed practice, release, expiration, mode `off` legacy delegation, mode `shadow` simulation without balance mutation, mode `enforce` mutation, and a 25-request same-balance race in which successful commits never exceed either dimension.

- [ ] **Step 2: Run and confirm missing-ledger failures**

Run: `cd backend && npm test -- --runInBand src/services/__tests__/practiceMinuteLedger.test.ts`

Expected: FAIL because ledger tables/RPC wrappers and dual-balance semantics do not exist.

- [ ] **Step 3: Add tables with both dimensions**

Create:

```sql
billing_subjects(subject_key, user_id, created_at)
billing_minute_grants(source_type, source_key, starts_at, expires_at,
  public_minutes_total, public_minutes_available, public_minutes_reserved,
  private_credits_total, private_credits_available, private_credits_reserved,
  revoked_at, metadata)
billing_action_quotes(quote_id, billing_subject_id, idempotency_key,
  request_fingerprint, action_code, catalog_version, public_minutes,
  private_compute_credits, pricing_unit, pricing_quantity, expires_at, consumed_at)
billing_action_inspections(id, billing_subject_id, action_code, content_sha256,
  derived_quantity, expires_at, consumed_at)
billing_actions(id, billing_subject_id, idempotency_key, request_fingerprint,
  action_code, catalog_version, state, public_minutes_reserved,
  public_minutes_committed, private_credits_reserved, private_credits_committed,
  lease_expires_at, result_reference, release_reason, created_at, updated_at)
billing_action_allocations(action_id, grant_id, public_minutes_reserved,
  public_minutes_committed, private_credits_reserved, private_credits_committed)
billing_ledger_events(action_id, grant_id, event_type,
  public_minutes_delta, private_credits_delta, metadata, created_at)
```

Use bigint non-negative checks for balances, unique source keys, unique `(billing_subject_id, idempotency_key)` on both quotes and actions, and append-only ledger protections.

- [ ] **Step 4: Link sessions to one server-owned billing action**

Add nullable `practice_sessions.billing_action_id uuid references billing_actions(id) on delete set null` plus a partial index. Existing sessions remain null. No client role receives write access to the link.

- [ ] **Step 5: Add service-role RPCs**

Implement `billing_grant_allowance`, `billing_reserve_action`, `billing_commit_action`, `billing_release_action`, `billing_heartbeat_action`, `billing_expire_reservations`, `billing_expire_grants`, and `billing_issue_due_lifetime_grants`. Each function must:

1. take a transaction-scoped advisory lock for the billing subject;
2. lock action, then eligible grants ordered by expiry;
3. update public and private balances in the same transaction;
4. append matching events;
5. return the prior result for an identical idempotent replay;
6. raise a stable SQLSTATE for fingerprint conflict or either insufficiency.

Cap open grants per subject at 128 and add a function that compacts compatible non-expiring top-ups without changing total balances.

- [ ] **Step 6: Add the typed server wrapper**

```ts
export interface ReserveActionInput {
  userId: string;
  quoteId: string;
  idempotencyKey: string;
  requestFingerprint: string;
}

export interface CommitActionInput {
  actionId: string;
  publicPracticeMinutes: number;
  privateComputeCredits: number;
  resultReference: string;
}

export type ReleaseReason =
  | 'caller_canceled'
  | 'provider_failed'
  | 'persistence_failed'
  | 'reservation_expired'
  | 'abandoned_session';

export interface ReservedBillingAction {
  actionId: string;
  state: 'reserved';
  publicPracticeMinutesReserved: number;
  privateComputeCreditsReserved: number;
  leaseExpiresAt: string;
}

export interface CommittedBillingAction {
  actionId: string;
  state: 'committed';
  publicPracticeMinutesCommitted: number;
  privateComputeCreditsCommitted: number;
  resultReference: string;
}

export function reserveAction(input: ReserveActionInput): Promise<ReservedBillingAction>;
export function commitAction(input: CommitActionInput): Promise<CommittedBillingAction>;
export function releaseAction(actionId: string, reason: ReleaseReason): Promise<void>;
```

Inject the parsed action-charging mode into this wrapper: `off` delegates to the legacy counter adapter, `shadow` calls a read-only simulation RPC and records comparison telemetry, and `enforce` calls mutating RPCs. Map private SQL errors to the public error codes in Global Constraints without returning private balance data.

- [ ] **Step 7: Run unit and database concurrency verification**

Run: `cd backend && npm test -- --runInBand src/services/__tests__/practiceMinuteLedger.test.ts`

Against the isolated migrated test project, run: `cd backend && npm run verify:billing-ledger`

Expected: all invariants pass; event sums equal grant/action balances; no race overdraws either dimension.

- [ ] **Step 8: Commit**

```bash
git add backend/supabase/migrations/20260726121000_practice_minutes_dual_ledger.sql backend/src/services/practiceMinuteLedger.ts backend/src/services/__tests__/practiceMinuteLedger.test.ts backend/src/scripts/verifyBillingLedger.ts backend/src/services/billingUsage.ts backend/package.json
git commit -m "feat: add atomic practice minute ledger"
```

## Task 4: Build Versioned Quotes and Margin Activation Gates

**Files:**
- Modify: `backend/src/services/billingCatalog.ts`
- Modify: `backend/src/services/practiceMinuteLedger.ts`
- Modify: `backend/src/routes/billing.ts`
- Create: `backend/src/routes/__tests__/billingActionQuotes.test.ts`
- Modify: `backend/src/services/__tests__/billingCatalog.test.ts`
- Modify: `backend/src/routes/index.ts`

- [ ] **Step 1: Add failing quote and margin tests**

Cover missing/invalid `Idempotency-Key`, identical same-key quote replay, same-key changed-fingerprint `409 idempotency_key_reused`, the exact fixed/page values, server-derived PDF page multiplication/minimum, rejection of a client page-count override, quote expiry at 10 minutes, catalog immutability, authenticated ownership, full-payload canonical fingerprint and changed-payload rejection, ratio safety for new Lifetime, Stripe fee inclusion, p95 cost inclusion, 59.99% rejection, 70.01% rejection, and successful 60–70% activation.

- [ ] **Step 2: Run and confirm failures**

Run: `cd backend && npm test -- --runInBand src/services/__tests__/billingCatalog.test.ts src/routes/__tests__/billingActionQuotes.test.ts`

Expected: FAIL because quote persistence, payload binding, and activation gates do not exist.

- [ ] **Step 3: Implement quote creation**

Add `POST /v1/billing/action-quotes`. Reuse the same route-owned Zod payload schema for quote and execute:

```ts
export type ActionPayloadMap = {
  coach_message: CoachMessagePayload;
  improvement_topic_chat_reply: ImprovementChatPayload;
  improvement_plan_chat_reply: ImprovementChatPayload;
  ai_interview_scenario: InterviewScenarioPayload;
  ai_deca_scenario: DecaScenarioPayload;
  improvement_analysis_create: ImprovementAnalysisPayload;
  improvement_analysis_refresh: ImprovementAnalysisPayload;
  improvement_plan_create: ImprovementPlanPayload;
  improvement_plan_regenerate: ImprovementPlanPayload;
  interview_question_tweak: InterviewQuestionTweakPayload;
  pdf_ai_fallback: { inspectArtifactId: string };
};

export type ActionQuoteRequest = {
  [A in keyof ActionPayloadMap]: { action: A; payload: ActionPayloadMap[A] }
}[keyof ActionPayloadMap];
```

Export each named payload as `z.infer` from the one Zod schema used by its existing execute route, and export that schema in `ACTION_PAYLOAD_SCHEMAS`; quote and execute must not maintain parallel schemas. Require a UUID `Idempotency-Key`. Dispatch through `ACTION_PAYLOAD_SCHEMAS[action]`, derive user identity from auth, canonicalize the entire validated payload, and persist only its SHA-256 fingerprint with both price dimensions. Return the stored quote for the same subject/key/fingerprint even after a network retry; return `409 idempotency_key_reused` if the fingerprint differs. For PDF, load an unexpired, same-owner `billing_action_inspections` row and derive quantity from its page count/content hash; never accept `pageCount` from the client. Execution validates/canonicalizes again and must match the frozen fingerprint. In action mode `off`, reject the unified quote route; in `shadow`, persist a simulation/result comparison without changing grant balances; in `enforce`, reserve/commit/release through the ledger. Serialize only `ActionQuoteResponse`.

- [ ] **Step 4: Implement activation math**

Load the active, account-specific Stripe fee schedule verified by the catalog sync. Calculate:

```ts
stripePercentFeeCents = Math.ceil(priceCents * stripePercentBasisPoints / 10_000);
p95ProviderCostCents = Math.ceil(p95ProviderCostMillionthsUsd / 10_000);
grossMargin =
  (priceCents - stripeFixedFeeCents - stripePercentFeeCents - p95ProviderCostCents)
  / priceCents;
```

Require a signed benchmark artifact containing sample count, p95 inputs/outputs/audio/pages/tool rounds, provider rate version, Stripe fee schedule/effective date, workload mix, and generated timestamp. For Lifetime, multiply one 30-day p95 cost by 60 and apply the Stripe fee once. Reject activation if an action has no p95 row, an unknown model/rate, an unverified fee schedule, a ratio unsafe for any plan grant, or margin outside `[0.60, 0.70]`.

- [ ] **Step 5: Re-run focused tests**

Run: `cd backend && npm test -- --runInBand src/services/__tests__/billingCatalog.test.ts src/routes/__tests__/billingActionQuotes.test.ts`

Expected: quote, privacy, ownership, versioning, ratio, and margin tests pass.

- [ ] **Step 6: Commit**

```bash
git add backend/src/services/billingCatalog.ts backend/src/services/practiceMinuteLedger.ts backend/src/routes/billing.ts backend/src/routes/index.ts backend/src/routes/__tests__/billingActionQuotes.test.ts backend/src/services/__tests__/billingCatalog.test.ts
git commit -m "feat: quote practice minutes from p95 catalog"
```

## Task 5: Add Purchase Intents, Lifetime Holds, Payments, and Stripe Outbox

**Files:**
- Create: `backend/supabase/migrations/20260726122000_purchase_intents_lifetime_inventory_payments_and_outbox.sql`
- Create: `backend/src/services/billingPurchases.ts`
- Create: `backend/src/services/__tests__/billingPurchases.test.ts`
- Modify: `backend/src/services/stripe.ts`

- [ ] **Step 1: Add failing state-machine and capacity tests**

Cover UUID idempotency, fingerprint conflict, catalog modes `off`/`shadow` rejecting new purchase intents, `active` permitting them, two concurrent holds for the final slot, 30-minute expiry, one active hold per buyer/subject, signup-email HMAC identity, checkout creation failure release, payment after expired hold, exact amount/currency/mode mismatch, refund-pending inventory, and non-Lifetime/top-up intent behavior.

- [ ] **Step 2: Run and confirm failures**

Run: `cd backend && npm test -- --runInBand src/services/__tests__/billingPurchases.test.ts`

Expected: FAIL because durable intents, protected Lifetime holds, and Checkout replay do not exist.

- [ ] **Step 3: Add durable purchase/payment tables**

Create:

```sql
billing_purchase_intents(kind, product_code, catalog_version, billing_subject_id,
  buyer_key, idempotency_key, request_fingerprint, state, stripe_checkout_session_id,
  stripe_payment_intent_id, expires_at, last_error)
billing_lifetime_inventory(purchase_intent_id, buyer_key, billing_subject_id,
  stripe_checkout_session_id, stripe_payment_intent_id, state, held_until,
  granted_at, refund_id, updated_at)
billing_payment_records(billing_subject_id, purchase_intent_id, stripe_invoice_id,
  stripe_payment_intent_id, product_code, public_description,
  practice_minutes, amount_gross_cents, amount_refunded_cents, currency,
  status, receipt_url, hosted_invoice_url, occurred_at)
billing_stripe_commands(command_type, idempotency_key, payload, state,
  attempt_count, next_attempt_at, lease_expires_at, stripe_object_id, last_error)
```

Use partial unique indexes for active buyer/subject holds and a transaction-scoped advisory lock around the global Lifetime count.
Backfill every row in `billing_lifetime_claims` as `granted` inventory before new holds are enabled. Inventory and payment records reference `billing_subjects`, not `auth.users`, so deleting an account cannot restore a sold Lifetime seat.

- [ ] **Step 4: Upgrade durable webhook leasing**

Alter existing `billing_webhook_events` with `payload_sha256`, `state`, `attempt_count`, `lease_expires_at`, `next_retry_at`, and `last_error`. Backfill existing processed rows as `completed`; leave previously absent events absent. Add the claim index used by Task 6.

- [ ] **Step 5: Implement the intent API service**

```ts
export function createPurchaseIntent(input: {
  userId?: string;
  normalizedEmail?: string;
  kind: PurchaseKind;
  productCode: SellablePlanCode | TopupCode;
  idempotencyKey: string;
  requestFingerprint: string;
}): Promise<PurchaseIntent>;

export function createCheckoutSessionForIntent(input: {
  userId?: string;
  statusToken: string;
  purchaseIntentId: string;
  idempotencyKey: string;
  requestFingerprint: string;
}): Promise<CheckoutSessionResult>;

export interface PurchaseIntent {
  id: string;
  state: 'created' | 'held' | 'checkout_created' | 'paid' | 'failed' | 'expired';
  statusToken: string;
  expiresAt: string;
}

export interface CheckoutSessionResult {
  purchaseIntentId: string;
  checkoutUrl: string;
}
```

`createPurchaseIntent` performs only the durable intent/Lifetime hold transaction and is replayable without contacting Stripe. `createCheckoutSessionForIntent` locks/validates that stored intent and owner/token, returns an existing Checkout session on identical replay, otherwise calls Stripe with idempotency key `checkout:{purchaseIntentId}`. Set Checkout expiry no later than the hold; release the hold and mark the intent failed on synchronous creation failure. Never rely on a pre-check count.

- [ ] **Step 6: Enforce catalog-verified Stripe creation**

Subscription plans use `mode: "subscription"`; Lifetime and top-ups use `mode: "payment"`. Metadata includes only opaque purchase intent ID, catalog version, and product code. Retrieve Price server-side and verify expected amount/currency/recurrence before creating Checkout.

- [ ] **Step 7: Run tests**

Run: `cd backend && npm test -- --runInBand src/services/__tests__/billingPurchases.test.ts`

Expected: state-machine, replay, capacity, expiry, and Stripe-validation tests pass.

- [ ] **Step 8: Commit**

```bash
git add backend/supabase/migrations/20260726122000_purchase_intents_lifetime_inventory_payments_and_outbox.sql backend/src/services/billingPurchases.ts backend/src/services/__tests__/billingPurchases.test.ts backend/src/services/stripe.ts
git commit -m "feat: protect billing purchases and lifetime inventory"
```

## Task 6: Make Webhook Fulfillment Idempotent and Recoverable

**Files:**
- Create: `backend/src/services/billingFulfillment.ts`
- Create: `backend/src/services/__tests__/billingFulfillment.test.ts`
- Modify: `backend/src/routes/billing.ts`
- Modify: `backend/src/routes/__tests__/billing.test.ts`
- Modify: `backend/src/routes/__tests__/billingSource.test.ts`

- [ ] **Step 1: Add failing webhook tests**

Cover duplicate delivery before completion, concurrent workers, payload-hash mismatch, stale processing lease takeover, paid invoice grant once per invoice line, top-up once per PaymentIntent, Lifetime promotion once, full/partial refund events, unknown historical price fail-closed, invalid paid Lifetime refund outbox, subscription cancellation ordering, and failure retry without deleting the event row.

- [ ] **Step 2: Run and confirm current webhook behavior fails**

Run: `cd backend && npm test -- --runInBand src/services/__tests__/billingFulfillment.test.ts src/routes/__tests__/billing.test.ts src/routes/__tests__/billingSource.test.ts`

Expected: FAIL because current webhook processing cannot lease/reclaim events or fulfill each source once.

- [ ] **Step 3: Upgrade webhook event leasing**

Persist `received | processing | completed | failed`, payload SHA-256, attempt count, lease expiry, next retry, and safe error summary. A completed event returns 200. A currently leased event returns 200 only after durable ownership is established. A failed/stale event is reclaimable. Never delete an event after side-effect failure.

- [ ] **Step 4: Add idempotent fulfillment source keys**

Use:

```text
subscription_period:{stripe_invoice_line_id}
legacy_period:{billing_subject_id}:{period_start_iso}
lifetime_period:{billing_subject_id}:{period_start_iso}
topup:{stripe_payment_intent_id}
lifetime_purchase:{stripe_payment_intent_id}
```

Validate Stripe object livemode, amount, currency, payment status, Checkout mode, price ID, intent ID, and metadata against the stored intent/catalog before granting. Paid invoice lines grant new standard periods only. Legacy invoice events update entitlement/payment status, while the 30-day `legacy_period` scheduler issues compatibility grants, preventing annual invoices from changing allowance cadence. Unknown prices produce a failed event and alert, never a guessed plan.

- [ ] **Step 5: Add Stripe command processing**

Queue refunds and scheduled subscription cancellations in `billing_stripe_commands`. Execute with stable Stripe idempotency keys, exponential retry capped at 24 hours, and `dead_letter` alert after 12 attempts. Keep `refund_pending`/`refund_failed` Lifetime inventory counted against 100 until refund succeeds.

- [ ] **Step 6: Reconcile refunds without inventing balance**

An app-initiated top-up refund first locks and revokes a wholly unused source grant, then queues Stripe refund; reject it once either public minutes or private credits were consumed. A full external top-up refund revokes the unspent remainder and records consumed usage without creating a negative spendable balance. A refunded Lifetime purchase stops future 30-day grants and access only after the verified refund succeeds; historical committed usage remains append-only. Subscription refunds update payment history but do not retroactively delete a completed period grant. Partial refunds update `amount_refunded_cents` and `partially_refunded` idempotently.

- [ ] **Step 7: Run tests**

Run: `cd backend && npm test -- --runInBand src/services/__tests__/billingFulfillment.test.ts src/routes/__tests__/billing.test.ts src/routes/__tests__/billingSource.test.ts`

Expected: all duplicate, concurrency, recovery, validation, refund, and outbox tests pass.

- [ ] **Step 8: Commit**

```bash
git add backend/src/services/billingFulfillment.ts backend/src/services/__tests__/billingFulfillment.test.ts backend/src/routes/billing.ts backend/src/routes/__tests__/billing.test.ts backend/src/routes/__tests__/billingSource.test.ts
git commit -m "feat: make Stripe fulfillment recoverable"
```

## Task 7: Expose Safe Status, Checkout, Top-up, History, and Transition APIs

**Files:**
- Modify: `backend/src/routes/billing.ts`
- Create: `backend/src/routes/__tests__/billingPublicContract.test.ts`
- Modify: `backend/src/middleware/billingAccess.ts`
- Modify: `backend/src/routes/__tests__/billing.test.ts`
- Modify: `backend/src/routes/__tests__/admin.test.ts`

- [ ] **Step 1: Add failing public-contract tests**

Snapshot status, public catalog, purchase-intent status, checkout, every cadence transition, payment history, receipt links, top-up catalog, and errors against the shared fixture. Recursively reject any public key/string matching `\bcredits?\b`, verify user scoping/status-token authorization, URL allowlisting for Stripe receipt hosts, pagination limit/cursor, and all-feature access for every active paid/legacy entitlement.

- [ ] **Step 2: Run and confirm failures**

Run: `cd backend && npm test -- --runInBand src/routes/__tests__/billingPublicContract.test.ts src/routes/__tests__/billing.test.ts src/routes/__tests__/admin.test.ts`

Expected: FAIL because the public unified serializers/endpoints and all-feature access resolver do not exist.

- [ ] **Step 3: Replace the status response**

Return:

```ts
export interface BillingStatusResponse {
  entitlement: {
    planCode: EntitlementPlanCode;
    displayName: string;
    featureAccess: FeatureAccess;
    status: BillingEntitlementStatus;
    renewsAt: string | null;
    isLegacy: boolean;
  };
  practiceMinutes: PracticeMinuteBalance;
  catalog: {
    version: string;
    sellablePlans: PublicPlanCatalogEntry[];
    topups: PublicTopupCatalogEntry[];
    lifetimeRemaining: number;
  };
}
```

Do not append `featureUsage`, old quota objects, internal costs, or private ledger state.

- [ ] **Step 4: Add purchase and history endpoints**

- `POST /v1/billing/purchase-intents`
- `POST /v1/billing/checkout-sessions`
- `GET /v1/billing/purchase-intents/:id/status`
- `GET /v1/billing/payments?limit=20&cursor=<opaque>`
- `GET /v1/billing/catalog`
- `POST /v1/billing/subscription-transition`

`GET /v1/billing/catalog` is unauthenticated and returns only the active public catalog/Lifetime availability; it never returns a user balance, mapping, or private price. When unified catalog mode is `off` or `shadow`, new-product purchase/Checkout/transition routes return `503 billing_catalog_not_active`; legacy status/fulfillment remains available. Purchase-intent creation returns a random 256-bit `statusToken`, stores only its hash, and puts the raw token plus intent ID in the Checkout success URL. The status route requires either the authenticated owning user or that token, is rate-limited, and returns only `PurchaseIntentStatusResponse`.

Reject a second active recurring subscription. Weekly/monthly/three-month switches are scheduled for current-period end with no proration: the old allowance remains until expiry, and the new allowance starts only after the first paid invoice at the new price. Legacy-to-standard migration is voluntary and uses the same period-end rule; no reverse transition to a legacy price is offered. Same-plan requests return `unchanged`. A Lifetime owner cannot buy a subscription. A subscriber who buys Lifetime is granted Lifetime first, then receives an outbox command to cancel at period end without proration. Top-ups require any active paid/Lifetime entitlement.

- [ ] **Step 5: Remove Base/Premium enforcement**

Change middleware and route guards to `featureAccess === "all"` for active paid, legacy, Lifetime, and admin-grant users. Keep payment/access gating; do not turn paid features public.

- [ ] **Step 6: Run tests**

Run: `cd backend && npm test -- --runInBand src/routes/__tests__/billingPublicContract.test.ts src/routes/__tests__/billing.test.ts src/routes/__tests__/admin.test.ts`

Expected: contract/privacy/authz/pagination/transitions pass.

- [ ] **Step 7: Commit**

```bash
git add backend/src/routes/billing.ts backend/src/routes/__tests__/billingPublicContract.test.ts backend/src/middleware/billingAccess.ts backend/src/routes/__tests__/billing.test.ts backend/src/routes/__tests__/admin.test.ts
git commit -m "feat: expose unified billing APIs"
```

## Task 8: Move Timed Practice to the Dual Ledger

**Files:**
- Modify: `backend/src/routes/sessions.ts`
- Modify: `backend/src/routes/transcribe.ts`
- Modify: `backend/src/routes/coach.ts`
- Modify: `backend/src/routes/sessionLabel.ts`
- Modify: `backend/src/services/billingUsage.ts`
- Modify: `backend/src/routes/__tests__/sessions.test.ts`
- Modify: `backend/src/routes/__tests__/transcribe.test.ts`
- Modify: `backend/src/routes/__tests__/coach.test.ts`
- Modify: `backend/src/routes/__tests__/sessionLabel.test.ts`
- Modify: `frontend/src/app/app/custom-practice/session/page.tsx`
- Modify: `frontend/src/app/app/custom-practice/session/hooks/useSessionFinalization.ts`

- [ ] **Step 1: Add failing trusted-duration lifecycle tests**

Test start reservation from a selected 1–180 minute target, signed proof ownership, `ceil` cases 0/1/59/60/61 seconds, finalize downsize, persistence failure release, replay, concurrent finalize, abandoned session release, and transcription/Gemini fallback/label/feedback producing no additional customer debit.

- [ ] **Step 2: Run and confirm failures**

Run: `cd backend && npm test -- --runInBand src/routes/__tests__/sessions.test.ts src/routes/__tests__/transcribe.test.ts src/routes/__tests__/coach.test.ts src/routes/__tests__/sessionLabel.test.ts`

Expected: FAIL because session start does not reserve the dual ledger and nested stages do not share one action context.

- [ ] **Step 3: Reserve at session start**

Extend `StartSessionSchema` with `targetDurationSeconds: z.number().int().min(60).max(10800)`, require `Idempotency-Key`, create the timed-practice quote internally, reserve `ceil(targetDurationSeconds / 60)` public minutes plus the catalog’s p95 private credits for that maximum duration, and persist the action in the `practice_sessions.billing_action_id` column created by Task 3.

- [ ] **Step 4: Commit only trusted elapsed usage**

Continue deriving elapsed time from the server-signed start proof. Persist the session result before committing. Commit `ceil(trustedElapsedSeconds / 60)` and the greater of actual canonical-attempt private cost or the elapsed-duration p95 floor, capped by the reservation; release unused public and private allocation in the same RPC. If the actual cost could exceed the reservation, finish service without an extra customer debit, record the overage as provider-cost variance, and page the catalog owner. If durable session persistence fails, release the full action.

- [ ] **Step 5: Thread a server-owned action context through nested stages**

```ts
export interface BillingActionContext {
  actionId: string;
  billingSubjectId: string;
  catalogVersion: string;
}
```

Load it from the owned `practice_sessions` row in transcription, feedback, fallback, and label routes. Ignore/reject client-supplied action IDs. Provider attempts link to the context, but nested stages never reserve or commit again.

- [ ] **Step 6: Update the frontend start/finalize contract**

Send selected target duration and a persisted UUID idempotency key on start. Display “1 Practice Minute per started minute; final charge uses elapsed time.” Reuse the same finalization key after reload/retry.

- [ ] **Step 7: Run focused tests**

Run: `cd backend && npm test -- --runInBand src/routes/__tests__/sessions.test.ts src/routes/__tests__/transcribe.test.ts src/routes/__tests__/coach.test.ts src/routes/__tests__/sessionLabel.test.ts`

Expected: timed accounting and nested no-double-charge tests pass.

- [ ] **Step 8: Commit**

```bash
git add backend/src/routes/sessions.ts backend/src/routes/transcribe.ts backend/src/routes/coach.ts backend/src/routes/sessionLabel.ts backend/src/services/billingUsage.ts backend/src/routes/__tests__/sessions.test.ts backend/src/routes/__tests__/transcribe.test.ts backend/src/routes/__tests__/coach.test.ts backend/src/routes/__tests__/sessionLabel.test.ts frontend/src/app/app/custom-practice/session/page.tsx frontend/src/app/app/custom-practice/session/hooks/useSessionFinalization.ts
git commit -m "feat: bill trusted timed practice atomically"
```

## Task 9: Convert AI-only Backend Actions to Quote/Confirm/Execute

**Files:**
- Modify: `backend/src/routes/aiScenarios.ts`
- Modify: `backend/src/routes/coachChat.ts`
- Modify: `backend/src/routes/improvements.ts`
- Modify: `backend/src/routes/interviewQuestions.ts`
- Modify: `backend/src/routes/pdf.ts`
- Modify: `backend/src/types/improvements.ts`
- Modify: `backend/src/routes/__tests__/aiScenarios.test.ts`
- Modify: `backend/src/routes/__tests__/coachChat.test.ts`
- Modify: `backend/src/routes/__tests__/improvements.test.ts`
- Modify: `backend/src/routes/__tests__/interviewQuestions.test.ts`
- Modify: `backend/src/routes/__tests__/pdf.test.ts`

- [ ] **Step 1: Add failing route tests for every action code**

For each route, test missing quote, expired quote, quote owned by another user, request-fingerprint mismatch, insufficient Practice Minutes, successful single commit, provider failure release, caller disconnect abort/release with no fallback, retry replay, and fallback without a second debit.

- [ ] **Step 2: Add regression tests for implicit generation**

Assert `GET /improvements` and opening an improvement-plan route perform reads only; they must not call an AI provider or mutate usage. Assert PDF inspect obtains deterministic page count/local extraction before AI fallback is offered.

- [ ] **Step 3: Run the route test group and confirm failures**

Run: `cd backend && npm test -- --runInBand src/routes/__tests__/aiScenarios.test.ts src/routes/__tests__/coachChat.test.ts src/routes/__tests__/improvements.test.ts src/routes/__tests__/interviewQuestions.test.ts src/routes/__tests__/pdf.test.ts`

Expected: FAIL because these routes execute without a bound Practice Minute quote and confirmation.

- [ ] **Step 4: Standardize execution input**

Every billable execute request requires:

```ts
const ConfirmedActionSchema = z.object({
  quoteId: z.string().uuid(),
  confirmation: z.literal(true)
});
```

The route combines this with its existing validated business payload, hashes the canonical payload, reserves the stored quote, runs the logical action, persists the result, commits once, and releases on terminal failure.

- [ ] **Step 5: Split inspect/read from paid generation**

- AI scenarios: quote by `ai_interview_scenario` or `ai_deca_scenario`, then execute.
- Improvements: reads never generate; first analysis uses `improvement_analysis_create`, later refresh uses `improvement_analysis_refresh`, and plan create/regenerate/chat use their explicit action codes.
- Interview question tweak: quote then execute; initial deterministic question reads remain free.
- PDF: `POST /v1/pdf/inspect` returns page count and local extraction. Only a response with `requiresAiFallback: true` includes a page-based quote; `POST /v1/pdf/execute-ai-fallback` consumes it.
- Coach chat: each user send uses one `coach_message` quote.

- [ ] **Step 6: Run focused tests**

Run: `cd backend && npm test -- --runInBand src/routes/__tests__/aiScenarios.test.ts src/routes/__tests__/coachChat.test.ts src/routes/__tests__/improvements.test.ts src/routes/__tests__/interviewQuestions.test.ts src/routes/__tests__/pdf.test.ts`

Expected: each billable route proves reserve/commit/release and read-only GET behavior.

- [ ] **Step 7: Commit**

```bash
git add backend/src/routes/aiScenarios.ts backend/src/routes/coachChat.ts backend/src/routes/improvements.ts backend/src/routes/interviewQuestions.ts backend/src/routes/pdf.ts backend/src/types/improvements.ts backend/src/routes/__tests__/aiScenarios.test.ts backend/src/routes/__tests__/coachChat.test.ts backend/src/routes/__tests__/improvements.test.ts backend/src/routes/__tests__/interviewQuestions.test.ts backend/src/routes/__tests__/pdf.test.ts
git commit -m "feat: confirm AI actions in practice minutes"
```

## Task 10: Replace the Model/Rate Catalog and Direct Provider Contract

**Files:**
- Create: `backend/src/services/aiModelCatalog.ts`
- Create: `backend/src/services/__tests__/aiModelCatalog.test.ts`
- Create: `backend/src/services/aiExecution.ts`
- Create: `backend/src/services/__tests__/aiExecution.test.ts`
- Modify: `backend/src/env.ts`
- Modify: `backend/.env.example`
- Modify: `backend/src/__tests__/env.ai.test.ts`
- Modify: `backend/src/gemini.ts`
- Modify: `backend/src/openai.ts`
- Modify: `backend/src/services/geminiCost.ts`
- Modify: `backend/src/services/openaiCost.ts`
- Modify: related cost tests

- [ ] **Step 1: Add failing catalog/routing/rate tests**

Assert the only selectable models are `gemini-3.6-flash`, `gemini-3.5-flash-lite`, `gpt-5.4-mini`, and `gpt-5.4-nano`; discontinued IDs are rejected for new execution; unknown rates fail closed rather than returning zero; and direct OpenAI selection never enters Gemini first.

- [ ] **Step 2: Run and confirm failures**

Run: `cd backend && npm test -- --runInBand src/services/__tests__/aiModelCatalog.test.ts src/services/__tests__/aiExecution.test.ts src/services/__tests__/geminiCost.test.ts src/services/__tests__/openaiCost.test.ts src/__tests__/env.ai.test.ts`

Expected: FAIL because current selection is loose, stale IDs/rates are accepted, and execution has no shared bounds.

- [ ] **Step 3: Add the server-owned model catalog**

Seed effective rates per million tokens:

```ts
export const AI_MODELS = {
  'gemini-3.6-flash': {
    provider: 'gemini',
    inputUsdMillionthsPerMillionTokens: 1_500_000,
    outputUsdMillionthsPerMillionTokens: 7_500_000,
    cacheInputUsdMillionthsPerMillionTokens: 150_000
  },
  'gemini-3.5-flash-lite': {
    provider: 'gemini',
    inputUsdMillionthsPerMillionTokens: 300_000,
    outputUsdMillionthsPerMillionTokens: 2_500_000,
    cacheInputUsdMillionthsPerMillionTokens: 30_000
  },
  'gpt-5.4-mini': {
    provider: 'openai',
    inputUsdMillionthsPerMillionTokens: 750_000,
    cachedInputUsdMillionthsPerMillionTokens: 75_000,
    outputUsdMillionthsPerMillionTokens: 4_500_000
  },
  'gpt-5.4-nano': {
    provider: 'openai',
    inputUsdMillionthsPerMillionTokens: 200_000,
    cachedInputUsdMillionthsPerMillionTokens: 20_000,
    outputUsdMillionthsPerMillionTokens: 1_250_000
  }
} as const;
```

Record effective date, source URL, supported modalities/workloads, lifecycle, admin label, timeout budget, and fallback policy. Store AssemblyAI hourly rates in integer USD millionths: Universal-2 prerecorded `150_000`, diarization `20_000`; Universal Streaming `150_000`, keyterms `40_000`, diarization `120_000`.

Pin verification evidence to:

- `https://ai.google.dev/gemini-api/docs/latest-model`
- `https://ai.google.dev/gemini-api/docs/deprecations`
- `https://ai.google.dev/gemini-api/docs/pricing`
- `https://developers.openai.com/api/docs/models/gpt-5.4-mini`
- `https://developers.openai.com/api/docs/models/gpt-5.4-nano`
- `https://www.assemblyai.com/pricing`
- the authenticated Stripe account fee schedule, cross-checked with `https://stripe.com/pricing`

- [ ] **Step 4: Replace loose model overrides**

```ts
export type ProviderSelection =
  | { mode: 'explicit'; provider: 'gemini' | 'openai'; model: keyof typeof AI_MODELS }
  | { mode: 'automatic'; policy: 'text_default' | 'text_economy' | 'audio_fallback' };
```

Resolve `text_default` as Gemini 3.6 Flash then GPT-5.4 mini, `text_economy` as Gemini 3.5 Flash-Lite then GPT-5.4 nano, and `audio_fallback` directly to Gemini 3.5 Flash-Lite. Startup fails for unknown, disabled, provider-mismatched, or rate-less configured IDs.

- [ ] **Step 5: Implement bounded execution**

General text uses 30-second attempt/55-second overall limits. Coach uses 30-second attempt/60-second overall and at most three provider calls total: calls one and two may request tools, while call three is final synthesis with tools disabled. Across calls one and two allow at most 6 tool invocations and a combined maximum of 50 external retrieval queries plus returned rows. Document work uses 60-second attempt/90-second overall and one schema repair. Disable SDK automatic retries; permit one fallback only for timeout, transient unavailability, or capacity. Do not fallback on auth, safety, validation/schema after the one repair, or caller abort. In AI catalog `shadow`, resolve and telemetry-log the proposed selection but execute exactly one request through the existing safe policy; in `active`, execute the new direct selection. Tests prove shadow mode never doubles provider calls.

- [ ] **Step 6: Run tests**

Run: `cd backend && npm test -- --runInBand src/services/__tests__/aiModelCatalog.test.ts src/services/__tests__/aiExecution.test.ts src/services/__tests__/geminiCost.test.ts src/services/__tests__/openaiCost.test.ts src/__tests__/env.ai.test.ts`

Expected: model, rate, direct-routing, timeout, fallback eligibility, and abort tests pass with fake timers.

- [ ] **Step 7: Commit**

```bash
git add backend/src/services/aiModelCatalog.ts backend/src/services/__tests__/aiModelCatalog.test.ts backend/src/services/aiExecution.ts backend/src/services/__tests__/aiExecution.test.ts backend/src/env.ts backend/.env.example backend/src/__tests__/env.ai.test.ts backend/src/gemini.ts backend/src/openai.ts backend/src/services/geminiCost.ts backend/src/services/openaiCost.ts backend/src/services/__tests__/geminiCost.test.ts backend/src/services/__tests__/openaiCost.test.ts
git commit -m "feat: add bounded current AI model catalog"
```

## Task 11: Migrate Every Workload, Admin Choice, and Transcription Bound

**Files:**
- Modify: `backend/src/services/aiProvider.ts`
- Modify: `backend/src/services/aiScenarioGeneration.ts`
- Modify: `backend/src/services/decaCatalogGeneration.ts`
- Modify: `backend/src/services/improvementAnalysis.ts`
- Modify: `backend/src/services/assemblyai.ts`
- Modify: `backend/src/services/assemblyaiStreaming.ts`
- Modify: `backend/src/routes/admin.ts`
- Modify: `backend/src/routes/coach.ts`
- Modify: `backend/src/routes/coachChat.ts`
- Modify: `backend/src/routes/improvements.ts`
- Modify: `backend/src/routes/interviewQuestions.ts`
- Modify: `backend/src/routes/sessionLabel.ts`
- Modify: `backend/src/routes/pdf.ts`
- Modify: `backend/src/routes/transcribe.ts`
- Modify: `frontend/src/lib/services/LiveTranscriptService.ts`
- Modify: `frontend/src/lib/services/api.ts`
- Create: `frontend/src/lib/__tests__/liveTranscriptService.test.ts`
- Create: `frontend/src/lib/__tests__/transcriptionTimeoutSource.test.ts`
- Modify: `backend/src/services/__tests__/aiProvider.test.ts`
- Modify: `backend/src/services/__tests__/aiScenarioGeneration.test.ts`
- Modify: `backend/src/services/__tests__/aiScenarioGenerationRuntime.test.ts`
- Modify: `backend/src/services/__tests__/assemblyai.test.ts`
- Modify: `backend/src/services/__tests__/assemblyaiStreaming.test.ts`
- Modify: `backend/src/services/__tests__/decaCatalogGeneration.test.ts`
- Modify: `backend/src/routes/__tests__/admin.test.ts`
- Modify: `backend/src/routes/__tests__/adminDecaCatalog.test.ts`
- Modify: `backend/src/routes/__tests__/coach.test.ts`
- Modify: `backend/src/routes/__tests__/coachChat.test.ts`
- Modify: `backend/src/routes/__tests__/improvements.test.ts`
- Modify: `backend/src/routes/__tests__/interviewQuestions.test.ts`
- Modify: `backend/src/routes/__tests__/sessionLabel.test.ts`
- Modify: `backend/src/routes/__tests__/pdf.test.ts`
- Modify: `backend/src/routes/__tests__/transcribe.test.ts`

- [ ] **Step 1: Add a failing discontinued-model/source scan test**

Reject executable references to `gemini-2.0-flash`, `gemini-2.5-flash-lite`, `gemini-3-flash-preview`, `gemini-3.1-pro`, and `gemini-3.1-flash-lite-preview`, while allowing historical display strings in persisted-record formatters and migration fixtures.

- [ ] **Step 2: Add failing bounds tests**

Cover coach’s exact three-provider-call/two-tool-capable-round ceiling, 6 total tool calls, 50,000-character per-tool and 100,000-character/25,000-token aggregate tool result caps, combined 50 external queries plus returned rows, final no-tools synthesis call, Assembly stage limits, Gemini audio size/output caps, streaming model pin/connect timeout, 255-second browser prerecorded timeout, and route cancellation propagated to the provider without fallback.

- [ ] **Step 3: Run affected tests and confirm failures**

Run: `cd backend && npm test -- --runInBand src/services/__tests__/aiProvider.test.ts src/services/__tests__/aiScenarioGeneration.test.ts src/services/__tests__/aiScenarioGenerationRuntime.test.ts src/services/__tests__/assemblyai.test.ts src/services/__tests__/assemblyaiStreaming.test.ts src/services/__tests__/decaCatalogGeneration.test.ts src/routes/__tests__/admin.test.ts src/routes/__tests__/adminDecaCatalog.test.ts src/routes/__tests__/coach.test.ts src/routes/__tests__/coachChat.test.ts src/routes/__tests__/improvements.test.ts src/routes/__tests__/interviewQuestions.test.ts src/routes/__tests__/sessionLabel.test.ts src/routes/__tests__/pdf.test.ts src/routes/__tests__/transcribe.test.ts`

Run: `cd frontend && npm run test:unit`

Expected: FAIL because discontinued model call sites, streaming pin/timeout, and browser timeout remain.

- [ ] **Step 4: Route all workloads through `aiExecution`**

Remove route-local allowlists and the invalid OpenAI-as-Gemini override in every listed service/route. Admin choices come from `aiModelCatalog` and historical values render as non-selectable. Do not pass Gemini sampling parameters deprecated by the approved models. For each Express AI route, create an `AbortController`, abort it on request `close`, pass its signal through `aiExecution`, suppress fallback after abort, and release any uncommitted billing reservation.

- [ ] **Step 5: Enforce transcription limits**

Assembly upload/submit/status calls each time out at 15 seconds; Assembly stage max is 165 seconds including the existing 120-second poll; full backend transcription action max is 240 seconds. Gemini audio attempt is 60 seconds within a 75-second stage/shared 240 seconds, max 60 minutes input, 20,000 output tokens, and 120,000 output characters. The frontend prerecorded request timeout is 255 seconds, providing 15 seconds for response delivery after the backend deadline. In `LiveTranscriptService.ts`, streaming connects within 15 seconds, pins `universal-streaming-english`, and retains the current 1,500-second session cap.

- [ ] **Step 6: Run tests and the source scan**

Run the Step 3 test command.

Run: `cd frontend && npm run test:unit`

Run: `rg -n "gemini-2\\.0-flash|gemini-2\\.5-flash-lite|gemini-3-flash-preview|gemini-3\\.1-pro|gemini-3\\.1-flash-lite-preview" backend/src frontend/src`

Expected: tests pass; remaining matches are explicitly allowlisted historical-display fixtures only.

- [ ] **Step 7: Commit**

```bash
git add backend/src/services/aiProvider.ts backend/src/services/aiScenarioGeneration.ts backend/src/services/decaCatalogGeneration.ts backend/src/services/improvementAnalysis.ts backend/src/services/assemblyai.ts backend/src/services/assemblyaiStreaming.ts backend/src/routes/admin.ts backend/src/routes/coach.ts backend/src/routes/coachChat.ts backend/src/routes/improvements.ts backend/src/routes/interviewQuestions.ts backend/src/routes/sessionLabel.ts backend/src/routes/pdf.ts backend/src/routes/transcribe.ts backend/src/services/__tests__/aiProvider.test.ts backend/src/services/__tests__/aiScenarioGeneration.test.ts backend/src/services/__tests__/aiScenarioGenerationRuntime.test.ts backend/src/services/__tests__/assemblyai.test.ts backend/src/services/__tests__/assemblyaiStreaming.test.ts backend/src/services/__tests__/decaCatalogGeneration.test.ts backend/src/routes/__tests__/admin.test.ts backend/src/routes/__tests__/adminDecaCatalog.test.ts backend/src/routes/__tests__/coach.test.ts backend/src/routes/__tests__/coachChat.test.ts backend/src/routes/__tests__/improvements.test.ts backend/src/routes/__tests__/interviewQuestions.test.ts backend/src/routes/__tests__/sessionLabel.test.ts backend/src/routes/__tests__/pdf.test.ts backend/src/routes/__tests__/transcribe.test.ts frontend/src/lib/services/LiveTranscriptService.ts frontend/src/lib/services/api.ts frontend/src/lib/__tests__/liveTranscriptService.test.ts frontend/src/lib/__tests__/transcriptionTimeoutSource.test.ts
git commit -m "feat: migrate AI workloads to bounded routing"
```

## Task 12: Record Provider Attempts and Calibrate p95 Without Double Charging

**Files:**
- Create: `backend/supabase/migrations/20260726123000_provider_attempt_costs.sql`
- Modify: `backend/src/services/usageCostEvents.ts`
- Modify: `backend/src/services/geminiUsageCost.ts`
- Modify: `backend/src/services/openaiUsageCost.ts`
- Modify: `backend/src/services/transcriptionCostDebug.ts`
- Modify: `backend/src/services/__tests__/usageCostEvents.test.ts`
- Modify: `backend/src/services/__tests__/geminiUsageCost.test.ts`
- Modify: `backend/src/services/__tests__/openaiUsageCost.test.ts`
- Modify: `backend/src/services/aiExecution.ts`
- Modify: `backend/src/services/billingCatalog.ts`
- Create: `backend/src/services/aiBenchmark.ts`
- Create: `backend/src/services/__tests__/aiBenchmark.test.ts`
- Create: `backend/src/scripts/benchmarkAiCatalog.ts`
- Modify: `backend/package.json`

- [ ] **Step 1: Add failing attempt-accounting tests**

Assert one globally unique provider-attempt ID per call (including rejection of reuse under another billing action), attempt number/outcome/latency, logical billing action link, catalog/rate version, separate cached-input and Gemini thinking-token cost, actual cost for failed retries and fallback, `is_customer_chargeable` only for the canonical successful result, and one customer commit regardless of attempt count.

- [ ] **Step 2: Run and confirm failures**

Run: `cd backend && npm test -- --runInBand src/services/__tests__/usageCostEvents.test.ts src/services/__tests__/geminiUsageCost.test.ts src/services/__tests__/openaiUsageCost.test.ts src/services/__tests__/aiExecution.test.ts`

Expected: FAIL because attempts lack globally unique IDs and cached/thinking/fallback cost fields.

- [ ] **Step 3: Add the provider-attempt telemetry migration**

Add `billing_action_id`, globally unique `provider_attempt_id`, `attempt_number`, `attempt_outcome`, `is_customer_chargeable`, `catalog_version`, `rate_version`, `latency_ms`, cached/input/output/thinking/audio/add-on quantities, and integer cost components to `usage_cost_events`.

- [ ] **Step 4: Record actual, not guessed, attempt cost**

Use provider-reported token/audio measurements where available. Price OpenAI cached input separately and include Gemini `cachedContentTokenCount` and `thoughtsTokenCount` in their documented categories. Store estimate provenance when exact values are unavailable. Unknown model/rate returns a typed error and disables charging; it never records zero cost.

- [ ] **Step 5: Add a candidate-catalog benchmark runner**

Use versioned, synthetic, non-customer fixtures for every action code. The runner invokes the candidate model policy through the same bounds/cost instrumentation, tags every attempt with `benchmark_run_id`, never attaches a billing subject/action or customer charge, redacts generated content from the artifact, and refuses production customer inputs. Test exact sample counts, model/catalog/rate tags, fallback attempt inclusion, deterministic percentile calculation, and SHA-256 signing.

Run: `cd backend && npm test -- --runInBand src/services/__tests__/aiBenchmark.test.ts`

Expected before implementation: FAIL because the candidate runner/artifact signer does not exist.

Add:

```bash
npm run benchmark:ai-catalog -- --catalog-version=2026-07-26.v1 --samples-per-action=200 --output=../artifacts/billing/p95/2026-07-26.v1.json
```

- [ ] **Step 6: Produce activation-ready p95 artifacts**

Combine the candidate benchmark with version-matched shadow production distributions without sending a second shadow provider request. Require at least 200 representative successful candidate logical actions per action code plus all their failed attempts. Calculate p95 cost, input/output/audio/page/tool-round dimensions, retry incidence, and fallback incidence. Write and sign `artifacts/billing/p95/2026-07-26.v1.json`; feed that exact artifact to Task 4’s catalog activation check.

- [ ] **Step 7: Run tests**

Run: `cd backend && npm test -- --runInBand src/services/__tests__/usageCostEvents.test.ts src/services/__tests__/geminiUsageCost.test.ts src/services/__tests__/openaiUsageCost.test.ts src/services/__tests__/aiExecution.test.ts src/services/__tests__/aiBenchmark.test.ts`

Expected: every attempt contributes to cost telemetry while the billing ledger has one action commit.

- [ ] **Step 8: Commit**

```bash
git add backend/supabase/migrations/20260726123000_provider_attempt_costs.sql backend/src/services/usageCostEvents.ts backend/src/services/geminiUsageCost.ts backend/src/services/openaiUsageCost.ts backend/src/services/transcriptionCostDebug.ts backend/src/services/aiExecution.ts backend/src/services/billingCatalog.ts backend/src/services/aiBenchmark.ts backend/src/services/__tests__/usageCostEvents.test.ts backend/src/services/__tests__/geminiUsageCost.test.ts backend/src/services/__tests__/openaiUsageCost.test.ts backend/src/services/__tests__/aiBenchmark.test.ts backend/src/scripts/benchmarkAiCatalog.ts backend/package.json
git commit -m "feat: track p95 provider attempt cost"
```

## Task 13: Add Maintenance, Reconciliation, and Safe Backfill

**Files:**
- Create: `backend/src/services/billingMaintenance.ts`
- Create: `backend/src/services/__tests__/billingMaintenance.test.ts`
- Create: `backend/src/jobs/billingMaintenance.ts`
- Create: `backend/src/jobs/__tests__/billingMaintenance.test.ts`
- Modify: `backend/src/index.ts`
- Modify: `backend/src/__tests__/index.lifecycle.test.ts`

- [ ] **Step 1: Add failing maintenance tests**

Use fake clocks to cover expired holds, due Lifetime grants, expired reservations, durable-result commit repair, abandoned-session release, top-up compaction, webhook lease retry, Stripe outbox retry/dead-letter, exact public/private backfill pairs, monthly Lifetime cohort snapshot, automatic Lifetime sale stop below 60%, no reopening without a passing fresh snapshot/operator acknowledgement, and process shutdown clearing the interval.

- [ ] **Step 2: Run and confirm failures**

Run: `cd backend && npm test -- --runInBand src/services/__tests__/billingMaintenance.test.ts src/jobs/__tests__/billingMaintenance.test.ts src/__tests__/index.lifecycle.test.ts`

Expected: FAIL because leases, backfill, cohort control, and maintenance lifecycle do not exist.

- [ ] **Step 3: Implement bounded batches**

Each minute, claim at most 100 rows per work type with `FOR UPDATE SKIP LOCKED`. A durable session/result permits an idempotent commit; an action with no durable result after its lease releases. Record counts, age of oldest pending row, latency, and failure reason without email, prompt, transcript, or private balances.

- [ ] **Step 4: Backfill without duplicate grants**

Create billing subjects and grants with stable source keys. New weekly/monthly/three-month grants pair public/private values 275/275, 750/750, and 1,800/1,800. Every legacy Base/Premium subscriber receives public/private 500/450 or 1,500/750 every 30 days from a backfilled `access_anchor_at`, including annual subscribers; use `legacy_period:{billing_subject_id}:{period_start_iso}` so an annual invoice cannot collapse twelve allowance windows into one or grant twelve at once. Existing Lifetime receives 750/250 every 30 days; new Lifetime receives 275/75. Top-ups grant 275/275, 750/750, or 1,500/1,500. Mark pre-cutover usage as metadata only during shadow mode; do not subtract twice from both old counters and the new ledger.

- [ ] **Step 5: Add the Lifetime cohort control**

On the first maintenance run after each UTC month boundary, calculate each sold cohort’s realized provider cost, unused liability, 60-grant forecast, and gross margin using the active rate/fee versions; insert an append-only snapshot. If forecast or observed reserve margin is below 60%, atomically set `billing_offer_controls.sales_enabled = false` for Lifetime, make catalog/status report no availability, reject new holds, and alert. Reopening requires a newer passing snapshot plus a separately recorded operator acknowledgement; it never changes existing access/grants.

- [ ] **Step 6: Add lifecycle wiring**

Start one unref’d maintenance interval after configuration/database readiness and expose `stopBillingMaintenance()` for graceful shutdown/tests. Multi-instance correctness comes from row leases, not singleton assumptions.

- [ ] **Step 7: Run tests**

Run: `cd backend && npm test -- --runInBand src/services/__tests__/billingMaintenance.test.ts src/jobs/__tests__/billingMaintenance.test.ts src/__tests__/index.lifecycle.test.ts`

Expected: reconciliation and lifecycle tests pass with bounded query counts.

- [ ] **Step 8: Commit**

```bash
git add backend/src/services/billingMaintenance.ts backend/src/services/__tests__/billingMaintenance.test.ts backend/src/jobs/billingMaintenance.ts backend/src/jobs/__tests__/billingMaintenance.test.ts backend/src/index.ts backend/src/__tests__/index.lifecycle.test.ts
git commit -m "feat: reconcile billing state safely"
```

## Task 14: Replace Frontend Pricing, Status, Top-ups, and Payment History

**Files:**
- Create: `frontend/src/components/billing/PracticeMinuteBalance.tsx`
- Create: `frontend/src/components/billing/PaymentHistory.tsx`
- Create: `frontend/src/components/billing/TopupPicker.tsx`
- Create: `frontend/src/lib/__tests__/billingPublicTerminology.test.ts`
- Create: `frontend/src/lib/__tests__/unifiedPricingSource.test.ts`
- Modify: `frontend/src/lib/types/billing.ts`
- Modify: `frontend/src/lib/services/api.ts`
- Modify: `frontend/src/lib/services/serverApi.ts`
- Modify: `frontend/src/lib/billing/planCatalog.ts`
- Modify: `frontend/src/lib/billing/planTransitions.ts`
- Modify: `frontend/src/lib/billing/entitlement.ts`
- Modify: `frontend/src/lib/billing/checkoutErrors.ts`
- Modify: `frontend/middleware.ts`
- Modify: `frontend/src/app/app/layout.tsx`
- Modify: `frontend/src/app/login/actions.ts`
- Modify: `frontend/src/app/login/LoginForm.tsx`
- Modify: `frontend/src/app/signup/actions.ts`
- Modify: `frontend/src/app/start-signup/page.tsx`
- Modify: `frontend/src/app/auth/callback/route.ts`
- Modify: `frontend/src/lib/auth/resolvePostAuthPath.ts`
- Modify: `frontend/src/app/pricing/PricingPageClient.tsx`
- Modify: `frontend/src/app/pricing/pricing.module.css`
- Modify: `frontend/src/app/demo/pricing/DemoPricingClient.tsx`
- Modify: `frontend/src/app/app/profile/BillingCard.tsx`
- Modify: `frontend/src/app/app/profile/profile.module.css`
- Modify: `frontend/src/app/app/billing/page.tsx`
- Modify: `frontend/src/app/app/billing/billing.module.css`
- Modify: `frontend/src/app/checkout/success/page.tsx`
- Modify: `frontend/src/app/app/custom-practice/page.tsx`
- Modify: `frontend/src/app/app/drills/page.tsx`
- Modify: `frontend/src/app/app/admin/AdminClient.tsx`
- Modify: `frontend/src/lib/__tests__/planCatalog.test.ts`
- Modify: `frontend/src/lib/__tests__/authRedirects.test.ts`
- Modify: `frontend/src/lib/__tests__/checkoutSuccessSource.test.ts`
- Modify: `frontend/src/lib/__tests__/demoPricingModalSource.test.ts`
- Modify: `frontend/src/lib/__tests__/googleOAuthSource.test.ts`
- Modify: `frontend/src/lib/__tests__/startSignupSource.test.ts`
- Modify: `frontend/src/lib/__tests__/adminImportPlanSource.test.ts`
- Modify: `frontend/src/lib/__tests__/topbarSource.test.ts`

- [ ] **Step 1: Add failing frontend contract and terminology tests**

Assert exact plan/top-up cards, no monthly/annual toggle, all-feature messaging, Lifetime remaining count, one Practice Minute meter, receipt/history rows, and recursive absence of customer `credit(s)` copy/keys. Keep a narrow allowlist for “credit card.”

- [ ] **Step 2: Run and confirm failures**

Run: `cd frontend && npm run test:unit`

Expected: FAIL because legacy pricing/status/quota UI and tier locks still render.

- [ ] **Step 3: Consume the server catalog**

Remove frontend price authority and duplicated valid-plan sets. Export `SELLABLE_PLAN_CODES` plus `isSellablePlanCode(value: unknown): value is SellablePlanCode` from the catalog and use that runtime guard in pricing, demo pricing, start-signup, login form, post-auth path resolution, auth callback, signup actions, checkout errors, admin import, and profile. Backend catalog/checkout validation remains authoritative. Retain legacy codes only for current-entitlement display and redirects already in flight.

- [ ] **Step 4: Build the unified account experience**

`PracticeMinuteBalance` renders available/included/top-up balance and renewal. `TopupPicker` creates a top-up intent/Checkout. `PaymentHistory` paginates public records and links only validated Stripe receipts/invoices. `/app/billing` renders this experience instead of redirecting to profile; `BillingCard` links to it and removes unrelated quota rings.

- [ ] **Step 5: Remove feature-tier locks**

Remove Premium locks from custom practice and AI scenarios, replace “Unlimited” with server-owned Practice Minute language, and update middleware/app layout to use `featureAccess`. An unpaid user remains paywalled.

- [ ] **Step 6: Update checkout success**

Read the opaque intent ID/status token from the Checkout success URL, poll `GET /v1/billing/purchase-intents/:id/status`, show product description/Practice Minutes/status, and link the new payment record when present. Remove the token from browser history after terminal status. Do not infer fulfillment from a success URL alone.

- [ ] **Step 7: Run tests and build**

Run: `cd frontend && npm run test:unit`

Run: `cd frontend && npm run lint`

Run: `cd frontend && npm run build`

Expected: unit tests, lint, and production build pass.

- [ ] **Step 8: Commit**

```bash
git add frontend/src/components/billing/PracticeMinuteBalance.tsx frontend/src/components/billing/PaymentHistory.tsx frontend/src/components/billing/TopupPicker.tsx frontend/src/lib/types/billing.ts frontend/src/lib/services/api.ts frontend/src/lib/services/serverApi.ts frontend/src/lib/billing/planCatalog.ts frontend/src/lib/billing/planTransitions.ts frontend/src/lib/billing/entitlement.ts frontend/src/lib/billing/checkoutErrors.ts frontend/middleware.ts frontend/src/app/app/layout.tsx frontend/src/app/login/actions.ts frontend/src/app/login/LoginForm.tsx frontend/src/app/signup/actions.ts frontend/src/app/start-signup/page.tsx frontend/src/app/auth/callback/route.ts frontend/src/lib/auth/resolvePostAuthPath.ts frontend/src/app/pricing/PricingPageClient.tsx frontend/src/app/pricing/pricing.module.css frontend/src/app/demo/pricing/DemoPricingClient.tsx frontend/src/app/app/profile/BillingCard.tsx frontend/src/app/app/profile/profile.module.css frontend/src/app/app/billing/page.tsx frontend/src/app/app/billing/billing.module.css frontend/src/app/checkout/success/page.tsx frontend/src/app/app/custom-practice/page.tsx frontend/src/app/app/drills/page.tsx frontend/src/app/app/admin/AdminClient.tsx frontend/src/lib/__tests__/billingPublicTerminology.test.ts frontend/src/lib/__tests__/unifiedPricingSource.test.ts frontend/src/lib/__tests__/planCatalog.test.ts frontend/src/lib/__tests__/authRedirects.test.ts frontend/src/lib/__tests__/checkoutSuccessSource.test.ts frontend/src/lib/__tests__/demoPricingModalSource.test.ts frontend/src/lib/__tests__/googleOAuthSource.test.ts frontend/src/lib/__tests__/startSignupSource.test.ts frontend/src/lib/__tests__/adminImportPlanSource.test.ts frontend/src/lib/__tests__/topbarSource.test.ts
git commit -m "feat: present unified Practice Minute billing"
```

## Task 15: Add Frontend Quote Confirmation to Every AI-only Action

**Files:**
- Create: `frontend/src/components/billing/PracticeMinuteConfirmationDialog.tsx`
- Create: `frontend/src/lib/billing/idempotency.ts`
- Create: `frontend/src/lib/billing/practiceMinuteConfirmation.ts`
- Create: `frontend/src/lib/__tests__/practiceMinuteConfirmation.test.ts`
- Modify: `frontend/src/components/coach/ChatInterface.tsx`
- Modify: `frontend/src/app/app/drills/ai-scenarios/AIScenarioWizard.tsx`
- Modify: `frontend/src/app/app/improvements/page.tsx`
- Modify: `frontend/src/app/app/improvements/ChatInterface.tsx`
- Modify: `frontend/src/app/app/improvements/chat/page.tsx`
- Modify: `frontend/src/app/app/improvements/plan/page.tsx`
- Modify: `frontend/src/app/app/drills/prepare/page.tsx`
- Modify: `frontend/src/app/app/custom-practice/setup/page.tsx`
- Modify: `frontend/src/app/app/custom-practice/session/page.tsx`
- Modify: `frontend/src/lib/types/coach.ts`
- Modify: `frontend/src/lib/types/drills.ts`
- Modify: `frontend/src/lib/types/improvements.ts`
- Modify: `frontend/src/lib/services/api.ts`

- [ ] **Step 1: Add failing state-machine tests**

Cover idle → quoting → awaiting confirmation → executing → committed, cancel without execution, quote expiry/requote, retry with the same UUID, route navigation persistence, insufficient balance, and provider failure returning the reserved minutes.

- [ ] **Step 2: Add failing per-surface wiring/render tests**

Use a table over coach, interview scenario, DECA scenario, analysis create, analysis refresh, plan create, plan regenerate, topic chat, plan chat, interview tweak, and PDF fallback. For each, assert no execute call precedes confirmation and confirm forwards the quote ID, unchanged canonical payload, and idempotency key. Render the dialog and assert exact minutes, fixed/page basis, balance-after-confirmation, Confirm/Cancel, and double-submit prevention.

- [ ] **Step 3: Run and confirm failures**

Run: `cd frontend && npm run test:unit`

Expected: FAIL because billable actions execute before a bound confirmation state exists.

- [ ] **Step 4: Implement one confirmation controller**

```ts
export interface PendingPracticeMinuteAction<TPayload> {
  payload: TPayload;
  quote: PracticeMinuteQuote;
  idempotencyKey: string;
}

export type ConfirmationState<TPayload> =
  | { kind: 'idle' }
  | { kind: 'quoting'; payload: TPayload; idempotencyKey: string }
  | { kind: 'awaiting_confirmation'; pending: PendingPracticeMinuteAction<TPayload> }
  | { kind: 'executing'; pending: PendingPracticeMinuteAction<TPayload> }
  | { kind: 'committed'; resultReference: string }
  | { kind: 'failed'; retryable: boolean; message: string };

export function createActionIdempotencyKey(): string;
export function shouldReuseKey<TPayload>(state: ConfirmationState<TPayload>): boolean;
```

The dialog states “This uses N Practice Minutes,” current/remaining balance, pricing basis for pages, and Confirm/Cancel. Disable double submit. Keep the same key for network retry; generate a new key after payload changes or a terminal result.

- [ ] **Step 5: Wire every explicit action**

Wire coach send, AI scenario generation, analysis create/refresh, plan create/regenerate, topic/plan chat, interview tweak, and PDF AI fallback. Remove automatic improvement/plan generation on page mount. PDF inspect shows page count before its fallback confirmation.

- [ ] **Step 6: Keep timed practice distinct**

Show the elapsed-minute rule before session start, but do not use a fixed AI dialog for transcription/feedback/label steps because those are bundled into the timed action.

- [ ] **Step 7: Run unit tests and build**

Run: `cd frontend && npm run test:unit`

Run: `cd frontend && npm run build`

Expected: confirmation tests and production build pass.

- [ ] **Step 8: Commit**

```bash
git add frontend/src/components/billing/PracticeMinuteConfirmationDialog.tsx frontend/src/lib/billing/idempotency.ts frontend/src/lib/billing/practiceMinuteConfirmation.ts frontend/src/lib/__tests__/practiceMinuteConfirmation.test.ts frontend/src/components/coach/ChatInterface.tsx frontend/src/app/app/drills/ai-scenarios/AIScenarioWizard.tsx frontend/src/app/app/improvements/page.tsx frontend/src/app/app/improvements/ChatInterface.tsx frontend/src/app/app/improvements/chat/page.tsx frontend/src/app/app/improvements/plan/page.tsx frontend/src/app/app/drills/prepare/page.tsx frontend/src/app/app/custom-practice/setup/page.tsx frontend/src/app/app/custom-practice/session/page.tsx frontend/src/lib/types/coach.ts frontend/src/lib/types/drills.ts frontend/src/lib/types/improvements.ts frontend/src/lib/services/api.ts
git commit -m "feat: confirm AI Practice Minute charges"
```

## Task 16: Remove Stale SDKs and Centralize Admin Model Choices

**Files:**
- Modify: `package.json`
- Modify: `package-lock.json`
- Modify: `backend/src/routes/admin.ts`
- Modify: `backend/src/routes/__tests__/admin.test.ts`
- Modify: `backend/src/routes/__tests__/adminDecaCatalog.test.ts`
- Modify: `backend/src/services/decaCatalogGeneration.ts`
- Modify: `backend/src/services/__tests__/decaCatalogGeneration.test.ts`
- Modify: `frontend/src/app/app/admin/AdminClient.tsx`
- Modify: `frontend/src/lib/types/adminDecaCatalog.ts`
- Modify: `frontend/src/lib/services/api.ts`
- Modify: `frontend/src/lib/__tests__/adminImportPlanSource.test.ts`

- [ ] **Step 1: Add failing dependency/admin tests**

Assert root manifests do not contain `@google/generative-ai` or `claude`; backend-owned SDKs still resolve; admin options exactly match enabled catalog entries; stale historical models display but cannot be selected or submitted.

- [ ] **Step 2: Run and confirm failures**

Run: `cd backend && npm test -- --runInBand src/routes/__tests__/admin.test.ts src/routes/__tests__/adminDecaCatalog.test.ts src/services/__tests__/decaCatalogGeneration.test.ts`

Run: `cd frontend && npm run test:unit`

Expected: FAIL because root stale dependencies and duplicated admin model allowlists remain.

- [ ] **Step 3: Remove only unused root dependencies**

Run: `npm uninstall @google/generative-ai claude`

Verify the root lock changes remove those root packages without changing backend/frontend provider SDK versions. Do not remove `@google/genai`, `openai`, or `assemblyai` from the backend.

- [ ] **Step 4: Serve admin choices from the backend catalog**

Add a platform-admin-only read endpoint returning model ID, provider, label, workloads, lifecycle, and selectable state. Validate submitted model/provider pairs against the same catalog. Remove frontend allowlists.

- [ ] **Step 5: Run tests and builds**

Run: `cd backend && npm test -- --runInBand src/routes/__tests__/admin.test.ts src/routes/__tests__/adminDecaCatalog.test.ts src/services/__tests__/decaCatalogGeneration.test.ts`

Run: `cd backend && npm run build`

Run: `cd frontend && npm run test:unit`

Run: `cd frontend && npm run build`

Expected: admin tests and both builds pass; root lock contains neither removed package.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json backend/src/routes/admin.ts backend/src/routes/__tests__/admin.test.ts backend/src/routes/__tests__/adminDecaCatalog.test.ts backend/src/services/decaCatalogGeneration.ts backend/src/services/__tests__/decaCatalogGeneration.test.ts frontend/src/app/app/admin/AdminClient.tsx frontend/src/lib/types/adminDecaCatalog.ts frontend/src/lib/services/api.ts frontend/src/lib/__tests__/adminImportPlanSource.test.ts
git commit -m "chore: remove stale AI SDK choices"
```

## Task 17: Document, Shadow, Calibrate, Activate, and Verify Rollback

**Files:**
- Create: `docs/runbooks/unified-billing-rollout-and-rollback.md`
- Modify: `docs/runbooks/production-auth-and-infra-setup.md`
- Modify: `README.md`
- Modify: `AGENTS.md`
- Modify: `frontend/src/lib/content/legal.ts`
- Modify: `backend/.env.example`
- Modify: `backend/src/__tests__/env.billing.test.ts`
- Modify: `backend/src/routes/__tests__/billingSource.test.ts`
- Modify: `frontend/src/lib/__tests__/billingPublicTerminology.test.ts`
- Modify: `frontend/src/lib/__tests__/unifiedPricingSource.test.ts`

- [ ] **Step 1: Add a failing documentation/config source test**

Extend existing source tests to require every new Stripe variable, billing mode, catalog-sync command, reconciliation command, rollback flag, model ID, and customer-facing Practice Minute term in the named docs/config files.

- [ ] **Step 2: Run and confirm failures**

Run: `cd backend && npm test -- --runInBand src/__tests__/env.billing.test.ts src/routes/__tests__/billingSource.test.ts`

Run: `cd frontend && npm run test:unit`

Expected: FAIL because rollout/rollback config and durable documentation are absent.

- [ ] **Step 3: Document the exact rollout**

Use three runtime modes:

```text
BILLING_UNIFIED_CATALOG_MODE=off|shadow|active
BILLING_ACTION_CHARGING_MODE=off|shadow|enforce
AI_MODEL_CATALOG_MODE=shadow|active
```

Deployment order:

1. snapshot row counts and balances; apply all additive migrations;
2. deploy dual-read code with catalog/action modes `shadow`;
3. sync and verify every legacy/new Stripe price;
4. backfill subjects, entitlement compatibility fields, inventory, and grants;
5. run p95 benchmarks until each action has at least 200 samples;
6. generate and sign the benchmark artifact;
7. activate the immutable catalog only if every offer is 60–70% and action ratios are safe;
8. enable new Checkout/top-up sales for internal users, then 5%, 25%, 100%;
9. switch model catalog active and action charging enforce in the same release window;
10. hold for one full weekly period before declaring migration complete.

- [ ] **Step 4: Document rollback without data loss**

Rollback order:

1. stop new Checkout by setting catalog mode `shadow`;
2. keep webhooks, fulfillment, outbox, grants, and reconciliation running;
3. set action charging `shadow` only if a billing-ledger defect would deny service;
4. route AI workloads through the last enabled catalog policy, never a discontinued ID;
5. deploy prior UI while dual-read API compatibility remains;
6. do not reverse migrations, delete ledger/payment rows, release granted Lifetime inventory, or rewrite Stripe subscriptions;
7. reconcile all reservations/intents/events before reactivation.

Define abort thresholds: any double grant/debit, negative balance, cap over 100, unknown paid price, webhook oldest pending over 5 minutes, outbox dead letter, public private-field leak, p95 gross margin below 60% or above 70%, or provider timeout/error rate 2× the seven-day baseline.

- [ ] **Step 5: Run the complete verification matrix**

```bash
(cd backend && npm test -- --runInBand)
(cd backend && npm run build)
(cd backend && npm run verify:billing-ledger)
(cd frontend && npm run test:unit)
(cd frontend && npm run lint)
(cd frontend && npm run build)
```

Then run Stripe CLI test-mode fixtures for Checkout completion, invoice paid/failed, subscription update/delete, duplicate/reordered events, top-up, Lifetime final-slot race, expired hold paid late, invalid amount, and refund retry. Confirm DB event/grant/payment/outbox records after each fixture.

Expected: every command passes and each Stripe fixture produces exactly one intended durable transition.

- [ ] **Step 6: Run security/performance evidence checks**

- Verify authz with user A attempting to read/use user B quote, action, payment, receipt, session, and balance.
- Verify RLS/direct authenticated writes fail for every new table.
- Run 25 concurrent reservations against the final minute and final Lifetime slot.
- Explain-query the due-grant, expired-reservation, webhook lease, outbox, payment-history, and earliest-expiry allocation paths; require indexed plans and bounded batches.
- Search public fixtures/rendered text/JSON for `\bcredits?\b`; only “credit card” may remain.
- Confirm logs omit email, Stripe payload, prompt/transcript, private balance, and provider secrets.
- Compare shadow old/new access for every active legacy entitlement and resolve every mismatch before activation.

- [ ] **Step 7: Update durable documentation**

Add the rollout runbook to `AGENTS.md` Critical Documentation References. Update README billing/model summaries, production setup, and legal billing language. State that catalogs/rates must be re-verified against official provider pages before every activation.

- [ ] **Step 8: Commit**

```bash
git add docs/runbooks/unified-billing-rollout-and-rollback.md docs/runbooks/production-auth-and-infra-setup.md README.md AGENTS.md frontend/src/lib/content/legal.ts backend/.env.example backend/src/__tests__/env.billing.test.ts backend/src/routes/__tests__/billingSource.test.ts frontend/src/lib/__tests__/billingPublicTerminology.test.ts frontend/src/lib/__tests__/unifiedPricingSource.test.ts
git commit -m "docs: add unified billing rollout runbook"
```

## Final Implementation Review Gate

Before merging the implementation branch:

- [ ] Re-read every approved requirement and map it to a passing test or verification artifact.
- [ ] Confirm the active public catalog is exactly 275/$10 weekly, 750/$25 monthly, 1,800/$60 three-month, 275/$150 Lifetime every 30 days, and 275/$10, 750/$25, 1,500/$50 top-ups.
- [ ] Confirm Lifetime capacity includes holds/refund-pending/refund-failed and never exceeds 100 under concurrency.
- [ ] Confirm all paid and preserved legacy entitlements have all features and no Base/Premium gate remains.
- [ ] Confirm every customer surface and public API uses only Practice Minutes.
- [ ] Confirm every action reserves/commits/releases public minutes and private compute in one transaction.
- [ ] Confirm provider retries/fallbacks increase cost telemetry but never customer charge.
- [ ] Confirm timed practice uses trusted elapsed time and nested AI work is bundled.
- [ ] Confirm every AI-only execution has a prior exact confirmation.
- [ ] Confirm unknown model/rate/Stripe price fails closed.
- [ ] Confirm discontinued model IDs and stale admin choices are non-executable.
- [ ] Confirm provider timeouts, tool rounds, result sizes, and fallback count are bounded.
- [ ] Confirm p95 catalog evidence produces 60–70% modeled gross margin and the Lifetime ratio invariant passes.
- [ ] Confirm additive migration, shadow comparison, rollback, reconciliation, and alert evidence is attached to the release.
- [ ] Run `git diff --check`, inspect `git status --short`, and ensure generated artifacts/secrets are not committed.
