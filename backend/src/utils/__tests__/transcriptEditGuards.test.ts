import { describe, it, expect } from '@jest/globals';
import {
  MAX_EDIT_WPM,
  countTranscriptWords,
  computeEditableWordLimit,
  evaluateTranscriptEdit,
} from '../transcriptEditGuards.js';

describe('transcriptEditGuards', () => {
  it('counts words robustly across punctuation/newlines', () => {
    expect(countTranscriptWords("Hello, world!\nI'm here.")).toBe(4);
  });

  it('computes limit from duration at 250 WPM', () => {
    expect(MAX_EDIT_WPM).toBe(250);
    expect(computeEditableWordLimit(120)).toBe(500);
  });

  it('flags transcripts above limit', () => {
    const text = Array(601).fill('word').join(' ');
    const result = evaluateTranscriptEdit(text, 120);
    expect(result.maxWords).toBe(500);
    expect(result.wordCount).toBe(601);
    expect(result.withinLimit).toBe(false);
  });

  it('allows transcript exactly at limit', () => {
    const text = Array(500).fill('word').join(' ');
    const result = evaluateTranscriptEdit(text, 120);
    expect(result.withinLimit).toBe(true);
    expect(result.remainingWords).toBe(0);
  });
});
