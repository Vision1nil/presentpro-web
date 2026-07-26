export const RATES_PER_MILLION = {
  'gemini-2.5-flash': { input: 0.30, audioInput: 1.00, output: 2.50 },
  'gemini-3.1-flash-lite': { input: 0.25, audioInput: 0.50, output: 1.50 },
  'gemini-3.5-flash': { input: 1.50, output: 9.00 },
} as const;

export interface EstimateGeminiCostInput {
  model: string;
  inputTokens: number;
  outputTokens: number;
  audioInputTokens?: number;
}

export function hasGeminiModelPricing(model: string): boolean {
  return model in RATES_PER_MILLION;
}

export function estimateGeminiCostUsd(input: EstimateGeminiCostInput): number {
  const { model, inputTokens, outputTokens, audioInputTokens = 0 } = input;
  const rates = RATES_PER_MILLION[model as keyof typeof RATES_PER_MILLION];

  if (!rates) {
    return 0;
  }

  const textInputCost = (inputTokens / 1_000_000) * rates.input;
  const audioRate = 'audioInput' in rates ? rates.audioInput : rates.input;
  const audioInputCost = (audioInputTokens / 1_000_000) * audioRate;

  const outputCost = (outputTokens / 1_000_000) * rates.output;

  return textInputCost + audioInputCost + outputCost;
}
