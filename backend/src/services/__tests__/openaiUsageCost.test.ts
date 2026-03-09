import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockRecordUsageCostEvent = jest.fn() as any;

jest.unstable_mockModule('../usageCostEvents.js', () => ({
  recordUsageCostEvent: mockRecordUsageCostEvent,
}));

const { recordOpenAIUsageCost } = await import('../openaiUsageCost.js');

describe('recordOpenAIUsageCost', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('records computed cost from chat completions usage metadata', async () => {
    mockRecordUsageCostEvent.mockResolvedValue(undefined);

    await recordOpenAIUsageCost({
      userId: 'user-123',
      source: 'openai_session_label_fallback',
      model: 'gpt-5-mini',
      usageMetadata: {
        prompt_tokens: 1_000,
        completion_tokens: 500,
      },
      meta: { sessionId: 'session-123' },
    });

    expect(mockRecordUsageCostEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-123',
        source: 'openai_session_label_fallback',
        model: 'gpt-5-mini',
        inputTokens: 1_000,
        outputTokens: 500,
        estimatedCostUsd: 0.00125,
        meta: expect.objectContaining({
          sessionId: 'session-123',
          fallback_estimate: false,
          pricing_model_known: true,
        }),
      })
    );
  });

  it('supports responses-style usage metadata', async () => {
    mockRecordUsageCostEvent.mockResolvedValue(undefined);

    await recordOpenAIUsageCost({
      userId: 'user-456',
      source: 'openai_pdf_extract_fallback',
      model: 'gpt-5-mini',
      usageMetadata: {
        input_tokens: 2_000,
        output_tokens: 250,
      },
    });

    expect(mockRecordUsageCostEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-456',
        inputTokens: 2_000,
        outputTokens: 250,
        meta: expect.objectContaining({
          fallback_estimate: false,
          pricing_model_known: true,
        }),
      })
    );
  });

  it('records zero-token fallback metadata when usage metadata is missing', async () => {
    mockRecordUsageCostEvent.mockResolvedValue(undefined);

    await recordOpenAIUsageCost({
      userId: 'user-789',
      source: 'openai_session_label_fallback',
      model: 'gpt-5-mini',
      usageMetadata: null,
    });

    expect(mockRecordUsageCostEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-789',
        inputTokens: 0,
        outputTokens: 0,
        estimatedCostUsd: 0,
        meta: expect.objectContaining({
          fallback_estimate: true,
          pricing_model_known: true,
        }),
      })
    );
  });
});
