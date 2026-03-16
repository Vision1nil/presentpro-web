import { Router } from 'express';
import type { Request } from 'express';
import { z } from 'zod';
import type { Stripe } from 'stripe';
import { authMiddleware } from '../middleware/auth.js';
import type { AuthenticatedRequest } from '../types/api.js';
import { stripe, isStripeEnabled, getPriceIdForPlan, isOneTimePlan } from '../services/stripe.js';
import { getSupabaseAdminClient } from '../supabase.js';
import { env } from '../env.js';
import { coachLimiter } from '../middleware/rateLimit.js';
import { getAIScenarioWeeklyUsage, getBillingStatus } from '../services/billingUsage.js';
import { getPlanByCode } from '../services/billingPlans.js';
import {
  encryptSignupSecret,
  decryptSignupSecret,
  generateSignupToken,
  verifySignupToken,
} from '../services/signupCrypto.js';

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
type PlanTier = 'none' | 'base' | 'premium' | 'lifetime';

const CheckoutSchema = z.object({
  planCode: CheckoutPlanEnum,
});

const StartSignupSchema = z.object({
  planCode: CheckoutPlanEnum,
  email: z.string().trim().email().max(320),
  firstName: z.string().trim().min(1).max(100).optional(),
  lastName: z.string().trim().min(1).max(100).optional(),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  password: z.string().min(8).max(200),
  acceptedLegal: z.literal(true),
});

const CheckoutResultParamsSchema = z.object({
  sessionId: z.string().min(1).max(255),
});

const CheckoutResultQuerySchema = z.object({
  st: z.string().min(1).max(255),
});

function isAuthenticatedCheckoutReady(session: Stripe.Checkout.Session): boolean {
  if (session.status !== 'complete') {
    return false;
  }

  if (session.payment_status === 'paid' || session.payment_status === 'no_payment_required') {
    return true;
  }

  return false;
}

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

function getPlanTier(planCode: string | undefined | null): PlanTier {
  if (!planCode || planCode === 'none') return 'none';
  if (planCode === 'lifetime') return 'lifetime';
  if (planCode.startsWith('premium')) return 'premium';
  if (planCode.startsWith('base')) return 'base';
  return 'none';
}

function getPlanRank(planCode: string | undefined | null): number {
  const tier = getPlanTier(planCode);
  if (tier === 'lifetime') return 3;
  if (tier === 'premium') return 2;
  if (tier === 'base') return 1;
  return 0;
}

function isAnnualPlan(planCode: string | undefined | null): boolean {
  return planCode === 'base_annual' || planCode === 'premium_annual';
}

function isMonthlyPlan(planCode: string | undefined | null): boolean {
  return planCode === 'base_monthly' || planCode === 'premium_monthly';
}

function isLifetimeToPremiumUpgrade(
  currentPlanCode: string | undefined | null,
  targetPlanCode: CheckoutPlanCode
): boolean {
  return (
    currentPlanCode === 'lifetime' &&
    (targetPlanCode === 'premium_monthly' || targetPlanCode === 'premium_annual')
  );
}

function getPlanTransitionError(
  currentPlanCode: string | undefined | null,
  targetPlanCode: CheckoutPlanCode
): string | null {
  if (!currentPlanCode || currentPlanCode === 'none') return null;
  if (currentPlanCode === targetPlanCode) return 'You are already on this plan';

  if (isLifetimeToPremiumUpgrade(currentPlanCode, targetPlanCode)) {
    return null;
  }

  if (currentPlanCode === 'lifetime' && targetPlanCode !== 'lifetime') {
    return 'You are already on the Lifetime plan';
  }

  if (getPlanRank(targetPlanCode) < getPlanRank(currentPlanCode)) {
    return 'Downgrades are not allowed from your current plan';
  }

  const sameTier = getPlanTier(currentPlanCode) === getPlanTier(targetPlanCode);
  if (sameTier && isAnnualPlan(currentPlanCode) && isMonthlyPlan(targetPlanCode)) {
    return 'Switching from annual to monthly on the same plan is not allowed';
  }

  return null;
}

