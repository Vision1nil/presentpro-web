import { estimateGeminiCostUsd, hasGeminiModelPricing } from './geminiCost.js';
import { recordUsageCostEvent } from './usageCostEvents.js';

interface ParsedUsageTokens {
  inputTokens: number;
  outputTokens: number;
  audioInputTokens: number;
  fallbackEstimate: boolean;
}

export interface RecordGeminiUsageCostInput {
  userId: string;
  source: string;
  model: string;
  usageMetadata?: unknown;
  meta?: Record<string, unknown>;
}

function toNonNegativeNumber(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, value);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function hasFiniteNumberField(usageMetadata: Record<string, unknown>, field: string): boolean {
  return typeof usageMetadata[field] === 'number' && Number.isFinite(usageMetadata[field] as number);
}

function extractPromptTokensDetails(usageMetadata: Record<string, unknown>): {
  textPromptTokens: number;
  audioPromptTokens: number;
  hasTextPromptTokens: boolean;
  hasAudioPromptTokens: boolean;
} {
  const promptTokensDetails = usageMetadata.promptTokensDetails;
  if (!Array.isArray(promptTokensDetails)) {
    return {
      textPromptTokens: 0,
      audioPromptTokens: 0,
      hasTextPromptTokens: false,
      hasAudioPromptTokens: false,
    };
  }

  let textPromptTokens = 0;
  let audioPromptTokens = 0;
  let hasTextPromptTokens = false;
  let hasAudioPromptTokens = false;

  for (const detail of promptTokensDetails) {
    if (!isObject(detail)) {
      continue;
    }
    if (typeof detail.tokenCount !== 'number' || !Number.isFinite(detail.tokenCount)) {
      continue;
    }
    const tokenCount = Math.max(0, detail.tokenCount);
    const modality = String(detail.modality || '').toLowerCase();
    if (modality === 'audio') {
      audioPromptTokens += tokenCount;
      hasAudioPromptTokens = true;
      continue;
    }
    textPromptTokens += tokenCount;
    hasTextPromptTokens = true;
  }

  return {
    textPromptTokens,
    audioPromptTokens,
    hasTextPromptTokens,
    hasAudioPromptTokens,
  };
}

function parseUsageTokens(usageMetadata: unknown): ParsedUsageTokens {
  if (!isObject(usageMetadata)) {
    return {
      inputTokens: 0,
      outputTokens: 0,
      audioInputTokens: 0,
      fallbackEstimate: true,
    };
  }

  const hasPromptTokenCount = hasFiniteNumberField(usageMetadata, 'promptTokenCount');
  const promptTokenCount = toNonNegativeNumber(usageMetadata.promptTokenCount);
  const detailsBreakdown = extractPromptTokensDetails(usageMetadata);

  const hasDirectAudioPromptTokens = (
    hasFiniteNumberField(usageMetadata, 'audioInputTokenCount')
    || hasFiniteNumberField(usageMetadata, 'audioPromptTokenCount')
    || hasFiniteNumberField(usageMetadata, 'audioTokenCount')
  );
  const directAudioPromptTokens = Math.max(
    toNonNegativeNumber(usageMetadata.audioInputTokenCount),
    toNonNegativeNumber(usageMetadata.audioPromptTokenCount),
    toNonNegativeNumber(usageMetadata.audioTokenCount),
  );

  const audioInputTokens = detailsBreakdown.hasAudioPromptTokens
    ? detailsBreakdown.audioPromptTokens
    : (hasDirectAudioPromptTokens ? directAudioPromptTokens : 0);

  const inputTokens = detailsBreakdown.hasTextPromptTokens
    ? detailsBreakdown.textPromptTokens
    : (hasPromptTokenCount ? Math.max(promptTokenCount - audioInputTokens, 0) : 0);

  const hasCandidateTokenCount = hasFiniteNumberField(usageMetadata, 'candidatesTokenCount');
  const hasResponseTokenCount = hasFiniteNumberField(usageMetadata, 'responseTokenCount');
  const hasOutputUsageMetadata = hasCandidateTokenCount || hasResponseTokenCount;
  const candidateTokenCount = toNonNegativeNumber(usageMetadata.candidatesTokenCount);
  const responseTokenCount = toNonNegativeNumber(usageMetadata.responseTokenCount);
  const outputTokens = hasCandidateTokenCount
    ? (candidateTokenCount > 0 ? candidateTokenCount : responseTokenCount)
    : responseTokenCount;

  const hasInputUsageMetadata = (
    hasPromptTokenCount
    || detailsBreakdown.hasTextPromptTokens
    || detailsBreakdown.hasAudioPromptTokens
    || hasDirectAudioPromptTokens
  );

  return {
    inputTokens,
    outputTokens,
    audioInputTokens,
    fallbackEstimate: !(hasInputUsageMetadata && hasOutputUsageMetadata),
  };
}

export async function recordGeminiUsageCost(input: RecordGeminiUsageCostInput): Promise<void> {
  const { inputTokens, outputTokens, audioInputTokens, fallbackEstimate } = parseUsageTokens(input.usageMetadata);
  const pricingModelKnown = hasGeminiModelPricing(input.model);
  const estimatedCostUsd = estimateGeminiCostUsd({
    model: input.model,
    inputTokens,
    outputTokens,
    audioInputTokens,
  });

  await recordUsageCostEvent({
    userId: input.userId,
    source: input.source,
    model: input.model,
    inputTokens,
    outputTokens,
    audioInputTokens,
    estimatedCostUsd,
    meta: {
      ...(input.meta ?? {}),
      fallback_estimate: fallbackEstimate,
      pricing_model_known: pricingModelKnown,
    },
  });
}
