# PresentPro Unified Pricing, Practice Minutes, Internal Compute Accounting, and Model Migration Design

**Date:** 2026-07-26
**Status:** Approved product direction; proposed implementation constants and controls
**Risk classification:** High — money movement, authorization, durable usage
accounting, external AI execution, and legacy customer rights
**Scope:** Billing catalog, customer-facing Practice Minutes, internal
compute-credit accounting, provider/model routing, cost accounting, and additive
rollout
**Out of scope for this document:** Implementing code, changing Stripe objects, running database migrations, or changing a customer's live entitlement

## 1. Executive decision

PresentPro will stop selling feature-differentiated Base and Premium plans. Every
active paid customer will receive the same product features. New customers will
choose only a service duration and its included Practice Minutes:

| Sellable plan code | Customer price | Service period | Included Practice Minutes | Minute expiry |
| --- | ---: | --- | ---: | --- |
| `standard_weekly` | $10 | 7 days | 275 | End of service period |
| `standard_monthly` | $25 | 1 calendar month | 750 | End of service period |
| `standard_quarterly` | $60 | 3 calendar months | 1,800 | End of service period |
| `lifetime` | $150 one time | Perpetual feature access | 275 every 30 days | End of each 30-day grant period |

The existing $150 Lifetime price is retained. At most 100 Lifetime purchases can
ever be fulfilled globally, including existing Lifetime grants and a fulfilled
purchase that is later refunded. Refunds never reopen a sale slot. Lifetime
customers can buy the same top-up packs as subscription customers.

| Top-up product code | Customer price | Practice Minutes | Expiry |
| --- | ---: | ---: | --- |
| `minutes_275` | $10 | 275 | None |
| `minutes_750` | $25 | 750 | None |
| `minutes_1500` | $50 | 1,500 | None |

Included Practice Minutes are spent before non-expiring top-up minutes, with the
earliest-expiring eligible grant spent first. Included minutes do not roll over.
Top-up minutes remain on the account when paid access lapses, but top-ups alone
do not grant product access; the minutes become usable again when paid access
resumes.

“Practice Minutes” is the only customer-facing usage unit. Timed recorded or
live practice consumes one Practice Minute per started minute of actual practice.
An AI action with no natural duration displays a plain-language minute-equivalent
before it runs, such as “Uses 15 Practice Minutes.” Customers never see compute
credits, provider tokens, model rates, or a dollar-cost conversion.

The backend, not the browser, is authoritative for entitlement, balance,
minute reservation/debit, hidden compute accounting, refund, and provider
routing. Each customer action has one idempotency identity, one disclosed minute
quote, and at most one committed minute debit. Product-managed retries, failed
provider attempts, and a provider fallback do not create additional customer
usage.

### 1.1 Decision status and required acceptance

The approved product constraints are the four access prices/durations, one
all-features policy, retention of the existing Lifetime price, a global
100-Lifetime cap, recurring Lifetime usage, paid top-ups, one-charge-per-action
semantics, additive legacy rollout, model migration, and the 60–70% margin
target.

The requirement that every customer-facing usage surface use minutes instead of
credits is confirmed, as is the new Lifetime allowance of 275 Practice Minutes
every 30 days. The other new-plan minute allowances, minute-equivalent action
schedule, top-up pack sizes, timeouts, and operational bounds in this document
are design-derived implementation defaults. They are not represented as
previously approved business promises. The legacy 500/1,500/750-minute
allowances are compatibility floors grounded in the current plan definitions,
not optional launch constants. Before creating live Stripe objects or enforcing
minutes:

1. The product owner records acceptance of the proposed subscription
   allowances and action-minute schedule/top-up packs.
2. Finance records acceptance of the cost inputs, grandfathered legacy
   liability, the fact that new Lifetime leaves the 60% target after grant 20,
   and its unbounded residual liability.
3. Engineering and security record completion of the high-risk review and its
   evidence.
4. If any default is rejected, this specification is revised and reviewed;
   implementation does not substitute an unrecorded value.

Lifetime checkout remains disabled until the 275-minute recurring allowance,
loss-making five-year model, and unbounded long-tail liability receive explicit
product/finance risk acceptance. Publication of this design records the
requirement; it does not itself activate or financially approve Lifetime
checkout. The rest of the unified subscription catalog can proceed
independently.

## 2. Goals

1. Replace Base/Premium feature gates with one all-features paid access policy.
2. Offer exactly the approved weekly, monthly, quarterly, and Lifetime prices.
3. Make Practice Minutes the sole customer-facing paid usage unit across plans,
   meters, limits, top-ups, checkout, and history.
4. Preserve the former Base offer's practical value where current cost data
   permits it without violating the new catalog's margin target.
5. Target 60–70% gross margin after AI/transcription cost and payment fees.
6. Make Practice-Minute mutations atomic, durable, auditable, and idempotent,
   while keeping private compute quotes and COGS telemetry versioned and
   reconcilable.
7. Charge once for the customer's logical action, regardless of internal retries
   or fallback attempts.
8. Remove active calls to shut-down models and remove stale model choices from
   admin UI.
9. Put model lifecycle, capabilities, and prices in one server-owned catalog.
10. Bound provider latency, retry behavior, tool rounds, and tool result size.
11. Roll out additively without canceling, repricing, or corrupting active legacy
    subscriptions.

## 3. Non-goals

- Rebuilding the practice-session product flow.
- Changing Stripe tax, dispute, or currency policy.
- Selling feature-specific add-ons.
- Converting Practice Minutes into cash or allowing minute transfers between
  users.
- Exposing weighted compute credits, provider tokens, or provider prices as a
  customer balance, limit, checkout unit, or purchase-history unit.
- Claiming that minute-equivalents for untimed AI actions are elapsed wall-clock
  time; they are a disclosed usage price denominated in Practice Minutes.
- Automatically migrating an existing Stripe subscription to a new Stripe price.
- Deleting legacy plan codes while Stripe can still emit events for them.
- Making provider cost telemetry a synchronous dependency of a successful user
  response.

## 4. Current-state grounding

The design is based on the following live repository surfaces rather than the
older billing plans alone.

| Concern | Current implementation | Design consequence |
| --- | --- | --- |
| Plan definitions | `backend/src/services/billingPlans.ts` defines Base, Premium, and Lifetime feature/usage limits. | Replace sellable definitions with the unified catalog, but retain legacy definitions for webhook and entitlement compatibility. |
| Frontend catalog | `frontend/src/lib/billing/planCatalog.ts`, `frontend/src/lib/types/billing.ts`, and `frontend/src/lib/billing/planTransitions.ts` duplicate plan codes, prices, names, and tier transitions. | The backend exposes a public catalog response; frontend rendering consumes it instead of maintaining a second commercial source of truth. |
| Paid access | `backend/src/middleware/billingAccess.ts` has both paid and Premium-only middleware. | Keep one paid-access guard and remove Premium-only authorization from customer features. |
| UI locks | `frontend/src/app/app/drills/page.tsx` and `frontend/src/app/app/custom-practice/page.tsx` derive Premium locks locally. | UI can show balance/exhaustion states, but cannot enforce a feature tier. |
| Route gates | `backend/src/routes/sessions.ts`, `backend/src/routes/transcribe.ts`, and `backend/src/routes/aiScenarios.ts` contain Premium/Lifetime checks or feature counters. | Replace tier checks and new-plan per-feature counters with paid access, an atomic Practice-Minute reservation, and a private cost quote. Preserve legacy counter rights through Section 9.3 minute pools. |
| Usage accounting | `backend/src/services/billingUsage.ts` uses monthly and feature RPCs from `backend/supabase/migrations/20260210103000_atomic_usage_claim_functions.sql`; some reporting writes remain read-then-write. | Introduce a separate idempotent ledger. Keep old counters read-compatible during rollout, but stop using them as the new authority. |
| Lifetime capacity | `backend/supabase/migrations/20260208110000_billing_tables_and_functions.sql` atomically claims after checkout; `backend/src/routes/billing.ts` performs a non-authoritative pre-check. | Reserve a slot before checkout and atomically promote it on payment so a successful payer is not stranded without inventory. |
| Stripe integration | `backend/src/services/stripe.ts`, `backend/src/env.ts`, and `backend/src/routes/billing.ts` know only the old recurring prices plus Lifetime. | Add new price mappings without removing old mappings; webhook interpretation remains valid for every historical price. |
| Signup and profile | `frontend/src/app/pricing/PricingPageClient.tsx`, `frontend/src/app/start-signup/page.tsx`, auth callbacks/actions, and `frontend/src/app/app/profile/BillingCard.tsx` enumerate old codes. | All entry points consume the new catalog and recognize legacy entitlements as compatibility-only plans. |
| Admin imports | `backend/src/routes/admin.ts`, `frontend/src/app/app/admin/AdminClient.tsx`, and `frontend/src/lib/services/api.ts` accept Base/Premium import grants. | Replace tier grants with an explicit access end date and Practice-Minute grant policy; retain legacy request parsing only for previously queued/imported payloads. |
| AI routing | `backend/src/services/aiProvider.ts` tries Gemini first and then OpenAI. `backend/src/services/aiScenarioGeneration.ts` can pass an OpenAI model ID as a Gemini model to force fallback. | Use a discriminated provider selection and never intentionally call the wrong provider. |
| Model drift | `backend/src/routes/sessionLabel.ts`, `backend/src/routes/interviewQuestions.ts`, and `backend/src/routes/pdf.ts` still call `gemini-2.0-flash`. Admin model lists are duplicated in backend and frontend. | Migrate active paths and generate admin options from one server catalog. |
| Cost drift | `backend/src/services/geminiCost.ts` and `backend/src/services/openaiCost.ts` return zero for unknown models and omit current admin model rates. | Unknown enabled models fail validation; successful usage is never silently priced at zero. |
| Provider telemetry | `backend/src/services/usageCostEvents.ts` writes attempt-level cost data to `usage_cost_events`. | Preserve attempt-level actual COGS and link it to a separate customer action; do not reuse it as the balance ledger. |
| Tool loops | OpenAI and Gemini loops in `backend/src/routes/coachChat.ts` have no shared round/deadline budget. | Apply one action deadline, round cap, call cap, and bounded tool outputs across providers. |

## 5. Commercial minutes and internal compute economics

### 5.1 Customer unit: Practice Minutes

A Practice Minute is the sole public usage unit:

- Timed recorded/live practice consumes one Practice Minute per started minute
  of actual practice, calculated as `ceil(billable_duration_seconds / 60)`.
- A timed action consumes no minutes when provider work never starts. Recorded
  practice releases its reservation when no durable transcript/result exists.
  Delivered live captions are themselves a result: a disconnected live session
  settles its server-observed connected practice duration even if optional final
  analysis fails.
- An untimed AI action consumes the fixed or input-scaled minute-equivalent from
  the published schedule in Section 5.3.
- The UI displays the exact or maximum minute use before execution. Reserved but
  unfinished minutes appear as “in progress” and are returned on failure.
- Usage meters, limits, errors, receipts, invoices/checkout descriptions,
  top-ups, and purchase/usage history say “Practice Minutes” or “minutes.”

A minute-equivalent is a usage price, not a claim about AI wall-clock latency.
Customer documentation uses this sentence consistently:

> Timed practice uses one minute per minute. AI tools without a timer show their
> Practice Minute use before you run them.

No customer API or UI returns a compute-credit field, token count, model price,
or dollar conversion.

### 5.2 Internal weighted compute credits

Weighted compute credits remain a private server accounting dimension. One
internal compute credit represents **$0.01 of normalized chargeable provider
cost** at the cost-catalog version attached to the action. Internal credits and
monetary calculations are integers; monetary calculation uses millionths of a
U.S. dollar before rounding cost up to the next hidden credit.

Internal credits are not granted, purchased, shown, expired, refunded, or held
as a per-customer balance. They are private fields on the versioned action-cost
schedule, billing action, and cost telemetry only. Therefore a customer with
sufficient Practice Minutes can never be rejected because an unseen balance ran
out.

The new-sellable public action schedule is valid only when its maximum hidden
compute quote is less than or equal to the Practice Minutes disclosed for that
action. This is a catalog/margin validation rule, not a second balance check. If
it does not hold, the server returns `503 usage_schedule_unavailable` before a
provider call and disables that action schedule version. The only exception is
an explicitly versioned zero-minute legacy-included action from Section 9.3:
its positive private ceiling is charged to the measured legacy subsidy cohort,
never to a hidden customer balance, and it is unavailable to new-plan
customers.

"Normalized chargeable provider cost" means:

- the successful canonical provider work required to fulfill the logical action;
- input, output, thinking, audio, document, and enabled add-on charges recorded
  by the internal cost catalog;
- no cost from a failed attempt, a product-managed retry, or an attempt replaced
  by a successful fallback;
- no payment fee, storage cost, or unrelated background work in the customer
  minute debit.

On success, the ledger commits the disclosed/elapsed Practice Minutes once. The
same billing action records the actual successful hidden compute credits from
provider usage or the conservative estimator; attempt events record all actual
COGS. Product retries and failed attempts do not add customer minutes. If actual
hidden cost exceeds the catalog quote, the customer still pays only the
disclosed minutes; the product records the loss and disables the stale
schedule/catalog version.

### 5.3 Public action-to-minute schedule

The server owns one versioned `practiceMinuteSchedule`; the public catalog and
pre-action quote endpoint expose its customer-safe labels/formulas. No frontend
duplicates these values.

| Customer action | Public Practice Minute use | What the charge includes |
| --- | ---: | --- |
| Timed live or recorded practice session | 1 per started minute of actual practice | Live/prerecorded transcription, standard post-session analysis, repair/fallback work, and session label |
| One coach reply | 15 | Up to the bounded three model rounds and six tool calls for that reply |
| Generate one AI scenario | 15 | Generation, one bounded repair, and persistence |
| Generate one interview question set | 10 | Question generation, one bounded repair, and persistence |
| Refresh one improvement analysis | 20 | All required successful analysis stages for that refresh |
| Create one improvement plan | 15 | Plan generation and persistence |
| Local PDF text extraction | 0 | Local `pdf-parse` succeeds without billable provider work |
| AI OCR/context processing after local extraction cannot satisfy the request | `max(5, 2 * accepted_pages)`, maximum 20 | Provider OCR/structured processing after explicit confirmation; 10-page hard limit |
| View/manage saved sessions, history, profile, billing, or client-side coaching signals | 0 | No billable provider work |

