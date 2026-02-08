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

// Create chainable eq mock that supports .eq().eq().single() pattern
const createMockEq = () => {
  const innerEq = jest.fn(() => ({ single: mockSingle }));
  return jest.fn(() => ({ eq: innerEq, single: mockSingle }));
};

const mockSupabaseClient = { from: mockFrom };

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
  getSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

// Mock Stripe
const mockCustomersCreate = jest.fn() as MockFn;
const mockCheckoutSessionsCreate = jest.fn() as MockFn;
const mockPortalSessionsCreate = jest.fn() as MockFn;
const mockConstructEvent = jest.fn() as MockFn;

jest.unstable_mockModule('stripe', () => ({
  default: jest.fn(() => ({
    customers: { create: mockCustomersCreate },
    checkout: { sessions: { create: mockCheckoutSessionsCreate } },
    billingPortal: { sessions: { create: mockPortalSessionsCreate } },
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

      // Mock for lifetime claims count (second query) - sold out
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockResolvedValueOnce({ count: 100, data: null, error: null });

      const res = await request(app)
        .post('/v1/billing/checkout')
        .set('Authorization', 'Bearer valid-token')
        .send({ planCode: 'lifetime' });

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Lifetime plan is no longer available');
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

      mockFrom.mockReturnValue({
        select: mockSelect,
        insert: mockInsert,
        upsert: mockUpsert,
      });
      
      mockSelect.mockReturnValue({ eq: mockEq });
      mockEq.mockReturnValue({ single: mockSingle });
      mockSingle
        .mockResolvedValueOnce({ data: null, error: null }) // No existing event
        .mockResolvedValueOnce({ data: { user_id: TEST_USER_ID }, error: null }); // User found

      mockInsert.mockResolvedValue({ error: null });
      mockUpsert.mockResolvedValue({ error: null });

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

      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: mockEq });
      mockEq.mockReturnValue({ single: mockSingle });
      mockSingle.mockResolvedValue({
        data: { stripe_event_id: eventId },
        error: null,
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
