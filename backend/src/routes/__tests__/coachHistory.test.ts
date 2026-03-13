import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application, Request, Response, NextFunction } from 'express';

type MockFn = jest.Mock<(...args: any[]) => any>;

const TEST_USER_ID = '550e8400-e29b-41d4-a716-446655440000';
const TEST_SESSION_ID = '123e4567-e89b-12d3-a456-426614174000';
const emptyRouter = () => express.Router();

jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: Request, _res: Response, next: NextFunction) => {
    (req as any).user = { id: TEST_USER_ID, email: 'test@example.com' };
    next();
  }),
}));

jest.unstable_mockModule('../../middleware/billingAccess.js', () => ({
  requireActivePaidAccess: jest.fn((_req: Request, _res: Response, next: NextFunction) => next()),
}));

jest.unstable_mockModule('../../middleware/rateLimit.js', () => ({
  coachLimiter: jest.fn((_req: Request, _res: Response, next: NextFunction) => next()),
  defaultLimiter: jest.fn((_req: Request, _res: Response, next: NextFunction) => next()),
  readLimiter: jest.fn((_req: Request, _res: Response, next: NextFunction) => next()),
}));

jest.unstable_mockModule('../health.js', () => ({ healthRouter: emptyRouter() }));
jest.unstable_mockModule('../sessions.js', () => ({ sessionsRouter: emptyRouter() }));
jest.unstable_mockModule('../transcribe.js', () => ({ transcribeRouter: emptyRouter() }));
jest.unstable_mockModule('../pdf.js', () => ({ pdfRouter: emptyRouter(), ocrRouter: emptyRouter() }));
jest.unstable_mockModule('../coach.js', () => ({ coachRouter: emptyRouter() }));
jest.unstable_mockModule('../sessionLabel.js', () => ({ sessionLabelRouter: emptyRouter() }));
jest.unstable_mockModule('../insights.js', () => ({ insightsRouter: emptyRouter() }));
jest.unstable_mockModule('../coachChat.js', () => ({ coachChatRouter: emptyRouter() }));
jest.unstable_mockModule('../interviewQuestions.js', () => ({ interviewQuestionsRouter: emptyRouter() }));
jest.unstable_mockModule('../aiScenarios.js', () => ({ aiScenariosRouter: emptyRouter() }));
jest.unstable_mockModule('../generatedDrills.js', () => ({ generatedDrillsRouter: emptyRouter() }));
jest.unstable_mockModule('../improvements.js', () => ({ improvementsRouter: emptyRouter() }));
jest.unstable_mockModule('../profile.js', () => ({ profileRouter: emptyRouter() }));
jest.unstable_mockModule('../billing.js', () => ({ billingRouter: emptyRouter() }));
jest.unstable_mockModule('../admin.js', () => ({ adminRouter: emptyRouter() }));
jest.unstable_mockModule('../waitlist.js', () => ({ waitlistRouter: emptyRouter() }));
jest.unstable_mockModule('../contact.js', () => ({ contactRouter: emptyRouter() }));

const mockCreateSignedUrl = jest.fn() as MockFn;
const mockFrom = jest.fn() as MockFn;
const mockGetChatMessagesPerSessionLimit = jest.fn() as MockFn;
const mockGetBillingStatus = jest.fn() as MockFn;
const mockReserveMonthlyUsageWithinLimits = jest.fn() as MockFn;
const mockReleaseMonthlyUsageReservation = jest.fn() as MockFn;

const mockSupabaseClient = {
  from: mockFrom,
  storage: {
    from: jest.fn(() => ({
      createSignedUrl: mockCreateSignedUrl,
    })),
  },
};

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
  getSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

jest.unstable_mockModule('../../services/billingUsage.js', () => ({
  getChatMessagesPerSessionLimit: mockGetChatMessagesPerSessionLimit,
  getBillingStatus: mockGetBillingStatus,
  reserveMonthlyUsageWithinLimits: mockReserveMonthlyUsageWithinLimits,
  releaseMonthlyUsageReservation: mockReleaseMonthlyUsageReservation,
}));

const { v1Router } = await import('../index.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');

