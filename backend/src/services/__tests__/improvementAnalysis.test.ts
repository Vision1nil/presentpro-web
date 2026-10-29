import { describe, it, expect, jest, beforeEach } from '@jest/globals';

const mockEnv = jest.fn(() => ({})) as any;
jest.unstable_mockModule('../../env.js', () => ({
  env: mockEnv,
}));

const mockGenerateContent = jest.fn() as any;
const mockGetGeminiClient = jest.fn() as any;
const mockOpenAIChatCreate = jest.fn() as any;
const mockGetOpenAIClient = jest.fn() as any;
jest.unstable_mockModule('../../gemini.js', () => ({
  getGeminiClient: mockGetGeminiClient,
}));
jest.unstable_mockModule('../../openai.js', () => ({
  getOpenAIClient: mockGetOpenAIClient,
}));

const mockFrom = jest.fn() as any;
const mockSupabaseClient = { from: mockFrom } as any;
const mockCreateSupabaseAdminClient = jest.fn(() => mockSupabaseClient) as any;
jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: mockCreateSupabaseAdminClient,
}));

const mockRecordGeminiUsageCost = jest.fn() as any;
jest.unstable_mockModule('../geminiUsageCost.js', () => ({
  recordGeminiUsageCost: mockRecordGeminiUsageCost,
}));

const mockRecordOpenAIUsageCost = jest.fn() as any;
jest.unstable_mockModule('../openaiUsageCost.js', () => ({
  recordOpenAIUsageCost: mockRecordOpenAIUsageCost,
}));

const { generateImprovementAnalysis, getLatestSessionTimestamp, getSessionCount } = await import('../improvementAnalysis.js');

function buildPracticeSessionsQuery(result: { data: any; error: any }) {
  const query: any = {};
  query.select = jest.fn().mockReturnValue(query);
  query.eq = jest.fn().mockReturnValue(query);
  query.not = jest.fn().mockReturnValue(query);
  query.order = jest.fn().mockReturnValue(query);
  query.in = jest.fn().mockReturnValue(query);
  query.limit = jest.fn().mockImplementation(async () => result as any);
  return query;
}

function buildCoachNotesQuery(result: { data: any; error: any }) {
  const query: any = {};
  query.select = jest.fn().mockReturnValue(query);
  query.in = jest.fn().mockImplementation(async () => result as any);
  return query;
}

