export const OPENAI_RATES_PER_MILLION = {
  'gpt-5-mini': { input: 0.25, output: 2.0 },
} as const;

export interface EstimateOpenAICostInput {
  model: string;
  inputTokens: number;
  outputTokens: number;
}

export function hasOpenAIModelPricing(model: string): boolean {
  return model in OPENAI_RATES_PER_MILLION;
}

export function estimateOpenAICostUsd(input: EstimateOpenAICostInput): number {
  const rates = OPENAI_RATES_PER_MILLION[input.model as keyof typeof OPENAI_RATES_PER_MILLION];
  if (!rates) {
    return 0;
  }

  return (
    (input.inputTokens / 1_000_000) * rates.input
    + (input.outputTokens / 1_000_000) * rates.output
  );
}
