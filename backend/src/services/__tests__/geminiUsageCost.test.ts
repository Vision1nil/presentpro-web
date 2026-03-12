import { describe, it, expect, jest, beforeEach } from '@jest/globals';

const mockRecordUsageCostEvent = jest.fn() as any;

jest.unstable_mockModule('../usageCostEvents.js', () => ({
  recordUsageCostEvent: mockRecordUsageCostEvent,
}));

const { recordGeminiUsageCost } = await import('../geminiUsageCost.js');

describe('recordGeminiUsageCost', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('extracts token usage metadata and records computed cost', async () => {
    mockRecordUsageCostEvent.mockResolvedValue(undefined);

    await recordGeminiUsageCost({
      userId: 'user-123',
      source: 'gemini_coach_chat_reply',
      model: 'gemini-3-flash-preview',
      usageMetadata: {
        promptTokenCount: 1_000,
        candidatesTokenCount: 500,
      },
      meta: { sessionId: 'session-123' },
    });

    expect(mockRecordUsageCostEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-123',
        source: 'gemini_coach_chat_reply',
        model: 'gemini-3-flash-preview',
        inputTokens: 1_000,
        outputTokens: 500,
        audioInputTokens: 0,
        estimatedCostUsd: 0.002,
        meta: expect.objectContaining({
          sessionId: 'session-123',
          fallback_estimate: false,
          pricing_model_known: true,
        }),
      })
    );
  });

  it('writes zero-token fallback metadata when usage metadata is missing', async () => {
    mockRecordUsageCostEvent.mockResolvedValue(undefined);

    await recordGeminiUsageCost({
      userId: 'user-456',
      source: 'gemini_session_label',
      model: 'gemini-2.0-flash',
      usageMetadata: null,
    });

    expect(mockRecordUsageCostEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-456',
        source: 'gemini_session_label',
        model: 'gemini-2.0-flash',
        inputTokens: 0,
        outputTokens: 0,
        audioInputTokens: 0,
        estimatedCostUsd: 0,
        meta: expect.objectContaining({
          fallback_estimate: true,
          pricing_model_known: true,
        }),
      })
    );
  });

  it('marks partial usage metadata as fallback estimate', async () => {
    mockRecordUsageCostEvent.mockResolvedValue(undefined);

    await recordGeminiUsageCost({
      userId: 'user-654',
      source: 'gemini_coach_chat_reply',
      model: 'gemini-2.0-flash',
      usageMetadata: {
        promptTokenCount: 1200,
      },
    });

    expect(mockRecordUsageCostEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-654',
        source: 'gemini_coach_chat_reply',
        model: 'gemini-2.0-flash',
        inputTokens: 1200,
        outputTokens: 0,
        meta: expect.objectContaining({
          fallback_estimate: true,
          pricing_model_known: true,
        }),
      })
    );
  });

  it('uses prompt token modality breakdown to avoid double counting audio prompt tokens', async () => {
    mockRecordUsageCostEvent.mockResolvedValue(undefined);

    await recordGeminiUsageCost({
      userId: 'user-999',
      source: 'gemini_transcribe_fallback',
      model: 'gemini-2.5-flash-lite',
      usageMetadata: {
        promptTokenCount: 1_200,
        candidatesTokenCount: 300,
        promptTokensDetails: [
          { modality: 'AUDIO', tokenCount: 1_000 },
          { modality: 'TEXT', tokenCount: 200 },
        ],
      },
    });

    expect(mockRecordUsageCostEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-999',
        source: 'gemini_transcribe_fallback',
        model: 'gemini-2.5-flash-lite',
        inputTokens: 200,
        audioInputTokens: 1_000,
        outputTokens: 300,
        meta: expect.objectContaining({
          fallback_estimate: false,
          pricing_model_known: true,
        }),
      })
    );
    const callArg = mockRecordUsageCostEvent.mock.calls[0]?.[0];
    expect(callArg?.estimatedCostUsd).toBeCloseTo(0.00044, 12);
  });

  it('marks unknown models as pricing_model_known=false', async () => {
    mockRecordUsageCostEvent.mockResolvedValue(undefined);

    await recordGeminiUsageCost({
      userId: 'user-789',
      source: 'gemini_custom_unknown',
      model: 'gemini-unknown-next',
      usageMetadata: {
        promptTokenCount: 10_000,
        candidatesTokenCount: 2_000,
      },
    });

    expect(mockRecordUsageCostEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'gemini-unknown-next',
        estimatedCostUsd: 0,
        meta: expect.objectContaining({
          pricing_model_known: false,
          fallback_estimate: false,
        }),
      })
    );
  });

  it('falls back to responseTokenCount when candidatesTokenCount is zero', async () => {
    mockRecordUsageCostEvent.mockResolvedValue(undefined);

    await recordGeminiUsageCost({
      userId: 'user-222',
      source: 'gemini_coach_chat_reply',
      model: 'gemini-3-flash-preview',
      usageMetadata: {
        promptTokenCount: 1_000,
        candidatesTokenCount: 0,
        responseTokenCount: 250,
      },
    });

    expect(mockRecordUsageCostEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-222',
        inputTokens: 1_000,
        outputTokens: 250,
        meta: expect.objectContaining({
          fallback_estimate: false,
          pricing_model_known: true,
        }),
      })
    );
  });
});