Rules:

- A live session and its final transcript/analysis share one action ID and one
  duration debit. Finalization never charges the duration a second time.
- Timed sessions reserve the user-selected maximum duration and return unused
  whole minutes after the actual duration is known.
- Fixed untimed actions show “Uses N Practice Minutes” before the final action
  control. Local PDF extraction is free. If provider OCR/structured processing
  is needed, the server returns a confirmation-required response with the
  page-validated minute quote; provider work starts only after the user accepts
  that quote.
- A fixed action commits its published minutes only when its durable result
  succeeds; it releases all minutes on terminal failure.
- Session labels, schema repair, retries, and provider fallback are included in
  the initiating action and never appear as separate customer usage.
- Upload validation, navigation, reads, account management, and product features
  that perform no billable provider work use zero Practice Minutes. A future
  provider-backed action must receive its own reviewed schedule entry before it
  can become metered.
- Admin/background maintenance records COGS but never debits an end user's
  Practice Minutes.
- An action type without a reviewed schedule entry is disabled; the backend
  never invents or exposes a raw-credit conversion at runtime.

The schedule version and disclosed minute quote are frozen on each action.
Changing a future action's minute use requires product/finance review, an
effective date, at least 30 days' customer notice for an increase, updated
catalog/copy/tests, and a margin replay. Existing reservations retain their
original quote.

Before an increased rate becomes active, every outstanding grant is migrated to
the new schedule with an idempotent make-good event. The conversion factor is
the maximum `new_minutes / old_minutes` ratio across all existing action types
and every bounded input to a formula. The server multiplies each unreserved
remaining balance by that factor, rounds up, preserves existing reservations,
and then marks the grant with the new schedule version. Each make-good lot/event
stores its originating grant and purchase-record lineage, inherits that grant's
action eligibility and expiry, and cannot extend its life. Each old-version
allocation stores the same pending conversion factor; if it later releases
unused reserved minutes before the source grant expires, the release transaction
adds the corresponding make-good before returning them. If the source grant
expired first, both the released base minutes and their calculated make-good are
recorded as expired in the same transaction and never become spendable. This
conservative conversion ensures no live included or non-expiring top-up balance
loses purchasing power for any previously available action and avoids
mixed-version debit rules. Attributable make-good minutes remain in the source
purchase's refund lineage. A rate decrease never removes minutes. A newly
introduced action has no historical ratio but must pass the ordinary
catalog/margin gate.

The private `actionCostSchedule` uses the same action keys and version-effective
dates. For the launch version, each entry's maximum hidden compute quote equals
its disclosed Practice Minutes: one hidden credit per started timed minute, 15
for a coach reply, 15 for a scenario, 10 for an interview set, 20 for an
improvement analysis, 15 for a plan, and the same page formula for provider PDF
work. Local PDF extraction has a zero quote. These ceilings are not customer
charges or response fields.

Each private entry also pins the provider policy, model-cost catalog version,
allowed modalities/add-ons, maximum input/output/thinking budgets, tool
round/call limits, duration/page limits, and conservative missing-usage
estimator. Before activation, the server proves the worst-case bounded
successful canonical cost fits its hidden ceiling. Actual successful cost is
rounded up once at the logical-action level and committed below that ceiling;
all-attempt COGS, including failed work, is recorded separately. A schedule or
model change cannot silently alter an in-flight action.

The launch private caps below are totals across all required stages, including a
repair call; they are not per-attempt allowances:

| Action | Launch provider/cap | Worst normalized successful compute at Section 10.3 rates | Public minutes |
| --- | --- | ---: | ---: |
| Timed practice | AssemblyAI selected add-ons plus Gemini 3.5 Flash-Lite; after actual public duration is known, the resolver converts the remaining one-cent-per-started-minute envelope into input/output caps | At most 1 hidden credit per committed minute | Actual started minutes |
| Coach reply | Gemini 3.6 Flash; at most 80,000 total input and 1,500 total output/thinking tokens | $0.13125, rounded to 14 | 15 |
| AI scenario | Gemini 3.6 Flash; at most 40,000 input and 2,000 output/thinking tokens | $0.075, rounded to 8 | 15 |
| Interview question set | Gemini 3.6 Flash; at most 30,000 input and 1,500 output/thinking tokens | $0.05625, rounded to 6 | 10 |
| Improvement analysis | Gemini 3.5 Flash-Lite; at most 120,000 input and 8,000 output/thinking tokens | $0.056, rounded to 6 | 20 |
| Improvement plan | Gemini 3.6 Flash; at most 60,000 input and 3,000 output/thinking tokens | $0.1125, rounded to 12 | 15 |
| AI PDF/OCR | Gemini 3.5 Flash-Lite; at most 25,000 input and 2,000 output/thinking tokens per accepted page | $0.0125 per page; 10 pages round to 13 | `max(5, 2 * pages)` |

An automatic fallback must fit the same action ceiling using its own catalog
rates. If the remaining cost envelope cannot support the minimum validated
output, the action fails before that provider call with the generic schedule
unavailable response; it never silently raises the customer quote. Failed
attempt cost still appears in all-attempt COGS and the margin gate.

### 5.4 Launch margin model

The launch allowance uses the public U.S. Stripe card baseline of 2.9% + $0.30
per successful transaction. Production reporting replaces that assumption with
the actual Stripe balance-transaction fee, refunds, and provider invoice cost.

The model budgets at most one hidden compute credit ($0.01 normalized successful
COGS) per redeemed Practice Minute. This is a catalog envelope, not a stored
customer balance. Timed transcription usually consumes less, so actual margin
can be higher; retries/failures can make it lower and remain in actual COGS.

| Product | Practice Minutes | Revenue | Baseline payment fee | Max hidden compute | Modeled gross margin |
| --- | ---: | ---: | ---: | ---: | ---: |
| Weekly | 275 | $10.00 | $0.59 | $2.75 | 66.6% |
| Monthly | 750 | $25.00 | $1.03 | $7.50 | 65.9% |
| Quarterly | 1,800 | $60.00 | $2.04 | $18.00 | 66.6% |
| $10 top-up | 275 | $10.00 | $0.59 | $2.75 | 66.6% |
| $25 top-up | 750 | $25.00 | $1.03 | $7.50 | 65.9% |
| $50 top-up | 1,500 | $50.00 | $1.75 | $15.00 | 66.5% |
| Lifetime, first 20 grants | 5,500 | $150.00 | $4.65 | $55.00 | 60.2% |
| Lifetime, first 61 grants | 16,775 | $150.00 | $4.65 | $167.75 | −14.9% |

The formula is:

```text
gross margin =
  (cash revenue - actual payment fees - actual provider COGS) / cash revenue
```

The Lifetime rows make the approved conflict explicit. At full $0.01-per-minute
normalized COGS, the product remains barely above 60% through grant 20, falls to
58.4% on grant 21, and reaches a 14.9% gross loss after an initial grant plus 60
subsequent 30-day grants. Perpetual recurring usage from a one-time payment cannot
mathematically guarantee a 60–70% margin forever. The 100-sale cap bounds cohort
size, not duration. Finance must track Lifetime residual liability separately;
public checkout remains gated as described in Section 1.1, and the allowance or
sale cap cannot increase without a new approved cohort model.

### 5.5 Former Base value test

The old Base plan allows 500 transcription minutes per month. At the currently
configured AssemblyAI Universal-2 baseline of $0.15/hour, that transcription-only
workload consumes 500 customer minutes. The new monthly plan exposes 750 Practice
Minutes, 50% more timed practice than the old Base limit, while unlocking all
features.

Internally, the old transcription-only workload costs $1.25, or 125 hidden
compute-credit equivalents, before optional diarization and downstream LLM work.
The new monthly product's full-redemption cost envelope is 750 hidden-credit
equivalents, leaving a modeled envelope of 625 for other successful provider
work. Neither number is a customer balance.

This calculation is only a floor, because the old plan also permits AI work.
Before minute enforcement is enabled, a read-only replay over the latest three
complete billing months must prove all conditions:

1. 750 Practice Minutes covers every old Base user's permitted 500-minute
   transcription-only workload.
2. The published untimed-action schedule covers at least the 95th percentile of
   normalized successful provider cost for active Base customers who stayed
   within their old limits without exceeding one hidden credit per disclosed
   minute.
3. The modeled new-plan margin remains at least 60% using actual payment fees,
   provider invoices, retries, fallbacks, and add-ons.

If any condition fails, the public catalog does not launch. The implementation
must return to product review with the measured distribution; it must not hide
the conflict by zero-pricing unknown work, exposing internal credits, or silently
reducing minutes.

### 5.6 Grant periods

- Weekly grants start at the Stripe subscription period start and expire exactly
  seven days later.
- Monthly grants follow Stripe's calendar-month subscription anchor.
- Quarterly grants are issued in full at the three-month period start and expire
  at the period end.
- Lifetime grants use consecutive 30-day periods anchored at
  `billing_lifetime_inventory.granted_at`. Backfill copies an existing
  entitlement's `lifetime_granted_at` into that field. A delayed job can issue
  the grant later, but its `starts_at` and `expires_at` remain the deterministic
  anchored boundaries.
- Legacy grants use the existing UTC calendar reset semantics in Section 9.3,
  not these new-plan anchors.
- A refund or charge reversal revokes unspent minutes from the associated grant.
  It never creates a negative customer minute balance. Already committed usage
  and provider COGS are recorded as financial loss and an abuse signal; private
  cost telemetry is historical evidence and is not erased or refunded.

## 6. Entitlement and catalog model

### 6.1 Canonical types

New application types:

```ts
type SellablePlanCode =
  | 'standard_weekly'
  | 'standard_monthly'
  | 'standard_quarterly'
  | 'lifetime';

type LegacyPlanCode =
  | 'base_monthly'
  | 'base_annual'
  | 'premium_monthly'
  | 'premium_annual';

type FeatureAccess = 'none' | 'all';
type EntitlementKind = 'subscription' | 'lifetime' | 'admin_grant';
type ServiceInterval = 'none' | 'week' | 'month' | 'quarter' | 'year' | 'lifetime' | 'admin';
```

`plan_code` remains the commercial identifier. Feature authorization derives
only from active entitlement state and always resolves to `all` for an active
new, legacy, Lifetime, or admin-granted paid entitlement. No route can infer
features from Base, Premium, price, minute balance, internal cost telemetry, or
duration.

The backend catalog response includes the sellable plan codes, display price,
currency, service duration, `includedPracticeMinutes`, minute expiry, Lifetime
remaining inventory, top-up minute packs, the public Practice Minute definition,
and the customer-safe action-minute schedule. It excludes Stripe secret price
IDs, internal compute credits/rates, provider/model data, and margin fields. The
frontend can cache the response briefly, but checkout validates the submitted
code against the server-side catalog again.

### 6.2 Stored entitlement representation and deploy order

`billing_entitlements` remains the one-row Stripe/admin projection and temporary
compatibility mirror during the additive rollout. Lifetime ownership is
authoritative only in `billing_lifetime_inventory`; a compatibility Lifetime
value in `billing_entitlements` can mirror an old or standalone Lifetime owner
but cannot overwrite an active subscription row. Add these nullable columns
first, backfill them, then make them non-null:

- `feature_access text` constrained to `none | all`;
- `entitlement_kind text` constrained to `subscription | lifetime | admin_grant`;
- `entitlement_source text` constrained to `stripe | admin | legacy_backfill`;
- `catalog_version text`;
- `access_anchor_at timestamptz`.

Keep existing `plan_code`, `access_level`, `interval`, Stripe IDs, dates, and
Lifetime fields until the compatibility window closes. New subscription rows
store their `standard_*` plan code, `feature_access = 'all'`,
`entitlement_kind = 'subscription'`, and `week`, `month`, or `quarter` interval.
During the old-client window they also store compatibility
`access_level = 'premium'`, because all
features are unlocked and existing middleware/UI recognize that value. New
authorization reads `feature_access`, not the compatibility value. Lifetime
keeps compatibility `access_level = 'lifetime'` only where a mirror row exists.
When a subscription customer buys Lifetime, the row remains the subscription
projection through its paid period; the independently granted inventory row
supplies perpetual access. Canceling that subscription never requires replacing
it with a Lifetime row for access to continue.

The order is mandatory:

1. Add nullable columns and backfill existing active Base/Premium/Lifetime rows.
2. Deploy backend readers that recognize all old and new plan codes and union
   the one-row projection with granted Lifetime inventory.
3. Deploy every direct reader, including `frontend/middleware.ts`, login/signup
   actions, auth callback, entitlement helpers, drills, and custom-practice UI.
4. Prove the minimum supported frontend no longer crashes or locks features for a
   `standard_*` status fixture.
5. Make columns non-null and only then allow the first `standard_*` entitlement
   write or public checkout.

Returning legacy `premiumFeatures` fields is not treated as compatibility for
readers that inspect `accessLevel` directly.

### 6.3 Lifetime ownership is independent

A `granted` `billing_lifetime_inventory` row is the durable ownership record and
is evaluated independently from the one-row subscription/admin projection. The
single shared `is_lifetime_ownership_active` predicate also accepts
`refund_failed` only when Section 8.4 has verified that funds remain captured
and restored its pending grants; `held`, `refund_pending`, and `refunded` never
authorize Lifetime access. Paid-access middleware, status, the 30-day issuer,
checkout eligibility, and reconciliation all call this predicate instead of
reimplementing state lists. Subscription creation, update, cancellation,
import, or webhook code cannot delete, downgrade, or overwrite Lifetime
ownership. Existing Lifetime rows/claims are backfilled before this read path is
enabled.

Lifetime owners cannot buy a recurring plan because it grants no additional
features; they buy top-ups instead. A subscription customer can buy Lifetime
while inventory remains: fulfillment grants Lifetime immediately and schedules
the existing subscription to cancel at its current period end without
proration. Its current included-minute grant keeps its original expiry. A later
subscription cancellation event cannot remove Lifetime access.

### 6.4 Access versus usage

Access and usage are distinct decisions:

1. The paid-access middleware verifies an active subscription, Lifetime
   inventory accepted by `is_lifetime_ownership_active`, or an unexpired admin
   access grant.
2. A billable endpoint resolves the public minute quote, validates its private
   compute-cost ceiling against Section 5.2, and atomically reserves only the
   customer Practice Minutes.
