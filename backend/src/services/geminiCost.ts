const RATES_PER_MILLION = {
  'gemini-2.0-flash': { input: 0.10, output: 0.40 },
  'gemini-2.5-flash-lite': { input: 0.10, audioInput: 0.30, output: 0.40 },
  'gemini-3-flash-preview': { input: 0.50, output: 3.00 },
} as const;

export interface EstimateGeminiCostInput {
  model: string;
  inputTokens: number;
  outputTokens: number;
  audioInputTokens?: number;
}

export function estimateGeminiCostUsd(input: EstimateGeminiCostInput): number {
  const { model, inputTokens, outputTokens, audioInputTokens = 0 } = input;
  const rates = RATES_PER_MILLION[model as keyof typeof RATES_PER_MILLION];

  if (!rates) {
    return 0;
  }

  let inputCost = 0;
  if (audioInputTokens > 0 && 'audioInput' in rates) {
    inputCost = (audioInputTokens / 1_000_000) * rates.audioInput;
  } else {
    inputCost = (inputTokens / 1_000_000) * rates.input;
  }

  const outputCost = (outputTokens / 1_000_000) * rates.output;

  return inputCost + outputCost;
}
