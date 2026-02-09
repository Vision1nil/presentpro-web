# Stripe Billing Implementation - Verification Checklist

## Implementation Status: ✅ Complete

### Features Implemented

1. **Environment Configuration**
   - [x] Stripe env vars added to `backend/src/env.ts`
   - [x] Validation for required billing env vars when Stripe is enabled
   - [x] `.env.example` updated

2. **Database Schema**
   - [x] `billing_entitlements` table with RLS
   - [x] `billing_usage_monthly` table with RLS
   - [x] `billing_lifetime_claims` table
   - [x] `billing_webhook_events` table for idempotency

3. **Plan Definitions**
   - [x] Base plan: 500 min, 75 sessions, 10 chat messages
   - [x] Premium plan: 1500 min, 225 sessions, 30 chat messages
   - [x] Lifetime plan: 750 min, 113 sessions, 15 chat messages

4. **Backend API**
   - [x] `POST /v1/billing/checkout` - Create checkout session
   - [x] `POST /v1/billing/portal` - Create billing portal session
   - [x] `POST /v1/billing/webhook` - Handle Stripe webhooks
   - [x] `GET /v1/billing/status` - Get billing status + usage
   - [x] Idempotency protection on webhooks
   - [x] Lifetime claim cap enforcement (100 max)

5. **Authorization**
   - [x] `requireActivePaidAccess` middleware
   - [x] `requirePremiumAccess` middleware
   - [x] Premium enforcement on `generalPresentation` mode

6. **Frontend**
   - [x] Billing API client methods
   - [x] TypeScript types for billing
   - [x] Public `/pricing` page with monthly/annual toggle
   - [x] In-app `/app/billing` page with usage bars
   - [x] Profile billing card

7. **Paywall & Gating**
   - [x] Middleware paywall redirect for non-paying users
   - [x] Locked UI state for "Custom Topics" (non-premium)
   - [x] Locked UI state for "AI Scenarios" (non-premium)

## Test Results

```
Backend: 21 test suites, all passing
Frontend: No ESLint errors, build successful
```

## Manual Verification Checklist

Before going live, verify:

- [ ] Logged-out user can open `/pricing`
- [ ] Checkout with promo code works (`allow_promotion_codes` in Stripe)
- [ ] Webhook updates entitlement and app access opens
- [ ] Replaying same webhook event doesn't duplicate writes
- [ ] Lifetime claim cap enforced at fulfillment
- [ ] Non-premium users see locked "Other" and "AI Scenarios"
- [ ] Premium users can access both
- [ ] User without subscription is redirected to `/app/billing`
- [ ] User can access `/app/billing` and `/app/profile` without subscription

## Stripe Dashboard Setup

1. Create products/prices in Stripe:
   - Base Monthly: $15 recurring monthly
   - Base Annual: $120 recurring yearly
   - Premium Monthly: $30 recurring monthly
   - Premium Annual: $250 recurring yearly
   - Lifetime: $150 one-time

2. Copy price IDs to backend env vars

3. Configure webhook endpoint:
   - URL: `https://<backend-domain>/v1/billing/webhook`
   - Events: checkout.session.completed, customer.subscription.updated, 
             customer.subscription.deleted, invoice.paid, invoice.payment_failed

4. Configure Billing Portal for subscription management

5. Create 100% off promo codes for testing
