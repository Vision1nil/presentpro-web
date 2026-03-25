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
process.env.BILLING_SIGNUP_ENCRYPTION_KEY = Buffer.from('a]3Fj!kL9#mNpQ2rStUvWxYz01234567').toString('base64');

import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application, Request, Response, NextFunction } from 'express';

type MockFn = jest.Mock<(...args: any[]) => any>;

const TEST_USER_ID = '550e8400-e29b-41d4-a716-446655440000';
const TEST_EMAIL = 'test@example.com';
const TEST_CUSTOMER_ID = 'cus_test123';
const emptyRouter = () => express.Router();

jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: Request, _res: Response, next: NextFunction) => {
    (req as any).user = { id: TEST_USER_ID, email: TEST_EMAIL };
    next();
  }),
}));

jest.unstable_mockModule('../../middleware/billingAccess.js', () => ({
  requireActivePaidAccess: jest.fn((_req: Request, _res: Response, next: NextFunction) => next()),
}));

jest.unstable_mockModule('../health.js', () => ({ healthRouter: emptyRouter() }));
jest.unstable_mockModule('../sessions.js', () => ({ sessionsRouter: emptyRouter() }));
jest.unstable_mockModule('../transcribe.js', () => ({ transcribeRouter: emptyRouter() }));
jest.unstable_mockModule('../pdf.js', () => ({ pdfRouter: emptyRouter(), ocrRouter: emptyRouter() }));
jest.unstable_mockModule('../coach.js', () => ({ coachRouter: emptyRouter() }));
jest.unstable_mockModule('../sessionLabel.js', () => ({ sessionLabelRouter: emptyRouter() }));
jest.unstable_mockModule('../insights.js', () => ({ insightsRouter: emptyRouter() }));
jest.unstable_mockModule('../coachChat.js', () => ({ coachChatRouter: emptyRouter() }));
jest.unstable_mockModule('../coachHistory.js', () => ({ coachHistoryRouter: emptyRouter() }));
jest.unstable_mockModule('../interviewQuestions.js', () => ({ interviewQuestionsRouter: emptyRouter() }));
jest.unstable_mockModule('../improvements.js', () => ({ improvementsRouter: emptyRouter() }));
jest.unstable_mockModule('../profile.js', () => ({ profileRouter: emptyRouter() }));
jest.unstable_mockModule('../admin.js', () => ({ adminRouter: emptyRouter() }));

const mockFrom = jest.fn() as MockFn;
const mockSelect = jest.fn() as MockFn;
const mockEq = jest.fn() as MockFn;
const mockIs = jest.fn() as MockFn;
const mockSingle = jest.fn() as MockFn;
const mockMaybeSingle = jest.fn() as MockFn;
const mockUpsert = jest.fn() as MockFn;
const mockInsert = jest.fn() as MockFn;
const mockUpdate = jest.fn() as MockFn;
const mockDelete = jest.fn() as MockFn;
const mockRpc = jest.fn() as MockFn;
const mockAdminCreateUser = jest.fn() as MockFn;
const mockAdminDeleteUser = jest.fn() as MockFn;
const mockAdminGetUserById = jest.fn() as MockFn;
const mockAdminGenerateLink = jest.fn() as MockFn;
const mockAdminListUsers = jest.fn() as MockFn;
const mockAdminUpdateUserById = jest.fn() as MockFn;
const mockAuthResend = jest.fn() as MockFn;

const mockSupabaseClient = {
  from: mockFrom,
  rpc: mockRpc,
  auth: {
    admin: {
      createUser: mockAdminCreateUser,
      deleteUser: mockAdminDeleteUser,
      getUserById: mockAdminGetUserById,
      generateLink: mockAdminGenerateLink,
      listUsers: mockAdminListUsers,
      updateUserById: mockAdminUpdateUserById,
    },
    resend: mockAuthResend,
  },
};

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
  getSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

// Mock Stripe
const mockCustomersCreate = jest.fn() as MockFn;
const mockCheckoutSessionsCreate = jest.fn() as MockFn;
const mockCheckoutSessionsRetrieve = jest.fn() as MockFn;
const mockPortalSessionsCreate = jest.fn() as MockFn;
const mockSubscriptionsRetrieve = jest.fn() as MockFn;
const mockConstructEvent = jest.fn() as MockFn;

