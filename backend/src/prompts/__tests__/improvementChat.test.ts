import { describe, expect, it } from '@jest/globals';
import { buildPlanChatSystemPrompt } from '../improvementChat.js';

describe('Improvement Chat Prompt', () => {
  it('keeps plan generation scoped to the latest analyzed issues', () => {
    const prompt = buildPlanChatSystemPrompt({
      context: {
        mode: 'deca',
        sessionCount: 3,
        hasBothModes: false,
        topIssues: [
          {
            id: 'issue-1',
            title: 'Weak openings',
            description: 'Introductions stay too generic.',
            evidence: ['Latest session opened with filler before the thesis.'],
            score: 88,
          },
        ],
      },
      isFirstMessage: true,
    });

    expect(prompt).toContain('most recent analysis only');
    expect(prompt).toContain('Do NOT introduce new weaknesses, priorities, or diagnoses');
    expect(prompt).toContain('not identified in the most recent analysis');
  });
});
