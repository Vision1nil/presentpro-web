import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';

type MockFn = jest.Mock<(...args: any[]) => any>;

jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: any, _res: any, next: any) => {
    req.user = { id: 'test-user-id' };
    next();
  }),
}));

jest.unstable_mockModule('../../middleware/rateLimit.js', () => ({
  coachLimiter: jest.fn((_req: any, _res: any, next: any) => next()),
  readLimiter: jest.fn((_req: any, _res: any, next: any) => next()),
}));

const mockCreateSupabaseAdminClient = jest.fn() as MockFn;
const mockSupabaseFrom = jest.fn() as MockFn;
jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: mockCreateSupabaseAdminClient,
}));

const mockGenerateContent = jest.fn() as MockFn;
const mockGetGeminiClient = jest.fn() as MockFn;
jest.unstable_mockModule('../../gemini.js', () => ({
  getGeminiClient: mockGetGeminiClient,
}));

const mockGenerateImprovementAnalysis = jest.fn() as MockFn;
const mockGetLatestSessionTimestamp = jest.fn() as MockFn;
const mockGetSessionCount = jest.fn() as MockFn;
jest.unstable_mockModule('../../services/improvementAnalysis.js', () => ({
  generateImprovementAnalysis: mockGenerateImprovementAnalysis,
  getLatestSessionTimestamp: mockGetLatestSessionTimestamp,
  getSessionCount: mockGetSessionCount,
}));

const mockGetBillingStatus = jest.fn() as MockFn;
const mockConsumeFeatureUsageWithinLimit = jest.fn() as MockFn;
const mockReleaseFeatureUsageConsumption = jest.fn() as MockFn;
jest.unstable_mockModule('../../services/billingUsage.js', () => ({
  getBillingStatus: mockGetBillingStatus,
  consumeFeatureUsageWithinLimit: mockConsumeFeatureUsageWithinLimit,
  releaseFeatureUsageConsumption: mockReleaseFeatureUsageConsumption,
}));

const mockBuildTopicChatSystemPrompt = jest.fn() as MockFn;
const mockBuildPlanChatSystemPrompt = jest.fn() as MockFn;
jest.unstable_mockModule('../../prompts/improvementChat.js', () => ({
  buildTopicChatSystemPrompt: mockBuildTopicChatSystemPrompt,
  buildPlanChatSystemPrompt: mockBuildPlanChatSystemPrompt,
}));

const mockRecordGeminiUsageCost = jest.fn() as MockFn;
jest.unstable_mockModule('../../services/geminiUsageCost.js', () => ({
  recordGeminiUsageCost: mockRecordGeminiUsageCost,
}));

const { improvementsRouter } = await import('../improvements.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');

function createQueryBuilder() {
  const query: any = {};
  query.select = jest.fn().mockReturnValue(query);
  query.eq = jest.fn().mockReturnValue(query);
  query.in = jest.fn().mockReturnValue(query);
  query.gt = jest.fn().mockReturnValue(query);
  query.gte = jest.fn().mockReturnValue(query);
  query.order = jest.fn().mockReturnValue(query);
  query.limit = jest.fn().mockReturnValue(query);
  query.insert = jest.fn().mockReturnValue(query);
  query.update = jest.fn().mockReturnValue(query);
  query.maybeSingle = jest.fn();
  query.single = jest.fn();
  return query;
}

