import { describe, it, expect, jest, beforeEach } from '@jest/globals';

const mockGenerateContent = jest.fn() as any;
const mockGetGeminiClient = jest.fn() as any;
jest.unstable_mockModule('../../gemini.js', () => ({
  getGeminiClient: mockGetGeminiClient,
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

const { generateImprovementAnalysis } = await import('../improvementAnalysis.js');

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
    mockGetGeminiClient.mockReturnValue({
      models: {
        generateContent: mockGenerateContent,
      },
    });
  });

  it('records summary and aggregation Gemini usage events', async () => {
    const sessionsQuery = buildPracticeSessionsQuery({ data: sessions, error: null });
    const coachNotesQuery = buildCoachNotesQuery({ data: [], error: null });
    mockFrom.mockImplementation((table: string) => {
      if (table === 'practice_sessions') return sessionsQuery;
      if (table === 'llm_coach_notes') return coachNotesQuery;
      return {};
    });

    mockGenerateContent
      .mockResolvedValueOnce({ text: 'summary-a', usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 } })
      .mockResolvedValueOnce({ text: 'summary-b', usageMetadata: { promptTokenCount: 11, candidatesTokenCount: 6 } })
      .mockResolvedValueOnce({
        text: JSON.stringify({
          topIssues: [
            { id: 'issue-1', title: 'Issue', description: 'Desc', evidence: ['E1'], score: 80 },
          ],
        }),
        usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 10 },
      });

    const result = await generateImprovementAnalysis('user-1', 'deca', {
      MAX_SESSIONS: 10,
      MIN_SESSIONS: 2,
    } as any);

    expect(result.topIssues).toHaveLength(1);
    expect(mockRecordGeminiUsageCost).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        source: 'gemini_improvement_analysis_summary',
        model: 'gemini-2.5-flash-lite',
      })
    );
    expect(mockRecordGeminiUsageCost).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        source: 'gemini_improvement_analysis_aggregation',
        model: 'gemini-2.5-flash-lite',
      })
    );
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
      .mockResolvedValueOnce({ text: 'summary-a', usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 } })
      .mockResolvedValueOnce({ text: 'summary-b', usageMetadata: { promptTokenCount: 11, candidatesTokenCount: 6 } })
      .mockResolvedValueOnce({ text: 'not valid json', usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 10 } })
      .mockResolvedValueOnce({
        text: JSON.stringify({
          topIssues: [
            { id: 'issue-2', title: 'Issue 2', description: 'Desc', evidence: ['E2'], score: 82 },
          ],
        }),
        usageMetadata: { promptTokenCount: 21, candidatesTokenCount: 11 },
      });

    const result = await generateImprovementAnalysis('user-2', 'deca', {
      MAX_SESSIONS: 10,
      MIN_SESSIONS: 2,
    } as any);

    expect(result.topIssues).toHaveLength(1);
    expect(mockRecordGeminiUsageCost).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-2',
        source: 'gemini_improvement_analysis_repair',
        model: 'gemini-2.5-flash-lite',
      })
    );
  });
});
