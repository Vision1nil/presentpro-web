import type { AnalysisResponse } from '../types/improvements.js';

type ModeProgress = AnalysisResponse['modeProgress']['deca'];

export function buildModeProgress(sessionCount: number, minimumSessionsRequired: number): ModeProgress {
  const normalizedCount = Math.max(0, sessionCount);
  const sessionsNeeded = Math.max(0, minimumSessionsRequired - normalizedCount);

  return {
    sessionCount: normalizedCount,
    sessionsNeeded,
    isReady: sessionsNeeded === 0,
  };
}

export function buildAnalysisModeProgress(
  decaCount: number,
  interviewCount: number,
  minimumSessionsRequired: number
): AnalysisResponse['modeProgress'] {
  return {
    deca: buildModeProgress(decaCount, minimumSessionsRequired),
    interview: buildModeProgress(interviewCount, minimumSessionsRequired),
  };
}
