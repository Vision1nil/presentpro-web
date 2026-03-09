import { estimateOpenAICostUsd, hasOpenAIModelPricing } from './openaiCost.js';
import { recordUsageCostEvent } from './usageCostEvents.js';

export interface RecordOpenAIUsageCostInput {
  userId: string;
  source: string;
  model: string;
  usageMetadata?: unknown;
  meta?: Record<string, unknown>;
}

interface ParsedUsageTokens {
  inputTokens: number;
  outputTokens: number;
  fallbackEstimate: boolean;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function toNonNegativeNumber(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0;
  }

  return Math.max(0, value);
}

function parseUsageTokens(usageMetadata: unknown): ParsedUsageTokens {
  if (!isObject(usageMetadata)) {
    return {
      inputTokens: 0,
      outputTokens: 0,
      fallbackEstimate: true,
    };
  }

  const inputTokens = Math.max(
    toNonNegativeNumber(usageMetadata.prompt_tokens),
    toNonNegativeNumber(usageMetadata.input_tokens),
  );
  const outputTokens = Math.max(
    toNonNegativeNumber(usageMetadata.completion_tokens),
    toNonNegativeNumber(usageMetadata.output_tokens),
  );

  return {
    inputTokens,
    outputTokens,
    fallbackEstimate: inputTokens === 0 && outputTokens === 0,
  };
}

export async function recordOpenAIUsageCost(input: RecordOpenAIUsageCostInput): Promise<void> {
  const { inputTokens, outputTokens, fallbackEstimate } = parseUsageTokens(input.usageMetadata);
  const pricingModelKnown = hasOpenAIModelPricing(input.model);

  await recordUsageCostEvent({
    userId: input.userId,
    source: input.source,
    model: input.model,
    inputTokens,
    outputTokens,
    estimatedCostUsd: estimateOpenAICostUsd({
      model: input.model,
      inputTokens,
      outputTokens,
    }),
    meta: {
      ...(input.meta ?? {}),
      fallback_estimate: fallbackEstimate,
      pricing_model_known: pricingModelKnown,
    },
  });
}
