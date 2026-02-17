export const MAX_EDIT_WPM = 250;

const WORD_REGEX = /[A-Za-z0-9']+/g;

export function countTranscriptWords(text: string): number {
  if (!text || text.trim().length === 0) return 0;
  const matches = text.match(WORD_REGEX);
  return matches ? matches.length : 0;
}

export function computeEditableWordLimit(durationSeconds: number, maxWpm = MAX_EDIT_WPM): number {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return 0;
  return Math.floor((durationSeconds * maxWpm) / 60);
}

export function evaluateTranscriptEdit(text: string, durationSeconds: number) {
  const wordCount = countTranscriptWords(text);
  const maxWords = computeEditableWordLimit(durationSeconds);
  const remainingWords = maxWords - wordCount;

  return {
    wordCount,
    maxWords,
    remainingWords,
    withinLimit: wordCount <= maxWords,
  };
}
