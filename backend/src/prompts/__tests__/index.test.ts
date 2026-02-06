import { describe, it, expect } from '@jest/globals';
import { buildCoachPrompt } from '../index.js';

describe('Prompt Composer', () => {
  it('includes full question text in question timing context without truncation', () => {
    const fullQuestion =
      'Tell me about a time you had to influence a cross-functional team without formal authority and what specific tradeoffs you made.';

    const prompt = buildCoachPrompt({
      mode: 'jobInterviewPrep',
      transcript: 'I led a launch with design and engineering partners.',
      sessionContext: 'Duration: 8 minutes',
      interviewCluster: 'general',
      questionTimings: [
        {
          questionNumber: 1,
          questionText: fullQuestion,
          questionType: 'behavioral',
          startTime: 0,
          endTime: 135,
          durationSeconds: 135,
        },
      ],
    });

    expect(prompt).toContain(
      `Q1 (Behavioral): "${fullQuestion}" - 2:15 (start 0:00, end 2:15)`
    );
  });
});