describe('Coach History Routes', () => {
  let app: Application;
  let practiceSession: {
    title: string;
    subject: string | null;
    mode: string;
    deca_cluster: string | null;
    interview_cluster: string | null;
    duration_seconds: number;
    created_at: string;
    video_upload_status: string | null;
    video_upload_error: string | null;
    video_uploaded_at: string | null;
    is_demo?: boolean;
  };

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1', v1Router);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetChatMessagesPerSessionLimit.mockResolvedValue(0);
    mockCreateSignedUrl.mockResolvedValue({ data: { signedUrl: 'https://example.com/video' } });
    practiceSession = {
      title: 'Practice Session',
      subject: null,
      mode: 'jobInterviewPrep',
      deca_cluster: null,
      interview_cluster: 'general',
      duration_seconds: 300,
      created_at: '2026-03-03T00:00:00.000Z',
      video_upload_status: 'complete',
      video_upload_error: null,
      video_uploaded_at: '2026-03-03T00:05:00.000Z',
      is_demo: false,
    };
    mockFrom.mockImplementation((table: unknown) => {
      if (table === 'practice_sessions') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: practiceSession,
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      if (table === 'llm_coach_notes') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: 'note-id',
                    session_id: TEST_SESSION_ID,
                    notes: 'Saved feedback',
                    expandable_sentences: [],
                    suggested_questions: [
                      'What should I tighten first?',
                      'Can you rewrite my opening?',
                    ],
                    messages: [],
                    transcript_context: null,
                    expires_at: new Date(Date.now() + 86_400_000).toISOString(),
                    created_at: '2026-03-03T00:00:00.000Z',
                    practice_sessions: practiceSession,
                  },
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      return {};
    });
  });

  it('returns session metadata and video state when coach notes do not exist yet', async () => {
    mockFrom.mockImplementation((table: unknown) => {
      if (table === 'practice_sessions') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: practiceSession,
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      if (table === 'llm_coach_notes') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: null,
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      return {};
    });

    const res = await request(app)
      .get(`/v1/coach-history/${TEST_SESSION_ID}`)
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(200);
    expect(res.body.noteId).toBeNull();
    expect(res.body.notes).toBe('');
    expect(res.body.messages).toEqual([]);
    expect(res.body.videoUploadStatus).toBe('complete');
    expect(res.body.videoUrl).toBe('https://example.com/video');
  });

  it('returns persisted suggested questions and preserves a zero message limit', async () => {
    const res = await request(app)
      .get(`/v1/coach-history/${TEST_SESSION_ID}`)
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toContain('private');
    expect(res.headers['cache-control']).toContain('no-store');
    expect(res.body.suggestedQuestions).toEqual([
      'What should I tighten first?',
      'Can you rewrite my opening?',
    ]);
    expect(res.body.messageLimit).toBe(0);
    expect(res.body.limitReached).toBe(true);
  });

  it('returns a playable video URL even when the upload status is still pending', async () => {
    practiceSession.video_upload_status = 'pending';
    practiceSession.video_uploaded_at = null;

    const res = await request(app)
      .get(`/v1/coach-history/${TEST_SESSION_ID}`)
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(200);
    expect(res.body.videoUploadStatus).toBe('pending');
    expect(res.body.videoUploadError).toBeNull();
    expect(res.body.videoUploadedAt).toBeNull();
    expect(res.body.videoUrl).toBe('https://example.com/video');
    expect(mockCreateSignedUrl).toHaveBeenCalledTimes(1);
  });

  it('preserves legacy video playback when upload status is none', async () => {
    practiceSession.video_upload_status = 'none';
    practiceSession.video_uploaded_at = null;

    const res = await request(app)
      .get(`/v1/coach-history/${TEST_SESSION_ID}`)
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(200);
    expect(res.body.videoUploadStatus).toBe('none');
    expect(res.body.videoUrl).toBe('https://example.com/video');
    expect(mockCreateSignedUrl).toHaveBeenCalledTimes(1);
  });

  it('returns complete video state and signed URL when upload finished', async () => {
    const res = await request(app)
      .get(`/v1/coach-history/${TEST_SESSION_ID}`)
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(200);
    expect(res.body.videoUploadStatus).toBe('complete');
    expect(res.body.videoUploadError).toBeNull();
    expect(res.body.videoUploadedAt).toBe('2026-03-03T00:05:00.000Z');
    expect(res.body.videoUrl).toBe('https://example.com/video');
    expect(mockCreateSignedUrl).toHaveBeenCalledTimes(1);
  });

  it('returns 404 for demo-only coaching conversations', async () => {
    practiceSession.is_demo = true;

    mockFrom.mockImplementation((table: unknown) => {
      if (table === 'llm_coach_notes') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: 'note-id',
                    session_id: TEST_SESSION_ID,
                    is_demo: true,
                    notes: 'Demo feedback',
                    expandable_sentences: [],
                    suggested_questions: [],
                    messages: [],
                    transcript_context: null,
                    expires_at: new Date(Date.now() + 86_400_000).toISOString(),
                    created_at: '2026-03-03T00:00:00.000Z',
                    practice_sessions: practiceSession,
                  },
                  error: null,
                }),
              }),
            }),
          }),
        };
      }

      if (table === 'practice_sessions') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: practiceSession,
                  error: null,
                }),
              }),
            }),
          }),
        };
      }

      return {};
    });

    const res = await request(app)
      .get(`/v1/coach-history/${TEST_SESSION_ID}`)
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Conversation not found');
  });
});
