import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application } from 'express';
import { z } from 'zod';

type MockFn = jest.Mock<(...args: any[]) => any>;

jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: any, _res: any, next: any) => {
    req.user = { id: 'test-user-id' };
    next();
  }),
}));

jest.unstable_mockModule('../../middleware/rateLimit.js', () => ({
  coachLimiter: jest.fn((_req: any, _res: any, next: any) => next()),
}));

const mockHasTextGenerationProvider = jest.fn() as MockFn;
const mockGenerateAIScenario = jest.fn() as MockFn;
const mockCreateGeneratedDrill = jest.fn() as MockFn;
const mockGetBillingStatus = jest.fn() as MockFn;
const mockConsumeFeatureUsageWithinLimit = jest.fn() as MockFn;
const mockReleaseFeatureUsageConsumption = jest.fn() as MockFn;
const mockGenerateAIScenarioRequestSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('interview'),
    cluster: z.enum(['general', 'finance', 'consulting', 'technical']),
    mode: z.enum(['prep-time', 'real-time']),
    questionCount: z.union([z.literal(3), z.literal(4), z.literal(5), z.literal(6), z.literal(7)]),
    userContext: z.string().min(1).max(1000).optional(),
    selectedExamples: z.array(z.object({
      title: z.string().min(1),
      description: z.string().min(1),
      questions: z.array(z.object({
        text: z.string().min(1),
        type: z.enum(['behavioral', 'technical', 'motivational', 'situational', 'general']),
      })).min(1).max(7),
    })).min(1).max(3),
  }),
  z.object({
    type: z.literal('deca'),
    cluster: z.enum(['marketing', 'finance', 'hospitalityTourism', 'businessManagementAdmin', 'entrepreneurship']),
    eventCode: z.string().min(2).max(10),
    eventName: z.string().min(2).max(120),
    seedTopic: z.string().min(1).max(120).optional(),
    selectedExamples: z.array(z.object({
      title: z.string().min(1),
      topic: z.string().min(1),
      description: z.string().min(1),
      pdfUrl: z.string().url(),
    })).min(1).max(3).optional(),
    requestedPerformanceIndicators: z.array(z.string().min(1).max(200)).max(5).optional(),
  }),
]);

jest.unstable_mockModule('../../services/aiProvider.js', () => ({
  hasTextGenerationProvider: mockHasTextGenerationProvider,
}));

jest.unstable_mockModule('../../services/aiScenarioGeneration.js', () => ({
  generateAIScenario: mockGenerateAIScenario,
  GenerateAIScenarioRequestSchema: mockGenerateAIScenarioRequestSchema,
}));

jest.unstable_mockModule('../../services/generatedDrills.js', () => ({
  createGeneratedDrill: mockCreateGeneratedDrill,
}));

jest.unstable_mockModule('../../services/billingUsage.js', () => ({
  getBillingStatus: mockGetBillingStatus,
  consumeFeatureUsageWithinLimit: mockConsumeFeatureUsageWithinLimit,
  releaseFeatureUsageConsumption: mockReleaseFeatureUsageConsumption,
}));

const { aiScenariosRouter } = await import('../aiScenarios.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');

