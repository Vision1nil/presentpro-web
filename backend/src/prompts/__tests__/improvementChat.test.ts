import { describe, expect, it } from '@jest/globals';
import { buildPlanChatSystemPrompt } from '../improvementChat.js';

describe('Improvement Chat Prompt', () => {
  it('keeps plan generation scoped to the latest analyzed issues', () => {
    const prompt = buildPlanChatSystemPrompt({
      mode: 'deca',
      isFirstMessage: true,
    });

    expect(prompt).toContain('PLAN_CHAT_CONTEXT_DATA');
    expect(prompt).toContain('from the most recent analysis');
    expect(prompt).toContain('Do NOT introduce new weaknesses, priorities, or diagnoses');
    expect(prompt).toContain('not identified in the most recent analysis');
  });
});