function getLifetimePremiumDiscountedLineItem(
  targetPlanCode: CheckoutPlanCode
): Stripe.Checkout.SessionCreateParams.LineItem {
  const isAnnual = targetPlanCode === 'premium_annual';
  return {
    quantity: 1,
    price_data: {
      currency: 'usd',
      unit_amount: isAnnual ? 12500 : 1500,
      recurring: { interval: isAnnual ? 'year' : 'month' },
      product_data: {
        name: isAnnual
          ? 'PresentPro Premium Annual (Lifetime Member 50% Off)'
          : 'PresentPro Premium Monthly (Lifetime Member 50% Off)',
      },
    },
  };
}

function getAppBaseUrl(req: Request): string {
  const configured = env().APP_BASE_URL || 'http://localhost:3000';
  const originHeader = req.headers.origin;
  if (!originHeader) return configured;

  try {
    const configuredUrl = new URL(configured);
    const originUrl = new URL(originHeader);
    const isHttp = originUrl.protocol === 'http:' || originUrl.protocol === 'https:';
    if (!isHttp) return configured;

    if (originUrl.origin === configuredUrl.origin) {
      return originUrl.origin;
    }

    const localHosts = new Set(['localhost', '127.0.0.1']);
    const bothLocal =
      localHosts.has(originUrl.hostname) && localHosts.has(configuredUrl.hostname);
    if (bothLocal) {
      return originUrl.origin;
    }
  } catch {
    return configured;
  }

  return configured;
}

async function hasLifetimeCapacity(supabase: NonNullable<ReturnType<typeof getSupabaseAdminClient>>): Promise<boolean> {
  const maxClaims = env().STRIPE_LIFETIME_MAX_PURCHASES;
  const { count: directClaims } = await supabase
    .from('billing_lifetime_claims')
    .select('*', { count: 'exact', head: true });
  return (directClaims ?? 0) < maxClaims;
}

export const billingRouter = Router();

// ============================================================================
// POST /v1/billing/checkout - Authenticated users checkout
// ============================================================================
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
      .select('stripe_customer_id, plan_code')
      .eq('user_id', userId)
      .maybeSingle();

    const transitionError = getPlanTransitionError(entitlement?.plan_code ?? null, planCode);
    if (transitionError) {
      res.status(409).json({ error: transitionError });
      return;
    }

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

    const lifetimeToPremiumUpgrade = isLifetimeToPremiumUpgrade(
      entitlement?.plan_code ?? null,
      planCode
    );

    if (planCode === 'lifetime' && !(await hasLifetimeCapacity(supabase))) {
      res.status(409).json({ error: 'Lifetime plan is no longer available' });
      return;
    }

    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [];
    if (lifetimeToPremiumUpgrade) {
      lineItems.push(getLifetimePremiumDiscountedLineItem(planCode));
    } else {
      const priceId = getPriceIdForPlan(planCode);
      if (!priceId) {
        res.status(400).json({ error: 'Invalid plan configuration' });
        return;
      }
      lineItems.push({ price: priceId, quantity: 1 });
    }

    const mode = isOneTimePlan(planCode) ? 'payment' : 'subscription';
    const appBaseUrl = getAppBaseUrl(req);
    const successUrl = `${appBaseUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${appBaseUrl}/app/profile?checkout=cancel`;

    const session = await stripe!.checkout.sessions.create({
      customer: customerId,
      line_items: lineItems,
      mode: mode as Stripe.Checkout.SessionCreateParams.Mode,
      payment_method_types: ['card'],
      success_url: successUrl,
      cancel_url: cancelUrl,
      allow_promotion_codes: true,
      metadata: {
        userId,
        planCode,
        lifetimeUpgradeDiscount: lifetimeToPremiumUpgrade ? '50' : '0',
      },
    });

    res.json({ url: session.url });
  } catch (error) {
    console.error('[Billing] Checkout error:', error);
    next(error);
  }
});