3. A zero minute balance returns a minute-exhaustion response; it does not
   downgrade the user's feature set or mention compute credits.
4. Non-metered features remain usable while the customer has paid access.

`requirePremiumAccess` is removed from customer routes after all callers have
been migrated. It is not aliased to a minute check, because authorization and
usage are separate controls.

### 6.5 API response

`GET /v1/billing/status` adds:

```json
{
  "entitlement": {
    "featureAccess": "all",
    "primaryKind": "subscription",
    "sources": [
      {
        "kind": "subscription",
        "planCode": "standard_monthly",
        "isLegacy": false,
        "accessEndsAt": "2026-08-26T18:00:00.000Z",
        "cancelAtPeriodEnd": false
      }
    ]
  },
  "practiceMinutes": {
    "unit": "practice_minute",
    "availableMinutes": 612,
    "inProgressMinutes": 20,
    "topUp": {
      "availableMinutes": 0,
      "usedSinceLatestIncludedPeriodStart": 0
    },
    "includedGrants": [
      {
        "grantType": "subscription_period",
        "sourceLabel": "Monthly included",
        "allowanceMinutes": 750,
        "usedMinutes": 118,
        "inProgressMinutes": 20,
        "availableMinutes": 612,
        "startsAt": "2026-07-26T18:00:00.000Z",
        "expiresAt": "2026-08-26T18:00:00.000Z",
        "nextGrantAt": "2026-08-26T18:00:00.000Z",
        "eligibleActionLabels": ["All scheduled actions"]
      }
    ],
    "hasMoreIncludedGrants": false,
    "expiring": [
      {
        "sourceLabel": "Monthly included",
        "availableMinutes": 612,
        "inProgressMinutes": 20,
        "expiresAt": "2026-08-26T18:00:00.000Z"
      }
    ],
    "hasMoreExpiring": false,
    "usageScheduleVersion": "practice-minutes-v1"
  }
}
```

`availableMinutes` excludes minutes currently reserved by an in-progress action.
It is the total across visible pools; an action uses
`availableForActionMinutes` from the quote endpoint because a legacy pool can be
action-restricted.
`entitlement.sources` contains every currently effective customer-safe access
source: `subscription`, `lifetime`, or `admin_grant`. A subscription scheduled
to cancel remains present with `cancelAtPeriodEnd: true` and its paid
`accessEndsAt`; Lifetime has `planCode: "lifetime"`, `accessEndsAt: null`, and
`cancelAtPeriodEnd: false`. `primaryKind` is a deterministic presentation hint:
Lifetime first, then subscription, then admin grant. It never suppresses another
source or determines minute eligibility. A subscription-to-Lifetime transition
therefore returns both sources until the subscription period ends, while their
included grants remain distinct below. No response returns internal entitlement
or inventory IDs.

Each included-grant item counts only committed use from that grant, not expiry
or an unfinished reservation. `includedGrants` is capped at 20 current
customer-visible period/action-pool projections and sets
`hasMoreIncludedGrants` when additional items exist; `expiring` is the next 10
by expiry and sets `hasMoreExpiring` when additional lots exist. Subscription
and Lifetime grants remain separate when they overlap, and legacy items name
their eligible action category. Raw grant IDs are never returned. There is no
hidden per-customer compute balance from which to derive a response field.

Old `limits`, `usage`, and `premiumFeatures` fields may remain only during
pre-enforcement shadow deployment so an older frontend does not crash. Every
supported frontend must stop rendering them before its cohort can receive minute
enforcement, and Phase 5 removes them from the customer response. No
compatibility response returns internal compute fields; the minutes requirement
supersedes the earlier proposed customer-credit projection before it ships.

## 7. Server-authoritative usage ledger

### 7.1 Data model

One additive migration creates a billing-subject identity, four
Practice-Minute authority tables, a rebuildable balance projection, a separate
non-authoritative shadow journal, and cost-telemetry extensions. The new tables
use neutral `billing_usage_*` names because no customer or grant owns an internal
compute balance.

#### `billing_subjects`

Financial history is not tied to an `auth.users` cascade:

- `id uuid primary key`
- `user_id uuid null unique references auth.users(id) on delete set null`
- `subject_key text not null unique`, a random opaque identifier
- `anonymized_at timestamptz null`
- audit timestamps

The authenticated user UUID resolves to one billing subject at the API boundary.
The physical authority tables below store `billing_subject_id`; RPC contracts can
accept the verified user UUID and resolve it internally. Account deletion nulls
the login link and removes customer content/PII while retaining pseudonymous
financial events under the retention policy.

#### `billing_usage_grants`

Practice-Minute lots and their expiry/eligibility:

- `id uuid primary key`
- `billing_subject_id uuid not null`
- `source_type text not null` constrained to `subscription_period`,
  `lifetime_period`, `topup`, `legacy_period`, `admin_adjustment`, or `make_good`
- `source_key text not null unique`
- `purchase_record_id uuid null`, immutable purchase/refund lineage
- `lifetime_inventory_id uuid null`, required for `lifetime_period`
- `parent_grant_id uuid null`, required for a schedule-derived `make_good`
- `amount_minutes integer not null check (amount_minutes > 0)`
- `available_minutes integer not null check (available_minutes >= 0)`
- `reserved_minutes integer not null check (reserved_minutes >= 0)`
- `eligible_action_types text[] null`, where null means any scheduled customer
  action and a bounded allowlist supports legacy action-specific grants
- `minute_schedule_version text not null`
- `revocation_state text not null` constrained to `active`,
  `revocation_pending`, or `revoked`
- `starts_at timestamptz not null`
- `expires_at timestamptz null`
- `revoked_at timestamptz null`
- `metadata jsonb not null default '{}'`
- `created_at timestamptz not null`

Available plus reserved minutes cannot exceed the remaining grant amount.
Only `active` grants that include the action type are eligible for a new
reservation. A schedule-derived make-good inherits its parent's
`billing_subject_id`, purchase record, Lifetime inventory when present,
eligibility, start, and expiry, and uses a versioned idempotent source key.
Foreign keys to the purchase record can be added after both additive tables
exist. Compute pricing is deliberately absent from the grant.

#### `billing_usage_actions`

One row per logical customer action:

- `id uuid primary key`
- `billing_subject_id uuid not null`
- `idempotency_key uuid not null`
- `request_fingerprint text not null`
- `action_type text not null`
- `minute_schedule_version text not null`
- `compute_catalog_version text not null`
- `customer_label_key text not null`
- `quote_kind text not null` constrained to `exact` or `maximum`
- `quoted_minutes integer not null`
- `max_compute_quote_credits integer not null`, private and validated against the
  disclosed minute quote before activation
- `successful_compute_credits integer null`, private actual/estimated successful
  canonical cost rounded once per logical action
- `billing_basis jsonb not null`, containing only bounded primitives that
  determine the quote, such as selected maximum duration, accepted page count,
  or fixed action class
- `state text not null` constrained to `reserved`, `cancel_requested`,
  `committed`, `released`, or `expired`
- `reserved_minutes integer not null`
- `committed_minutes integer null`
- `lease_expires_at timestamptz not null`
- `result_reference jsonb null`, containing only a safe resource ID/status
- `release_reason text null`
- `created_at`, `updated_at`, and terminal timestamp columns
- unique constraint on `(billing_subject_id, idempotency_key)`

The request fingerprint is a SHA-256 hash of canonical, non-secret action inputs
that affect billing. Reusing an idempotency key with a different fingerprint is
a conflict, not a replay.

#### `billing_usage_allocations`

The join between an action and the grant lots it reserved:

- `action_id uuid not null`
- `grant_id uuid not null`
- `reserved_minutes integer not null`
- `committed_minutes integer not null default 0`
- nullable integer `release_conversion_numerator` and
  `release_conversion_denominator` for an in-flight schedule make-good; no
  floating-point factor is stored
- primary key `(action_id, grant_id)`

#### `billing_usage_ledger`

Append-only audit events:

- `id uuid primary key`
- `billing_subject_id uuid not null`
- `event_type text not null` constrained to `grant`, `reserve`, `commit`,
  `release`, `expire`, `revoke`, `refund`, `schedule_make_good`, or
  `admin_adjustment`
- `event_key text not null unique`
- `grant_id uuid null`
- `action_id uuid null`
- `available_minutes_delta integer not null`
- `reserved_minutes_delta integer not null`
- `reason_code text not null`
- `actor_type text not null`
- `actor_id uuid null`
- `metadata jsonb not null default '{}'`
- `created_at timestamptz not null`

Database permissions prevent authenticated clients from inserting, updating, or
deleting authority rows. Direct authenticated/anonymous reads are also denied;
redacted user-scoped data is exposed only through authenticated backend APIs. A
trigger rejects update/delete on ledger rows, including service-role mistakes.
Admin adjustments append compensating entries; they never rewrite history.

#### `billing_usage_balance_projections`

A rebuildable, non-authoritative projection stores aggregate available,
reserved, top-up, and next-expiry minute totals by billing subject and bounded
action-eligibility class. Mutation RPCs update it in the same transaction as
authority rows, and reconciliation recreates it from grants/allocations/ledger.
Status reads can use this projection, but reserve/refund decisions must lock and
mutate the underlying authority grants. Projection loss or mismatch cannot
create, erase, or reassign a purchase lineage.

#### `billing_usage_shadow_events`

Pre-enforcement simulation writes to a separate append-only journal, never
`billing_usage_ledger`. Each row has a unique replay key, billing subject,
candidate source/action type, proposed public minute deltas, minute-schedule and
cost-catalog versions, private estimated cost, hypothetical outcome, and
timestamp. It has no trigger or RPC capable of changing a grant, allocation,
action, entitlement, inventory row, or customer response. Shadow grants are
candidate snapshots in this journal, not authority lots. The journal is
service-role-only, bounded, retention-limited telemetry and can be discarded
without changing access or balances.

#### `usage_cost_events` extensions

Add nullable `billing_action_id`, `provider_attempt_id`, `attempt_number`,
`attempt_outcome`, `is_customer_chargeable`, `catalog_version`, and precise cost
components. These fields connect actual COGS to the logical action without
turning cost telemetry into a customer balance.

### 7.2 Indexes, locking, and direct-access policy

The additive migration creates these hot-path indexes:

- grants: `(billing_subject_id, expires_at asc nulls last, created_at, id)` where
  `revocation_state = 'active'` and `available_minutes > 0`, plus a GIN index on
  non-null `eligible_action_types`;
- actions: `(billing_subject_id, created_at desc, id desc)` for history and
  `(lease_expires_at, id)` where `state in ('reserved', 'cancel_requested')`
  for sweeping/reconciliation;
- allocations: `(grant_id, action_id)` in addition to its action-leading primary
  key;
- ledger: `(billing_subject_id, created_at desc, id desc)`, `(action_id, id)`, and
  `(grant_id, id)`;
- balance projection: `(billing_subject_id, eligibility_class)`;
- shadow events: `(billing_subject_id, created_at desc, id desc)` and unique
  `(replay_key)`;
- Lifetime inventory: `(state, held_until, id)` and partial uniqueness described
  in Section 8;
- purchase intents: `(buyer_key, created_at desc, id desc)` and
  `(state, expires_at, id)` for recovery;
- purchase records: `(billing_subject_id, created_at desc, id desc)`,
  unique `(source_key)`, and `(state, updated_at, id)` for refund recovery;
- webhook events: `(state, processing_lease_expires_at, stripe_event_id)`;
- Stripe commands: `(state, next_attempt_at, id)`;
- cost telemetry: `(billing_action_id, occurred_at, id)`.

All authority tables enable RLS and revoke all privileges from `anon` and
`authenticated`. No direct-select policy is created. Only the service role can
invoke mutation RPCs, and backend APIs perform their own user/ownership scope
before returning redacted projections.

Each mutation takes a transaction-scoped advisory lock from the canonical
billing-subject UUID using one fixed namespaced 64-bit hash. Hash collision can
only serialize unrelated users; it cannot weaken correctness. Within that lock, rows are always
locked in this order: action, then eligible grants ordered by
`(expires_at nulls last, created_at, id)`, then allocations ordered by grant ID.
Jobs batch by primary key and use `FOR UPDATE SKIP LOCKED`. This deterministic
order prevents cross-request deadlocks.

No process merges, deletes, or rewrites authority grant rows across purchase
records. Non-expiring top-ups are consumed strictly by `(created_at, id)` within
their eligibility class, so subject-lock serialization leaves at most one
partially consumed top-up purchase lineage ahead of untouched full packs.
Reservation fetches only indexed eligible lots in bounded cursor batches until
the frozen quote is covered; it does not load every top-up to compute a total.
Status totals come from the reconciled balance projection, and customer-visible
lots are cursor-paginated. A projection rebuild may aggregate many purchases
for display totals, but it never becomes an allocation target and never loses
their individual `purchase_record_id` refund lineage.

### 7.3 Atomic RPC contract

All balance mutations happen through `SECURITY DEFINER` functions with an
explicit `search_path`, service-role-only execution, integer inputs, and
transactional row locks.

#### `grant_billing_usage`

- Takes a globally unique `source_key`.
- Returns the existing grant when the key already exists with the same fields.
- Rejects the call when the key exists with conflicting fields.
- Requires a positive `amount_minutes`, a known minute-schedule version, and
  optional allowlisted eligible action types.
- Inserts the minute grant and `grant` ledger event in one transaction.

Stripe source keys use stable objects such as
`invoice:{invoice_id}:line:{line_id}` or `payment_intent:{id}`. Lifetime period
keys use `lifetime:{inventory_id}:{period_index}`, where index zero is the
period beginning at the immutable inventory `granted_at`.

#### `reserve_billing_usage`

1. Resolve the verified user to a billing subject and load/create the action
   under its transactional advisory lock.
2. If `(billing_subject_id, idempotency_key)` exists:
   - return the same reservation/result for an identical fingerprint;
   - return conflict for a different fingerprint;
   - never reserve a second time.
3. Verify active access; resolve the public minute schedule and private compute
   catalog on the server.
4. Reject before provider work unless the submitted action inputs match the
   quoted schedule and either:
   - the new-sellable rule
     `max_compute_quote_credits <= disclosed_minutes` holds; or
   - the server resolved an exact Section 9.3 legacy-included action/cohort
     entry with a zero-minute public quote and bounded private subsidy ceiling.
5. Lock active, action-eligible grant lots in earliest-expiry-first order, with
   non-expiring lots last.
