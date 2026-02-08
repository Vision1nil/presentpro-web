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
import { getPlanByCode } from '../services/billingPlans.js';

type StripeSubscriptionWithOptionalPeriod = Stripe.Subscription & {
  current_period_start?: number;
  current_period_end?: number;
};

function toIsoFromUnix(unixTimestamp: unknown): string | null {
  if (typeof unixTimestamp !== 'number' || !Number.isFinite(unixTimestamp)) {
    return null;
  }
  return new Date(unixTimestamp * 1000).toISOString();
}

const CheckoutPlanEnum = z.enum([
  'base_monthly',
  'base_annual',
  'premium_monthly',
  'premium_annual',
  'lifetime',
]);

type CheckoutPlanCode = z.infer<typeof CheckoutPlanEnum>;

const CheckoutSchema = z.object({
  planCode: CheckoutPlanEnum,
});

const CheckoutIntentParamsSchema = z.object({
  sessionId: z.string().min(1).max(255),
});

const CompleteSignupSchema = z.object({
  sessionId: z.string().min(1).max(255),
  email: z.string().trim().email().max(320),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  password: z.string().min(8).max(200),
});

function validatePassword(password: string): string | null {
  if (!/[A-Z]/.test(password)) return 'Password must contain at least one uppercase letter';
  if (!/[a-z]/.test(password)) return 'Password must contain at least one lowercase letter';
  if (!/[0-9]/.test(password)) return 'Password must contain at least one number';
  return null;
}

function isUniqueConstraintError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = 'code' in error ? String((error as { code?: string }).code ?? '') : '';
  const message = 'message' in error ? String((error as { message?: string }).message ?? '') : '';
  return code === '23505' || message.toLowerCase().includes('duplicate key');
}

function isExistingAccountError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const message = 'message' in error ? String((error as { message?: string }).message ?? '') : '';
  const code = 'code' in error ? String((error as { code?: string }).code ?? '') : '';
  const normalizedMessage = message.toLowerCase();
  return (
    code === 'email_exists' ||
    normalizedMessage.includes('already') ||
    normalizedMessage.includes('registered') ||
    normalizedMessage.includes('exists')
  );
}

function toCheckoutPlanCode(value: string | undefined | null): CheckoutPlanCode | null {
  if (!value) return null;
  const parsed = CheckoutPlanEnum.safeParse(value);
  return parsed.success ? parsed.data : null;
}

async function hasLifetimeCapacity(supabase: NonNullable<ReturnType<typeof getSupabaseAdminClient>>): Promise<boolean> {
  const maxClaims = env().STRIPE_LIFETIME_MAX_PURCHASES;

  const [{ count: directClaims }, { count: checkoutClaims }] = await Promise.all([
    supabase.from('billing_lifetime_claims').select('*', { count: 'exact', head: true }),
    supabase.from('billing_lifetime_checkout_claims').select('*', { count: 'exact', head: true }),
  ]);

  return ((directClaims ?? 0) + (checkoutClaims ?? 0)) < maxClaims;
}

export const billingRouter = Router();