jest.unstable_mockModule('stripe', () => ({
  default: jest.fn(() => ({
    customers: { create: mockCustomersCreate },
    checkout: { sessions: { create: mockCheckoutSessionsCreate, retrieve: mockCheckoutSessionsRetrieve } },
    billingPortal: { sessions: { create: mockPortalSessionsCreate } },
    subscriptions: { retrieve: mockSubscriptionsRetrieve },
    webhooks: { constructEvent: mockConstructEvent },
  })),
}));

// Mock signupCrypto
const mockEncryptSignupSecret = jest.fn() as MockFn;
const mockDecryptSignupSecret = jest.fn() as MockFn;
const mockGenerateSignupToken = jest.fn() as MockFn;
const mockVerifySignupToken = jest.fn() as MockFn;

jest.unstable_mockModule('../../services/signupCrypto.js', () => ({
  encryptSignupSecret: mockEncryptSignupSecret,
  decryptSignupSecret: mockDecryptSignupSecret,
  generateSignupToken: mockGenerateSignupToken,
  verifySignupToken: mockVerifySignupToken,
}));

const { v1Router } = await import('../index.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');
const { createSupabaseAdminClient } = await import('../../supabase.js');

const mockedCreateSupabaseAdminClient =
  createSupabaseAdminClient as jest.MockedFunction<typeof createSupabaseAdminClient>;