6. Move only the disclosed Practice Minutes from available to reserved
   allocations. A legacy-included zero-minute action creates the same
   idempotent action row but no grant allocation.
7. Insert one reserve ledger event per allocation and mark the action reserved.
8. If customer minutes are insufficient, roll back the entire transaction and
   return the minute-only `402` response. There is no private per-customer
   balance that can cause an additional denial.

#### `commit_billing_usage`

1. Lock the action and allocations.
2. If already committed, return its customer-safe committed minutes and result
   reference.
3. Reject ordinary-worker commit after cancel request, release, or expiry.
   Only the refund/recovery reconciler can settle `cancel_requested` after
   proving whether a durable result exists.
4. Commit the elapsed/fixed public minutes, never above their reservation, and
   store the private successful-compute total/estimator on the action.
5. Release unused reserved minutes to their original grants unless that grant
   expired while the action was valid; expired remainder and any attributable
   schedule make-good are ledgered as expired and never become available.
6. Append minute commit/release events and mark the action committed atomically.

If measured hidden cost exceeds `max_compute_quote_credits`, commit only the
disclosed customer minutes, emit `quote_underflow`, record the full excess as
product COGS, and disable new actions for both stale schedule and cost-catalog
versions. A customer minute balance never goes negative or increases to cover an
internal error.

#### `release_billing_usage`

Returns all still-reserved Practice Minutes for a non-committed action and
records a machine-readable reason. Duplicate release is a no-op that returns the
existing terminal state.

#### `expire_billing_usage_reservations`

A scheduled job runs every minute and releases leases whose owner is no longer
heartbeating. The initial lease is the action deadline plus five minutes.
Long-running streaming transcription extends its lease while the authenticated
session remains active, bounded by the existing 1,500-second session maximum
plus five minutes.

#### `heartbeat_billing_action`

Extends only an existing reserved action. The caller supplies the action ID and
last observed lease version; a compare-and-swap update prevents a stale worker
from reviving a released action. The new lease cannot exceed the action's fixed
hard deadline plus five minutes and cannot increase its reserved minutes or
selected duration.

#### `expire_billing_usage_grants`

Runs every minute in bounded batches. For every newly expired grant, it moves
remaining available minutes to zero and appends `expire:{grant_id}` exactly
once. Filtering an expired row out of reservation queries is not sufficient; the
projection and history must agree.

#### `issue_due_lifetime_usage_grants`

Runs hourly and is safe to replay. It computes the current 30-day period from
`billing_lifetime_inventory.granted_at` and grants only that still-live period using
`lifetime:{inventory_id}:{period_index}`. A new-Lifetime cohort grant is exactly
275 Practice Minutes; an existing-Lifetime cohort uses its Section 9.3 policy.
It issues only when `is_lifetime_ownership_active` accepts the inventory row.
Downtime does not accumulate expired allowances or create rollover: missed
expired periods are counted in an operations metric, and reconciliation creates
only the current unexpired grant.

### 7.4 Idempotency at HTTP boundaries

Every billable POST requires an `Idempotency-Key` header containing a UUID. The
frontend creates the key before the first request and reuses it for network
retries. A server-created
background action uses a stable key derived from the initiating resource and
logical action type. Its internal pipeline stages share that action ID and are
recorded as attempts, not as separately debited actions.

Fingerprints use a named, versioned contract:
`billing_action_fingerprint_v1 = SHA-256(JCS(payload))`, where JCS is RFC 8785
JSON Canonicalization Scheme. The payload contains the authenticated user ID,
logical action type, durable resource IDs, and bounded inputs that change
provider work. It excludes secrets, timestamps, trace IDs, and presentation-only
fields. The fingerprint version is stored with the action and never reinterpreted
after deploy.

Responses:

- replay of a committed action: return the saved safe result reference or load
  the already-created resource;
- replay while reserved/in progress: return `202 action_in_progress` with an
  action ID and retry guidance;
- same key, different fingerprint: return `409 idempotency_key_conflict`;
- insufficient balance: return `402 practice_minutes_required` with
  `availableMinutes`, `requiredMinutes`, and the top-up route;
- invalid/missing public schedule or internal cost quote: return
  `503 usage_schedule_unavailable` with no internal credit/model detail before
  any provider call.

The server persists the action before external work. A process crash after a
provider succeeds but before commit is reconciled by the stable resource/result
identity; the retry cannot invoke the provider again when a completed resource
already exists.

Action ownership and propagation are exact:

- the public initiating endpoint creates/reserves the action;
- it passes an internal `billingActionId` through typed service context, never
  through client-controlled stage payloads;
- stages insert attempt rows under that ID and cannot reserve or commit;
- the initiating orchestrator alone commits after all required stages are
  durably successful, or releases after terminal failure;
- every result table has a uniqueness constraint on its natural resource plus
  logical action version, and the action stores that result reference.

For timed practice, the session owns one `timed_practice_v1` billing action. The
initiating endpoint validates the selected maximum duration and reserves that
many minutes before either live transcription or recorded capture starts.
Transcription, analysis, repair, and label services receive the same action ID.
For recorded practice, public duration is the server-validated media duration.
For live practice, it is the union of server-observed connected practice
intervals, capped by the selected maximum; reconnect overlap is de-duplicated.
The server persists a first checkpoint when the first caption is delivered and
then monotonic live-duration checkpoints at least every 15 seconds without
debiting them. Finalization or disconnect recovery rounds that
public duration once, commits it once after the transcript/captions are durable,
and releases the unused maximum. Provider-billed duration affects only private
COGS. Retries, fallback, reconnect overlap, and optional failed enrichment can
never extend public duration or create another minute debit.

### 7.5 Logical action boundaries

The following are single customer actions:

| Trigger | One logical debit includes | Public unit |
| --- | --- | --- |
| Run one timed live/recorded practice session | Duration, transcription, final analysis, repair/fallback, and label | Actual rounded Practice Minutes once |
| Send one coach message | All bounded model/tool rounds needed for one assistant reply | Fixed minute-equivalent |
| Generate one AI scenario | Generation, schema repair, and persistence | Fixed minute-equivalent |
| Generate one interview question set | Generation, schema repair, and persistence | Fixed minute-equivalent |
| Refresh one improvement analysis | All successful analysis stages | Fixed minute-equivalent |
| Create one improvement plan | Generation and persistence | Fixed minute-equivalent |
| Extract one uploaded PDF locally | Local extraction and persistence | 0 Practice Minutes |
| Run confirmed provider OCR/context processing for one uploaded PDF | Provider processing, one bounded repair, and structured result | Page-scaled minute-equivalent |

Session labels, repair calls, summaries, and fallback calls caused by the product
are bundled into the initiating action. They do not create a second action key.
Admin catalog generation records provider COGS but does not debit an end-user
account.

For a multi-stage action, sum each distinct successful required stage into the
private `successful_compute_credits` field. The customer commits the single
disclosed minute quote from Section 5.3. When a stage retries or falls back, only
the successful replacement contributes to that private normalized total; every
attempt still appears in all-attempt COGS telemetry.

## 8. Lifetime inventory and fulfillment

The current read-only checkout pre-check plus post-payment claim permits a race
where payment succeeds after the last slot is taken. Replace that flow with
capacity holds.

### 8.1 Authority table

Create `billing_lifetime_inventory`:

- `id uuid primary key`
- `reservation_key text not null unique`
- `purchase_intent_id uuid not null unique`
- `purchase_record_id uuid null unique`
- `buyer_key text not null`
- `user_id uuid null`
- `stripe_checkout_session_id text null unique`
- `stripe_payment_intent_id text null unique`
- `state text not null` constrained to `held`, `granted`, `released`, `expired`,
  `refund_pending`, `refund_failed`, or `refunded`
- `held_until timestamptz null`
- `granted_at`, `released_at`, `created_at`, `updated_at`

Existing `billing_lifetime_claims` rows are backfilled as `granted` inventory
before new holds are enabled. Each claim receives a synthetic fulfilled purchase
intent keyed `legacy-lifetime-backfill:{user_id}` and carrying its existing
Checkout Session ID, so the inventory's non-null purchase reference and
reconciliation chain remain valid. The authoritative cumulative-sales count is:

```text
ever-fulfilled rows (granted/refund_pending/refund_failed/refunded)
  + unexpired held rows
  <= 100
```

`buyer_key` is `user:{uuid}` for an existing account or
`signup:{HMAC-SHA256(normalized_email)}` using a dedicated server secret for
pre-signup checkout. Do not store raw email in inventory. Partial unique indexes
permit only one `held | granted | refund_pending | refund_failed | refunded` row
for a `buyer_key` and, when present, one for a `user_id`. This preserves the
one-Lifetime-purchase-per-user rule after refund and prevents one buyer from
consuming multiple holds or fulfilled-sale slots.

### 8.2 Purchase intents

Create `billing_purchase_intents` before changing checkout behavior:

- `id uuid primary key`
- `buyer_key text not null`
- `user_id uuid null`
- `idempotency_key uuid not null`
- `request_fingerprint text not null`
- `purchase_type text not null` constrained to `plan`, `topup`, or `lifetime`
- `product_code text not null`
- immutable customer-display snapshots: `display_name`, `amount_minor`,
  `currency`, `practice_minutes`, `minute_grant_period`, and
  `minute_expiry_policy`
- `catalog_version text not null`
- `state text not null` constrained to `created`, `checkout_created`, `paid`,
  `fulfilled`, `expired`, `failed`, `refund_pending`, `refund_failed`, or
  `refunded`
- Stripe Checkout Session, PaymentIntent, subscription, and invoice IDs as
  nullable unique columns
- `expires_at`, state timestamps, bounded error code, and audit timestamps
- unique `(buyer_key, idempotency_key)`

The purchase-intent UUID exists before Stripe Checkout and replaces the proposed
reference to the current post-session `billing_signup_intents` primary key. The
existing signup-intent row can still be created/bound after Stripe returns a
Checkout Session. Purchase retries load the original intent; Stripe Checkout
creation uses idempotency key `checkout:{purchase_intent_id}` and cannot create a
parallel session/charge.

Create a durable `billing_purchase_records` table for every settled money event,
including renewals that have no new checkout intent and a paid Lifetime attempt
that cannot be fulfilled because its hold is invalid:

- `id uuid primary key`, `billing_subject_id uuid not null`, and nullable
  `purchase_intent_id`;
- `source_type` constrained to `initial_plan`, `renewal`, `lifetime`, `top_up`,
  or `legacy_backfill`, plus globally unique `source_key`;
- immutable `product_code`, `display_name`, `amount_minor`, `currency`,
  `practice_minutes`, `minute_grant_period`, `minute_expiry_policy`, and
  `catalog_version`;
- nullable service-period start/end and receipt URL;
- unique nullable Stripe Checkout Session, PaymentIntent, invoice, and invoice
  line IDs;
- `state` constrained to `paid`, `fulfilled`, `refund_pending`,
  `refund_failed`, `partially_refunded`, `refunded`, or `disputed`;
- `refunded_amount_minor`, `refunded_at`, initial linked minute-grant ID when
  applicable, and audit timestamps. Every later schedule make-good or Lifetime
  period grant links back through its immutable `purchase_record_id`.

Invoice line `invoice:{invoice_id}:line:{line_id}` and top-up
`payment_intent:{id}` source keys create/replay both the purchase record and its
minute grant in one domain transaction. Purchase history and receipts render
this immutable record rather than the current mutable catalog. Internal compute,
provider pricing, Stripe secret price IDs, and raw metadata are never part of
that customer projection.

### 8.3 Checkout and fulfillment sequence

1. Create or replay the local purchase intent before any Stripe API call.
2. For Lifetime, in one locked RPC, expire stale holds, count every ever-
   fulfilled row plus live holds, and
   create or replay a 30-minute hold.
3. Create a Stripe Checkout Session whose expiration does not exceed the hold,
   using the purchase-intent Stripe idempotency key.
4. Attach the purchase/reservation keys to trusted Stripe metadata and bind the
   Session ID to the hold.
5. Release the hold immediately if Stripe session creation fails.
6. On `checkout.session.completed`, validate amount, currency, mode, price ID,
   payment status, user/signup intent, and reservation key.
7. For Lifetime, atomically promote the matching hold to `granted`, update
   Lifetime ownership, create the first Practice-Minute grant and fulfilled
   purchase record, and write a compatibility entitlement mirror only when that
   does not overwrite an active subscription/admin projection.

Subscription included Practice Minutes are not granted by
`checkout.session.completed`. The first and every renewal grant is driven by the
paid Stripe invoice line and uses `invoice:{invoice_id}:line:{line_id}`. Checkout,
`invoice.paid`, out-of-order signup provisioning, and reconciliation all converge
on that same source key. New price-to-plan mappings deploy before Stripe can emit
the price; unknown prices fail closed instead of mapping to `none`.

Top-up checkout performs the same trusted amount/price validation but does not
reserve Lifetime capacity. A successfully paid top-up is granted even if access
lapses after checkout; it remains unusable until access resumes. Its source key
is `payment_intent:{id}`.

Legacy annual monthly grants use
`legacy-period:{subscription_id}:{utc_calendar_month_start}`. The issuer verifies
an active paid annual subscription covers that period before granting, so the
discounted annual cohort receives the current calendar-month allowance rather
than upfront minutes.

### 8.4 Crash-safe webhook and refund state

Extend `billing_webhook_events` from a single pre-work marker to a state machine:
`received | processing | completed | failed`, with attempt count, processing
lease, payload hash, bounded error code, and completion timestamp. A verified
delivery upserts `received`; it is not complete yet. One database transaction
locks the event, applies entitlement/inventory/grant mutations through their
stable source keys, and marks the event complete. A crash before commit leaves
it resumable by Stripe redelivery or reconciliation.

Stripe-side follow-up work uses a durable `billing_stripe_commands` outbox with
`pending | processing | completed | dead_letter` state and a unique command key.
Refund commands use Stripe idempotency key
`refund:{purchase_record_id}:{cumulative_refund_amount}`. Inventory moves to
`refund_pending` before the call, `refunded` only after Stripe confirms, and
`refund_failed` after bounded retries with an operations alert. Pending/failed
refund inventory rows continue consuming Lifetime capacity, and `refunded`
inventory rows remain in the cumulative fulfilled-sale count forever.

