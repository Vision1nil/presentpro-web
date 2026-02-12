/**
 * Speech Analysis Utilities
 * Functions for analyzing transcript text: filler words, weak language, WPM calculation.
 * Ported from iOS SpeechStatsAnalyzer.swift
 */

import type {
  TranscriptToken,
  SpeechLocationEvent,
  WPMBucket,
  PracticeSpeechStats,
} from '../types/practice';

// ============================================================================
// Text Normalization
// ============================================================================

/**
 * Normalize text for analysis (lowercase, remove punctuation)
 */
export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s']/g, '') // Remove punctuation except apostrophes
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Split text into normalized words
 */
export function normalizeWords(text: string): string[] {
  return normalizeText(text).split(' ').filter(Boolean);
}

// ============================================================================
// Filler Word Detection
// ============================================================================

/** Simple filler words that are always fillers */
const FILLER_WORDS_SINGLE = ['um', 'uh', 'uhm', 'umm', 'er', 'ah', 'hmm'];

/** Context-dependent filler words */
const CONTEXTUAL_FILLERS = ['like', 'so', 'you know', 'basically', 'actually', 'literally'];

/** Patterns that indicate "like" is NOT a filler */
const LIKE_NON_FILLER_PATTERNS = [
  /would like to/i,
  /i like/i,
  /you like/i,
  /we like/i,
  /they like/i,
  /like a[n]?\s/i,
  /like the/i,
  /like this/i,
  /like that/i,
  /looks? like/i,
  /sounds? like/i,
  /feels? like/i,
  /seems? like/i,
  /just like/i,
  /much like/i,
  /more like/i,
  /something like/i,
  /nothing like/i,
  /anything like/i,
];

/**
 * Check if a word is a simple filler (always a filler)
 */
export function isSimpleFiller(word: string): boolean {
  return FILLER_WORDS_SINGLE.includes(word.toLowerCase());
}

/**
 * Check if "like" at a given position is a filler based on context
 * @param text The full text
 * @param position Character position of "like" in the text
 */
export function isLikeAFiller(text: string, position: number): boolean {
  // Get surrounding context (20 chars before and after)
  const start = Math.max(0, position - 20);
  const end = Math.min(text.length, position + 24); // "like" is 4 chars
  const context = text.substring(start, end).toLowerCase();

  // Check if any non-filler pattern matches
  for (const pattern of LIKE_NON_FILLER_PATTERNS) {
    if (pattern.test(context)) {
      return false;
    }
  }

  return true;
}

/**
 * Detect filler words in transcript tokens
 */
export function detectFillerWords(tokens: TranscriptToken[]): SpeechLocationEvent[] {
  const events: SpeechLocationEvent[] = [];
  const tokenTexts = tokens.map((token) => token.text);
  const fullText = tokenTexts.join(' ');
  const tokenStartOffsets: number[] = [];
  let runningOffset = 0;

  for (const tokenText of tokenTexts) {
    tokenStartOffsets.push(runningOffset);
    runningOffset += tokenText.length + 1; // +1 for inter-token space in fullText
  }

  for (let tokenIndex = 0; tokenIndex < tokens.length; tokenIndex += 1) {
    const token = tokens[tokenIndex];
    const words = normalizeWords(token.text);

    for (const word of words) {
      // Check simple fillers
      if (isSimpleFiller(word)) {
        events.push({
          text: word,
          timeOffsetSeconds: token.timeOffsetSeconds,
          type: 'filler',
        });
        continue;
      }

      // Check contextual "like"
      if (word === 'like') {
        const localIndex = token.text.toLowerCase().indexOf('like');
        const position = tokenStartOffsets[tokenIndex] + Math.max(localIndex, 0);
        if (position >= 0 && isLikeAFiller(fullText, position)) {
          events.push({
            text: word,
            timeOffsetSeconds: token.timeOffsetSeconds,
            type: 'filler',
          });
        }
      }
    }
  }

  return events;
}

/**
 * Detect filler words in full text
 */