// ============================================================================
// POST /v1/billing/start-signup - Pre-checkout signup for new users
// ============================================================================
billingRouter.post('/start-signup', coachLimiter, async (req, res, next) => {
  try {
    if (!isStripeEnabled()) {
      res.status(503).json({ error: 'Billing is not configured' });
      return;
    }

    const parsed = StartSignupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    const passwordError = validatePassword(parsed.data.password);
    if (passwordError) {
      res.status(400).json({ error: passwordError });
      return;
    }

    const { planCode, email, firstName, lastName, dateOfBirth, password } = parsed.data;
    const normalizedEmail = email.trim().toLowerCase();
    const trimmedFirstName = firstName?.trim() || null;
    const trimmedLastName = lastName?.trim() || null;

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Database unavailable' });
      return;
    }

    // Check if email is already registered
    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('id')
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (existingProfile) {
      res.status(409).json({ error: 'An account already exists for this email' });
      return;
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

    // Encrypt password for temporary storage
    const encryptedPassword = encryptSignupSecret(password);

    // Generate signup token (raw for client, hash for DB)
    const signupToken = generateSignupToken();
    const tokenExpiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour

    // Create Stripe checkout session
    const mode = isOneTimePlan(planCode) ? 'payment' : 'subscription';
    const appBaseUrl = getAppBaseUrl(req);
    const cancelUrl = `${appBaseUrl}/pricing?checkout=cancel`;

    const params: Stripe.Checkout.SessionCreateParams = {
      customer_email: normalizedEmail,
      line_items: [{ price: priceId, quantity: 1 }],
      mode: mode as Stripe.Checkout.SessionCreateParams.Mode,
      payment_method_types: ['card'],
      success_url: `${appBaseUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}&st=${encodeURIComponent(signupToken.raw)}`,
      cancel_url: cancelUrl,
      allow_promotion_codes: true,
      metadata: {
        planCode,
        signupFlow: 'start_signup',
      },
    };

    if (mode === 'payment') {
      params.customer_creation = 'always';
    }

    const session = await stripe!.checkout.sessions.create(params);

    // Store intent with encrypted user data
    const nowIso = new Date().toISOString();
    const { error: intentError } = await supabase
      .from('billing_signup_intents')
      .upsert({
        stripe_checkout_session_id: session.id,
        email: normalizedEmail,
        plan_code: planCode,
        status: 'pending_checkout',
        first_name: trimmedFirstName,
        last_name: trimmedLastName,
        date_of_birth: dateOfBirth || null,
        password_ciphertext: encryptedPassword.ciphertext,
        password_iv: encryptedPassword.iv,
        signup_token_hash: signupToken.hash,
        signup_token_expires_at: tokenExpiresAt,
        terms_privacy_accepted_at: nowIso,
        updated_at: nowIso,
      });

    if (intentError) {
      throw intentError;
    }

    // Add signupIntentId to Stripe session metadata (equals session.id)
    // We already have it via the checkout session ID stored in billing_signup_intents PK

    res.json({ url: session.url });
  } catch (error) {
    console.error('[Billing] Start signup error:', error);
    next(error);
  }
});