A completed payment without a valid Lifetime hold does not silently retain
funds: it creates a purchase record/purchase-intent refund exception and refund
command but **no** inventory row, access, or Practice Minutes. Its
`refund_pending`/`refund_failed` state belongs only to the purchase/outbox
domain, never satisfies `is_lifetime_ownership_active`, and does not change the
100-slot inventory count because no Lifetime sale was fulfilled. A dead-lettered
refund remains a critical manual-refund incident until Stripe confirms return of
funds; it cannot be converted into a 101st owner.

A top-up or plan partial refund revokes a cumulative customer-minute target of:

```text
ceil(
  (original_grant_minutes + attributable_schedule_make_good_minutes)
  * cumulative_refunded_amount
  / original_gross_amount
)
```

`original_grant_minutes` remains the immutable quantity shown in purchase
history. `attributable_schedule_make_good_minutes` is the total of every
schedule-derived make-good in that purchase/grant lineage, including one added
after an earlier partial refund. The handler subtracts minute revocations
already recorded for earlier partial refunds and reruns the cumulative target
when a new attributable make-good appears. A full refund therefore leaves no
spendable purchased or make-good minute, without rewriting the originally sold
quantity. Refund and action settlement share the billing-subject advisory lock:

1. Mark every grant in the purchase lineage `revocation_pending`, which
   immediately excludes it from new reservations.
2. Lock their allocations and nonterminal actions in the standard order. If
   available minutes cover a partial-refund target, revoke that amount across
   the lineage and reactivate the permitted remainder without disturbing
   unrelated reservations.
3. When a full reversal or larger target reaches reserved minutes, mark the
   minimum affected actions `cancel_requested`, abort provider work, and prevent
   ordinary workers from committing them.
4. If a durable result already exists, the reconciler commits it exactly once
   before calculating the used-minute shortfall. If abort is confirmed with no
   durable result, release the whole action. An uncertain provider outcome keeps
   the refund domain state pending until reconciliation resolves it.
5. Revoke the now-available target, append the refund ledger event, update the
   purchase record, and finalize all lineage grant states in one transaction. A
   full dispute/chargeback revokes every remaining attributable minute.

Already used minutes never create a negative customer balance; their value and
any already incurred provider cost are recorded as loss and an
abuse/reconciliation signal.

A validated full Lifetime refund, payment reversal, or dispute is scoped by
`lifetime_inventory_id`, not only the initial grant:

1. Atomically move the inventory row to `refund_pending`, suspend Lifetime
   access, stop future 30-day issuance, and mark every active `lifetime_period`
   grant and its make-good children `revocation_pending`.
2. Reconcile all affected reserved actions using the same cancel/durable-result
   rules above. On confirmed refund/reversal, revoke every remaining unspent
   Lifetime-period minute and move inventory/ownership to `refunded`.
3. Do not touch top-up grants; they belong to separate purchase records and
   remain unusable unless another paid access source is active.
4. A later subscription or admin grant can restore feature access but can never
   reactivate the revoked Lifetime grants or its 30-day issuer.

If an outbound refund permanently fails while Stripe still shows captured
funds, restore the previously pending unspent grants and Lifetime access,
resume issuance from the original anchor without backfilling expired periods,
move inventory to `refund_failed`, and alert operations. That row continues to
consume one of the 100 slots. A later retry re-enters the same idempotent pending
flow.

## 9. Legacy plan compatibility

### 9.1 No destructive Stripe migration

- Do not cancel, reprice, recreate, or schedule a plan change for an active old
  Stripe subscription.
- Retain all old Stripe price environment variables and price-to-plan webhook
  mappings until Stripe and the database report zero live subscriptions on each
  old price and the refund/dispute retention window has passed.
- Stop offering old plan codes in new checkout sessions at catalog cutover.
- Continue processing old invoice, subscription, cancellation, refund, and
  dispute events idempotently.
- Keep historical `plan_code` and `access_level` values readable. Normalize them
  through a compatibility function rather than rewriting event history.

### 9.2 Plan changes and parallel-subscription prevention

An authenticated customer with an active Stripe subscription cannot create
another recurring Checkout Session. `POST /v1/billing/checkout` returns
`409 subscription_transition_required`; a separate authenticated transition
endpoint schedules one price change on the existing subscription.

All weekly/monthly/quarterly and legacy-to-new changes take effect at the current
paid period end with no proration:

- the current included grant keeps its original amount and expiry;
- no replacement grant is issued before the new price's invoice is paid;
- the first paid invoice line for the new price issues the new allowance;
- a failed transition invoice leaves access in Stripe's real subscription state
  and cannot fabricate a grant;
- canceling the scheduled change preserves the current subscription.

Stripe Customer Portal configuration permits payment-method changes and
cancellation but does not permit independent immediate price changes that bypass
this rule. Webhooks that reveal an unexpected second active subscription do not
overwrite the entitlement row; they quarantine the event for reconciliation and
alert operations.

A legacy Base/Premium customer can opt into a new plan through this period-end
transition only after seeing price, duration, allowance, no-proration behavior,
and effective date. Lifetime transition behavior is governed by Section 6.3.

### 9.3 Legacy access and Practice Minutes

At cutover, all active Base, Premium, and Lifetime customers receive the same
feature access as new paid customers. Their commercial labels remain visible as
"Legacy Base", "Legacy Premium", or "Legacy Lifetime" in account/support views.

Legacy timed rights use action-restricted minute grants so an untimed action
cannot erode them:

| Legacy entitlement | Timed-practice-only minutes per UTC calendar month |
| --- | ---: |
| Base monthly or annual | 500 |
| Premium monthly or annual | 1,500 |
| Existing Lifetime | 750 |

Independent old feature counters also become action-restricted
Practice-Minute grants. The migration derives them from the checked-in
`PLAN_DEFINITIONS` and the current route-consumption semantics, rather than
guessing a pooled allowance:

- coach pool per UTC calendar month:
  `floor(chatMessagesMonthlyTotal / 2) * 15`, because one customer/assistant
  exchange currently consumes two message units;
- improvement-plan pool per UTC week starting Monday:
  `improvementPlansPerWeek * supported_modes_at_cutover * 15`;
- improvement-analysis pool per UTC day:
  `improvementAnalysisRefreshesPerDay * supported_modes_at_cutover * 20`;
- AI-scenario pool per UTC week starting Monday:
  `aiScenarioUnitsPerWeek * 15`; charging DECA as one action here preserves or
  expands the old two-unit behavior and never reduces it.

At cutover `supported_modes_at_cutover = 2` (`deca` and `interview`) and is stored
in the legacy conversion version. A grant can fund only its named action class.
The allocator spends the applicable expiring legacy pool before universal
included/top-up minutes. The customer UI shows every pool in Practice Minutes
with its action label and reset/expiry, never old message/scenario counters.

Provider-backed customer paths that had no old plan counter remain “Included
with your Legacy plan — 0 additional Practice Minutes” for that legacy
entitlement until the customer voluntarily moves to a new plan. Rate limits,
security controls, bounded provider/model budgets, and private COGS measurement
still apply. The server resolves a versioned `legacy_included` schedule entry
from the authenticated original cohort and allowlisted action type, returns an
exact zero-minute quote, creates one idempotent zero-minute action, and records
its positive private cost against that cohort's legacy subsidy. It never
reserves a grant, consumes a hidden balance, or makes the exception available
to a new-plan customer. This is explicit grandfathered liability, not an
unmetered rule for new plans.

These preserved rights may fall outside the new sellable catalog's 60–70% margin
target, especially discounted annual and perpetual cohorts. They are reported as
explicit legacy liability rather than silently reducing existing rights or
changing how one timed minute is measured.

Legacy monthly/annual subscriptions and existing Lifetime receive their
calendar-month/week/day grants at the existing UTC boundaries; annual
subscriptions do not receive a year up front. New Lifetime alone receives 275
Practice Minutes in consecutive 30-day periods anchored to
`billing_lifetime_inventory.granted_at`. Existing Lifetime backfill preserves
the original entitlement `lifetime_granted_at` as that inventory anchor. The
policy is selected by the entitlement's original price/cohort, not by a mutable
client field.

The legacy cohort runs in shadow mode for one complete grant period before
enforcement. Shadow mode writes quotes and hypothetical events only to
`billing_usage_shadow_events`; it never writes the authority ledger or rejects
work for minute exhaustion. Cutover requires:

- no user loses an in-progress reservation;
- every user receives the timed pool plus every applicable action-specific pool
  calculated above, and formerly uncapped legacy paths remain included;
- replayed cost and margin for each legacy cohort is measured and accepted as a
  grandfathered liability rather than used to reduce the allowance;
- support can identify the old entitlement, new minute balance, and conversion
  reason;
- customer communication is sent before enforcement.

Legacy users are never silently switched to a new Stripe price. They can opt
into a new plan through the server-managed period-end transition after seeing
the exact price, service period, Practice-Minute allowance, no-proration
behavior, and effective date.

### 9.4 Admin-granted access

Admin import/provisioning changes from Base/Premium selection to:

- feature access end date or Lifetime flag;
- recurring included-Practice-Minute policy selected from a server-owned admin
  catalog;
- organization and audit reason.

Previously accepted Base/Premium import requests remain parseable during the
compatibility window and map to the corresponding legacy timed and
action-specific grants above. Every admin minute change requires a reason and
appends an audit event.

Already-provisioned rows are backfilled deterministically:

1. A row with `lifetime_granted_at` or a matching Lifetime claim is Lifetime.
2. A non-Lifetime row with `stripe_subscription_id` is a Stripe subscription.
3. An active non-Lifetime row without `stripe_subscription_id` is an
   `admin_grant`, including rows that have a `stripe_customer_id` but no
   subscription.
4. Its access anchor is `current_period_start`, falling back to `created_at`.
5. Its existing `current_period_end` remains the access expiry. A null end date
   is grandfathered as indefinite admin access until an authorized admin changes
   it; it is not converted into Lifetime inventory.
6. Base/Premium admin grants receive the corresponding timed and
   action-specific Section 9.3 policy while active. They do not receive
   Stripe-invoice grants.

The migration emits a reconciliation report before enforcement. Any row that
matches more than one source rule or lacks a valid anchor is placed in an
exception table and remains on shadow charging until an authorized operator
resolves it with an audit reason; migration code does not guess.

## 10. Model and provider catalog

### 10.1 Single server-owned catalog

Create `backend/src/services/aiModelCatalog.ts` as the only runtime source for:

- provider and canonical model ID;
- lifecycle state and last verification date;
- allowed workloads and input modalities;
- admin-selectable flag and display label;
- standard input/output/thinking/audio/add-on rates;
- maximum input/output budgets used for reservation quotes;
- default timeout and retry classification;
- official lifecycle and pricing source URLs.

Backend environment variables can select only enabled catalog entries. Startup
fails if a configured model is unknown, shut down, unsupported for its workload,
or missing any required price component. The admin options endpoint filters the
same catalog; frontend code contains no independent allowlist.

Persisted historical model strings remain readable for audit/reporting. New
requests cannot select a historical or disabled entry.

### 10.2 Required migration

As verified on 2026-07-26:

| Current path/model | Replacement | Decision |
| --- | --- | --- |
| `gemini-2.0-flash` in PDF, interview question, and session-label routes | `gemini-3.6-flash` | The current model is shut down; migrate before Practice-Minute enforcement. |
| `gemini-3-flash-preview` defaults/choices | `gemini-3.6-flash` | Use Google's current recommended stable replacement. |
| `gemini-2.5-flash-lite` text/audio paths | `gemini-3.5-flash-lite` | Use the newer stable high-volume model rather than moving to another model already carrying a shutdown date. |
| `gemini-3.1-flash-lite-preview` admin choice | `gemini-3.5-flash-lite` | Remove the shut-down preview option. |
| `gemini-3.1-pro` admin choice | none | Remove the non-canonical/stale ID; do not guess a replacement for a workload that does not require Pro. |
| `gpt-5-mini` automatic fallback default | `gpt-5.4-mini` | Retain the old rate only for historical telemetry and move new default fallback work to the priced current model. |
| `gpt-5.4-mini` and `gpt-5.4-nano` | unchanged | Keep as explicit OpenAI admin choices and add complete cost entries. |

The initial admin-selectable set is exactly:

- `gemini-3.6-flash`
- `gemini-3.5-flash-lite`
- `gpt-5.4-mini`
- `gpt-5.4-nano`

Model migration is validated with fixture/golden-schema tests for each affected
workload before the old ID is disabled. A model is not activated merely because
its API returns HTTP 200; output schema, safety behavior, latency, token usage,
and cost must pass.

### 10.3 Initial standard-rate entries

Rates are versioned with `effective_at` and source, rather than overwritten:

| Provider model/service | Input | Output | Other required rates |
| --- | ---: | ---: | --- |
| Gemini 3.6 Flash | $1.50 / 1M tokens | $7.50 / 1M tokens, including thinking | Record cache and grounding separately when enabled |
| Gemini 3.5 Flash-Lite | $0.30 / 1M text/image/video/audio tokens | $2.50 / 1M tokens, including thinking | Record cache and grounding separately when enabled |
| GPT-5.4 mini | $0.75 / 1M tokens | $4.50 / 1M tokens | Add tool-specific charges before enabling a paid tool |
| GPT-5.4 nano | $0.20 / 1M tokens | $1.25 / 1M tokens | Add tool-specific charges before enabling a paid tool |
| AssemblyAI Universal-2 prerecorded | $0.15 / hour | — | Speaker diarization +$0.02 / hour when enabled |
| AssemblyAI Universal-Streaming | $0.15 / hour | — | Keyterms +$0.04 / hour and diarization +$0.12 / hour when enabled |

Gemini usage extraction includes thinking tokens and modality-specific input
tokens. AssemblyAI costing uses the actual requested model/add-ons and billed
duration, not only the last transcript token timestamp. If a provider omits
usage metadata on success, the catalog's conservative estimator is used and the
event is marked estimated. Unknown cost never becomes zero.

### 10.4 Explicit routing

Replace `geminiModel` plus optional `openaiModel` with a discriminated request:

```ts
type ProviderSelection =
  | { mode: 'explicit'; provider: 'gemini' | 'openai'; model: string }
  | { mode: 'automatic'; policy: 'text_default' | 'text_economy' | 'audio_fallback' };
```

- Explicit selection calls only the selected provider/model. An OpenAI model is
  never submitted to Gemini to trigger a failure.
