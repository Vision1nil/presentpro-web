export interface TranscriptTokenLike {
  timeOffsetSeconds: number;
  durationSeconds?: number;
}

// AssemblyAI PAYG baseline for Universal models (checked Feb 11, 2026).
// Keep this explicit/hardcoded for now as requested.
export const ASSEMBLY_AI_STREAMING_USD_PER_HOUR = 0.15;
export const ASSEMBLY_AI_PRERECORDED_USD_PER_HOUR = 0.15;

function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function estimateCoveredDurationFromTokens(tokens: TranscriptTokenLike[]): number {
  if (!Array.isArray(tokens) || tokens.length === 0) {
    return 0;
  }

  const lastToken = tokens.reduce<TranscriptTokenLike | null>((latest, token) => {
    if (typeof token.timeOffsetSeconds !== 'number' || Number.isNaN(token.timeOffsetSeconds)) {
      return latest;
    }
    if (!latest || token.timeOffsetSeconds >= latest.timeOffsetSeconds) {
      return token;
    }
    return latest;
  }, null);

  if (!lastToken) {
    return 0;
  }

  const offset = Math.max(0, lastToken.timeOffsetSeconds);
  const duration = typeof lastToken.durationSeconds === 'number' && !Number.isNaN(lastToken.durationSeconds)
    ? Math.max(0, lastToken.durationSeconds)
    : 0;

  return roundTo(offset + duration, 3);
}

export function estimateCostUsd(durationSeconds: number, usdPerHour: number): number {
  if (
    !Number.isFinite(durationSeconds)
    || durationSeconds <= 0
    || !Number.isFinite(usdPerHour)
    || usdPerHour <= 0
  ) {
    return 0;
  }
  return roundTo((durationSeconds / 3600) * usdPerHour, 6);
}

export function logTranscriptionCostDebug(params: {
  event: string;
  payload: Record<string, unknown>;
}): void {
  console.log(`[TranscriptionCostDebug] ${params.event}`, params.payload);
}