// POST /v1/billing/checkout - Create checkout session for authenticated users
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

    const { data: entitlement } = await supabase
      .from('billing_entitlements')
      .select('stripe_customer_id')
      .eq('user_id', userId)
      .maybeSingle();

    let customerId = entitlement?.stripe_customer_id;

    if (!customerId) {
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

    if (planCode === 'lifetime' && !(await hasLifetimeCapacity(supabase))) {
      res.status(409).json({ error: 'Lifetime plan is no longer available' });
      return;
    }

    const mode = isOneTimePlan(planCode) ? 'payment' : 'subscription';
    const successUrl = `${env().APP_BASE_URL}/app`;
    const cancelUrl = `${env().APP_BASE_URL}/pricing?checkout=cancel`;

    const session = await stripe!.checkout.sessions.create({
      customer: customerId,
      line_items: [{ price: priceId, quantity: 1 }],
      mode: mode as Stripe.Checkout.SessionCreateParams.Mode,
      payment_method_types: ['card'],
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

// POST /v1/billing/checkout/public - Create checkout session for unauthenticated visitors
billingRouter.post('/checkout/public', coachLimiter, async (req, res, next) => {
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

    const { planCode } = parsed.data;
    const priceId = getPriceIdForPlan(planCode);
    if (!priceId) {
      res.status(400).json({ error: 'Invalid plan configuration' });
      return;
    }

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Database unavailable' });
      return;
    }

    if (planCode === 'lifetime' && !(await hasLifetimeCapacity(supabase))) {
      res.status(409).json({ error: 'Lifetime plan is no longer available' });
      return;
    }

    const mode = isOneTimePlan(planCode) ? 'payment' : 'subscription';
    const successUrl = `${env().APP_BASE_URL}/complete-account?session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${env().APP_BASE_URL}/pricing?checkout=cancel`;

    const params: Stripe.Checkout.SessionCreateParams = {
      line_items: [{ price: priceId, quantity: 1 }],
      mode: mode as Stripe.Checkout.SessionCreateParams.Mode,
      payment_method_types: ['card'],
      success_url: successUrl,
      cancel_url: cancelUrl,
      allow_promotion_codes: true,
      metadata: {
        planCode,
        signupFlow: 'checkout_first',
      },
    };

    if (mode === 'payment') {
      params.customer_creation = 'always';
    }

    const session = await stripe!.checkout.sessions.create(params);
    res.json({ url: session.url });
  } catch (error) {
    console.error('[Billing] Public checkout error:', error);
    next(error);
  }
});

// GET /v1/billing/checkout-intent/:sessionId - Read paid checkout intent for account completion
billingRouter.get('/checkout-intent/:sessionId', async (req, res, next) => {
  try {
    const parsed = CheckoutIntentParamsSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Database unavailable' });
      return;
    }

    const { sessionId } = parsed.data;
    const { data: intent, error: intentError } = await supabase
      .from('billing_signup_intents')
      .select('stripe_checkout_session_id, email, plan_code, status, paid_at, consumed_at')
      .eq('stripe_checkout_session_id', sessionId)
      .maybeSingle();

    if (intentError) {
      throw intentError;
    }

    if (!intent || intent.status !== 'paid' || intent.consumed_at) {
      res.status(404).json({ error: 'Checkout session not available for account setup' });
      return;
    }

    res.json({
      email: intent.email,
      planCode: intent.plan_code,
      paidAt: intent.paid_at,
    });
  } catch (error) {
    console.error('[Billing] Checkout intent error:', error);
    next(error);
  }
});

