# Live Stripe Rollout Plan (New Products/Prices)

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Safely roll out new Stripe live products/prices and connect them to existing backend billing logic without breaking active customers.

**Architecture:** Keep backend plan-code mapping env-driven; create new live price IDs in Stripe, update production env vars, deploy backend, verify webhook + entitlement propagation, then switch frontend pricing copy to match. Use staged cutover and post-deploy smoke checks.

**Tech Stack:** Stripe Dashboard/Webhooks, backend env config, Supabase billing tables, frontend pricing UI.

---

## Scope

- This plan is operational (Stripe + env + deploy), not code-heavy.
- Product team will create **new live** Stripe products/prices rather than mutating old ones.

---

### Task 1: Prepare Final Commercial Catalog

**Owner:** Product/Engineering

**Step 1: Finalize live catalog definitions**

Create final records for:
- Base Monthly (`$15`)
- Base Annual (`$150`)
- Premium Monthly (`$30`)
- Premium Annual (`$250`)
- Lifetime one-time (`$150` or approved amount)

**Step 2: Confirm plan-code metadata mapping**

Every price must map cleanly to one canonical plan code:
- `base_monthly`
- `base_annual`
- `premium_monthly`
- `premium_annual`
- `lifetime`

---

### Task 2: Create New Live Products/Prices in Stripe

**Step 1: Create products and prices in Stripe live mode**

Use descriptive naming, archive old prices only after successful cutover.

**Step 2: Capture and store new live price IDs securely**

Track in internal release checklist.

---

### Task 3: Update Production Environment Variables

**Files/Systems:**
- Production backend env/secrets manager

**Step 1: Set Stripe env vars**

- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `STRIPE_PRICE_BASE_MONTHLY`
- `STRIPE_PRICE_BASE_ANNUAL`
- `STRIPE_PRICE_PREMIUM_MONTHLY`
- `STRIPE_PRICE_PREMIUM_ANNUAL`
- `STRIPE_PRICE_LIFETIME`
- `STRIPE_LIFETIME_MAX_PURCHASES`

**Step 2: Verify required env validation passes at startup**

Backend should not boot with partial Stripe config.

---

### Task 4: Webhook Endpoint Integrity Check

**Step 1: Verify Stripe webhook endpoint points to prod backend**

Ensure event types include at minimum:
- `checkout.session.completed`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.paid`
- `invoice.payment_failed`

**Step 2: Confirm signature secret matches deployed backend env**

---

### Task 5: Deploy Backend (No Frontend Switch Yet)

**Step 1: Deploy backend with new env vars**

Do not announce catalog changes yet.

**Step 2: Run canary checkout in live with internal account**

Validate:
- checkout creates
- webhook processes
- `billing_entitlements` updates correctly
- `/v1/billing/status` returns expected plan/limits

---

### Task 6: Frontend Pricing Publish

**Step 1: Deploy frontend pricing copy matching new live prices**

No stale amounts in UI.

**Step 2: Validate checkout links open expected live Stripe prices**

---

### Task 7: Existing Subscriber Strategy

Pick one path before launch:

1. **Grandfather existing subscribers** (recommended for simplicity)
- keep old subscriptions on legacy prices
- new signups use new prices

2. **Migrate existing subscribers**
- scripted Stripe subscription item migration in batches
- monitor webhook updates and entitlement consistency

If migrating, do small batches with rollback plan.

---

### Task 8: Post-Launch Monitoring

**Step 1: Monitor first 24h**

- webhook failures
- checkout drop-offs
- entitlement mismatches
- support tickets for wrong plan access

**Step 2: Keep old prices active but hidden for 48-72h**

Archive only after confirming no accidental references remain.

---

## Rollback Plan

If failures occur:
1. Revert backend env vars to prior known-good Stripe price IDs.
2. Disable purchase CTA in frontend temporarily if entitlement writes are unstable.
3. Replay failed webhook events from Stripe dashboard after fix.

---

## Execution Checklist (Quick)

- [ ] New live prices created
- [ ] Prod env vars updated
- [ ] Backend deployed
- [ ] Webhooks verified
- [ ] Internal live purchase test passed
- [ ] Frontend pricing deployed
- [ ] Existing subscriber strategy executed
- [ ] Monitoring green for 24h