describe('generateImprovementAnalysis usage-cost instrumentation', () => {
  const sessions = [
    {
      id: 'session-a',
      created_at: '2026-01-01T00:00:00.000Z',
      transcript: 'Transcript A',
      duration_seconds: 120,
      word_count: 100,
      filler_word_count: 2,
      avg_wpm: 120,
      mode: 'deca',
      deca_cluster: 'marketing',
      interview_cluster: null,
    },
    {
      id: 'session-b',
      created_at: '2026-01-02T00:00:00.000Z',
      transcript: 'Transcript B',
      duration_seconds: 140,
      word_count: 120,
      filler_word_count: 3,
      avg_wpm: 130,
      mode: 'deca',
      deca_cluster: 'marketing',
      interview_cluster: null,
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    mockEnv.mockReturnValue({});
    mockGetGeminiClient.mockReturnValue({
      models: {
        generateContent: mockGenerateContent,
      },
    });
    mockGetOpenAIClient.mockReturnValue({
      chat: {
        completions: {
          create: mockOpenAIChatCreate,
        },
      },
    });
  });

  it('uses a one-pass analysis call across sessions and records analysis usage', async () => {
    const sessionsQuery = buildPracticeSessionsQuery({ data: sessions, error: null });
    const coachNotesQuery = buildCoachNotesQuery({
      data: [{ session_id: 'session-a', notes: 'Coach noted that the answer stayed generic.' }],
      error: null,
    });
    mockFrom.mockImplementation((table: string) => {
      if (table === 'practice_sessions') return sessionsQuery;
      if (table === 'llm_coach_notes') return coachNotesQuery;
      return {};
    });

    mockGenerateContent
      .mockResolvedValueOnce({
        text: JSON.stringify({
          topIssues: [
            {
              id: 'issue-1',
              title: 'Issue',
              description: 'Detailed issue description.',
              evidence: ['Session 2: The answer stayed generic instead of addressing the prompt.'],
              score: 80,
            },
          ],
        }),
        usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 10 },
      });

    const result = await generateImprovementAnalysis('user-1', 'deca', {
      MAX_SESSIONS: 10,
      MIN_SESSIONS: 2,
      TRANSCRIPT_SUMMARY_LIMIT: 30000,
    } as any);

    expect(result.topIssues).toHaveLength(1);
    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
    expect(mockGenerateContent).toHaveBeenCalledWith(
      expect.objectContaining({
        contents: expect.stringContaining('Coach noted that the answer stayed generic.'),
      })
    );
    expect(mockRecordGeminiUsageCost).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        source: 'gemini_improvement_analysis_aggregation',
        model: 'gemini-3.1-flash-lite',
      })
    );
    expect(sessionsQuery.eq).toHaveBeenCalledWith('is_demo', false);
  });

  it('records repair Gemini usage event when aggregation output is malformed', async () => {
    const sessionsQuery = buildPracticeSessionsQuery({ data: sessions, error: null });
    const coachNotesQuery = buildCoachNotesQuery({ data: [], error: null });
    mockFrom.mockImplementation((table: string) => {
      if (table === 'practice_sessions') return sessionsQuery;
      if (table === 'llm_coach_notes') return coachNotesQuery;
      return {};
    });

    mockGenerateContent
      .mockResolvedValueOnce({ text: 'not valid json', usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 10 } })
      .mockResolvedValueOnce({
        text: JSON.stringify({
          topIssues: [
            {
              id: 'issue-2',
              title: 'Issue 2',
              description: 'Detailed issue description.',
              evidence: ['Session 1: Response drifted before reaching a clear conclusion.'],
              score: 82,
            },
          ],
        }),
        usageMetadata: { promptTokenCount: 21, candidatesTokenCount: 11 },
      });

    const result = await generateImprovementAnalysis('user-2', 'deca', {
      MAX_SESSIONS: 10,
      MIN_SESSIONS: 2,
      TRANSCRIPT_SUMMARY_LIMIT: 30000,
    } as any);

    expect(result.topIssues).toHaveLength(1);
    expect(mockRecordGeminiUsageCost).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-2',
        source: 'gemini_improvement_analysis_repair',
        model: 'gemini-3.1-flash-lite',
      })
    );
  });

  it('falls back to OpenAI when Gemini is unavailable', async () => {
    const sessionsQuery = buildPracticeSessionsQuery({ data: sessions, error: null });
    const coachNotesQuery = buildCoachNotesQuery({ data: [], error: null });
    mockFrom.mockImplementation((table: string) => {
      if (table === 'practice_sessions') return sessionsQuery;
      if (table === 'llm_coach_notes') return coachNotesQuery;
      return {};
    });

    mockGetGeminiClient.mockReturnValue(null);
    mockOpenAIChatCreate.mockResolvedValueOnce({
      usage: { prompt_tokens: 200, completion_tokens: 50 },
      choices: [
        {
          message: {
            content: JSON.stringify({
              topIssues: [
                {
                  id: 'issue-openai',
                  title: 'OpenAI Issue',
                  description: 'Detailed issue description.',
                  evidence: ['Session 1: OpenAI fallback preserved a valid analysis result.'],
                  score: 78,
                },
              ],
            }),
          },
        },
      ],
    });

    const result = await generateImprovementAnalysis('user-openai', 'deca', {
      MAX_SESSIONS: 10,
      MIN_SESSIONS: 2,
      TRANSCRIPT_SUMMARY_LIMIT: 30000,
    } as any);

    expect(result.topIssues).toHaveLength(1);
    expect(mockRecordOpenAIUsageCost).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-openai',
        source: 'openai_improvement_analysis_aggregation_fallback',
        model: 'gpt-5-mini',
      })
    );
  });

  it('filters vague issue titles and boilerplate or truncated evidence fragments', async () => {
    const sessionsQuery = buildPracticeSessionsQuery({ data: sessions, error: null });
    const coachNotesQuery = buildCoachNotesQuery({ data: [], error: null });
    mockFrom.mockImplementation((table: string) => {
      if (table === 'practice_sessions') return sessionsQuery;
      if (table === 'llm_coach_notes') return coachNotesQuery;
      return {};
    });

    mockGenerateContent
      .mockResolvedValueOnce({
        text: JSON.stringify({
          topIssues: [
            {
              id: 'lack-of-engagement',
              title: 'Lack of Engagement',
              description: 'The candidate often misses the actual question and stays too generic.',
              evidence: [
                'Repeatedly answered in generic terms instead of addressing the interviewer prompt.',
                'Avoided the direct follow-up about trade-offs and stayed abstract.',
              ],
              score: 72,
            },
            {
              id: 'unspecified-weakness',
              title: 'Unspecified Weakness',
              description: 'Some sessions indicated weaknesses but did not provide enough detail.',
              evidence: ['The primary weakness demonstrated was the inability to engage with the'],
              score: 40,
            },
            {
              id: 'excessive-responses',
              title: 'Excessive Responses',
              description: 'Responses are too long.',
              evidence: ['The primary weaknesses identified are a lack'],
              score: 48,
            },
          ],
        }),
        usageMetadata: { promptTokenCount: 30, candidatesTokenCount: 15 },
      });

    const result = await generateImprovementAnalysis('user-3', 'deca', {
      MAX_SESSIONS: 10,
      MIN_SESSIONS: 2,
      TRANSCRIPT_SUMMARY_LIMIT: 30000,
    } as any);

    expect(result.topIssues).toEqual([
      expect.objectContaining({
        id: 'lack-of-engagement',
        title: 'Lack of Engagement',
        evidence: [
          'Repeatedly answered in generic terms instead of addressing the interviewer prompt.',
          'Avoided the direct follow-up about trade-offs and stayed abstract.',
        ],
      }),
    ]);
  });

  it('excludes demo sessions from latest-session and count lookups', async () => {
    const latestQuery: any = {};
    latestQuery.select = jest.fn().mockReturnValue(latestQuery);
    latestQuery.eq = jest.fn().mockReturnValue(latestQuery);
    latestQuery.order = jest.fn().mockReturnValue(latestQuery);
    latestQuery.in = jest.fn().mockReturnValue(latestQuery);
    latestQuery.limit = jest.fn().mockReturnValue(latestQuery);
    latestQuery.single = jest.fn().mockImplementation(async () => ({
      data: { created_at: '2026-01-03T00:00:00.000Z' },
      error: null,
    }));

    const countQuery: any = {};
    countQuery.select = jest.fn().mockReturnValue(countQuery);
    countQuery.eq = jest.fn().mockReturnValue(countQuery);
    countQuery.not = jest.fn().mockReturnValue(countQuery);
    countQuery.in = jest.fn().mockImplementation(async () => ({
      count: 4,
      error: null,
    }));

    mockFrom.mockImplementation((table: string) => {
      if (table !== 'practice_sessions') return {};
      return mockFrom.mock.calls.length === 1 ? latestQuery : countQuery;
    });

    const latest = await getLatestSessionTimestamp('user-4', 'interview');
    const count = await getSessionCount('user-4', 'interview');

    expect(latest).toBe('2026-01-03T00:00:00.000Z');
    expect(count).toBe(4);
    expect(latestQuery.eq).toHaveBeenCalledWith('is_demo', false);
    expect(countQuery.eq).toHaveBeenCalledWith('is_demo', false);
  });
});