export function detectFillersInText(text: string): SpeechLocationEvent[] {
  const events: SpeechLocationEvent[] = [];
  const normalizedText = text.toLowerCase();
  const words = normalizedText.split(/\s+/);

  let position = 0;
  for (const word of words) {
    const cleanWord = word.replace(/[^\w']/g, '');

    if (isSimpleFiller(cleanWord)) {
      events.push({
        text: cleanWord,
        timeOffsetSeconds: 0, // Unknown without token timing
        type: 'filler',
      });
    } else if (cleanWord === 'like' && isLikeAFiller(text, position)) {
      events.push({
        text: cleanWord,
        timeOffsetSeconds: 0,
        type: 'filler',
      });
    }

    position += word.length + 1; // +1 for space
  }

  return events;
}

// ============================================================================
// Weak Language Detection
// ============================================================================

/** Weak language patterns that suggest uncertainty or lack of confidence */
const WEAK_LANGUAGE_PATTERNS = [
  { pattern: /\bi think\b/gi, label: 'I think' },
  { pattern: /\bi believe\b/gi, label: 'I believe' },
  { pattern: /\bi guess\b/gi, label: 'I guess' },
  { pattern: /\bmaybe\b/gi, label: 'maybe' },
  { pattern: /\bkind of\b/gi, label: 'kind of' },
  { pattern: /\bsort of\b/gi, label: 'sort of' },
  { pattern: /\bprobably\b/gi, label: 'probably' },
  { pattern: /\bi feel like\b/gi, label: 'I feel like' },
  { pattern: /\bi suppose\b/gi, label: 'I suppose' },
  { pattern: /\bjust\b/gi, label: 'just' },
  { pattern: /\bperhaps\b/gi, label: 'perhaps' },
  { pattern: /\bmight be\b/gi, label: 'might be' },
  { pattern: /\bcould be\b/gi, label: 'could be' },
  { pattern: /\bi'm not sure\b/gi, label: "I'm not sure" },
  { pattern: /\bi don't know\b/gi, label: "I don't know" },
];

/**
 * Detect weak language patterns in text
 */
export function detectWeakLanguage(text: string): SpeechLocationEvent[] {
  const events: SpeechLocationEvent[] = [];

  for (const { pattern, label } of WEAK_LANGUAGE_PATTERNS) {
    const matches = text.matchAll(pattern);
    for (const match of matches) {
      events.push({
        text: label,
        timeOffsetSeconds: 0, // Unknown without timing data
        type: 'weakLanguage',
      });
    }
  }

  return events;
}

/**
 * Detect weak language in transcript tokens
 */
export function detectWeakLanguageInTokens(tokens: TranscriptToken[]): SpeechLocationEvent[] {
  // Build full text to detect multi-word patterns
  const fullText = tokens.map(t => t.text).join(' ');
  const events: SpeechLocationEvent[] = [];

  for (const { pattern, label } of WEAK_LANGUAGE_PATTERNS) {
    const regex = new RegExp(pattern.source, 'gi');
    let match;
    while ((match = regex.exec(fullText)) !== null) {
      // Find the token that contains this match
      const matchPosition = match.index;
      let currentPosition = 0;
      let matchedToken: TranscriptToken | null = null;

      for (const token of tokens) {
        const tokenEnd = currentPosition + token.text.length;
        if (matchPosition >= currentPosition && matchPosition < tokenEnd) {
          matchedToken = token;
          break;
        }
        currentPosition = tokenEnd + 1; // +1 for space
      }

      events.push({
        text: label,
        timeOffsetSeconds: matchedToken?.timeOffsetSeconds ?? 0,
        type: 'weakLanguage',
      });
    }
  }

  return events;
}

// ============================================================================
// WPM Calculation
// ============================================================================

/**
 * Calculate average words per minute
 */
export function calculateAverageWPM(wordCount: number, durationSeconds: number): number {
  if (durationSeconds <= 0) return 0;
  return Math.round((wordCount / durationSeconds) * 60);
}

/**
 * Calculate WPM time series in buckets
 * @param tokens Transcript tokens with timing
 * @param bucketSeconds Size of each bucket (default 10 seconds)
 */
export function calculateWPMSeries(
  tokens: TranscriptToken[],
  bucketSeconds = 10
): WPMBucket[] {
  if (tokens.length === 0) return [];

  // Find total duration
  const lastToken = tokens[tokens.length - 1];
  const totalDuration = lastToken.timeOffsetSeconds + (lastToken.durationSeconds ?? 0);
  const numBuckets = Math.ceil(totalDuration / bucketSeconds);

  const buckets: WPMBucket[] = [];

  for (let i = 0; i < numBuckets; i++) {
    const startSeconds = i * bucketSeconds;
    const endSeconds = Math.min((i + 1) * bucketSeconds, totalDuration);

    // Count words in this bucket
    let wordCount = 0;
    for (const token of tokens) {
      // Check if token falls within this bucket
      if (token.timeOffsetSeconds >= startSeconds && token.timeOffsetSeconds < endSeconds) {
        wordCount += normalizeWords(token.text).length;
      }
    }

    const bucketDuration = endSeconds - startSeconds;
    const wpm = bucketDuration > 0 ? Math.round((wordCount / bucketDuration) * 60) : 0;

    buckets.push({
      startSeconds,
      endSeconds,
      wpm,
      wordCount,
    });
  }

  return buckets;
}

// ============================================================================
// Complete Analysis
// ============================================================================

/**
 * Analyze transcript and compute all speech statistics
 */
export function analyzeTranscript(
  tokens: TranscriptToken[],
  totalDurationSeconds: number
): PracticeSpeechStats {
  // Count words
  const wordCount = tokens.reduce(
    (count, token) => count + normalizeWords(token.text).length,
    0
  );

  // Detect fillers
  const fillerEvents = detectFillerWords(tokens);

  // Detect weak language
  const weakLanguageEvents = detectWeakLanguageInTokens(tokens);

  // Calculate WPM
  const averageWPM = calculateAverageWPM(wordCount, totalDurationSeconds);
  const wpmSeries = calculateWPMSeries(tokens);

  return {
    wordCount,
    fillerWordCount: fillerEvents.length,
    fillerEvents,
    weakLanguageCount: weakLanguageEvents.length,
    weakLanguageEvents,
    averageWPM,
    wpmSeries,
  };
}

/**
 * Analyze full text without token timing
 */
export function analyzeText(
  text: string,
  durationSeconds: number
): PracticeSpeechStats {
  const words = normalizeWords(text);
  const wordCount = words.length;

  // Detect fillers
  const fillerEvents = detectFillersInText(text);

  // Detect weak language
  const weakLanguageEvents = detectWeakLanguage(text);

  // Calculate WPM
  const averageWPM = calculateAverageWPM(wordCount, durationSeconds);

  return {
    wordCount,
    fillerWordCount: fillerEvents.length,
    fillerEvents,
    weakLanguageCount: weakLanguageEvents.length,
    weakLanguageEvents,
    averageWPM,
    wpmSeries: [], // Can't compute without timing
  };
}