describe('AI Scenarios Routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/ai-scenarios', aiScenariosRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockHasTextGenerationProvider.mockReturnValue(true);
    mockGetBillingStatus.mockResolvedValue({
      entitlement: { accessLevel: 'premium', isActive: true },
      limits: { aiScenarioUnitsPerWeek: 100 },
    });
    mockConsumeFeatureUsageWithinLimit.mockResolvedValue({
      consumed: true,
      periodStart: '2026-03-09',
    });
    mockGenerateAIScenario.mockResolvedValue({
      type: 'interview',
      title: 'Growth Strategy Pressure Test',
      cluster: 'consulting',
      mode: 'real-time',
      questionCount: 3,
      description: 'A final-round consulting interview focused on trade-offs and client pressure.',
      interviewerContext: {
        role: 'Engagement Manager',
        setting: 'Final-round interview at Northstar Advisory',
        openingLine: 'Thanks for coming in. Walk me through how you think under pressure.',
      },
      questions: [
        { text: 'Tell me about a time you changed a recommendation after new data came in.', type: 'behavioral' },
        { text: 'A client wants growth without lowering margin. How would you frame the problem?', type: 'technical' },
        { text: 'How would you handle a skeptical client executive in the room?', type: 'situational' },
      ],
    });
    mockCreateGeneratedDrill.mockResolvedValue({ id: '11111111-1111-4111-8111-111111111111' });
  });

  it('returns 501 when no text provider is configured', async () => {
    mockHasTextGenerationProvider.mockReturnValue(false);

    const res = await request(app)
      .post('/v1/ai-scenarios/generate')
      .send({
        type: 'interview',
        cluster: 'consulting',
        mode: 'real-time',
        questionCount: 3,
        selectedExamples: [
          {
            title: 'Case - Market Entry',
            description: 'Analyze market entry decisions.',
            questions: [{ text: 'How would you enter a new market?', type: 'technical' }],
          },
        ],
      });

    expect(res.status).toBe(501);
    expect(res.body.error).toContain('not configured');
  });

  it('returns 400 for invalid payloads', async () => {
    const res = await request(app)
      .post('/v1/ai-scenarios/generate')
      .send({
        type: 'interview',
        cluster: 'consulting',
        mode: 'real-time',
        questionCount: 9,
        selectedExamples: [],
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid request');
  });

  it('generates an interview scenario', async () => {
    const res = await request(app)
      .post('/v1/ai-scenarios/generate')
      .send({
        type: 'interview',
        cluster: 'consulting',
        mode: 'real-time',
        questionCount: 4,
        userContext: 'Behavioral and stakeholder-management questions for a fintech strategy interview.',
        selectedExamples: [
          {
            title: 'Case - Market Entry',
            description: 'Analyze market entry decisions.',
            questions: [
              { text: 'How would you enter a new market?', type: 'technical' },
              { text: 'Tell me about a time you led change.', type: 'behavioral' },
            ],
          },
        ],
      });

    expect(res.status).toBe(200);
    expect(res.body.generatedDrillId).toBe('11111111-1111-4111-8111-111111111111');
    expect(res.body.scenario.type).toBe('interview');
    expect(res.body.scenario.questions).toHaveLength(3);
    expect(mockGenerateAIScenario).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'test-user-id',
        request: expect.objectContaining({
          type: 'interview',
          cluster: 'consulting',
          questionCount: 4,
          userContext: 'Behavioral and stakeholder-management questions for a fintech strategy interview.',
        }),
      })
    );
    expect(mockCreateGeneratedDrill).toHaveBeenCalledWith({
      userId: 'test-user-id',
      scenario: expect.objectContaining({
        type: 'interview',
        cluster: 'consulting',
      }),
    });
    expect(mockConsumeFeatureUsageWithinLimit).toHaveBeenCalledWith(
      'test-user-id',
      'ai_scenario_generate',
      'week',
      100,
      1
    );
  });

  it('returns 400 when interview context exceeds 1000 characters', async () => {
    const res = await request(app)
      .post('/v1/ai-scenarios/generate')
      .send({
        type: 'interview',
        cluster: 'consulting',
        mode: 'real-time',
        questionCount: 4,
        userContext: 'x'.repeat(1001),
        selectedExamples: [
          {
            title: 'Case - Market Entry',
            description: 'Analyze market entry decisions.',
            questions: [
              { text: 'How would you enter a new market?', type: 'technical' },
            ],
          },
        ],
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid request');
  });

  it('generates a DECA roleplay', async () => {
    mockGenerateAIScenario.mockResolvedValue({
      type: 'deca',
      title: 'Training Reset for Returning Hotel Staff',
      eventCode: 'HRM',
      eventName: 'Human Resources Management',
      cluster: 'businessManagementAdmin',
      participantInstructions: ['Review the event and prepare a role-play response.'],
      twentyFirstCenturySkills: ['Reason effectively and use systems thinking.'],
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
          'How would you make managers accountable?',
        ],
        closingLine: 'Thank you for your work today.',
      },
    });

    const res = await request(app)
      .post('/v1/ai-scenarios/generate')
      .send({
        type: 'deca',
        cluster: 'businessManagementAdmin',
        eventCode: 'HRM',
        eventName: 'Human Resources Management',
        seedTopic: 'Employee Benefits',
        selectedExamples: [
          {
            title: 'Client-supplied example',
            topic: 'Employee Relations',
            description: 'This should be ignored by the public route.',
            pdfUrl: 'https://example.com/client-seed.pdf',
          },
        ],
        requestedPerformanceIndicators: ['Assess company learning needs.'],
      });

    expect(res.status).toBe(200);
    expect(res.body.generatedDrillId).toBe('11111111-1111-4111-8111-111111111111');
    expect(res.body.scenario.type).toBe('deca');
    expect(res.body.scenario.eventCode).toBe('HRM');
    expect(res.body.scenario.performanceIndicators).toContain('Assess company learning needs.');
    expect(mockGenerateAIScenario).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'test-user-id',
        request: expect.objectContaining({
          type: 'deca',
          cluster: 'businessManagementAdmin',
          eventCode: 'HRM',
          eventName: 'Human Resources Management',
          seedTopic: 'Employee Benefits',
          requestedPerformanceIndicators: ['Assess company learning needs.'],
        }),
      })
    );
    expect(mockGenerateAIScenario).toHaveBeenCalledTimes(1);
    expect(mockGenerateAIScenario.mock.calls[0][0].request.selectedExamples).toBeUndefined();
    expect(mockConsumeFeatureUsageWithinLimit).toHaveBeenCalledWith(
      'test-user-id',
      'ai_scenario_generate',
      'week',
      100,
      2
    );
  });

  it('returns 429 when the weekly AI scenario unit limit is exhausted', async () => {
    mockConsumeFeatureUsageWithinLimit.mockResolvedValue({
      consumed: false,
      periodStart: '2026-03-09',
    });

    const res = await request(app)
      .post('/v1/ai-scenarios/generate')
      .send({
        type: 'interview',
        cluster: 'consulting',
        mode: 'real-time',
        questionCount: 4,
        selectedExamples: [
          {
            title: 'Case - Market Entry',
            description: 'Analyze market entry decisions.',
            questions: [
              { text: 'How would you enter a new market?', type: 'technical' },
            ],
          },
        ],
      });

    expect(res.status).toBe(429);
    expect(res.body.error).toContain('Weekly AI scenario limit reached');
    expect(mockGenerateAIScenario).not.toHaveBeenCalled();
    expect(mockCreateGeneratedDrill).not.toHaveBeenCalled();
  });

  it('releases reserved units when saving the generated drill fails', async () => {
    mockCreateGeneratedDrill.mockRejectedValue(new Error('Failed to save generated drill'));

    const res = await request(app)
      .post('/v1/ai-scenarios/generate')
      .send({
        type: 'deca',
        cluster: 'businessManagementAdmin',
        eventCode: 'HRM',
        eventName: 'Human Resources Management',
      });

    expect(res.status).toBe(500);
    expect(mockReleaseFeatureUsageConsumption).toHaveBeenCalledWith(
      'test-user-id',
      'ai_scenario_generate',
      'week',
      2,
      '2026-03-09'
    );
  });
});
