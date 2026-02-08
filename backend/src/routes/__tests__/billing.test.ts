// Set environment variables BEFORE importing stripe module
process.env.STRIPE_SECRET_KEY = 'sk_test_123';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test';
process.env.STRIPE_PRICE_BASE_MONTHLY = 'price_base_monthly';
process.env.STRIPE_PRICE_BASE_ANNUAL = 'price_base_annual';
process.env.STRIPE_PRICE_PREMIUM_MONTHLY = 'price_premium_monthly';
process.env.STRIPE_PRICE_PREMIUM_ANNUAL = 'price_premium_annual';
process.env.STRIPE_PRICE_LIFETIME = 'price_lifetime';
process.env.APP_BASE_URL = 'http://localhost:3000';
process.env.STRIPE_LIFETIME_MAX_PURCHASES = '100';

import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application, Request, Response, NextFunction } from 'express';

type MockFn = jest.Mock<(...args: any[]) => any>;

const TEST_USER_ID = '550e8400-e29b-41d4-a716-446655440000';
const TEST_EMAIL = 'test@example.com';
const TEST_CUSTOMER_ID = 'cus_test123';

jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: Request, _res: Response, next: NextFunction) => {
    (req as any).user = { id: TEST_USER_ID, email: TEST_EMAIL };
    next();
  }),
}));

const mockFrom = jest.fn() as MockFn;
const mockSelect = jest.fn() as MockFn;
const mockEq = jest.fn() as MockFn;
const mockSingle = jest.fn() as MockFn;
const mockMaybeSingle = jest.fn() as MockFn;
const mockUpsert = jest.fn() as MockFn;
const mockInsert = jest.fn() as MockFn;
const mockUpdate = jest.fn() as MockFn;
const mockDelete = jest.fn() as MockFn;
const mockRpc = jest.fn() as MockFn;
const mockAdminCreateUser = jest.fn() as MockFn;
const mockAdminDeleteUser = jest.fn() as MockFn;

const mockSupabaseClient = {
  from: mockFrom,
  rpc: mockRpc,
  auth: {
    admin: {
      createUser: mockAdminCreateUser,
      deleteUser: mockAdminDeleteUser,
    },
  },
};

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
  getSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

// Mock Stripe
const mockCustomersCreate = jest.fn() as MockFn;
const mockCheckoutSessionsCreate = jest.fn() as MockFn;
const mockPortalSessionsCreate = jest.fn() as MockFn;
const mockSubscriptionsRetrieve = jest.fn() as MockFn;
const mockConstructEvent = jest.fn() as MockFn;

jest.unstable_mockModule('stripe', () => ({
  default: jest.fn(() => ({
    customers: { create: mockCustomersCreate },
    checkout: { sessions: { create: mockCheckoutSessionsCreate } },
    billingPortal: { sessions: { create: mockPortalSessionsCreate } },
    subscriptions: { retrieve: mockSubscriptionsRetrieve },
    webhooks: { constructEvent: mockConstructEvent },
  })),
}));

const { billingRouter } = await import('../billing.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');
const { createSupabaseAdminClient } = await import('../../supabase.js');

const mockedCreateSupabaseAdminClient =
  createSupabaseAdminClient as jest.MockedFunction<typeof createSupabaseAdminClient>;

