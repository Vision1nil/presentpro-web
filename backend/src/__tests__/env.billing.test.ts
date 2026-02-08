import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';

const ORIGINAL_ENV = { ...process.env };

beforeEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe('billing env validation', () => {
  it('requires Stripe plan IDs when STRIPE_SECRET_KEY is set', async () => {
    process.env.STRIPE_SECRET_KEY = 'sk_test_123';
    delete process.env.STRIPE_PRICE_BASE_MONTHLY;
    const { env } = await import('../env.js');
    expect(() => env()).toThrow();
  });
});