- Automatic selection resolves to a versioned ordered policy.
- `text_default` resolves to Gemini 3.6 Flash followed, only when eligible for
  fallback, by GPT-5.4 mini. `text_economy` resolves to Gemini 3.5 Flash-Lite
  followed by GPT-5.4 nano. `audio_fallback` resolves directly to Gemini 3.5
  Flash-Lite because the OpenAI text fallback is not equivalent audio work.
- Automatic mode permits at most one fallback and only for classified
  transient/unavailable/provider-capacity failures.
- Validation, authentication, safety rejection, unsupported input, customer
  cancellation, and deterministic schema errors do not cross providers.
- Schema repair is a bounded stage of the same provider policy, not an
  unbounded fallback loop.
- Provider/model/attempt sequence is recorded on the internal billing action and COGS
  events without storing prompts or secrets.

## 11. Deadlines, retries, and tool bounds

All external calls receive an abort signal. SDK automatic retries are disabled;
the application orchestrator owns the bounded retry/fallback policy.

| Workload | Per-attempt timeout | Overall action deadline | Additional bound |
| --- | ---: | ---: | --- |
| General text generation | 30 seconds | 55 seconds | At most one classified fallback |
| Coach chat | 30 seconds | 60 seconds | Max 3 model rounds and 6 total tool calls |
| PDF/document generation | 60 seconds | 90 seconds | Max one schema-repair call |
| AssemblyAI prerecorded transcription | 15 seconds per upload/submit/status call | 240-second shared transcription deadline | AssemblyAI stage max 165 seconds: polling occupies at most 120 seconds and never resets the deadline |
| Gemini audio transcription fallback | 60 seconds | 240-second shared transcription deadline | One stage max 75 seconds; max 60 minutes of audio, 20,000 output tokens, and 120,000 response characters |
| AssemblyAI streaming-token HTTP call | 15 seconds | 15 seconds | Token issue only; live-session duration is separate |
| Live transcription | Provider connection deadline 15 seconds | Existing 1,500-second session maximum | Reservation heartbeat and server-side close |

Live transcription reserves its entire requested maximum duration before a
streaming token is minted. The quote includes the selected streaming service and
every enabled add-on. The token's `max_session_duration_seconds` equals the
reserved duration and the server/browser close the stream at that bound.

If the full request does not fit the minute balance, no token/provider call
occurs. The response gives `maximumAffordableMinutes`; the browser derives the
permitted token duration as that integer multiplied by 60 seconds, and the user
can explicitly retry with that smaller duration. Heartbeat extends only the
reservation lease, never its reserved minutes or duration. Customer commit uses
only the public duration sources defined in Section 7.4 and releases the unused
minute reservation. Provider-billed duration is recorded separately for private
cost reconciliation and never changes customer minutes.

Coach tool behavior:

1. A "round" is one model response that can request zero or more tools.
2. The first two rounds can request tools. Stop accepting tool calls after six
   individual calls even if the second round has not completed.
3. Reserve the third and final round for tool-disabled synthesis using the tool
   results already collected.
4. Limit each tool result to 50,000 characters, the aggregate tool payload to
   100,000 characters or 25,000 estimated tokens (whichever arrives first), and
   each query/result collection to 50 records. Further calls receive a typed
   `tool_budget_exhausted` result without executing the tool.
5. Across all three rounds, allow at most 80,000 provider-billed input tokens and
   1,500 output/thinking tokens. Before a call that would cross the input bound,
   truncate already-authorized tool results deterministically or return
   `tool_budget_exhausted`; never call the provider over budget. No paid tool or
   grounding add-on is enabled in this schedule version. At the Section 10.3
   Gemini 3.6 Flash rates, the bounded successful canonical model work is at
   most $0.13125, rounded to 14 internal credits, below the 15-Practice-Minute
   public quote.
6. If the action deadline leaves no time for the final round, return the best
   completed response with a safe partial-result marker.
7. Never extend the customer debit because the product chose an additional
   attempt or fallback.

Timeout and cancellation release the reservation unless a durable successful
result exists. If provider outcome is uncertain, reconciliation checks the
provider/resource identity before release or replay.

Gemini audio fallback validates media duration before reserving/calling. Audio
over 60 minutes is not sent to Gemini; the route returns a bounded provider
failure after releasing any unused reservation. The fallback has no second
provider or retry. The prerecorded action has one 240-second deadline from
request start: AssemblyAI can consume at most 165 seconds, and an eligible
fallback receives at most 75 seconds or the remaining action budget, whichever
is smaller. Direct Gemini fallback receives at most 75 seconds.

## 12. API and UI behavior

### 12.1 Public catalog, checkout, and receipts

`GET /v1/billing/catalog` is the only customer catalog. It returns:

- `usageUnit: { code: "practice_minute", label: "Practice Minutes",
  definition: "Timed practice uses one minute per started minute. AI tools
  without a timer show their Practice Minute use before you run them." }`;
- plans with `code`, display name, money, service period,
  `includedPracticeMinutes`, minute expiry, and identical all-feature lists;
- top-ups with `code`, display money, `practiceMinutes`, and non-expiring status;
- `usageScheduleVersion` and the customer-safe action schedule from Section 5.3;
- `lifetimePurchasableSlots`, computed as 100 minus all ever-fulfilled
  (`granted`, `refund_pending`, `refund_failed`, or `refunded`) and unexpired
  held inventory rows, plus
  `lifetimeAvailable: lifetimePurchasableSlots > 0`.

It never returns Stripe secret price IDs, hidden compute fields, provider/model
rates, token data, or margin data.

- `POST /v1/billing/checkout` accepts only a sellable plan code.
- `POST /v1/billing/topups/checkout` accepts only `minutes_275`,
  `minutes_750`, or `minutes_1500` and requires active paid or Lifetime access.
- Checkout, top-up, Lifetime, and plan-transition writes require
  an `Idempotency-Key` header containing a UUID and create/replay their local
  purchase/transition intent before calling Stripe.
- The server resolves amount, currency, mode, interval, Stripe price ID, promised
  Practice Minutes, and expiry policy. The strict request schema rejects unknown
  commercial/accounting fields and never trusts a client-supplied user identity
  or price.
- Checkout and webhook metadata contain stable internal product and intent codes
  plus authenticated user/signup identity. Customer line-item text comes from
  the immutable display snapshot, not metadata.

Stripe Product/Price descriptions, hosted Checkout, confirmations, receipts, and
purchase history use these exact promises:

| Product | Required customer copy |
| --- | --- |
| Weekly | **$10 every 7 days. All features included. 275 Practice Minutes every 7 days; included minutes expire at period end.** |
| Monthly | **$25 each month. All features included. 750 Practice Minutes each month; included minutes expire at period end.** |
| Three months | **$60 every 3 months. All features included. 1,800 Practice Minutes every 3 months; included minutes expire at period end.** |
| Lifetime | **$150 once. Perpetual feature access. 275 Practice Minutes every 30 days; included minutes expire at period end. Top-up minutes do not expire. Limited to 100 fulfilled Lifetime purchases globally.** |
| $10 top-up | **275 Practice Minutes. Never expires; active paid or Lifetime access is required to use them.** |
| $25 top-up | **750 Practice Minutes. Never expires; active paid or Lifetime access is required to use them.** |
| $50 top-up | **1,500 Practice Minutes. Never expires; active paid or Lifetime access is required to use them.** |

### 12.2 Checkout result, minute status, quote, and histories

The existing checkout bridge routes gain the same immutable customer purchase
projection:

- `GET /v1/billing/checkout-result/:sessionId` requires the existing
  high-entropy signup token and scopes the result to that purchase;
- `GET /v1/billing/checkout-status/:sessionId` requires authentication and
  verifies Checkout Session ownership.

Both return `ready`, `fulfillmentStatus`, optional safe `redirectUrl`, and
`purchase: { kind, displayName, amountMinor, currency, practiceMinutes,
minuteGrantPeriod, minuteExpiryPolicy, servicePeriodStartsAt,
servicePeriodEndsAt }`. Pending and fulfilled confirmations can therefore render
the exact paid minute promise. They never return private compute, secret price
IDs, raw Stripe objects, signup email, or another buyer's data.

The remaining routes authenticate the caller, paginate with a stable
`(created_at, id)` cursor and hard page-size limit where applicable, and return
only a user-scoped projection:

- `GET /v1/billing/status` returns entitlement plus the meter defined in Section
  6.5.
- `GET /v1/billing/usage` returns the same minute totals plus bounded
  included/top-up lots and upcoming expiry dates.
- `POST /v1/billing/usage/quote` validates an action type and bounded billing
  inputs, then returns the exact or maximum Practice Minutes and
  `availableForActionMinutes` before work.
- `GET /v1/billing/usage/history` returns customer action labels, committed
  minute changes, state, and date; it is not a raw ledger endpoint.
- `GET /v1/billing/usage/actions/:id` returns the caller's own quoted, in-progress,
  committed, or released minute state.
- `GET /v1/billing/purchases` returns immutable customer-safe plan, renewal, and
  top-up purchases separately from action usage.

A fixed-action quote is shaped as:

```json
{
  "usageActionType": "coach_reply",
  "displayName": "Coach reply",
  "unit": "practice_minute",
  "quoteKind": "exact",
  "exactMinutes": 15,
  "availableForActionMinutes": 612,
  "displayText": "Uses 15 Practice Minutes",
  "usageScheduleVersion": "practice-minutes-v1",
  "quoteExpiresAt": "2026-07-26T18:05:00.000Z",
  "quoteToken": "q_v1_h7K4M2p9Qx6cN8sT"
}
```

Timed actions return `quoteKind: "maximum"` and `maximumMinutes` for the selected
duration, then `usedMinutes` after one final duration rounding. Local PDF
extraction returns zero. If provider OCR is needed, the first request returns
`409 ai_processing_confirmation_required` plus the signed, page-validated quote;
the confirming request must present it before provider work. The initiating
endpoint revalidates the signed quote, freezes its schedule version on the
action, and never accepts a client-authored minute amount.

Usage-history rows are:

```json
{
  "usageActionId": "5a31b535-c7f5-4a57-9c8e-1ee8c395283e",
  "displayName": "20-minute practice with AI feedback",
  "minutesUsed": 20,
  "usageBasis": "timed_practice",
  "basisText": "20 minutes of server-validated recorded practice",
  "usageScheduleVersion": "practice-minutes-v1",
  "state": "completed",
  "occurredAt": "2026-07-26T18:00:00.000Z"
}
```

`usageBasis` is `timed_practice` or `ai_minute_equivalent`; untimed rows explain
the fixed action instead of implying elapsed AI time. Bundled transcription,
analysis, labels, repair, retries, and fallback do not appear as separate minute
rows. A failed/released action shows `minutesUsed: 0`.

Purchase-history `kind` is `initial_plan`, `renewal`, `lifetime`, or `top_up`;
`status` is `paid`, `fulfilled`, `refund_pending`, `refund_failed`,
`partially_refunded`, `refunded`, or `disputed`. Rows are:

```json
{
  "id": "3b1be172-f6ae-4430-a73a-89c50ed62f41",
  "purchasedAt": "2026-07-26T18:00:00.000Z",
  "kind": "top_up",
  "displayName": "750 Practice Minutes",
  "amountMinor": 2500,
  "currency": "usd",
  "status": "fulfilled",
  "servicePeriodStartsAt": null,
  "servicePeriodEndsAt": null,
  "practiceMinutes": {
    "granted": 750,
    "revoked": 0,
    "grantPeriod": "one_time",
    "expiresAt": null
  },
  "refundedAmountMinor": 0,
  "refundedAt": null,
  "receiptUrl": null
}
```

Refunded rows preserve the originally purchased minute quantity and show the
cumulative refunded money, revoked minutes, refund date, and state. Renewal rows
come from the invoice-line `billing_purchase_records` entry and include service
period dates. `receiptUrl` is a vetted Stripe receipt URL when available and
otherwise `null`. No public response includes grant IDs, raw ledger entries,
hidden compute accounting, provider costs, tokens, models, prompts, other users'
data, or service-role metadata.

### 12.3 Customer experience and copy

Pricing and profile surfaces show “All features included” and the exact
Practice-Minute allowance/expiry for every option. The primary meter uses copy
such as:

- “612 of 750 Practice Minutes remaining this month”;
- “118 Practice Minutes used”;
- “20 Practice Minutes currently in use”;
- “275 top-up Practice Minutes available — these do not expire.”

Before a fixed action, the final control says, for example, “Generate coach reply
— Uses 15 Practice Minutes.” Before a timed action it says “Start 20-minute
practice — Uses up to 20 Practice Minutes.” The completion state reports actual
minutes used. For untimed work, adjacent help copy states: “This is a
minute-equivalent usage price, not how long the AI takes.” PDF copy shows the
validated page count and calculated minutes.

Lifetime copy always states perpetual feature access, 275 Practice Minutes every
30 days, included-minute expiry, non-expiring top-ups, and remaining global
inventory. Legacy account views show the legacy plan name and its grandfathered
minute allowance.

Feature cards no longer display Premium badges or lock icons. An insufficient
balance response says how many Practice Minutes are available and required, then
offers eligible top-ups; it does not claim the feature is excluded from the
plan. Copy handles singular/plural forms and is present in visual text,
accessible labels, email/receipt templates, analytics display labels, and
support views. “Credits” is never the primary or secondary customer usage unit.

## 13. Security and abuse controls

- Derive user identity only from verified authentication; never from request
  body, query, Stripe metadata alone, or an idempotency key.
- Scope every entitlement, grant, action, allocation, ledger, and result lookup
  by user ID.
- Validate all request sizes, UUIDs, action types, counts, durations, and file
  properties with bounded schemas before reserving or calling a provider.
- Preserve the existing SSRF and file-validation controls for user-provided
  documents/URLs.
- Apply rate limiting in addition to Practice Minutes. A paid minute balance is
  not a substitute for abuse or concurrency control.
- Cap concurrent reserved actions per user and organization. The initial cap is
  five interactive actions and one live transcription action.
- Redact prompts, transcripts, provider credentials, Stripe secrets, and raw
  payment payloads from ledger metadata and logs.
- Verify Stripe signatures against the matching live/test webhook secret and
  validate event mode, price, amount, currency, and trusted object identity.
- Admin adjustments require platform-admin authorization, a reason, an amount
  bound, and an append-only audit entry. The admin API and UI accept only
  Practice Minutes, at most ±10,000 per operation and 25,000 per admin per UTC
  day. A larger correction requires a separately reviewed database operation
  with product/finance approval.
