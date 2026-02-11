import { describe, expect, it } from '@jest/globals';

import { buildAnalysisModeProgress, buildModeProgress } from '../improvementsProgress.js';

describe('improvements progress helpers', () => {
  it('builds mode progress with remaining sessions', () => {
    expect(buildModeProgress(2, 3)).toEqual({
      sessionCount: 2,
      sessionsNeeded: 1,
      isReady: false,
    });
  });

  it('marks mode ready when minimum sessions are met', () => {
    expect(buildModeProgress(3, 3)).toEqual({
      sessionCount: 3,
      sessionsNeeded: 0,
      isReady: true,
    });
  });

  it('builds both mode progress objects', () => {
    expect(buildAnalysisModeProgress(2, 1, 3)).toEqual({
      deca: {
        sessionCount: 2,
        sessionsNeeded: 1,
        isReady: false,
      },
      interview: {
        sessionCount: 1,
        sessionsNeeded: 2,
        isReady: false,
      },
    });
  });
});