describe('billing routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1', v1Router);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    [
      mockFrom,
      mockSelect,
      mockEq,
      mockIs,
      mockSingle,
      mockMaybeSingle,
      mockUpsert,
      mockInsert,
      mockUpdate,
      mockDelete,
      mockRpc,
      mockCustomersCreate,
      mockCheckoutSessionsCreate,
      mockCheckoutSessionsRetrieve,
      mockPortalSessionsCreate,
      mockSubscriptionsRetrieve,
      mockConstructEvent,
      mockAdminCreateUser,
      mockAdminDeleteUser,
      mockAdminGetUserById,
      mockAdminGenerateLink,
      mockAdminListUsers,
      mockAdminUpdateUserById,
      mockAuthResend,
      mockEncryptSignupSecret,
      mockDecryptSignupSecret,
      mockGenerateSignupToken,
      mockVerifySignupToken,
    ].forEach((fn) => fn.mockReset());
    mockedCreateSupabaseAdminClient.mockReturnValue(mockSupabaseClient as any);
  });

  // ========================================================================
  // POST /v1/billing/checkout (authenticated users)
  // ========================================================================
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
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValueOnce({
        data: { stripe_customer_id: TEST_CUSTOMER_ID, plan_code: 'none' },
        error: null,
      });

      // Mock for lifetime claims count (only billing_lifetime_claims now)
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockResolvedValueOnce({ count: 100, data: null, error: null });

      const res = await request(app)
        .post('/v1/billing/checkout')
        .set('Authorization', 'Bearer valid-token')
        .send({ planCode: 'lifetime' });

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Lifetime plan is no longer available');
    });

    it('returns 409 when trying to downgrade from premium to base', async () => {
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValueOnce({
        data: { stripe_customer_id: TEST_CUSTOMER_ID, plan_code: 'premium_annual' },
        error: null,
      });

      const res = await request(app)
        .post('/v1/billing/checkout')
        .set('Authorization', 'Bearer valid-token')
        .send({ planCode: 'base_annual' });

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Downgrades are not allowed from your current plan');
      expect(mockCheckoutSessionsCreate).not.toHaveBeenCalled();
    });

    it('returns 409 when trying to switch same plan from annual to monthly', async () => {
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValueOnce({
        data: { stripe_customer_id: TEST_CUSTOMER_ID, plan_code: 'base_annual' },
        error: null,
      });

      const res = await request(app)
        .post('/v1/billing/checkout')
        .set('Authorization', 'Bearer valid-token')
        .send({ planCode: 'base_monthly' });

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Switching from annual to monthly on the same plan is not allowed');
      expect(mockCheckoutSessionsCreate).not.toHaveBeenCalled();
    });

    it('allows lifetime users to upgrade to premium annual with 50% discount', async () => {
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValueOnce({
        data: { stripe_customer_id: TEST_CUSTOMER_ID, plan_code: 'lifetime' },
        error: null,
      });

      mockCheckoutSessionsCreate.mockResolvedValue({
        url: 'https://checkout.stripe.com/lifetime_upgrade',
      });

      const res = await request(app)
        .post('/v1/billing/checkout')
        .set('Authorization', 'Bearer valid-token')
        .send({ planCode: 'premium_annual' });

      expect(res.status).toBe(200);
      expect(res.body.url).toBe('https://checkout.stripe.com/lifetime_upgrade');
      expect(mockCheckoutSessionsCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          customer: TEST_CUSTOMER_ID,
          mode: 'subscription',
          line_items: [
            expect.objectContaining({
              quantity: 1,
              price_data: expect.objectContaining({
                currency: 'usd',
                unit_amount: 12500,
                recurring: { interval: 'year' },
              }),
            }),
          ],
          metadata: expect.objectContaining({
            planCode: 'premium_annual',
            lifetimeUpgradeDiscount: '50',
          }),
        })
      );
    });

    it('uses request origin for checkout return URLs on localhost', async () => {
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValueOnce({
        data: { stripe_customer_id: TEST_CUSTOMER_ID, plan_code: 'base_monthly' },
        error: null,
      });

      mockCheckoutSessionsCreate.mockResolvedValue({
        url: 'https://checkout.stripe.com/test_session',
      });

      const res = await request(app)
        .post('/v1/billing/checkout')
        .set('Authorization', 'Bearer valid-token')
        .set('Origin', 'http://127.0.0.1:3000')
        .send({ planCode: 'premium_monthly' });

      expect(res.status).toBe(200);
      expect(mockCheckoutSessionsCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          success_url: 'http://127.0.0.1:3000/checkout/success?session_id={CHECKOUT_SESSION_ID}',
          cancel_url: 'http://127.0.0.1:3000/app/profile?checkout=cancel',
        })
      );
    });
  });

  // ========================================================================
  // GET /v1/billing/checkout-status/:sessionId
  // ========================================================================
  describe('GET /v1/billing/checkout-status/:sessionId', () => {
    it('provisions authenticated checkout sessions when payment completed', async () => {
      mockCheckoutSessionsRetrieve.mockResolvedValue({
        id: 'cs_paid_123',
        customer: TEST_CUSTOMER_ID,
        subscription: 'sub_paid_123',
        status: 'complete',
        payment_status: 'paid',
        metadata: {
          userId: TEST_USER_ID,
          planCode: 'base_monthly',
        },
      });

      mockFrom.mockReturnValueOnce({ upsert: mockUpsert });
      mockUpsert.mockResolvedValueOnce({ error: null });

      const res = await request(app)
        .get('/v1/billing/checkout-status/cs_paid_123')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.body.ready).toBe(true);
      expect(res.body.redirectUrl).toBe('http://localhost:3000/app');
      expect(mockCheckoutSessionsRetrieve).toHaveBeenCalledWith('cs_paid_123');
      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: TEST_USER_ID,
          stripe_customer_id: TEST_CUSTOMER_ID,
          stripe_subscription_id: 'sub_paid_123',
          plan_code: 'base_monthly',
        })
      );
    });

    it('returns ready false while authenticated checkout is still open', async () => {
      mockCheckoutSessionsRetrieve.mockResolvedValue({
        id: 'cs_pending_123',
        customer: TEST_CUSTOMER_ID,
        subscription: 'sub_pending_123',
        status: 'open',
        payment_status: 'unpaid',
        metadata: {
          userId: TEST_USER_ID,
          planCode: 'base_monthly',
        },
      });

      const res = await request(app)
        .get('/v1/billing/checkout-status/cs_pending_123')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.body.ready).toBe(false);
      expect(mockUpsert).not.toHaveBeenCalled();
    });
  });

  // ========================================================================
  // POST /v1/billing/start-signup (new user pre-checkout)
  // ========================================================================
  describe('POST /v1/billing/start-signup', () => {
    it('creates checkout session and stores signup intent', async () => {
      mockRpc.mockResolvedValueOnce({ data: [], error: null });
      mockEncryptSignupSecret.mockReturnValue({ ciphertext: 'enc_pass', iv: 'test_iv' });
      mockGenerateSignupToken.mockReturnValue({ raw: 'raw_token', hash: 'hashed_token' });

      mockCheckoutSessionsCreate.mockResolvedValue({
        id: 'cs_new_signup',
        url: 'https://checkout.stripe.com/new_signup',
      });

      // Mock intent upsert
      mockFrom.mockReturnValueOnce({ upsert: mockUpsert });
      mockUpsert.mockResolvedValueOnce({ error: null });

      const res = await request(app)
        .post('/v1/billing/start-signup')
        .send({
          planCode: 'base_monthly',
          email: TEST_EMAIL,
          password: 'StrongPass1',
          acceptedLegal: true,
        });

      expect(res.status).toBe(200);
      expect(res.body.url).toBe('https://checkout.stripe.com/new_signup');
      expect(mockEncryptSignupSecret).toHaveBeenCalledWith('StrongPass1');
      expect(mockCheckoutSessionsCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          customer_email: TEST_EMAIL,
          success_url: expect.stringContaining('/checkout/success'),
          metadata: expect.objectContaining({
            planCode: 'base_monthly',
            signupFlow: 'start_signup',
          }),
        })
      );
      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          stripe_checkout_session_id: 'cs_new_signup',
          email: TEST_EMAIL,
          password_ciphertext: 'enc_pass',
          signup_token_hash: 'hashed_token',
          terms_privacy_accepted_at: expect.any(String),
        })
      );
    });

    it('returns a generic account-recovery error for duplicate email', async () => {
      mockRpc.mockResolvedValueOnce({
        data: [
          {
            id: TEST_USER_ID,
            email: TEST_EMAIL,
            email_confirmed_at: new Date().toISOString(),
            confirmed_at: null,
          },
        ],
        error: null,
      });

      const res = await request(app)
        .post('/v1/billing/start-signup')
        .send({
          planCode: 'base_monthly',
          email: TEST_EMAIL,
          password: 'StrongPass1',
          acceptedLegal: true,
        });

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Unable to continue with that email. Please sign in or reset your password.');
      expect(mockCheckoutSessionsCreate).not.toHaveBeenCalled();
    });

    it('rejects weak password', async () => {
      const res = await request(app)
        .post('/v1/billing/start-signup')
        .send({
          planCode: 'base_monthly',
          email: TEST_EMAIL,
          password: 'weakpass',
          acceptedLegal: true,
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('uppercase');
    });

    it('rejects missing fields', async () => {
      const res = await request(app)
        .post('/v1/billing/start-signup')
        .send({
          planCode: 'base_monthly',
          email: TEST_EMAIL,
        });

      expect(res.status).toBe(400);
    });

    it('requires terms and privacy acceptance', async () => {
      const res = await request(app)
        .post('/v1/billing/start-signup')
        .send({
          planCode: 'base_monthly',
          email: TEST_EMAIL,
          password: 'StrongPass1',
          acceptedLegal: false,
        });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /v1/billing/demo-signup', () => {
    it('returns a generic account-recovery error for duplicate email', async () => {
      mockRpc.mockResolvedValueOnce({
        data: [
          {
            id: TEST_USER_ID,
            email: TEST_EMAIL,
            email_confirmed_at: new Date().toISOString(),
            confirmed_at: null,
          },
        ],
        error: null,
      });

      const res = await request(app)
        .post('/v1/billing/demo-signup')
        .send({
          email: TEST_EMAIL,
          password: 'StrongPass1',
          acceptedTerms: true,
        });

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Unable to continue with that email. Please sign in or reset your password.');
      expect(mockAdminCreateUser).not.toHaveBeenCalled();
    });

    it('reuses an existing unconfirmed demo account and returns a fresh resend token', async () => {
      const wizardState = {
        track: 'interview',
        decaEventCode: 'PMK',
        interviewCluster: 'marketing',
        interviewMode: 'real-time',
        savedAt: Date.now(),
      };

      mockRpc.mockResolvedValueOnce({
        data: [
          {
            id: TEST_USER_ID,
            email: TEST_EMAIL,
            email_confirmed_at: null,
            confirmed_at: null,
          },
        ],
        error: null,
      });
      mockAdminUpdateUserById.mockResolvedValueOnce({
        data: {
          user: {
            id: TEST_USER_ID,
            email: TEST_EMAIL,
            email_confirmed_at: null,
            confirmed_at: null,
          },
        },
        error: null,
      });
      mockAuthResend.mockResolvedValueOnce({ error: null });
      mockEncryptSignupSecret.mockReturnValueOnce({
        ciphertext: 'enc_payload',
        iv: 'test_iv',
      });

      const res = await request(app)
        .post('/v1/billing/demo-signup')
        .send({
          email: TEST_EMAIL,
          password: 'StrongPass1',
          acceptedTerms: true,
          wizardState,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(typeof res.body.resendToken).toBe('string');
      expect(mockAdminCreateUser).not.toHaveBeenCalled();
      expect(mockAdminUpdateUserById).toHaveBeenCalledWith(
        TEST_USER_ID,
        expect.objectContaining({
          password: 'StrongPass1',
          user_metadata: expect.objectContaining({
            demo_signup: true,
            auth_flow_origin: 'demo',
            demo_wizard_state: wizardState,
            terms_privacy_accepted_at: expect.any(String),
          }),
        })
      );
      expect(mockAuthResend).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'signup',
          email: TEST_EMAIL,
        })
      );
    });
  });

  describe('POST /v1/billing/send-demo-confirmation', () => {
    it('rejects resend without a valid demo confirmation token', async () => {
      const res = await request(app)
        .post('/v1/billing/send-demo-confirmation')
        .send({
          email: TEST_EMAIL,
          resendToken: 'invalid-token',
        });

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('Invalid or expired token');
      expect(mockAuthResend).not.toHaveBeenCalled();
    });

    it('returns a login prompt when the demo email is already confirmed', async () => {
      mockRpc.mockResolvedValueOnce({
        data: [
          {
            id: TEST_USER_ID,
            email: TEST_EMAIL,
            email_confirmed_at: new Date().toISOString(),
            confirmed_at: null,
          },
        ],
        error: null,
      });

      const validResendToken = Buffer.from(JSON.stringify({
        ciphertext: 'enc_payload',
        iv: 'test_iv',
      }), 'utf8').toString('base64url');
      mockDecryptSignupSecret.mockReturnValueOnce(JSON.stringify({
        email: TEST_EMAIL,
        exp: Date.now() + 60_000,
      }));

      const res = await request(app)
        .post('/v1/billing/send-demo-confirmation')
        .send({
          email: TEST_EMAIL,
          resendToken: validResendToken,
        });

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Email has already been confirmed. Please log in.');
      expect(mockAuthResend).not.toHaveBeenCalled();
    });
  });

  // ========================================================================
  // GET /v1/billing/checkout-result/:sessionId
  // ========================================================================
  describe('GET /v1/billing/checkout-result/:sessionId', () => {
    it('returns ready=false when provisioning is pending', async () => {
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValueOnce({
        data: {
          status: 'pending_checkout',
          signup_token_hash: 'hashed_token',
          signup_token_expires_at: new Date(Date.now() + 3600000).toISOString(),
          created_user_id: null,
          consumed_at: null,
        },
        error: null,
      });

      mockVerifySignupToken.mockReturnValue(true);

      const res = await request(app)
        .get('/v1/billing/checkout-result/cs_pending_123?st=raw_token');

      expect(res.status).toBe(200);
      expect(res.body.ready).toBe(false);
    });

    it('returns verify-email redirect for unconfirmed created users without expiring the signup token', async () => {
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValueOnce({
        data: {
          status: 'consumed',
          email: 'new@example.com',
          signup_token_hash: 'hashed_token',
          signup_token_expires_at: new Date(Date.now() + 3600000).toISOString(),
          created_user_id: TEST_USER_ID,
          consumed_at: new Date().toISOString(),
        },
        error: null,
      });

      mockVerifySignupToken.mockReturnValue(true);
      mockAdminGetUserById.mockResolvedValueOnce({
        data: {
          user: {
            id: TEST_USER_ID,
            email: 'new@example.com',
            email_confirmed_at: null,
            confirmed_at: null,
          },
        },
        error: null,
      });

      const res = await request(app)
        .get('/v1/billing/checkout-result/cs_done_123?st=raw_token');

      expect(res.status).toBe(200);
      expect(res.body.ready).toBe(true);
      expect(res.body.redirectUrl).toContain('http://localhost:3000/verify-email');
      expect(res.body.redirectUrl).toContain('session_id=cs_done_123');
      expect(res.body.redirectUrl).toContain('st=raw_token');
      expect(mockUpdate).not.toHaveBeenCalled();
    });

    it('returns login redirect when created user is already email-confirmed', async () => {
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValueOnce({
        data: {
          status: 'consumed',
          email: 'new@example.com',
          signup_token_hash: 'hashed_token',
          signup_token_expires_at: new Date(Date.now() + 3600000).toISOString(),
          created_user_id: TEST_USER_ID,
          consumed_at: new Date().toISOString(),
        },
        error: null,
      });

      mockVerifySignupToken.mockReturnValue(true);

      // Mock token expiry update
      mockFrom.mockReturnValueOnce({ update: mockUpdate });
      mockUpdate.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockResolvedValueOnce({ error: null });

      mockAdminGetUserById.mockResolvedValueOnce({
        data: {
          user: {
            id: TEST_USER_ID,
            email: 'new@example.com',
            email_confirmed_at: new Date().toISOString(),
            confirmed_at: null,
          },
        },
        error: null,
      });

      const res = await request(app)
        .get('/v1/billing/checkout-result/cs_done_123?st=raw_token');

      expect(res.status).toBe(200);
      expect(res.body.ready).toBe(true);
      expect(res.body.redirectUrl).toContain('/login?success=Account+created.+Please+sign+in.');
    });

    it('returns verify-email redirect with safe context when existing account is unconfirmed', async () => {
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValueOnce({
        data: {
          status: 'existing_unconfirmed',
          email: 'new@example.com',
          signup_token_hash: 'hashed_token',
          signup_token_expires_at: new Date(Date.now() + 3600000).toISOString(),
          created_user_id: TEST_USER_ID,
          consumed_at: new Date().toISOString(),
        },
        error: null,
      });

      mockVerifySignupToken.mockReturnValue(true);

      const res = await request(app)
        .get('/v1/billing/checkout-result/cs_done_123?st=raw_token');

      expect(res.status).toBe(200);
      expect(res.body.ready).toBe(true);
      expect(res.body.redirectUrl).toContain('/verify-email');
      expect(res.body.redirectUrl).toContain('session_id=cs_done_123');
      expect(res.body.redirectUrl).toContain('st=raw_token');
      expect(res.body.redirectUrl).toContain('email_hint=');
      expect(res.body.redirectUrl).not.toContain('new@example.com');
      expect(mockUpdate).not.toHaveBeenCalled();
    });

    it('rejects invalid signup token', async () => {
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValueOnce({
        data: {
          status: 'consumed',
          signup_token_hash: 'hashed_token',
          signup_token_expires_at: new Date(Date.now() + 3600000).toISOString(),
          created_user_id: TEST_USER_ID,
          consumed_at: new Date().toISOString(),
        },
        error: null,
      });

      mockVerifySignupToken.mockReturnValue(false);

      const res = await request(app)
        .get('/v1/billing/checkout-result/cs_done_123?st=wrong_token');

      expect(res.status).toBe(403);
    });

    it('returns 404 for unknown session', async () => {
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValueOnce({ data: null, error: null });

      const res = await request(app)
        .get('/v1/billing/checkout-result/cs_unknown?st=any_token');

      expect(res.status).toBe(404);
    });
  });

  describe('POST /v1/billing/resend-confirmation', () => {
    it('resends confirmation using checkout token context without exposing account state', async () => {
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValueOnce({
        data: {
          stripe_checkout_session_id: 'cs_done_123',
          email: 'new@example.com',
          status: 'existing_unconfirmed',
          signup_token_hash: 'hashed_token',
          signup_token_expires_at: new Date(Date.now() + 3600000).toISOString(),
          created_user_id: TEST_USER_ID,
        },
        error: null,
      });

      mockVerifySignupToken.mockReturnValue(true);
      mockAdminGetUserById.mockResolvedValueOnce({
        data: {
          user: {
            id: TEST_USER_ID,
            email: 'new@example.com',
            email_confirmed_at: null,
            confirmed_at: null,
          },
        },
        error: null,
      });
      mockAuthResend.mockResolvedValueOnce({ error: null });

      const res = await request(app)
        .post('/v1/billing/resend-confirmation')
        .send({ sessionId: 'cs_done_123', signupToken: 'raw_token' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(mockAuthResend).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'signup',
          email: 'new@example.com',
        })
      );
    });

    it('returns 409 when account setup is still pending and no auth user is available yet', async () => {
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValueOnce({
        data: {
          stripe_checkout_session_id: 'cs_pending_123',
          email: 'new@example.com',
          status: 'pending_checkout',
          signup_token_hash: 'hashed_token',
          signup_token_expires_at: new Date(Date.now() + 3600000).toISOString(),
          created_user_id: null,
        },
        error: null,
      });

      mockVerifySignupToken.mockReturnValue(true);
      mockCheckoutSessionsRetrieve.mockResolvedValue({
        id: 'cs_pending_123',
        status: 'open',
        payment_status: 'unpaid',
        metadata: {
          signupFlow: 'start_signup',
          planCode: 'base_monthly',
        },
      });

      const res = await request(app)
        .post('/v1/billing/resend-confirmation')
        .send({ sessionId: 'cs_pending_123', signupToken: 'raw_token' });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/Account setup is still in progress/i);
      expect(mockAuthResend).not.toHaveBeenCalled();
    });

    it('returns a login prompt when the paid signup email is already confirmed', async () => {
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValueOnce({
        data: {
          stripe_checkout_session_id: 'cs_done_123',
          email: 'new@example.com',
          status: 'consumed',
          signup_token_hash: 'hashed_token',
          signup_token_expires_at: new Date(Date.now() + 3600000).toISOString(),
          created_user_id: TEST_USER_ID,
        },
        error: null,
      });

      mockVerifySignupToken.mockReturnValue(true);
      mockAdminGetUserById.mockResolvedValueOnce({
        data: {
          user: {
            id: TEST_USER_ID,
            email: 'new@example.com',
            email_confirmed_at: new Date().toISOString(),
            confirmed_at: null,
          },
        },
        error: null,
      });

      const res = await request(app)
        .post('/v1/billing/resend-confirmation')
        .send({ sessionId: 'cs_done_123', signupToken: 'raw_token' });

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Email has already been confirmed. Please log in.');
      expect(mockAuthResend).not.toHaveBeenCalled();
    });
  });

  // ========================================================================
  // POST /v1/billing/portal
  // ========================================================================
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

  // ========================================================================
  // POST /v1/billing/webhook
  // ========================================================================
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

    it('processes checkout.session.completed for authenticated user', async () => {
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

    it('provisions user from signup intent on checkout.session.completed (start-signup flow)', async () => {
      const eventId = 'evt_signup_provision';
      const sessionData = {
        id: 'cs_signup_123',
        customer: 'cus_new_user',
        subscription: 'sub_new',
        metadata: { planCode: 'base_monthly', signupFlow: 'start_signup' },
      };

      // webhook events insert
      mockFrom.mockReturnValueOnce({ insert: mockInsert });
      mockInsert.mockResolvedValue({ error: null });

      // load signup intent
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValueOnce({
        data: {
          stripe_checkout_session_id: 'cs_signup_123',
          email: 'new@example.com',
          plan_code: 'base_monthly',
          first_name: null,
          last_name: null,
          date_of_birth: null,
          password_ciphertext: 'enc_pass',
          password_iv: 'test_iv',
          consumed_at: null,
        },
        error: null,
      });

      mockDecryptSignupSecret.mockReturnValue('StrongPass1');

      // createUser
      mockAdminCreateUser.mockResolvedValue({
        data: { user: { id: TEST_USER_ID } },
        error: null,
      });

      // ensureProfileForUser: select existing profile (none), then insert
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValueOnce({ data: null, error: null });

      mockFrom.mockReturnValueOnce({ insert: mockInsert });
      mockInsert.mockResolvedValueOnce({ error: null });

      // upsert entitlement
      mockFrom.mockReturnValueOnce({ upsert: mockUpsert });
      mockUpsert.mockResolvedValueOnce({ error: null });

      // auth.resend for confirmation email
      mockAuthResend.mockResolvedValueOnce({ error: null });

      // mark intent consumed
      mockFrom.mockReturnValueOnce({ update: mockUpdate });
      mockUpdate.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockResolvedValueOnce({ error: null });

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
      expect(res.body.processed).toBe(true);
      expect(mockAdminCreateUser).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'new@example.com',
          password: 'StrongPass1',
          email_confirm: false,
          user_metadata: expect.objectContaining({
            auth_flow_origin: 'paid_signup',
          }),
        })
      );
      expect(mockAuthResend).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'signup',
          email: 'new@example.com',
        })
      );
    });

    it('provisions entitlement for an existing confirmed account after start-signup checkout collision', async () => {
      const eventId = 'evt_signup_existing_account';
      const sessionData = {
        id: 'cs_signup_existing',
        customer: 'cus_existing_user',
        subscription: 'sub_existing',
        metadata: { planCode: 'base_monthly', signupFlow: 'start_signup' },
      };

      mockFrom.mockReturnValueOnce({ insert: mockInsert });
      mockInsert.mockResolvedValue({ error: null });

      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValueOnce({
        data: {
          stripe_checkout_session_id: 'cs_signup_existing',
          email: 'existing@example.com',
          plan_code: 'base_monthly',
          password_ciphertext: 'enc_pass',
          password_iv: 'test_iv',
          consumed_at: null,
        },
        error: null,
      });

      mockDecryptSignupSecret.mockReturnValue('StrongPass1');
      mockAdminCreateUser.mockResolvedValueOnce({
        data: { user: null },
        error: { message: 'User already registered' },
      });

      mockRpc.mockResolvedValueOnce({
        data: [
          {
            id: TEST_USER_ID,
            email: 'existing@example.com',
            email_confirmed_at: new Date().toISOString(),
            confirmed_at: null,
          },
        ],
        error: null,
      });

      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValueOnce({ data: null, error: null });

      mockFrom.mockReturnValueOnce({ insert: mockInsert });
      mockInsert.mockResolvedValueOnce({ error: null });

      mockFrom.mockReturnValueOnce({ upsert: mockUpsert });
      mockUpsert.mockResolvedValueOnce({ error: null });

      mockFrom.mockReturnValueOnce({ update: mockUpdate });
      mockUpdate.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockResolvedValueOnce({ error: null });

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
      expect(res.body.processed).toBe(true);
      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: TEST_USER_ID,
          stripe_customer_id: 'cus_existing_user',
          stripe_subscription_id: 'sub_existing',
          plan_code: 'base_monthly',
        })
      );
      expect(mockAuthResend).not.toHaveBeenCalled();
      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'existing_confirmed',
          created_user_id: TEST_USER_ID,
          consumed_at: expect.any(String),
          password_ciphertext: null,
          password_iv: null,
          updated_at: expect.any(String),
        })
      );
    });

    it('clears signup secrets when duplicate checkout collision cannot be recovered', async () => {
      const eventId = 'evt_signup_existing_missing_user';
      const sessionData = {
        id: 'cs_signup_existing_missing_user',
        customer: 'cus_existing_user',
        subscription: 'sub_existing',
        metadata: { planCode: 'base_monthly', signupFlow: 'start_signup' },
      };

      mockFrom.mockReturnValueOnce({ insert: mockInsert });
      mockInsert.mockResolvedValue({ error: null });

      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValueOnce({
        data: {
          stripe_checkout_session_id: 'cs_signup_existing_missing_user',
          email: 'existing@example.com',
          plan_code: 'base_monthly',
          password_ciphertext: 'enc_pass',
          password_iv: 'test_iv',
          consumed_at: null,
        },
        error: null,
      });

      mockDecryptSignupSecret.mockReturnValue('StrongPass1');
      mockAdminCreateUser.mockResolvedValueOnce({
        data: { user: null },
        error: { message: 'User already registered' },
      });
      mockRpc.mockResolvedValueOnce({ data: [], error: null });

      mockFrom.mockReturnValueOnce({ update: mockUpdate });
      mockUpdate.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockResolvedValueOnce({ error: null });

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
      expect(res.body.processed).toBe(true);
      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'error_duplicate',
          password_ciphertext: null,
          password_iv: null,
          updated_at: expect.any(String),
        })
      );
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

  // ========================================================================
  // GET /v1/billing/status
  // ========================================================================
  describe('GET /v1/billing/status', () => {
    const createEqMock = () => {
      const chain: Record<string, MockFn> = {
        eq: jest.fn(() => chain),
        single: mockSingle,
      };
      return jest.fn(() => chain);
    };

    it('returns entitlement + usage + limits for current month', async () => {
      const chainableEq = createEqMock();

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
        })
        .mockResolvedValueOnce({
          data: {
            usage_count: 12,
          },
          error: null,
        });

      const res = await request(app)
        .get('/v1/billing/status')
        .set('Authorization', 'Bearer valid-token');
      expect(res.status).toBe(200);
      expect(res.headers['cache-control']).toBe('private, no-store, max-age=0, must-revalidate');
      expect(res.body.entitlement.planCode).toBe('premium_monthly');
      expect(res.body.usage.minutesUsed).toBeGreaterThanOrEqual(0);
      expect(res.body.featureUsage.aiScenarioUnitsUsed).toBe(12);
      expect(res.body.limits).toBeDefined();
      expect(res.body.limits.aiScenarioUnitsPerWeek).toBe(100);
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
          current_period_end: '2025-12-01T00:00:00Z',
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