// POST /v1/billing/complete-signup - Create account from paid checkout
billingRouter.post('/complete-signup', async (req, res, next) => {
  try {
    if (!isStripeEnabled()) {
      res.status(503).json({ error: 'Billing is not configured' });
      return;
    }

    const parsed = CompleteSignupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    const passwordError = validatePassword(parsed.data.password);
    if (passwordError) {
      res.status(400).json({ error: passwordError });
      return;
    }

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Database unavailable' });
      return;
    }

    const { sessionId, email, firstName, lastName, dateOfBirth, password } = parsed.data;
    const normalizedEmail = email.trim().toLowerCase();
    const { data: intent, error: intentError } = await supabase
      .from('billing_signup_intents')
      .select('*')
      .eq('stripe_checkout_session_id', sessionId)
      .maybeSingle();

    if (intentError) {
      throw intentError;
    }

    if (!intent || intent.status !== 'paid' || intent.consumed_at) {
      res.status(409).json({ error: 'Checkout session is not eligible for account setup' });
      return;
    }

    const planCode = toCheckoutPlanCode(intent.plan_code);
    if (!planCode) {
      res.status(400).json({ error: 'Invalid checkout session data' });
      return;
    }

    const { data: createdUserData, error: createUserError } = await supabase.auth.admin.createUser({
      email: normalizedEmail,
      password,
      email_confirm: true,
      user_metadata: {
        first_name: firstName,
        last_name: lastName,
        date_of_birth: dateOfBirth,
      },
    });

    if (createUserError || !createdUserData.user) {
      if (isExistingAccountError(createUserError)) {
        res.status(409).json({ error: 'An account already exists for this email' });
        return;
      }
      throw createUserError ?? new Error('Failed to create user');
    }

    const userId = createdUserData.user.id;
    const nowIso = new Date().toISOString();

    try {
      const plan = getPlanByCode(planCode);
      const { error: profileUpsertError } = await supabase
        .from('profiles')
        .upsert(
          {
            id: userId,
            email: normalizedEmail,
            first_name: firstName,
            last_name: lastName,
            date_of_birth: dateOfBirth,
            updated_at: nowIso,
          },
          {
            onConflict: 'id',
          }
        );

      if (profileUpsertError) {
        throw profileUpsertError;
      }

      if (planCode === 'lifetime') {
        await supabase
          .from('billing_lifetime_checkout_claims')
          .delete()
          .eq('stripe_checkout_session_id', sessionId);

        const { data: granted, error: lifetimeError } = await supabase.rpc('claim_lifetime_entitlement', {
          p_user_id: userId,
          p_stripe_checkout_session_id: sessionId,
          p_max_claims: env().STRIPE_LIFETIME_MAX_PURCHASES,
        });

        if (lifetimeError) {
          throw lifetimeError;
        }

        if (!granted) {
          const { error: deleteUserError } = await supabase.auth.admin.deleteUser(userId);
          if (deleteUserError) {
            console.error('[Billing] Failed to rollback user after lifetime cap rejection:', deleteUserError);
          }
          res.status(409).json({ error: 'Lifetime plan is no longer available' });
          return;
        }

        const { error: entitlementError } = await supabase
          .from('billing_entitlements')
          .upsert({
            user_id: userId,
            stripe_customer_id: intent.stripe_customer_id,
            plan_code: planCode,
            access_level: 'lifetime',
            billing_status: 'active',
            interval: 'lifetime',
            lifetime_granted_at: nowIso,
            updated_at: nowIso,
          });

        if (entitlementError) {
          throw entitlementError;
        }
      } else {
        const { error: entitlementError } = await supabase
          .from('billing_entitlements')
          .upsert({
            user_id: userId,
            stripe_customer_id: intent.stripe_customer_id,
            stripe_subscription_id: intent.stripe_subscription_id,
            plan_code: planCode,
            access_level: plan.accessLevel,
            billing_status: 'active',
            interval: plan.interval,
            current_period_start: null,
            current_period_end: null,
            cancel_at_period_end: false,
            updated_at: nowIso,
          });

        if (entitlementError) {
          throw entitlementError;
        }
      }

      const { error: consumeError } = await supabase
        .from('billing_signup_intents')
        .update({
          status: 'consumed',
          consumed_at: nowIso,
          created_user_id: userId,
          email: normalizedEmail,
          updated_at: nowIso,
        })
        .eq('stripe_checkout_session_id', sessionId)
        .is('consumed_at', null);

      if (consumeError) {
        throw consumeError;
      }
    } catch (createFlowError) {
      const { error: deleteUserError } = await supabase.auth.admin.deleteUser(userId);
      if (deleteUserError) {
        console.error('[Billing] Failed to rollback user after signup completion error:', deleteUserError);
      }
      throw createFlowError;
    }

    res.json({ success: true, email: normalizedEmail });
  } catch (error) {
    console.error('[Billing] Complete signup error:', error);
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

    const returnUrl = `${env().APP_BASE_URL}/app/profile`;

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

    const { error: eventInsertError } = await supabase
      .from('billing_webhook_events')
      .insert({ stripe_event_id: event.id, event_type: event.type });

    if (eventInsertError) {
      if (isUniqueConstraintError(eventInsertError)) {
        res.json({ received: true, processed: false, reason: 'already_processed' });
        return;
      }
      throw eventInsertError;
    }

    try {
      switch (event.type) {
        case 'checkout.session.completed': {
          const session = event.data.object as Stripe.Checkout.Session;
          await handleCheckoutCompleted(session, supabase);
          break;
        }
        case 'customer.subscription.updated':
        case 'customer.subscription.deleted': {
          const subscription = event.data.object as Stripe.Subscription;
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
    } catch (handlerError) {
      const { error: rollbackError } = await supabase
        .from('billing_webhook_events')
        .delete()
        .eq('stripe_event_id', event.id);

      if (rollbackError) {
        console.error('[Billing] Failed to rollback webhook event claim:', rollbackError);
      }

      throw handlerError;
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

  const planCode = toCheckoutPlanCode(session.metadata?.planCode ?? null);
  if (!planCode) return;

  const userId = session.metadata?.userId;
  if (userId) {
    await handleAuthenticatedCheckoutCompleted(session, supabase, userId, planCode);
    return;
  }

  await handlePublicCheckoutCompleted(session, supabase, planCode);
}

async function handleAuthenticatedCheckoutCompleted(
  session: Stripe.Checkout.Session,
  supabase: ReturnType<typeof getSupabaseAdminClient>,
  userId: string,
  planCode: CheckoutPlanCode
) {
  if (!supabase) return;

  if (planCode === 'lifetime') {
    const maxClaims = env().STRIPE_LIFETIME_MAX_PURCHASES;
    const { data: granted, error: claimError } = await supabase.rpc('claim_lifetime_entitlement', {
      p_user_id: userId,
      p_stripe_checkout_session_id: session.id,
      p_max_claims: maxClaims,
    });

    if (claimError) {
      throw claimError;
    }

    if (!granted) {
      console.warn(`[Billing] Lifetime claim rejected: max reached for user ${userId}`);
      return;
    }

    const { error: entitlementError } = await supabase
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

    if (entitlementError) {
      throw entitlementError;
    }
    return;
  }

  const { error: entitlementError } = await supabase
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

  if (entitlementError) {
    throw entitlementError;
  }
}

async function handlePublicCheckoutCompleted(
  session: Stripe.Checkout.Session,
  supabase: ReturnType<typeof getSupabaseAdminClient>,
  planCode: CheckoutPlanCode
) {
  if (!supabase) return;

  const email = session.customer_details?.email ?? session.customer_email ?? null;
  const nowIso = new Date().toISOString();

  if (planCode === 'lifetime') {
    const { data: granted, error: claimError } = await supabase.rpc('claim_lifetime_checkout_intent', {
      p_stripe_checkout_session_id: session.id,
      p_email: email,
      p_max_claims: env().STRIPE_LIFETIME_MAX_PURCHASES,
    });

    if (claimError) {
      throw claimError;
    }

    if (!granted) {
      await supabase
        .from('billing_signup_intents')
        .upsert({
          stripe_checkout_session_id: session.id,
          email,
          plan_code: planCode,
          status: 'rejected_cap',
          stripe_customer_id: session.customer as string,
          stripe_subscription_id: session.subscription as string,
          updated_at: nowIso,
        });
      return;
    }
  }

  const { error: intentError } = await supabase
    .from('billing_signup_intents')
    .upsert({
      stripe_checkout_session_id: session.id,
      email,
      plan_code: planCode,
      status: 'paid',
      stripe_customer_id: session.customer as string,
      stripe_subscription_id: session.subscription as string,
      paid_at: nowIso,
      updated_at: nowIso,
    });

  if (intentError) {
    throw intentError;
  }
}

async function handleSubscriptionUpdate(
  subscription: Stripe.Subscription,
  supabase: ReturnType<typeof getSupabaseAdminClient>
) {
  if (!supabase) return;

  const customerId = subscription.customer as string;

  const { data: entitlement, error: entitlementLookupError } = await supabase
    .from('billing_entitlements')
    .select('user_id')
    .eq('stripe_customer_id', customerId)
    .maybeSingle();

  if (entitlementLookupError) {
    throw entitlementLookupError;
  }

  const status = subscription.status;
  const planCode = getPlanCodeFromPrice(subscription.items.data[0]?.price.id);

  if (!entitlement) {
    await supabase
      .from('billing_signup_intents')
      .update({
        stripe_subscription_id: subscription.id,
        plan_code: planCode || 'none',
        updated_at: new Date().toISOString(),
      })
      .eq('stripe_customer_id', customerId)
      .is('consumed_at', null);
    return;
  }

  const { error: updateError } = await supabase
    .from('billing_entitlements')
    .update({
      stripe_subscription_id: subscription.id,
      billing_status: status,
      current_period_start: toIsoFromUnix(
        (subscription as StripeSubscriptionWithOptionalPeriod).current_period_start
      ),
      current_period_end: toIsoFromUnix(
        (subscription as StripeSubscriptionWithOptionalPeriod).current_period_end
      ),
      cancel_at_period_end: subscription.cancel_at_period_end,
      plan_code: planCode || 'none',
      access_level: planCode?.startsWith('premium') ? 'premium' : planCode?.startsWith('base') ? 'base' : 'none',
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', entitlement.user_id);

  if (updateError) {
    throw updateError;
  }
}

async function handleInvoiceUpdate(
  invoice: Stripe.Invoice,
  supabase: ReturnType<typeof getSupabaseAdminClient>
) {
  if (!supabase) return;

  const subscriptionId = (invoice as { subscription?: string | null }).subscription;
  if (!subscriptionId) return;

  const status = invoice.status === 'paid' ? 'active' : 'past_due';

  const { error: updateError } = await supabase
    .from('billing_entitlements')
    .update({ billing_status: status, updated_at: new Date().toISOString() })
    .eq('stripe_subscription_id', subscriptionId);

  if (updateError) {
    throw updateError;
  }

  await supabase
    .from('billing_signup_intents')
    .update({ updated_at: new Date().toISOString() })
    .eq('stripe_subscription_id', subscriptionId)
    .is('consumed_at', null);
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
