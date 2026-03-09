import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

const ORIGINAL_ENV = { ...process.env };

beforeEach(() => {
  process.env = { ...ORIGINAL_ENV };
  jest.resetModules();
});

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe('AI provider env validation', () => {
  it('accepts optional OpenAI env vars when provided', async () => {
    process.env.OPENAI_API_KEY = 'sk-test-openai';

    const { env } = await import('../env.js');

    expect(env().OPENAI_API_KEY).toBe('sk-test-openai');
  });
});