- Treat model/tool output and document text as untrusted data. Tool calls must
  pass typed allowlists and authorization checks; model text cannot select a
  provider, price, user, or ledger mutation.
- Billing-action, ledger, purchase-intent, and provider-attempt metadata accept
  only schema-allowlisted keys and at most 4 KiB of canonical JSON. Prompts,
  transcripts, raw model output, access tokens, and payment payloads are never
  metadata.
- AI telemetry records prompt-template version, safety-policy version,
  model-catalog version, output-validation result, and tool allow/deny reason
  without recording prompt content. A denied tool request is data, not an
  instruction to relax policy.
- Client errors use stable non-revealing codes. Provider messages, database
  errors, balances belonging to another user, and policy internals are never
  echoed.

## 14. Reliability, reconciliation, and observability

### 14.1 Source-of-truth boundaries

- Stripe is authoritative for money, subscription lifecycle, refunds, and
  payment fees.
- `billing_purchase_records` is the immutable local fulfillment/purchase-history
  projection keyed to validated Stripe money events.
- `billing_entitlements` is the local authorization projection.
- The `billing_usage_*` grant/action/allocation/ledger tables are authoritative
  for customer Practice Minutes.
- `usage_cost_events` is authoritative attempt telemetry for internal COGS
  analysis; private action quote/actual fields provide normalized successful
  compute accounting, never a customer balance.
- The model catalog is authoritative for enabled provider IDs and normalized
  quote rates.

### 14.2 Reconciliation jobs

1. **Stripe reconciliation:** repair missing entitlements, purchase records, and
   grants from paid invoices and top-up PaymentIntents using stable source keys.
2. **Usage reconciliation:** recompute Practice-Minute projections from
   immutable ledger deltas and alert on any mismatch.
3. **Reservation sweeper:** release expired leases unless a durable successful
   result exists.
4. **Lifetime inventory reconciliation:** compare granted inventory, old claims,
   Stripe payments/refunds, and entitlement rows.
5. **Cost reconciliation:** compare provider invoice totals with attempt events
   by provider/model/add-on/day; never mutate customer debits to hide variance.

### 14.3 Required metrics and alerts

- Practice-Minute grants, reservations, commits, releases, expirations, top-ups,
  and current-period use;
- available/in-progress customer minutes and expiry breakage by cohort;
- idempotent replay count and fingerprint conflict count;
- reservation age and expired-reservation rate;
- public minute quote versus committed-minute ratio;
- private compute quote versus successful normalized compute,
  `usage_schedule_unavailable`, and quote-underflow count;
- provider attempts, retry/fallback rate, timeout rate, and tool rounds;
- unknown/estimated pricing events;
- customer-minute debit and private normalized compute versus all-attempt actual
  COGS;
- payment fees and realized gross margin by sellable/legacy cohort;
- Lifetime held/granted/refunded count and projected residual liability;
- webhook delay, replay, failure, and reconciliation repair count.

Alerts always fire on an unknown enabled price, negative/projection mismatch,
Lifetime count above 100, quote underflow, webhook refund failure, or unusual
retry rate. Margin thresholds are cohort-specific:

- new recurring plans and top-ups use a strict 60% floor over a trailing
  28-day settled window once it contains at least 100 transactions and $1,000
  revenue; falling below blocks expansion and new model/schedule rollout;
- new Lifetime follows the approved grant-index liability curve from Section
  5.4; crossing below 60% after grant 20 is expected, while issuing more than
  275 minutes per 30-day period or running more than five margin points below
  the modeled curve alerts immediately;
- legacy cohorts compare against their separately accepted cutover baseline and
  alert on a rights mismatch or provider COGS more than 10% above that baseline;
  they do not use the new-sellable 60% gate.

Cost telemetry insertion is retried asynchronously through a bounded outbox.
A telemetry outage does not turn a successful user action into an error, but it
does stop new catalog/model rollout if cost coverage falls below the launch
threshold.

### 14.4 Performance envelope and backpressure

Phase 0 captures a seven-day baseline for billing-status request rate, billable
actions, webhook bursts, database latency, provider latency, and active grant
lots per user. The initial acceptance envelope, independent of that forecast, is:

- 50 complete reserve/commit pairs per second for 10 minutes across 100
  concurrent actions and at least 50 billing subjects;
- 50 same-subject concurrent reservations with no overspend, deadlock, or p95
  database RPC latency above 200 ms;
- 100 billing-status reads per second with p95 backend latency below 200 ms;
- a burst of 20 verified webhook events per second with no lost or duplicate
  fulfillment;
- 250 concurrent Lifetime hold attempts at the remaining-slot boundary, with
  exactly the available number succeeding.

The expected bottlenecks are per-subject serialization, grant-lot scan/allocation,
and Stripe/provider latency. Staging evidence includes
`EXPLAIN (ANALYZE, BUFFERS)` for each indexed query plus before/after application
p50/p95/p99 latency, lock wait, rows scanned, and database CPU. A rollout phase
does not advance when latency regresses by more than 20% without recorded review.

The cost/Stripe command workers take at most 100 rows per batch, run at four
workers, retry at most eight times with exponential delay capped at one hour,
and then dead-letter. The combined pending/dead-letter operational ceiling is
250,000 rows. At 100,000 pending rows or oldest age above 15 minutes, new model
and fallback rollouts stop. At the ceiling, the current successful action still
finishes, an emergency aggregate cost counter is incremented, and subsequent
new billable actions return the generic customer code
`503 service_temporarily_unavailable` until durable recording recovers. Internal
logs/metrics classify the reason as `cost_telemetry_degraded`. Payment webhooks
and refunds continue and are never blocked by the COGS queue.

### 14.5 Retention and cleanup

- Pseudonymous ledger, grant, purchase, invoice/fulfillment, refund, and
  Lifetime-inventory financial events are retained for seven years after account
  closure. Legal policy can require longer retention but cannot add prompt or
  transcript content to those rows.
- Billing actions are retained for 24 months; `result_reference` is cleared after
  90 days unless an active dispute/reconciliation case requires it.
- Detailed `usage_cost_events` are retained for 25 months, then aggregated by
  provider/model/cohort/month and deleted.
- Completed outbox rows are deleted after 7 days; dead-letter rows after 30 days
  once their aggregate/audit outcome is durable.
- Shadow usage events are deleted after 90 days once their aggregate rollout
  comparison is durable; they are never promoted into the authority ledger.
- Provider operational logs without content are retained 30 days. Prompt,
  transcript, document, and raw model-output retention follows the existing
  product-data policy and is never extended by billing.
- Account deletion unlinks `billing_subjects.user_id`, removes direct PII and
  result references on schedule, and preserves only the pseudonymous financial
  record. Cleanup jobs are bounded, cursor-paginated, observable, and replay-safe.

## 15. Additive rollout

### Phase 0: Evidence and catalog freeze

1. Inventory all active Stripe price IDs, subscription counts, existing
   Lifetime claims, provider models, and provider add-ons.
2. Reconcile three complete months of Stripe fees and provider invoices.
3. Freeze and review the exact Practice-Minute schedule, plan allowances,
   top-ups, 275-minute Lifetime recurrence, customer copy, purchase-history
   snapshots, and all timed/action-specific legacy rights from Section 9.3.
4. Run the Base value and margin launch gates from Sections 5.3–5.5.
5. Inventory every customer-visible billing surface and establish an automated
   contract/copy check that rejects abstract-accounting terminology or private
   cost fields.
6. Record the product, finance, engineering, and security acceptances from
   Section 1.1.
7. Create and verify the new Stripe prices/products in the correct mode, without
   archiving old prices.
8. Freeze a versioned initial model/price catalog from official sources.

Exit: all commercial IDs, cohort counts, price components, and parity metrics
are known; every public surface is inventoried and its minute-only target
contract/copy check is frozen for later compatible deployment; no unknown
model/provider event is priced as zero. Live customer surfaces do not change
until their rollout phase.

### Phase 1: Model safety and cost visibility

1. Add the central model catalog and current rates.
2. Add provider attempt IDs and complete usage/cost fields.
3. Migrate shut-down/deprecated model paths behind workload-specific flags.
4. Add explicit provider routing, deadlines, retry classification, tool caps,
   and bounded tool results.
5. Compare output schemas, latency, safety, and cost in canary traffic.

Exit: no active request uses `gemini-2.0-flash` or a shut-down preview; every
enabled model has complete pricing and bounded execution.

### Phase 2: Additive ledger and Lifetime holds

1. Apply billing-subject, purchase-intent/record, webhook-state, inventory,
   ledger, outbox, constraints, indexes, RLS, triggers, and RPCs.
2. Backfill entitlement compatibility columns, existing Lifetime claims, and
   Stripe/admin source classification plus immutable minute/display snapshots;
   resolve the exception report.
3. Deploy grant/action/ledger reconciliation, grant/Lifetime issuers, expiry,
   reservation sweeper, and refund/telemetry workers.
4. Write candidate grant snapshots to `billing_usage_shadow_events` using
   idempotent replay keys; do not create authority grants.
5. Load-test concurrent reserve/commit/release, webhook recovery, and the
   100-slot hold boundary against Section 14.4.

Exit: ledger invariants and inventory cap hold under concurrency and replay.

### Phase 3: Dual-read and shadow charging

1. Deploy every compatibility reader in the order from Section 6.2, then return
   new Practice-Minute fields while retaining old status fields.
2. Shadow-quote every billable action in public minutes and private compute,
   writing only the separate shadow journal without rejecting the request.
3. Backfill legacy timed and action-specific minute grants, validate the
   Section 9.3 formulas, and inventory formerly uncapped provider paths.
4. Exercise minute-only status, quote, usage history, purchase history,
   support/admin views, and customer communications.
5. Compare shadow minute debits and hidden compute with actual all-attempt COGS
   and old-limit behavior for one complete grant period.
6. Run the customer-contract leak check before any canary receives enforcement.

Exit: no unexplained cost gap, double action, entitlement regression, legacy
coverage failure, or customer/private-field leak remains.

### Phase 4: Controlled enforcement

1. Enable reserve/commit/release for internal accounts.
2. Expand only to clients that render the minute contract and ignore old
   counters: first a small non-Lifetime cohort, then monthly, weekly, quarterly,
   and legacy cohorts.
3. Enable top-up fulfillment and minute/purchase history before enforcing
   Practice-Minute exhaustion.
4. Canary new Lifetime with synthetic/internal ownership: verify the initial and
   subsequent 275-minute 30-day grants, expiry without rollover, exhaustion,
   top-up ordering, perpetual access, refund/cap behavior, and the accepted
   liability alert. Enable public Lifetime holds/checkout only after that canary
   and the Section 1.1 risk acceptance.
5. Keep a server-side cohort kill switch that returns enforcement to shadow mode
   without deleting grants or ledger history.

Exit: error, timeout, support, duplicate-debit, reconciliation, and margin
metrics remain within approved thresholds.

### Phase 5: Public catalog cutover

1. Require the minute-capable minimum client, remove old `limits`/`usage` meter
   fields from customer responses, publish the unified pricing, status, quote,
   checkout, receipt, usage-history, and purchase-history UI, and stop creating
   old-price checkouts.
2. Remove customer-facing Premium locks and transitions.
3. Continue old Stripe webhook support and legacy labels.
4. Verify plan cards, action controls, errors, accessibility text, emails,
   receipts, analytics display labels, and support views use Practice Minutes and
   expose no private accounting fields.
5. Keep historical old counters server-side only for legacy-floor
   reconciliation and dispute/refund retention; no supported customer client
   can read or render them after cutover.

Rollback never deletes ledger events, cancels subscriptions, or rewrites Stripe
history. It disables new-plan checkout and returns Practice-Minute enforcement
to shadow mode while preserving minute history and private cost records for
diagnosis.

## 16. Implementation surface

This is a design map, not authorization to change these files in this document's
commit.

### Backend

- Plan/access: `backend/src/services/billingPlans.ts`,
  `backend/src/services/billingUsage.ts`,
  `backend/src/middleware/billingAccess.ts`
- Stripe/env: `backend/src/services/stripe.ts`, `backend/src/env.ts`,
  `backend/src/routes/billing.ts`, backend `.env.example`
- Billable routes: `backend/src/routes/sessions.ts`,
  `backend/src/routes/transcribe.ts`, `backend/src/routes/coach.ts`,
  `backend/src/routes/coachChat.ts`, `backend/src/routes/aiScenarios.ts`,
  `backend/src/routes/improvements.ts`, `backend/src/routes/pdf.ts`,
  `backend/src/routes/interviewQuestions.ts`,
  `backend/src/routes/sessionLabel.ts`
- Admin: `backend/src/routes/admin.ts`,
  `backend/src/services/aiScenarioGeneration.ts`,
  `backend/src/services/decaCatalogGeneration.ts`
- Providers/cost: `backend/src/services/aiProvider.ts`,
  `backend/src/services/geminiCost.ts`,
  `backend/src/services/openaiCost.ts`,
  `backend/src/services/transcriptionCostDebug.ts`,
  `backend/src/services/usageCostEvents.ts`,
  `backend/src/services/assemblyai.ts`,
  `backend/src/services/assemblyaiStreaming.ts`,
  `backend/src/services/improvementAnalysis.ts`
- New services/jobs: Practice-Minute schedule/catalog and ledger orchestrator,
  model/cost catalog, provider policy, reservation sweeper, and reconciliation
  jobs
- Database: additive migrations under `backend/supabase/migrations/`

### Frontend

- Billing types/catalog/transitions:
  `frontend/src/lib/types/billing.ts`,
  `frontend/src/lib/billing/planCatalog.ts`,
  `frontend/src/lib/billing/planTransitions.ts`,
  `frontend/src/lib/billing/entitlement.ts`
- API/idempotency: `frontend/src/lib/services/api.ts`
- Pricing/signup/auth: `frontend/src/app/pricing/PricingPageClient.tsx`,
  `frontend/src/app/start-signup/page.tsx`, signup/login actions and auth callback
- Checkout confirmation:
  `frontend/src/app/checkout/success/page.tsx`,
  `frontend/src/lib/__tests__/checkoutSuccessSource.test.ts`
- Account/access: `frontend/src/app/app/profile/BillingCard.tsx`,
  `frontend/src/app/app/billing/page.tsx` (redirects to profile),
  `frontend/src/app/app/drills/page.tsx`,
  `frontend/src/app/app/custom-practice/page.tsx`, `frontend/middleware.ts`
