import test from "node:test";
import assert from "node:assert/strict";
import {
  BILLING_PLAN_CATALOG,
  PLAN_DISPLAY_NAMES,
  PRICING_PLAN_CARDS,
  getBillingPlanSummary,
} from "../billing/planCatalog.js";

test("pricing plan cards share the same catalog-backed plan count", () => {
  assert.equal(PRICING_PLAN_CARDS.length, BILLING_PLAN_CATALOG.length);
});

test("base, premium, and lifetime plans expose stable display names", () => {
  assert.equal(PLAN_DISPLAY_NAMES.base_monthly, "Base (Monthly)");
  assert.equal(PLAN_DISPLAY_NAMES.premium_annual, "Premium (Annual)");
  assert.equal(PLAN_DISPLAY_NAMES.lifetime, "Lifetime");
});

test("shared billing summaries stay aligned with plan limits", () => {
  assert.match(getBillingPlanSummary("base_monthly"), /500 minutes/);
  assert.match(getBillingPlanSummary("premium_annual"), /1,500 minutes/);
  assert.match(getBillingPlanSummary("lifetime"), /750 minutes/);
});