describe('billing routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/billing', billingRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    [
      mockFrom,
      mockSelect,
      mockEq,
      mockSingle,
      mockMaybeSingle,
      mockUpsert,
      mockInsert,
      mockUpdate,
      mockDelete,
      mockRpc,
      mockCustomersCreate,
      mockCheckoutSessionsCreate,
      mockPortalSessionsCreate,
      mockSubscriptionsRetrieve,
      mockConstructEvent,
      mockAdminCreateUser,
      mockAdminDeleteUser,
    ].forEach((fn) => fn.mockReset());
    mockedCreateSupabaseAdminClient.mockReturnValue(mockSupabaseClient as any);
  });

  describe('POST /v1/billing/checkout', () => {
    it('returns checkout URL for authenticated users', async () => {
      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: mockEq });
      mockEq.mockReturnValue({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValue({
        data: { stripe_customer_id: TEST_CUSTOMER_ID },
        error: null,
      });

      mockCheckoutSessionsCreate.mockResolvedValue({
        url: 'https://checkout.stripe.com/test_session',
      });

      const res = await request(app)
        .post('/v1/billing/checkout')
        .set('Authorization', 'Bearer valid-token')
        .send({ planCode: 'base_monthly' });

      expect(res.status).not.toBe(404);
      expect(res.body.url).toBe('https://checkout.stripe.com/test_session');
    });

    it('rejects invalid plan codes', async () => {
      const res = await request(app)
        .post('/v1/billing/checkout')
        .set('Authorization', 'Bearer valid-token')
        .send({ planCode: 'invalid_plan' });

      expect(res.status).toBe(400);
    });

    it('creates new Stripe customer if not exists', async () => {
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValueOnce({
        data: null,
        error: null,
      });

      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { email: TEST_EMAIL },
        error: null,
      });

      mockCustomersCreate.mockResolvedValue({ id: 'cus_new123' });
      mockCheckoutSessionsCreate.mockResolvedValue({
        url: 'https://checkout.stripe.com/test_session',
      });

      const res = await request(app)
        .post('/v1/billing/checkout')
        .set('Authorization', 'Bearer valid-token')
        .send({ planCode: 'premium_monthly' });

      expect(res.status).toBe(200);
      expect(mockCustomersCreate).toHaveBeenCalled();
    });

    it('returns 409 when lifetime plan is sold out', async () => {
      // Mock for getting customer (first query)
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValueOnce({
        data: { stripe_customer_id: TEST_CUSTOMER_ID },
        error: null,
      });

      // Mock for lifetime direct claims count
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockResolvedValueOnce({ count: 100, data: null, error: null });

      // Mock for lifetime checkout claims count
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockResolvedValueOnce({ count: 0, data: null, error: null });

      const res = await request(app)
        .post('/v1/billing/checkout')
        .set('Authorization', 'Bearer valid-token')
        .send({ planCode: 'lifetime' });

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Lifetime plan is no longer available');
    });
  });

  describe('checkout-first signup flow', () => {
    it('creates public checkout session for unauthenticated users', async () => {
      mockCheckoutSessionsCreate.mockResolvedValue({
        url: 'https://checkout.stripe.com/public_session',
      });

      const res = await request(app)
        .post('/v1/billing/checkout/public')
        .send({ planCode: 'base_monthly' });

      expect(res.status).toBe(200);
      expect(res.body.url).toBe('https://checkout.stripe.com/public_session');
      expect(mockCheckoutSessionsCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          payment_method_types: ['card'],
          success_url: expect.stringContaining('/complete-account?session_id={CHECKOUT_SESSION_ID}'),
          metadata: expect.objectContaining({
            planCode: 'base_monthly',
            signupFlow: 'checkout_first',
          }),
        })
      );
    });

    it('returns checkout intent for eligible paid session', async () => {
      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: mockEq });
      mockEq.mockReturnValue({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValue({
        data: {
          stripe_checkout_session_id: 'cs_paid_123',
          email: TEST_EMAIL,
          plan_code: 'premium_monthly',
          status: 'paid',
          paid_at: '2026-02-08T00:00:00Z',
          consumed_at: null,
        },
        error: null,
      });

      const res = await request(app).get('/v1/billing/checkout-intent/cs_paid_123');

      expect(res.status).toBe(200);
      expect(res.body.email).toBe(TEST_EMAIL);
      expect(res.body.planCode).toBe('premium_monthly');
    });

    it('completes signup from paid checkout session', async () => {
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValueOnce({
        data: {
          stripe_checkout_session_id: 'cs_paid_abc',
          email: TEST_EMAIL,
          plan_code: 'base_monthly',
          status: 'paid',
          consumed_at: null,
          stripe_customer_id: TEST_CUSTOMER_ID,
          stripe_subscription_id: null,
        },
        error: null,
      });

      mockAdminCreateUser.mockResolvedValue({
        data: { user: { id: TEST_USER_ID } },
        error: null,
      });

      mockFrom.mockReturnValueOnce({ upsert: mockUpsert });
      mockUpsert.mockResolvedValueOnce({ error: null });
      mockFrom.mockReturnValueOnce({ upsert: mockUpsert });
      mockUpsert.mockResolvedValueOnce({ error: null });

      mockFrom.mockReturnValueOnce({ update: mockUpdate });
      mockUpdate.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ is: mockSingle });
      mockSingle.mockResolvedValueOnce({ error: null });

      const res = await request(app).post('/v1/billing/complete-signup').send({
        sessionId: 'cs_paid_abc',
        email: TEST_EMAIL,
        firstName: 'Harshit',
        lastName: 'Patel',
        dateOfBirth: '2000-01-01',
        password: 'StrongPass1',
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.email).toBe(TEST_EMAIL);
      expect(mockAdminCreateUser).toHaveBeenCalled();
      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          id: TEST_USER_ID,
          email: TEST_EMAIL,
          first_name: 'Harshit',
          last_name: 'Patel',
          date_of_birth: '2000-01-01',
        }),
        expect.objectContaining({ onConflict: 'id' })
      );
      expect(mockAdminDeleteUser).not.toHaveBeenCalled();
    });

    it('rejects signup when account already exists for email', async () => {
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValueOnce({
        data: {
          stripe_checkout_session_id: 'cs_paid_existing',
          email: TEST_EMAIL,
          plan_code: 'base_monthly',
          status: 'paid',
          consumed_at: null,
          stripe_customer_id: TEST_CUSTOMER_ID,
          stripe_subscription_id: null,
        },
        error: null,
      });

      mockAdminCreateUser.mockResolvedValue({
        data: { user: null },
        error: { message: 'User already registered', code: 'email_exists' },
      });

      const res = await request(app).post('/v1/billing/complete-signup').send({
        sessionId: 'cs_paid_existing',
        email: TEST_EMAIL,
        firstName: 'Harshit',
        lastName: 'Patel',
        dateOfBirth: '2000-01-01',
        password: 'StrongPass1',
      });

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('An account already exists for this email');
    });

    it('rejects signup without date of birth', async () => {
      const res = await request(app).post('/v1/billing/complete-signup').send({
        sessionId: 'cs_paid_missing_dob',
        email: TEST_EMAIL,
        firstName: 'Harshit',
        lastName: 'Patel',
        password: 'StrongPass1',
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid request');
    });
  });

  describe('POST /v1/billing/portal', () => {
    it('returns portal URL for authenticated users with billing account', async () => {
      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: mockEq });
      mockEq.mockReturnValue({ single: mockSingle });
      mockSingle.mockResolvedValue({
        data: { stripe_customer_id: TEST_CUSTOMER_ID },
        error: null,
      });

      mockPortalSessionsCreate.mockResolvedValue({
        url: 'https://billing.stripe.com/test_portal',
      });

      const res = await request(app)
        .post('/v1/billing/portal')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.body.url).toBe('https://billing.stripe.com/test_portal');
    });

    it('returns 404 when no billing account exists', async () => {
      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: mockEq });
      mockEq.mockReturnValue({ single: mockSingle });
      mockSingle.mockResolvedValue({
        data: null,
        error: null,
      });

      const res = await request(app)
        .post('/v1/billing/portal')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('No billing account found');
    });
  });

  describe('POST /v1/billing/webhook', () => {
    it('returns 400 for missing signature', async () => {
      const res = await request(app)
        .post('/v1/billing/webhook')
        .send({ type: 'test' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Missing signature');
    });

    it('returns 400 for invalid signature', async () => {
      mockConstructEvent.mockImplementation(() => {
        throw new Error('Invalid signature');
      });

      const res = await request(app)
        .post('/v1/billing/webhook')
        .set('stripe-signature', 'invalid_sig')
        .send(JSON.stringify({ type: 'test' }));

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid signature');
    });

    it('processes checkout.session.completed event', async () => {
      const eventId = 'evt_test123';
      const sessionData = {
        id: 'cs_test123',
        customer: 'cus_test123',
        subscription: 'sub_test123',
        metadata: { userId: TEST_USER_ID, planCode: 'base_monthly' },
      };

      mockFrom
        .mockReturnValueOnce({ insert: mockInsert }) // billing_webhook_events insert
        .mockReturnValueOnce({ upsert: mockUpsert }); // billing_entitlements upsert
      mockInsert.mockResolvedValue({ error: null });
      mockUpsert.mockResolvedValue({ error: null });
      mockRpc.mockResolvedValue({ data: true, error: null });

      mockConstructEvent.mockReturnValue({
        id: eventId,
        type: 'checkout.session.completed',
        data: { object: sessionData },
      });

      const res = await request(app)
        .post('/v1/billing/webhook')
        .set('stripe-signature', 'valid_sig')
        .send(JSON.stringify({}));

      expect(res.status).toBe(200);
      expect(res.body.received).toBe(true);
    });

    it('skips already processed events (idempotency)', async () => {
      const eventId = 'evt_duplicate123';

      mockFrom.mockReturnValue({ insert: mockInsert });
      mockInsert.mockResolvedValue({
        error: { code: '23505', message: 'duplicate key value violates unique constraint' },
      });

      mockConstructEvent.mockReturnValue({
        id: eventId,
        type: 'checkout.session.completed',
        data: { object: {} },
      });

      const res = await request(app)
        .post('/v1/billing/webhook')
        .set('stripe-signature', 'valid_sig')
        .send(JSON.stringify({}));

      expect(res.status).toBe(200);
      expect(res.body.processed).toBe(false);
      expect(res.body.reason).toBe('already_processed');
    });

    it('rolls back event claim when event handling fails', async () => {
      const eventId = 'evt_failure123';
      const sessionData = {
        id: 'cs_failure123',
        customer: 'cus_test123',
        subscription: 'sub_test123',
        metadata: { userId: TEST_USER_ID, planCode: 'base_monthly' },
      };

      mockFrom
        .mockReturnValueOnce({ insert: mockInsert }) // billing_webhook_events insert
        .mockReturnValueOnce({ upsert: mockUpsert }) // billing_entitlements upsert (fails)
        .mockReturnValueOnce({ delete: mockDelete }); // rollback delete

      mockInsert.mockResolvedValue({ error: null });
      mockUpsert.mockResolvedValue({ error: { message: 'write failed' } });
      mockDelete.mockReturnValue({ eq: mockEq });
      mockEq.mockResolvedValue({ error: null });

      mockConstructEvent.mockReturnValue({
        id: eventId,
        type: 'checkout.session.completed',
        data: { object: sessionData },
      });

      const res = await request(app)
        .post('/v1/billing/webhook')
        .set('stripe-signature', 'valid_sig')
        .send(JSON.stringify({}));

      expect(res.status).toBe(500);
      expect(mockDelete).toHaveBeenCalled();
    });
  });

  describe('GET /v1/billing/status', () => {
    // Helper to create chainable eq mock for billingUsage service
    const createEqMock = () => {
      const innerEq = jest.fn(() => ({ single: mockSingle }));
      return jest.fn(() => ({ eq: innerEq, single: mockSingle }));
    };

    it('returns entitlement + usage + limits for current month', async () => {
      const chainableEq = createEqMock();

      // Mock entitlement query (single eq) and usage query (double eq)
      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: chainableEq });

      mockSingle
        .mockResolvedValueOnce({
          data: {
            plan_code: 'premium_monthly',
            access_level: 'premium',
            billing_status: 'active',
            interval: 'month',
            current_period_end: '2026-03-01T00:00:00Z',
            cancel_at_period_end: false,
            lifetime_granted_at: null,
          },
          error: null,
        })
        .mockResolvedValueOnce({
          data: {
            user_id: TEST_USER_ID,
            period_start: '2026-02-01',
            minutes_used: 120,
            sessions_used: 15,
            chat_messages_used: 8,
            transcript_tokens_used: 50000,
            storage_bytes_used: 10485760,
          },
          error: null,
        });

      const res = await request(app)
        .get('/v1/billing/status')
        .set('Authorization', 'Bearer valid-token');
      expect(res.status).toBe(200);
      expect(res.body.entitlement.planCode).toBe('premium_monthly');
      expect(res.body.usage.minutesUsed).toBeGreaterThanOrEqual(0);
      expect(res.body.limits).toBeDefined();
      expect(res.body.premiumFeatures).toBeDefined();
    });

    it('returns default status for user without entitlement', async () => {
      const chainableEq = createEqMock();
      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: chainableEq });
      mockSingle.mockResolvedValue({ data: null, error: null });

      const res = await request(app)
        .get('/v1/billing/status')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.body.entitlement.isActive).toBe(false);
      expect(res.body.entitlement.planCode).toBe('none');
      expect(res.body.limits.minutes).toBe(0);
      expect(res.body.premiumFeatures.customPracticeOther).toBe(false);
    });

    it('returns lifetime as active when granted', async () => {
      const chainableEq = createEqMock();
      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: chainableEq });
      mockSingle.mockResolvedValue({
        data: {
          plan_code: 'lifetime',
          access_level: 'lifetime',
          billing_status: 'active',
          interval: 'lifetime',
          current_period_end: null,
          cancel_at_period_end: false,
          lifetime_granted_at: '2026-01-15T00:00:00Z',
        },
        error: null,
      });

      const res = await request(app)
        .get('/v1/billing/status')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.body.entitlement.isActive).toBe(true);
      expect(res.body.entitlement.accessLevel).toBe('lifetime');
      expect(res.body.premiumFeatures.aiGeneratedScenarios).toBe(true);
    });

    it('returns inactive for expired subscription', async () => {
      const chainableEq = createEqMock();
      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: chainableEq });
      mockSingle.mockResolvedValue({
        data: {
          plan_code: 'base_monthly',
          access_level: 'base',
          billing_status: 'active',
          interval: 'month',
          current_period_end: '2025-12-01T00:00:00Z', // Expired
          cancel_at_period_end: false,
          lifetime_granted_at: null,
        },
        error: null,
      });

      const res = await request(app)
        .get('/v1/billing/status')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.body.entitlement.isActive).toBe(false);
    });

    it('returns inactive for past_due billing status', async () => {
      const chainableEq = createEqMock();
      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: chainableEq });
      mockSingle.mockResolvedValue({
        data: {
          plan_code: 'premium_monthly',
          access_level: 'premium',
          billing_status: 'past_due',
          interval: 'month',
          current_period_end: '2026-12-01T00:00:00Z',
          cancel_at_period_end: false,
          lifetime_granted_at: null,
        },
        error: null,
      });

      const res = await request(app)
        .get('/v1/billing/status')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.body.entitlement.isActive).toBe(false);
    });
  });
});
