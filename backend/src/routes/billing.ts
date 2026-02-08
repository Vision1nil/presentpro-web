import { Router } from 'express';
import { z } from 'zod';
import type { Stripe } from 'stripe';
import { authMiddleware } from '../middleware/auth.js';
import type { AuthenticatedRequest } from '../types/api.js';
import { stripe, isStripeEnabled, getPriceIdForPlan, isOneTimePlan } from '../services/stripe.js';
import { getSupabaseAdminClient } from '../supabase.js';
import { env } from '../env.js';
import { coachLimiter } from '../middleware/rateLimit.js';
import { getBillingStatus } from '../services/billingUsage.js';

// Stripe Subscription with current_period fields (missing from types but present in API)
interface StripeSubscriptionWithPeriod extends Stripe.Subscription {
  current_period_start: number;
  current_period_end: number;
}

export const billingRouter = Router();

const CheckoutSchema = z.object({
  planCode: z.enum(['base_monthly', 'base_annual', 'premium_monthly', 'premium_annual', 'lifetime']),
});

// POST /v1/billing/checkout - Create checkout session
billingRouter.post('/checkout', authMiddleware, coachLimiter, async (req, res, next) => {
  try {
    if (!isStripeEnabled()) {
      res.status(503).json({ error: 'Billing is not configured' });
      return;
    }

    const parsed = CheckoutSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid plan code' });
      return;
    }

    const userId = (req as AuthenticatedRequest).user.id;
    const { planCode } = parsed.data;

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Database unavailable' });
      return;
    }

    // Get or create Stripe customer
    const { data: entitlement } = await supabase
      .from('billing_entitlements')
      .select('stripe_customer_id')
      .eq('user_id', userId)
      .maybeSingle();

    let customerId = entitlement?.stripe_customer_id;

    if (!customerId) {
      // Get user email for customer creation
      const { data: profile } = await supabase
        .from('profiles')
        .select('email')
        .eq('id', userId)
        .single();

      const customer = await stripe!.customers.create({
        email: profile?.email,
        metadata: { userId },
      });
      customerId = customer.id;
    }

    const priceId = getPriceIdForPlan(planCode);
    if (!priceId) {
      res.status(400).json({ error: 'Invalid plan configuration' });
      return;
    }

    // Check lifetime claim cap for advisory UX
    if (planCode === 'lifetime') {
      const { count } = await supabase
        .from('billing_lifetime_claims')
        .select('*', { count: 'exact', head: true });
      
      const maxClaims = env().STRIPE_LIFETIME_MAX_PURCHASES;
      if (count && count >= maxClaims) {
        res.status(409).json({ error: 'Lifetime plan is no longer available' });
        return;
      }
    }

    const mode = isOneTimePlan(planCode) ? 'payment' : 'subscription';
    const successUrl = `${env().APP_BASE_URL}/app/billing?checkout=success`;
    const cancelUrl = `${env().APP_BASE_URL}/pricing?checkout=cancel`;

    const session = await stripe!.checkout.sessions.create({
      customer: customerId,
      line_items: [{ price: priceId, quantity: 1 }],
      mode: mode as Stripe.Checkout.SessionCreateParams.Mode,
      success_url: successUrl,
      cancel_url: cancelUrl,
      allow_promotion_codes: true,
      metadata: { userId, planCode },
    });

    res.json({ url: session.url });
  } catch (error) {
    console.error('[Billing] Checkout error:', error);
    next(error);
  }
});

// POST /v1/billing/portal - Create billing portal session
billingRouter.post('/portal', authMiddleware, coachLimiter, async (req, res, next) => {
  try {
    if (!isStripeEnabled()) {
      res.status(503).json({ error: 'Billing is not configured' });
      return;
    }

    const userId = (req as AuthenticatedRequest).user.id;

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Database unavailable' });
      return;
    }

    const { data: entitlement } = await supabase
      .from('billing_entitlements')
      .select('stripe_customer_id')
      .eq('user_id', userId)
      .single();

    if (!entitlement?.stripe_customer_id) {
      res.status(404).json({ error: 'No billing account found' });
      return;
    }

    const returnUrl = `${env().APP_BASE_URL}/app/billing`;

    const session = await stripe!.billingPortal.sessions.create({
      customer: entitlement.stripe_customer_id,
      return_url: returnUrl,
    });

    res.json({ url: session.url });
  } catch (error) {
    console.error('[Billing] Portal error:', error);
    next(error);
  }
});

// GET /v1/billing/status - Get current billing status
billingRouter.get('/status', authMiddleware, async (req, res, next) => {
  try {
    const userId = (req as AuthenticatedRequest).user.id;
    const status = await getBillingStatus(userId);
    res.json(status);
  } catch (error) {
    console.error('[Billing] Status error:', error);
    next(error);
  }
});