describe('Improvements Routes', () => {
  let app: express.Express;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/improvements', improvementsRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockCreateSupabaseAdminClient.mockReturnValue({ from: mockSupabaseFrom });
    mockGetGeminiClient.mockReturnValue({
      models: {
        generateContent: mockGenerateContent,
      },
    });
    mockGetBillingStatus.mockResolvedValue({
      entitlement: { accessLevel: 'base', isActive: true },
      limits: {
        minutes: 500,
        sessions: 75,
        chatMessages: 500,
        chatMessagesPerSession: 20,
        chatMessagesMonthlyTotal: 500,
        improvementPlansPerWeek: 1,
        improvementAnalysisRefreshesPerDay: 1,
      },
      usage: {
        minutesUsed: 0,
        sessionsUsed: 0,
        chatMessagesUsed: 0,
      },
    });
    mockConsumeFeatureUsageWithinLimit.mockResolvedValue({
      consumed: true,
      periodStart: '2026-02-01',
    });
    mockReleaseFeatureUsageConsumption.mockResolvedValue(undefined);
    mockBuildTopicChatSystemPrompt.mockReturnValue('topic system prompt');
    mockBuildPlanChatSystemPrompt.mockReturnValue('plan system prompt');
    mockGetSessionCount.mockResolvedValue(3);
    mockGetLatestSessionTimestamp.mockResolvedValue('2026-02-01T00:00:00.000Z');
    mockGenerateImprovementAnalysis.mockResolvedValue({
      topIssues: [],
      sessionsUsed: [],
    });
  });

  describe('POST /v1/improvements/chat', () => {
    it('records opening usage cost when creating a new topic chat', async () => {
      const improvementsQuery = createQueryBuilder();
      const analysisRow = {
        id: 'analysis-1',
        user_id: 'test-user-id',
        mode: 'deca',
        type: 'analysis',
        top_issues: [
          {
            id: 'topic-1',
            title: 'Issue 1',
            description: 'Description',
            evidence: ['Evidence'],
            score: 82,
          },
        ],
        sessions_used: ['s1', 's2', 's3'],
        topic_id: null,
        messages: null,
        message_summary: null,
        context: null,
        created_at: '2026-02-01T00:00:00.000Z',
        expires_at: null,
        update_version: 0,
      };
      const insertedChat = {
        id: 'chat-1',
        user_id: 'test-user-id',
        mode: 'deca',
        type: 'topic_chat',
        top_issues: null,
        sessions_used: null,
        topic_id: 'topic-1',
        messages: [{ role: 'assistant', content: 'Opening message', created_at: '2026-02-01T00:00:00.000Z' }],
        message_summary: null,
        context: {
          topic: analysisRow.top_issues[0],
          evidence: analysisRow.top_issues[0].evidence,
          profile: { mode: 'deca', otherIssues: [], sessionCount: 3 },
        },
        created_at: '2026-02-01T00:00:00.000Z',
        expires_at: '2026-02-02T00:00:00.000Z',
        update_version: 0,
      };

      improvementsQuery.single
        .mockResolvedValueOnce({ data: analysisRow, error: null })
        .mockResolvedValueOnce({ data: insertedChat, error: null });
      mockSupabaseFrom.mockImplementation((table: unknown) => {
        if (String(table) === 'improvements') {
          return improvementsQuery;
        }
        return {};
      });

      mockGenerateContent.mockResolvedValueOnce({
        text: 'Opening message',
        usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 40 },
      });

      const res = await request(app)
        .post('/v1/improvements/chat')
        .send({
          mode: 'deca',
          chatType: 'topic',
          topicId: 'topic-1',
          createNew: true,
        });

      expect(res.status).toBe(200);
      expect(mockRecordGeminiUsageCost).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'test-user-id',
          source: 'gemini_improvements_chat_opening',
        })
      );
    });

    it('records summary, reply, and plan suggestion usage events on plan chat reply flow', async () => {
      const improvementsQuery = createQueryBuilder();
      const existingMessages = [
        { role: 'user', content: 'm0', created_at: '2026-02-01T00:00:00.000Z' },
        { role: 'assistant', content: 'm1', created_at: '2026-02-01T00:01:00.000Z' },
        { role: 'user', content: 'm2', created_at: '2026-02-01T00:02:00.000Z' },
        { role: 'assistant', content: 'm3', created_at: '2026-02-01T00:03:00.000Z' },
        { role: 'user', content: 'm4', created_at: '2026-02-01T00:04:00.000Z' },
        { role: 'assistant', content: 'm5', created_at: '2026-02-01T00:05:00.000Z' },
      ];

      const existingChat = {
        id: 'plan-chat-1',
        user_id: 'test-user-id',
        mode: 'deca',
        type: 'plan_chat',
        top_issues: null,
        sessions_used: null,
        topic_id: null,
        messages: existingMessages,
        message_summary: null,
        context: {
          topIssues: [
            {
              id: 'issue-1',
              title: 'Issue 1',
              description: 'Description',
              evidence: ['Evidence'],
              score: 80,
            },
          ],
          mode: 'deca',
          sessionCount: 3,
          hasBothModes: false,
        },
        created_at: '2026-02-01T00:00:00.000Z',
        expires_at: null,
        update_version: 0,
      };

      improvementsQuery.maybeSingle.mockResolvedValueOnce({ data: existingChat, error: null });
      improvementsQuery.single.mockResolvedValueOnce({ data: { id: 'plan-chat-1' }, error: null });
      mockSupabaseFrom.mockImplementation((table: unknown) => {
        if (String(table) === 'improvements') {
          return improvementsQuery;
        }
        return {};
      });

      mockGenerateContent
        .mockResolvedValueOnce({
          text: 'Rolling summary',
          usageMetadata: { promptTokenCount: 80, candidatesTokenCount: 20 },
        })
        .mockResolvedValueOnce({
          text: 'Here is your next step.',
          usageMetadata: { promptTokenCount: 140, candidatesTokenCount: 60 },
        })
        .mockResolvedValueOnce({
          text: '{"suggestions":["How should I prioritize this week?","What should I practice first?"]}',
          usageMetadata: { promptTokenCount: 70, candidatesTokenCount: 25 },
        });

      const res = await request(app)
        .post('/v1/improvements/chat')
        .send({
          mode: 'deca',
          chatType: 'plan',
          message: 'Need next step',
        });

      expect(res.status).toBe(200);
      expect(mockRecordGeminiUsageCost).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'test-user-id',
          source: 'gemini_improvements_chat_summary',
        })
      );
      expect(mockRecordGeminiUsageCost).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'test-user-id',
          source: 'gemini_improvements_chat_reply',
        })
      );
      expect(mockRecordGeminiUsageCost).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'test-user-id',
          source: 'gemini_improvements_plan_suggestions',
        })
      );
    });
  });
});