- Admin: `frontend/src/app/app/admin/AdminClient.tsx`,
  `frontend/src/lib/types/adminDecaCatalog.ts`

### Documentation and operations

- Update `.env.example` files, README/AGENTS references when the implementation
  changes the live stack contract.
- Replace obsolete verification steps in `docs/stripe-billing-verification.md`.
- Add a runbook for Stripe price creation, legacy reconciliation, ledger
  reconciliation, Lifetime refund recovery, margin review, and rollback.
- This specification commit intentionally does not add the new AGENTS/README
  reference because the assignment permits only this document. The implementation
  commit must add the high-signal reference when the design begins affecting
  live implementation.

## 17. Test and verification strategy

### 17.1 Database and concurrency

- Concurrent reservations cannot overspend one minute grant.
- Minute reserve/commit/release/revoke/expire/make-good mutations are atomic.
- Private compute quote/actual fields never participate in balance eligibility,
  reservation, expiry, or refund.
- Duplicate grant/action/event keys replay without a second mutation.
- Same idempotency key plus a different fingerprint conflicts.
- Commit and release are mutually exclusive terminal transitions.
- Partial commit releases exactly the unused minute allocations.
- Expiry, revoke, refund, and top-up ordering preserve invariants.
- A crashed worker is reclaimed only after lease expiry/reconciliation.
- Exactly 100 concurrent Lifetime holds/grants succeed; the rest fail before
  payment.
- Grant expiry and missed Lifetime-job catch-up create no rollover or duplicate.
- Heartbeat cannot extend reserved minutes, duration, hard deadline, or a
  terminal action.
- Refund-versus-reserve/commit races mark the grant pending, prevent new
  allocations, cancel/reconcile affected work, and settle exactly once.
- A schedule-rate increase creates the idempotent worst-case make-good; an
  old-version reservation commits at its frozen quote, and a later release
  receives the stored conversion.
- Releasing an old-version reservation after its source grant expires records
  both the base remainder and calculated make-good as expired and returns zero
  spendable minutes.
- A partial/full purchase refund applies the same cumulative refund proportion
  to the originally sold minutes and every attributable schedule make-good,
  including a make-good created after an earlier partial refund.
- Action-restricted legacy grants cannot fund a different action type, while
  universal top-ups can.
- A subject with 1,000 distinct top-up purchase lots still allocates by indexed
  FIFO batches and reads aggregate status from the rebuildable projection;
  rebuilding that projection changes no authority grant or refund lineage.
- Refunding one purchase after a large-history projection rebuild revokes only
  that purchase and its attributable make-goods.
- Shadow grant/action replays write only `billing_usage_shadow_events` and cause
  zero changes to authority balances, actions, inventory, or customer status.
- Anonymous/authenticated clients cannot directly read or mutate authority
  tables or call service-role RPCs.

### 17.2 Billing and webhook

- New plan/top-up codes map to the expected mode, price, duration, Practice
  Minutes, expiry, and immutable customer display snapshot.
- Every historical price still maps to its legacy plan.
- Amount/currency/mode/metadata mismatches fail safely.
- Repeated purchase requests create one local intent and one Stripe Checkout
  Session.
- Invoice and PaymentIntent replay does not duplicate Practice Minutes.
- Every initial payment, renewal invoice line, Lifetime purchase, and top-up
  creates exactly one immutable purchase record and linked minute grant.
- Checkout and invoice events in either order create one subscription grant.
- A crash after webhook receipt but before domain commit is resumed, not skipped.
- Refund/reversal revokes only unspent Practice Minutes and records already-used
  value/provider COGS as loss.
- Partial refunds revoke the exact cumulative proportion once; refund retries
  reuse the Stripe idempotency key and expose pending/failed states.
- An invalid/expired Lifetime hold triggers idempotent refund handling.
- At a fully consumed 100-sale cap, a paid invalid/expired-hold attempt creates
  no inventory row or ownership even when its refund dead-letters; the
  cumulative count remains exactly 100 and the manual-refund incident remains
  open.
- A paid top-up still fulfills after access lapses and remains unusable until
  access resumes.
- Active subscribers cannot create a parallel subscription; period-end changes
  preserve the old grant until expiry.
- Already-imported fixed and indefinite admin grants backfill to their specified
  source, anchor, expiry, and allowance.
- Legacy Base, Premium, and existing Lifetime fixtures receive exactly
  500/1,500/750 timed-only Practice Minutes plus all Section 9.3
  action-specific pools without a Stripe price change.
- New Lifetime fixtures receive exactly 275 Practice Minutes initially and every
  anchored 30 days, expire without rollover, retain perpetual access, and never
  exceed the global 100-sale inventory invariant.
- A full Lifetime refund/reversal after multiple grant periods stops issuance,
  reconciles active actions, revokes every unspent Lifetime-period/make-good
  minute, leaves top-ups separate, and cannot be revived by a later
  subscription. A failed outbound refund restores only the still-valid pending
  grants and resumes the original anchor without expired-period backfill.
- Paid access, status, issuance, checkout eligibility, and reconciliation return
  the same result for every inventory state through
  `is_lifetime_ownership_active`.
- Existing subscriptions remain active through deploy and rollback.

### 17.3 Customer action charging

- Schedule fixtures cover every Section 5.3 action and freeze
  `usageScheduleVersion` on quote/reservation/history.
- Timed-practice boundary fixtures cover 0/1/59/60/61 seconds and the maximum
  duration: no started/durable work commits zero, 1–60 seconds commits one
  minute, and 61 seconds commits two.
- Recorded fixtures use server-validated media duration; live fixtures use
  de-duplicated server-observed intervals/checkpoints. Different provider-billed
  duration, reconnect overlap, retry, and fallback never change public minutes.
  A disconnect after delivered captions settles once; a connection with no
  delivered work releases.
- Local PDF extraction fixtures commit zero. Provider OCR fixtures reject zero
  and more than 10 pages, require explicit signed-quote confirmation, and verify
  `max(5, 2 * pages)` at 1, 5, 6, and 10 pages. Fixed-action fixtures verify
  15/15/10/20/15 minutes exactly.
- One action with no retry commits once.
- A transient failed primary plus successful fallback commits only the successful
  private normalized cost, records both actual COGS attempts, and commits the
  one disclosed customer-minute amount.
- A provider retry, schema repair, or process replay cannot create a second debit.
- A live session and finalization share one action and one rounded duration debit.
- Insufficient balance makes no external provider call.
- A committed replay returns the existing resource/result.
- Timeout, cancellation, and deterministic provider errors release minutes;
  provider attempts remain private COGS telemetry.
- A public quote never changes after provider selection, retry, fallback, model
  rate change, or process replay.
- Quote underflow caps the customer debit at the disclosed minutes, records
  product loss, and disables the stale schedule/catalog version before new
  provider work.

### 17.4 Models, tools, and cost

- No production source contains an active `gemini-2.0-flash` call.
- Disabled/stale admin models cannot be selected; historical rows still render.
- Explicit OpenAI selection never calls Gemini and vice versa.
- Automatic routing performs at most one classified fallback.
- Tool loops stop at three rounds/six calls and respect the overall deadline.
- Per-tool and aggregate tool results are bounded before returning to the model.
- Gemini thinking/modality tokens and AssemblyAI add-ons are priced.
- Every enabled model has a non-zero, versioned rate; unknown model startup fails.
- Every enabled new-sellable public minute-schedule entry has a bounded hidden
  compute quote no greater than its disclosed minutes before activation.
- A grandfathered zero-minute `legacy_included` fixture has a bounded positive
  private subsidy ceiling, is idempotently recorded as zero customer minutes,
  is measured in legacy-cohort COGS, and is rejected for a new-plan customer.
- Coach fixtures prove the 80,000-input/1,500-output successful canonical bound
  rounds to at most 14 internal units beneath the 15-minute quote.
- Cost totals reconcile against fixed fixtures and provider invoice samples.
- Failed/retried/fallback attempts appear in all-attempt COGS and realized margin
  even though they never add customer minutes.

### 17.5 Security and abuse evidence

- Missing authentication, forged user/resource IDs, cross-user action IDs, and
  cross-user result references return non-revealing denial and make no mutation.
- Endpoint and concurrent-action rate limits reject excess work before provider
  calls and do not consume Practice Minutes.
- Invalid model output, prompt injection, and tool-injection fixtures cannot
  select a provider, call an unauthorized tool, weaken a tool schema, or mutate
  billing.
- Tool denials, prompt-template/safety-policy versions, model catalog, and output
  validation outcomes are logged without prompt/transcript content.
- Unknown or oversized metadata keys are rejected; logs and errors contain no
  provider, database, Stripe, prompt, or cross-user secrets.
- Admin adjustment operation/daily bounds and audit reasons are enforced under
  concurrency.
- Timeout and cancellation tests prove sockets/provider requests are aborted and
  reservations are released/reconciled.
- Retention jobs anonymize/delete the intended fields in bounded batches while
  preserving pseudonymous financial events.
- Performance tests meet Section 14.4, and outbox pressure enters degraded mode
  at the documented thresholds without blocking payment/refund processing.

### 17.6 Frontend and end-to-end

- All sellable plans show identical features and the exact prices, Practice
  Minutes, periods, and expiry rules in Section 12.1.
- No Premium badge, lock, or upgrade path remains on customer features.
- Exhaustion prompts top-up rather than feature-tier upgrade.
- The browser reuses an idempotency key on retry.
- Fixed, timed, and PDF controls display exact/maximum minute quotes before work;
  completion displays actual committed minutes.
- Status, usage history, purchase history, refund state, checkout, confirmation,
  receipt, email, support, analytics display labels, accessible names, and empty/
  error states use correct singular/plural Practice-Minute copy.
- Customer usage-unit/API tests reject fields or copy containing “compute
  credit,” “usage credit,” a numeric usage amount followed by “credits,” or
  private provider/token/model cost data. The allowlist permits ordinary payment
  terminology such as “credit card” but never an abstract usage unit.
- Checkout bridge fixtures prove both signup-token and authenticated flows return
  only their immutable minute purchase projection.
- Status fixtures cover one subscription, subscription plus Lifetime overlap
  with both access sources and separate grants, top-up use, legacy action pools,
  ten-item expiry truncation, and no raw entitlement/grant/inventory IDs. Usage
  history includes positive minutes, basis text, and schedule version.
- Purchase history covers initial, renewal, Lifetime, top-up, partial-refund,
  full-refund, and dispute records with money, period, minute, and receipt fields.
- Supported-client fixtures prove old feature counters are never rendered or
  returned after enforcement; degraded-cost responses use only
  `service_temporarily_unavailable`.
- Lifetime catalog fixtures subtract live holds and every ever-fulfilled row,
  including refunded rows, from purchasable slots; refunds never reopen a sale
  slot.
- Purchase history preserves original minute quantity and expiry when the
  catalog changes, and refunds show cumulative revoked minutes.
- Legacy accounts show correct labels, all-feature access, and exact
  timed/action-specific minute grants.
- Lifetime surfaces consistently show 275 Practice Minutes every 30 days.
- Weekly/monthly/quarterly/Lifetime checkout, renewal, cancellation, top-up,
  refund, and portal flows work in Stripe test mode.

### 17.7 Completion gates

Before production cutover:

- backend tests, build, lint/type checks, frontend lint/build, migration tests,
  and targeted concurrency tests pass;
- no open security, authorization, idempotency, unknown-cost, or oversell issue
  remains;
- all externally controlled loops, payloads, queries, and provider calls are
  bounded;
- the public contract/copy leak test passes with Practice Minutes as the only
  customer usage unit;
- the three-month Base parity replay and cohort margin report pass;
- legacy cohort liability is measured without reducing any timed,
  action-specific, or formerly uncapped right from Section 9.3;
- product/finance accept the proposed new-plan/action constants and the
  275-minute Lifetime curve—below 60% after grant 20 and unbounded thereafter—in
  writing before its checkout is public;
- the security/AI abuse matrix and performance envelope have attached evidence;
- rollback and reconciliation are exercised in a production-like environment;
- the engineering pushback/review checklist is completed with recorded evidence.

## 18. Rejected alternatives

### Expose weighted compute credits with a minute explanation

Rejected because customers would still need to interpret an abstract,
provider-dependent unit on pricing, meters, top-ups, checkout, and history.
Practice Minutes are the only public unit; weighted compute remains private.

### Make untimed AI actions free because they have no duration

Rejected because those actions incur material provider cost and would weaken the
60–70% margin control. A fixed, published minute-equivalent shown before the
action is understandable and preserves one consistent meter.

### Keep Base/Premium names but unlock the same features

Rejected because it preserves misleading tier semantics and duplicated
authorization branches while pretending the product is unified.

### Store only a mutable balance

Rejected because it cannot explain grants, reservations, retries, refunds, or
admin adjustments and is difficult to reconcile after partial failure.

### Debit after the provider call without reservation

Rejected because concurrent requests can overspend and an exhausted user can
create unpaid provider cost.

### Charge every provider attempt

Rejected because product retries/fallbacks are implementation choices, violate
the one-action contract, and create unpredictable customer bills.

### Treat unknown models as zero cost

Rejected because it hides margin loss and can grant effectively unlimited
compute.

### Preserve the current intentional failed fallback

Rejected because it adds latency and cost, obscures the selected provider, and
turns deterministic misconfiguration into normal control flow.

### Claim Lifetime inventory only after payment

Rejected because concurrent checkouts can produce a paid customer with no
available slot.

### Automatically move legacy Stripe subscriptions

Rejected because it risks surprise repricing, proration errors, webhook races,
and entitlement loss. Legacy compatibility is safer and reversible.

## 19. External sources verified for this design

- Google Gemini lifecycle and recommended replacements:
  https://ai.google.dev/gemini-api/docs/deprecations
- Google Gemini standard token pricing:
  https://ai.google.dev/gemini-api/docs/pricing
- OpenAI GPT-5.4 mini/nano availability and pricing:
  https://openai.com/index/introducing-gpt-5-4-mini-and-nano/
- AssemblyAI model and add-on pricing:
  https://www.assemblyai.com/pricing
- Stripe U.S. standard card fee baseline:
  https://stripe.com/us/pricing

Provider lifecycle and price entries are dated inputs, not timeless constants.
Implementation must re-verify them against the contracted account and current
provider documentation before production activation.
