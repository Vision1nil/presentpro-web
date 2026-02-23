import { describe, it, expect } from '@jest/globals';
import { estimateGeminiCostUsd } from '../geminiCost.js';

describe('estimateGeminiCostUsd', () => {
  it('calculates gemini-3-flash-preview cost from input/output tokens', () => {
    const usd = estimateGeminiCostUsd({ model: 'gemini-3-flash-preview', inputTokens: 1_000_000, outputTokens: 1_000_000 });
    expect(usd).toBe(3.5);
  });

  it('calculates gemini-2.0-flash cost correctly', () => {
    const usd = estimateGeminiCostUsd({ model: 'gemini-2.0-flash', inputTokens: 1_000_000, outputTokens: 1_000_000 });
    expect(usd).toBe(0.5);
  });

  it('uses text input pricing for gemini-2.5-flash-lite when only inputTokens provided', () => {
    const usd = estimateGeminiCostUsd({ model: 'gemini-2.5-flash-lite', inputTokens: 1_000_000, outputTokens: 0 });
    expect(usd).toBe(0.1);
  });

  it('uses audio input pricing for gemini-2.5-flash-lite when audio tokens provided', () => {
    const usd = estimateGeminiCostUsd({ model: 'gemini-2.5-flash-lite', inputTokens: 0, audioInputTokens: 1_000_000, outputTokens: 0 });
    expect(usd).toBe(0.3);
  });

  it('adds both text and audio prompt costs for gemini-2.5-flash-lite', () => {
    const usd = estimateGeminiCostUsd({
      model: 'gemini-2.5-flash-lite',
      inputTokens: 1_000_000,
      audioInputTokens: 1_000_000,
      outputTokens: 0,
    });
    expect(usd).toBe(0.4);
  });

  it('falls back to text input rate for audio tokens when model has no audio-specific rate', () => {
    const usd = estimateGeminiCostUsd({
      model: 'gemini-2.0-flash',
      inputTokens: 0,
      audioInputTokens: 1_000_000,
      outputTokens: 0,
    });
    expect(usd).toBe(0.1);
  });

  it('returns 0 for unknown model', () => {
    const usd = estimateGeminiCostUsd({ model: 'unknown-model', inputTokens: 1_000_000, outputTokens: 1_000_000 });
    expect(usd).toBe(0);
  });

  it('handles zero tokens', () => {
    const usd = estimateGeminiCostUsd({ model: 'gemini-3-flash-preview', inputTokens: 0, outputTokens: 0 });
    expect(usd).toBe(0);
  });
});
