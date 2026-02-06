/**
 * Improvement Summary Prompts
 * Used to summarize individual sessions for improvement analysis
 */

import { IMPROVEMENT_LIMITS } from '../types/improvements.js';

export function buildSessionSummaryPrompt(params: {
  transcript: string;
  mode: 'deca' | 'interview';
  cluster?: string;
  durationSeconds: number;
  speechStats: {
    wordCount: number;
    fillerWordCount: number;
    averageWPM: number;
  };
  coachNotes: string;
}): string {
  const { transcript, mode, cluster, durationSeconds, speechStats, coachNotes } = params;

  const modeContext = mode === 'deca'
    ? `This was a DECA competitive event practice${cluster ? ` in the ${cluster} cluster` : ''}.`
    : `This was a job interview practice session${cluster ? ` for ${cluster}` : ''}.`;

  return `You are analyzing a practice presentation session to identify areas for improvement.

${modeContext}

Session stats:
- Duration: ${Math.round(durationSeconds / 60)} minutes
- Word count: ${speechStats.wordCount}
- Filler words: ${speechStats.fillerWordCount}
- Average WPM: ${speechStats.averageWPM}

Coach feedback from this session:
${coachNotes}

Transcript excerpt (first ${IMPROVEMENT_LIMITS.TRANSCRIPT_SUMMARY_LIMIT} chars):
${transcript.slice(0, IMPROVEMENT_LIMITS.TRANSCRIPT_SUMMARY_LIMIT)}

---

Provide a concise summary (100-150 words) identifying:
1. The main weaknesses shown in this session
2. Specific examples from the transcript/feedback
3. What skills need improvement

Focus on actionable improvement areas. Be specific, not generic.
Do NOT include praise or strengths - only areas needing work.

Format as plain text, no headers or bullets.`;
}

export function buildAggregationPrompt(params: {
  summaries: Array<{
    sessionDate: string;
    mode: 'deca' | 'interview';
    summary: string;
  }>;
  mode: 'deca' | 'interview';
}): string {
  const { summaries, mode } = params;

  const modeLabel = mode === 'deca' ? 'DECA competitive events' : 'job interviews';

  const summaryList = summaries
    .map((s, i) => `Session ${i + 1} (${s.sessionDate}):\n${s.summary}`)
    .join('\n\n');

  return `You are analyzing ${summaries.length} practice sessions for ${modeLabel} to identify the top 3 improvement areas.

${summaryList}

---

Identify the TOP 3 areas this person needs to improve, scored by:
- Frequency: How often does this issue appear across sessions?
- Recency: Did it appear in recent sessions? (Session 1 is oldest, Session ${summaries.length} is newest)
- Impact: How much does this hurt their performance?

For each issue, provide:
1. A short title (2-4 words)
2. A brief description (1 sentence)
3. 2-3 specific evidence quotes from the summaries
4. A score from 1-100 (frequency × recency × impact)

IMPORTANT: Generate a URL-friendly ID for each issue (lowercase, hyphens, e.g., "rambling-answers")

Respond in this exact JSON format:
{
  "topIssues": [
    {
      "id": "rambling-answers",
      "title": "Rambling Answers",
      "description": "Consistently exceeding time limits and losing focus mid-response.",
      "evidence": ["In session 3, spent 4 minutes on a 2-minute question", "Multiple instances of trailing off"],
      "score": 85
    }
  ]
}

Return ONLY valid JSON, no markdown code blocks.`;
}