// POST /v1/billing/webhook - Handle Stripe webhooks
billingRouter.post('/webhook', async (req, res, next) => {
  try {
    if (!isStripeEnabled()) {
      res.status(503).json({ error: 'Billing is not configured' });
      return;
    }

    const signature = req.headers['stripe-signature'];
    if (!signature || typeof signature !== 'string') {
      res.status(400).json({ error: 'Missing signature' });
      return;
    }

    let event: Stripe.Event;
    try {
      event = stripe!.webhooks.constructEvent(
        req.body,
        signature,
        env().STRIPE_WEBHOOK_SECRET!
      );
    } catch (err) {
      console.error('[Billing] Webhook signature verification failed:', err);
      res.status(400).json({ error: 'Invalid signature' });
      return;
    }

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Database unavailable' });
      return;
    }

    // Idempotency check
    const { data: existingEvent } = await supabase
      .from('billing_webhook_events')
      .select('stripe_event_id')
      .eq('stripe_event_id', event.id)
      .single();

    if (existingEvent) {
      res.json({ received: true, processed: false, reason: 'already_processed' });
      return;
    }

    // Record event processing
    await supabase
      .from('billing_webhook_events')
      .insert({ stripe_event_id: event.id, event_type: event.type });

    // Handle events
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        await handleCheckoutCompleted(session, supabase);
        break;
      }
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const subscription = event.data.object as StripeSubscriptionWithPeriod;
        await handleSubscriptionUpdate(subscription, supabase);
        break;
      }
      case 'invoice.paid':
      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        await handleInvoiceUpdate(invoice, supabase);
        break;
      }
    }

    res.json({ received: true, processed: true });
  } catch (error) {
    console.error('[Billing] Webhook error:', error);
    next(error);
  }
});

async function handleCheckoutCompleted(
  session: Stripe.Checkout.Session,
  supabase: ReturnType<typeof getSupabaseAdminClient>
) {
  if (!supabase) return;
  
  const userId = session.metadata?.userId;
  const planCode = session.metadata?.planCode;
  
  if (!userId || !planCode) return;

  // For lifetime: enforce max claims atomically
  if (planCode === 'lifetime') {
    const maxClaims = env().STRIPE_LIFETIME_MAX_PURCHASES;
    
    // Step 1: Try to insert the claim first (will fail if user already has one due to unique constraint)
    const { error: insertError } = await supabase
      .from('billing_lifetime_claims')
      .insert({ 
        user_id: userId, 
        stripe_checkout_session_id: session.id 
      });
    
    if (insertError) {
      console.warn(`[Billing] Lifetime claim insert failed for user ${userId}:`, insertError.message);
      return;
    }
    
    // Step 2: Verify total count hasn't exceeded max
    const { count } = await supabase
      .from('billing_lifetime_claims')
      .select('*', { count: 'exact', head: true });
    
    if (count && count > maxClaims) {
      // Step 3: Max exceeded, delete the claim we just made and reject
      await supabase
        .from('billing_lifetime_claims')
        .delete()
        .eq('user_id', userId);
      
      console.warn(`[Billing] Lifetime claim rejected: max reached for user ${userId}`);
      return;
    }

    // Upsert entitlement for lifetime
    await supabase
      .from('billing_entitlements')
      .upsert({
        user_id: userId,
        stripe_customer_id: session.customer as string,
        plan_code: planCode,
        access_level: 'lifetime',
        billing_status: 'active',
        interval: 'lifetime',
        lifetime_granted_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
  } else {
    // Subscription plan - will be handled by subscription webhook
    // But we set initial entitlement
    await supabase
      .from('billing_entitlements')
      .upsert({
        user_id: userId,
        stripe_customer_id: session.customer as string,
        stripe_subscription_id: session.subscription as string,
        plan_code: planCode,
        access_level: planCode.startsWith('premium') ? 'premium' : 'base',
        billing_status: 'active',
        interval: planCode.includes('annual') ? 'year' : 'month',
        updated_at: new Date().toISOString(),
      });
  }
}

async function handleSubscriptionUpdate(
  subscription: StripeSubscriptionWithPeriod,
  supabase: ReturnType<typeof getSupabaseAdminClient>
) {
  if (!supabase) return;
  
  const customerId = subscription.customer as string;
  
  // Find user by customer ID
  const { data: entitlement } = await supabase
    .from('billing_entitlements')
    .select('user_id')
    .eq('stripe_customer_id', customerId)
    .single();

  if (!entitlement) return;

  const status = subscription.status;
  const planCode = getPlanCodeFromPrice(subscription.items.data[0]?.price.id);
  
  await supabase
    .from('billing_entitlements')
    .update({
      stripe_subscription_id: subscription.id,
      billing_status: status,
      current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
      current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
      cancel_at_period_end: subscription.cancel_at_period_end,
      plan_code: planCode || 'none',
      access_level: planCode?.startsWith('premium') ? 'premium' : planCode?.startsWith('base') ? 'base' : 'none',
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', entitlement.user_id);
}

async function handleInvoiceUpdate(
  invoice: Stripe.Invoice,
  supabase: ReturnType<typeof getSupabaseAdminClient>
) {
  if (!supabase) return;
  
  // Update billing status based on payment outcome
  const subscriptionId = (invoice as any).subscription;
  if (subscriptionId) {
    const status = invoice.status === 'paid' ? 'active' : 'past_due';
    
    await supabase
      .from('billing_entitlements')
      .update({ billing_status: status, updated_at: new Date().toISOString() })
      .eq('stripe_subscription_id', subscriptionId as string);
  }
}

function getPlanCodeFromPrice(priceId: string | undefined): string | null {
  if (!priceId) return null;
  const e = env();
  const map: Record<string, string> = {
    [e.STRIPE_PRICE_BASE_MONTHLY || '']: 'base_monthly',
    [e.STRIPE_PRICE_BASE_ANNUAL || '']: 'base_annual',
    [e.STRIPE_PRICE_PREMIUM_MONTHLY || '']: 'premium_monthly',
    [e.STRIPE_PRICE_PREMIUM_ANNUAL || '']: 'premium_annual',
    [e.STRIPE_PRICE_LIFETIME || '']: 'lifetime',
  };
  return map[priceId] || null;
}
