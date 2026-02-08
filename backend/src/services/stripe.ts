import Stripe from 'stripe';
import { env } from '../env.js';

const e = env();

export const stripe = e.STRIPE_SECRET_KEY 
  ? new Stripe(e.STRIPE_SECRET_KEY, { apiVersion: '2026-01-28.clover' })
  : null;

export function isStripeEnabled(): boolean {
  return !!stripe;
}

// Map plan codes to Stripe price IDs
export function getPriceIdForPlan(planCode: string): string | null {
  const e = env();
  const map: Record<string, string | undefined> = {
    base_monthly: e.STRIPE_PRICE_BASE_MONTHLY,
    base_annual: e.STRIPE_PRICE_BASE_ANNUAL,
    premium_monthly: e.STRIPE_PRICE_PREMIUM_MONTHLY,
    premium_annual: e.STRIPE_PRICE_PREMIUM_ANNUAL,
    lifetime: e.STRIPE_PRICE_LIFETIME,
  };
  return map[planCode] || null;
}

// Determine if plan is one-time payment (lifetime) or subscription
export function isOneTimePlan(planCode: string): boolean {
  return planCode === 'lifetime';
}