// ============================================================================
// GET /v1/billing/checkout-result/:sessionId - Post-checkout bridge status
// ============================================================================
billingRouter.get('/checkout-result/:sessionId', async (req, res, next) => {
  try {
    const paramsParsed = CheckoutResultParamsSchema.safeParse(req.params);
    if (!paramsParsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    const queryParsed = CheckoutResultQuerySchema.safeParse(req.query);
    if (!queryParsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Database unavailable' });
      return;
    }

    const { sessionId } = paramsParsed.data;
    const { st: rawToken } = queryParsed.data;

    const { data: intent, error: intentError } = await supabase
      .from('billing_signup_intents')
      .select('status, signup_token_hash, signup_token_expires_at, created_user_id, consumed_at')
      .eq('stripe_checkout_session_id', sessionId)
      .maybeSingle();

    if (intentError) {
      throw intentError;
    }

    if (!intent || !intent.signup_token_hash) {
      res.status(404).json({ error: 'Checkout session not found' });
      return;
    }

    // Verify signup token
    if (!verifySignupToken(rawToken, intent.signup_token_hash)) {
      res.status(403).json({ error: 'Invalid token' });
      return;
    }

    // Check token expiry
    if (intent.signup_token_expires_at && new Date(intent.signup_token_expires_at) < new Date()) {
      res.status(410).json({ error: 'Token expired' });
      return;
    }

    if (intent.status === 'error_duplicate') {
      res.json({
        ready: true,
        redirectUrl: `${env().APP_BASE_URL}/login?success=Payment+received.+Sign+in+to+your+existing+account.`,
      });
      return;
    }

    if (intent.status === 'rejected_cap') {
      res.json({
        ready: true,
        redirectUrl: `${env().APP_BASE_URL}/pricing?error=Lifetime+plan+is+no+longer+available`,
      });
      return;
    }

    // Not yet provisioned by webhook
    if (intent.status !== 'consumed' || !intent.created_user_id) {
      res.json({ ready: false });
      return;
    }

    // Mark token as consumed so it can't be reused
    await supabase
      .from('billing_signup_intents')
      .update({ signup_token_expires_at: new Date().toISOString() })
      .eq('stripe_checkout_session_id', sessionId);

    res.json({ ready: true, redirectUrl: `${env().APP_BASE_URL}/verify-email` });
  } catch (error) {
    console.error('[Billing] Checkout result error:', error);
    next(error);
  }
});

// ============================================================================
// GET /v1/billing/checkout-status/:sessionId - Authenticated checkout bridge
// ============================================================================
billingRouter.get('/checkout-status/:sessionId', authMiddleware, async (req, res, next) => {
  try {
    if (!isStripeEnabled()) {
      res.status(503).json({ error: 'Billing is not configured' });
      return;
    }

    const paramsParsed = CheckoutResultParamsSchema.safeParse(req.params);
    if (!paramsParsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    const userId = (req as AuthenticatedRequest).user.id;
    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Database unavailable' });
      return;
    }

    const session = await stripe!.checkout.sessions.retrieve(paramsParsed.data.sessionId);
    const planCode = toCheckoutPlanCode(session.metadata?.planCode ?? null);
    if (!planCode || session.metadata?.userId !== userId) {
      res.status(404).json({ error: 'Checkout session not found' });
      return;
    }

    if (!isAuthenticatedCheckoutReady(session)) {
      res.json({ ready: false });
      return;
    }

    await handleAuthenticatedCheckoutCompleted(session, supabase, userId, planCode);

    res.json({
      ready: true,
      redirectUrl: `${env().APP_BASE_URL || 'http://localhost:3000'}/app`,
    });
  } catch (error) {
    console.error('[Billing] Authenticated checkout status error:', error);
    next(error);
  }
});

// ============================================================================
// POST /v1/billing/portal - Billing portal session
// ============================================================================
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

// ============================================================================
// GET /v1/billing/status - Current billing status
// ============================================================================
billingRouter.get('/status', authMiddleware, async (req, res, next) => {
  try {
    const userId = (req as AuthenticatedRequest).user.id;
    const status = await getBillingStatus(userId);
    const aiScenarioUsage = await getAIScenarioWeeklyUsage(userId);
    res.json({
      ...status,
      featureUsage: {
        aiScenarioUnitsUsed: aiScenarioUsage.used,
        aiScenarioPeriodStart: aiScenarioUsage.periodStart,
      },
    });
  } catch (error) {
    console.error('[Billing] Status error:', error);
    next(error);
  }
});

// ============================================================================
// POST /v1/billing/webhook - Stripe webhook handler
// ============================================================================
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

// ============================================================================
// Webhook handlers
// ============================================================================

async function handleCheckoutCompleted(
  session: Stripe.Checkout.Session,
  supabase: ReturnType<typeof getSupabaseAdminClient>
) {
  if (!supabase) return;

  const planCode = toCheckoutPlanCode(session.metadata?.planCode ?? null);
  if (!planCode) return;

  const userId = session.metadata?.userId;
  if (userId) {
    // Authenticated user checkout - just update entitlements
    await handleAuthenticatedCheckoutCompleted(session, supabase, userId, planCode);
    return;
  }

  // Start-signup flow: provision user from stored intent
  await handleStartSignupCheckoutCompleted(session, supabase, planCode);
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

async function provisionEntitlementForUser(
  session: Stripe.Checkout.Session,
  supabase: NonNullable<ReturnType<typeof getSupabaseAdminClient>>,
  userId: string,
  planCode: CheckoutPlanCode,
  nowIso: string
): Promise<{ ok: true } | { ok: false; reason: 'rejected_cap' }> {
  if (planCode === 'lifetime') {
    const { data: granted, error: claimError } = await supabase.rpc('claim_lifetime_entitlement', {
      p_user_id: userId,
      p_stripe_checkout_session_id: session.id,
      p_max_claims: env().STRIPE_LIFETIME_MAX_PURCHASES,
    });

    if (claimError) {
      throw claimError;
    }

    if (!granted) {
      return { ok: false, reason: 'rejected_cap' };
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
        lifetime_granted_at: nowIso,
        updated_at: nowIso,
      });

    if (entitlementError) throw entitlementError;
    return { ok: true };
  }

  const plan = getPlanByCode(planCode);
  const { error: entitlementError } = await supabase
    .from('billing_entitlements')
    .upsert({
      user_id: userId,
      stripe_customer_id: session.customer as string,
      stripe_subscription_id: session.subscription as string,
      plan_code: planCode,
      access_level: plan.accessLevel,
      billing_status: 'active',
      interval: plan.interval,
      current_period_start: null,
      current_period_end: null,
      cancel_at_period_end: false,
      updated_at: nowIso,
    });

  if (entitlementError) throw entitlementError;
  return { ok: true };
}

async function handleStartSignupCheckoutCompleted(
  session: Stripe.Checkout.Session,
  supabase: NonNullable<ReturnType<typeof getSupabaseAdminClient>>,
  planCode: CheckoutPlanCode
) {
  const nowIso = new Date().toISOString();

  // Load the signup intent (contains encrypted password + user data)
  const { data: intent, error: intentError } = await supabase
    .from('billing_signup_intents')
    .select('*')
    .eq('stripe_checkout_session_id', session.id)
    .maybeSingle();

  if (intentError) {
    throw intentError;
  }

  if (!intent || !intent.password_ciphertext || !intent.password_iv) {
    console.error(`[Billing] No valid signup intent for session ${session.id}`);
    return;
  }

  if (intent.consumed_at) {
    console.warn(`[Billing] Intent already consumed for session ${session.id}`);
    return;
  }

  // Decrypt password
  let password: string;
  try {
    password = decryptSignupSecret({
      ciphertext: intent.password_ciphertext,
      iv: intent.password_iv,
    });
  } catch (err) {
    console.error('[Billing] Failed to decrypt signup password:', err);
    throw new Error('Failed to decrypt signup credentials');
  }

  // Create Supabase auth user (unconfirmed - requires email verification)
  const { data: createdUserData, error: createUserError } = await supabase.auth.admin.createUser({
    email: intent.email,
    password,
    email_confirm: false,
    user_metadata: {
      auth_flow_origin: 'paid_signup',
      first_name: intent.first_name,
      last_name: intent.last_name,
      date_of_birth: intent.date_of_birth,
    },
  });

  if (createUserError || !createdUserData.user) {
    if (isExistingAccountError(createUserError)) {
      console.warn(`[Billing] User already exists for ${intent.email}, provisioning entitlement on existing account`);

      const { data: existingProfile, error: existingProfileError } = await supabase
        .from('profiles')
        .select('id')
        .eq('email', intent.email)
        .maybeSingle();

      if (existingProfileError) {
        throw existingProfileError;
      }

      const existingUserId = existingProfile?.id;
      if (!existingUserId) {
        await supabase
          .from('billing_signup_intents')
          .update({ status: 'error_duplicate', updated_at: nowIso })
          .eq('stripe_checkout_session_id', session.id);
        return;
      }

      const provisionResult = await provisionEntitlementForUser(
        session,
        supabase,
        existingUserId,
        planCode,
        nowIso
      );

      if (!provisionResult.ok && provisionResult.reason === 'rejected_cap') {
        await supabase
          .from('billing_signup_intents')
          .update({ status: 'rejected_cap', updated_at: nowIso })
          .eq('stripe_checkout_session_id', session.id);
        return;
      }

      await supabase
        .from('billing_signup_intents')
        .update({
          status: 'consumed',
          consumed_at: nowIso,
          created_user_id: existingUserId,
          password_ciphertext: null,
          password_iv: null,
          updated_at: nowIso,
        })
        .eq('stripe_checkout_session_id', session.id);
      return;
    }
    throw createUserError ?? new Error('Failed to create user');
  }

  const userId = createdUserData.user.id;

  try {
    // Upsert profile
    const { error: profileError } = await supabase
      .from('profiles')
      .upsert(
        {
          id: userId,
          email: intent.email,
          first_name: intent.first_name,
          last_name: intent.last_name,
          date_of_birth: intent.date_of_birth,
          updated_at: nowIso,
        },
        { onConflict: 'id' }
      );

    if (profileError) {
      throw profileError;
    }

    const provisionResult = await provisionEntitlementForUser(
      session,
      supabase,
      userId,
      planCode,
      nowIso
    );

    if (!provisionResult.ok && provisionResult.reason === 'rejected_cap') {
      const { error: deleteUserError } = await supabase.auth.admin.deleteUser(userId);
      if (deleteUserError) {
        console.error('[Billing] Failed to rollback user after lifetime cap rejection:', deleteUserError);
      }
      await supabase
        .from('billing_signup_intents')
        .update({ status: 'rejected_cap', updated_at: nowIso })
        .eq('stripe_checkout_session_id', session.id);
      return;
    }

    // Send confirmation email via admin generateLink
    try {
      const appBaseUrl = env().APP_BASE_URL || 'http://localhost:3000';
      await supabase.auth.admin.generateLink({
        type: 'signup',
        email: intent.email,
        password,
        options: {
          redirectTo: `${appBaseUrl}/auth/confirm`,
        },
      });
    } catch (emailErr) {
      console.error('[Billing] Failed to send confirmation email:', emailErr);
      // Non-fatal: user can resend from /verify-email
    }

    // Mark intent consumed + clear encrypted password
    await supabase
      .from('billing_signup_intents')
      .update({
        status: 'consumed',
        consumed_at: nowIso,
        created_user_id: userId,
        password_ciphertext: null,
        password_iv: null,
        updated_at: nowIso,
      })
      .eq('stripe_checkout_session_id', session.id);

  } catch (provisionError) {
    // Rollback: delete the created user if provisioning fails
    const { error: deleteUserError } = await supabase.auth.admin.deleteUser(userId);
    if (deleteUserError) {
      console.error('[Billing] Failed to rollback user after provisioning error:', deleteUserError);
    }
    throw provisionError;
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
