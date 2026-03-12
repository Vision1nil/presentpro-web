import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application, Request, Response, NextFunction } from 'express';

type MockFn = jest.Mock<(...args: any[]) => any>;

const TEST_USER_ID = '550e8400-e29b-41d4-a716-446655440000';
const TEST_DRILL_ID = '11111111-1111-4111-8111-111111111111';

jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: Request, _res: Response, next: NextFunction) => {
    (req as any).user = { id: TEST_USER_ID };
    next();
  }),
}));

jest.unstable_mockModule('../../middleware/rateLimit.js', () => ({
  defaultLimiter: jest.fn((_req: Request, _res: Response, next: NextFunction) => next()),
  readLimiter: jest.fn((_req: Request, _res: Response, next: NextFunction) => next()),
}));

const mockListGeneratedDrills = jest.fn() as MockFn;
const mockGetGeneratedDrill = jest.fn() as MockFn;
const mockTouchGeneratedDrillLastOpened = jest.fn() as MockFn;

jest.unstable_mockModule('../../services/generatedDrills.js', () => ({
  listGeneratedDrills: mockListGeneratedDrills,
  getGeneratedDrill: mockGetGeneratedDrill,
  touchGeneratedDrillLastOpened: mockTouchGeneratedDrillLastOpened,
}));

const { generatedDrillsRouter } = await import('../generatedDrills.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');

describe('Generated Drills Routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/generated-drills', generatedDrillsRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('lists generated drills for the authenticated user', async () => {
    mockListGeneratedDrills.mockResolvedValue({
      drills: [
        {
          id: TEST_DRILL_ID,
          type: 'interview',
          title: 'Growth Strategy Pressure Test',
          cluster: 'consulting',
          eventCode: null,
          eventName: null,
          mode: 'real-time',
          questionCount: 4,
          createdAt: '2026-03-12T10:00:00.000Z',
          updatedAt: '2026-03-12T10:00:00.000Z',
          lastOpenedAt: null,
        },
      ],
      total: 1,
      limit: 20,
      offset: 0,
    });

    const res = await request(app)
      .get('/v1/generated-drills?limit=20&offset=0')
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.drills[0].id).toBe(TEST_DRILL_ID);
    expect(mockListGeneratedDrills).toHaveBeenCalledWith({
      userId: TEST_USER_ID,
      limit: 20,
      offset: 0,
    });
  });

  it('returns a generated drill by id', async () => {
    mockGetGeneratedDrill.mockResolvedValue({
      id: TEST_DRILL_ID,
      type: 'deca',
      title: 'Training Reset',
      cluster: 'businessManagementAdmin',
      eventCode: 'HRM',
      eventName: 'Human Resources Management',
      mode: null,
      questionCount: null,
      createdAt: '2026-03-12T10:00:00.000Z',
      updatedAt: '2026-03-12T10:00:00.000Z',
      lastOpenedAt: null,
      payload: {
        type: 'deca',
        title: 'Training Reset',
        eventCode: 'HRM',
        eventName: 'Human Resources Management',
        cluster: 'businessManagementAdmin',
        participantInstructions: ['Review the event and prepare your role-play response.'],
        twentyFirstCenturySkills: [
          'Reason effectively and use systems thinking.',
          'Make judgments and decisions, and solve problems.',
          'Communicate clearly.',
          'Show evidence of creativity.',
        ],
        performanceIndicators: ['Assess company learning needs.'],
        eventSituation: {
          role: 'Human resources director',
          organization: 'Harbor Point Hotels',
          context: ['The company is bringing staff back after a long disruption.'],
          task: 'Prepare a retraining outline for frontline employees.',
          presentationSetup: 'Present your recommendations to the chief HR officer.',
        },
        judgeRolePlay: {
          role: 'Chief HR officer',
          motivation: 'You want a practical retraining plan that protects guest experience.',
          openingLine: 'Thanks for meeting with me. Walk me through your plan.',
          followUpQuestions: [
            'How would you make the training stick?',
            'How would you measure early adoption?',
          ],
          closingLine: 'Thank you for your work today.',
        },
      },
    });

    const res = await request(app)
      .get(`/v1/generated-drills/${TEST_DRILL_ID}`)
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(TEST_DRILL_ID);
    expect(res.body.payload.type).toBe('deca');
    expect(mockGetGeneratedDrill).toHaveBeenCalledWith({
      userId: TEST_USER_ID,
      generatedDrillId: TEST_DRILL_ID,
    });
  });

  it('returns 404 when a generated drill does not exist', async () => {
    mockGetGeneratedDrill.mockResolvedValue(null);

    const res = await request(app)
      .get(`/v1/generated-drills/${TEST_DRILL_ID}`)
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Generated drill not found');
  });

  it('updates last opened timestamp for a generated drill', async () => {
    mockTouchGeneratedDrillLastOpened.mockResolvedValue(true);

    const res = await request(app)
      .patch(`/v1/generated-drills/${TEST_DRILL_ID}/last-opened`)
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(mockTouchGeneratedDrillLastOpened).toHaveBeenCalledWith({
      userId: TEST_USER_ID,
      generatedDrillId: TEST_DRILL_ID,
    });
  });

  it('validates generated drill id params', async () => {
    const res = await request(app)
      .get('/v1/generated-drills/not-a-uuid')
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid generated drill ID');
  });
});
