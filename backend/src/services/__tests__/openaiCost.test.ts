import { describe, expect, it } from '@jest/globals';
import { estimateOpenAICostUsd } from '../openaiCost.js';

describe('estimateOpenAICostUsd', () => {
  it('calculates gpt-5-mini cost from input and output tokens', () => {
    const usd = estimateOpenAICostUsd({
      model: 'gpt-5-mini',
      inputTokens: 1_000_000,
      outputTokens: 1_000_000,
    });

    expect(usd).toBe(2.25);
  });

  it('returns 0 for unknown models', () => {
    const usd = estimateOpenAICostUsd({
      model: 'gpt-unknown',
      inputTokens: 1_000_000,
      outputTokens: 1_000_000,
    });

    expect(usd).toBe(0);
  });
});
