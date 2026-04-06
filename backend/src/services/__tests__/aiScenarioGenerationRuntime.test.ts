import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import {
  DEFAULT_DECA_21ST_CENTURY_SKILLS,
  DEFAULT_DECA_PARTICIPANT_INSTRUCTIONS,
} from '../../prompts/aiScenarios/contracts.js';

type MockFn = jest.Mock<(...args: any[]) => any>;

const mockGenerateText = jest.fn() as MockFn;
jest.unstable_mockModule('../aiProvider.js', () => ({
  generateText: mockGenerateText,
}));

const mockRecordGeminiUsageCost = jest.fn() as MockFn;
jest.unstable_mockModule('../geminiUsageCost.js', () => ({
  recordGeminiUsageCost: mockRecordGeminiUsageCost,
}));

const mockRecordOpenAIUsageCost = jest.fn() as MockFn;
jest.unstable_mockModule('../openaiUsageCost.js', () => ({
  recordOpenAIUsageCost: mockRecordOpenAIUsageCost,
}));

const mockValidateUrlForSSRF = jest.fn() as MockFn;
jest.unstable_mockModule('../../security/ssrf.js', () => ({
  validateUrlForSSRF: mockValidateUrlForSSRF,
}));

const { generateAIScenario } = await import('../aiScenarioGeneration.js');

describe('generateAIScenario runtime normalization', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockValidateUrlForSSRF.mockResolvedValue({ valid: false });
  });

  it('overrides interview metadata fields with the validated request values', async () => {
    mockGenerateText.mockResolvedValue({
      provider: 'gemini',
      model: 'gemini-3-flash-preview',
      text: JSON.stringify({
        type: 'interview',
        title: 'Operating Model Tensions',
        cluster: 'finance',
        mode: 'prep-time',
        questionCount: 5,
        description: 'A consulting interview focused on prioritization under pressure.',
        interviewerContext: {
          role: 'Principal',
          setting: 'Final-round case interview',
          openingLine: 'Let us get into your recommendation style.',
        },
        questions: [
          { text: 'Tell me about a time you changed direction with limited time.', type: 'behavioral' },
          { text: 'How would you structure a growth and margin trade-off?', type: 'technical' },
          { text: 'A client sponsor is skeptical. What do you do?', type: 'situational' },
          { text: 'How would you keep a team aligned during a recommendation shift?', type: 'motivational' },
          { text: 'What would you do if the final data pull contradicted your initial hypothesis?', type: 'general' },
        ],
      }),
      usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 },
    });

    const scenario = await generateAIScenario({
      userId: 'user-1',
      request: {
        type: 'interview',
        cluster: 'consulting',
        mode: 'real-time',
        questionCount: 4,
        selectedExamples: [
          {
            title: 'Case - Market Entry',
            description: 'Analyze a market entry recommendation.',
            questions: [{ text: 'How would you enter a new market?', type: 'technical' }],
          },
        ],
      },
    });

    expect(scenario).toMatchObject({
      type: 'interview',
      cluster: 'consulting',
      mode: 'real-time',
      questionCount: 4,
    });
    expect(scenario.type).toBe('interview');
    if (scenario.type !== 'interview') {
      throw new Error('Expected interview scenario');
    }
    expect(scenario.questions).toHaveLength(4);
  });

  it('overrides DECA metadata with fixed request-controlled values and defaults', async () => {
    mockGenerateText.mockResolvedValue({
      provider: 'gemini',
      model: 'gemini-3-flash-preview',
      text: JSON.stringify({
        type: 'deca',
        title: 'Service Recovery Reset',
        summary: 'Quick service recovery plan',
        eventCode: 'BTDM',
        eventName: 'Business-to-Business Marketing',
        cluster: 'marketing',
        participantInstructions: ['Model-specific participant instruction.'],
        twentyFirstCenturySkills: [
          'Model-specific skill one.',
          'Model-specific skill two.',
          'Model-specific skill three.',
          'Model-specific skill four.',
        ],
        performanceIndicators: ['Model PI'],
        eventSituation: {
          role: 'Store manager',
          organization: 'Summit Hospitality Group',
          context: ['Guest satisfaction has declined after a service change.'],
          task: 'Prepare a recovery plan for frontline teams.',
          presentationSetup: 'Present your recommendations to the regional director.',
        },
        judgeRolePlay: {
          role: 'Regional director',
          motivation: 'You need a role-play response that is practical and specific.',
          openingLine: 'Walk me through your recovery plan.',
          followUpQuestions: [
            'How would you reinforce the change with staff?',
            'What would you measure after the first month?',
          ],
          closingLine: 'Thank you for your work today.',
        },
      }),
      usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 6 },
    });

    const scenario = await generateAIScenario({
      userId: 'user-2',
      request: {
        type: 'deca',
        cluster: 'businessManagementAdmin',
        eventCode: 'HRM',
        eventName: 'Human Resources Management',
        requestedPerformanceIndicators: ['Requested PI'],
        selectedExamples: [
          {
            title: 'Hotel Clancy Post-Pandemic Training',
            topic: 'Organizational Development',
            description: 'Organizational development and customer relations focused scenario.',
            pdfUrl: 'https://example.com/hrm.pdf',
          },
        ],
      },
    });

    expect(scenario).toMatchObject({
      type: 'deca',
      eventCode: 'HRM',
      eventName: 'Human Resources Management',
      cluster: 'businessManagementAdmin',
      summary: 'Quick service recovery plan',
      participantInstructions: DEFAULT_DECA_PARTICIPANT_INSTRUCTIONS,
      twentyFirstCenturySkills: DEFAULT_DECA_21ST_CENTURY_SKILLS,
    });
    if (scenario.type !== 'deca') {
      throw new Error('Expected DECA scenario');
    }
    expect(scenario.performanceIndicators).toHaveLength(5);
    expect(scenario.performanceIndicators.slice(0, 2)).toEqual(['Requested PI', 'Model PI']);
  });

  it('keeps user-requested DECA PI wording exact even when the model repeats it', async () => {
    mockGenerateText.mockResolvedValue({
      provider: 'gemini',
      model: 'gemini-3-flash-preview',
      text: JSON.stringify({
        type: 'deca',
        title: 'Service Recovery Reset',
        summary: 'Quick service recovery plan',
        eventCode: 'HRM',
        eventName: 'Human Resources Management',
        cluster: 'businessManagementAdmin',
        participantInstructions: ['Model-specific participant instruction.'],
        twentyFirstCenturySkills: [
          'Model-specific skill one.',
          'Model-specific skill two.',
          'Model-specific skill three.',
          'Model-specific skill four.',
        ],
        performanceIndicators: ['Assess company learning needs.'],
        eventSituation: {
          role: 'Store manager',
          organization: 'Summit Hospitality Group',
          context: ['Guest satisfaction has declined after a service change.'],
          task: 'Prepare a recovery plan for frontline teams.',
          presentationSetup: 'Present your recommendations to the regional director.',
        },
        judgeRolePlay: {
          role: 'Regional director',
          motivation: 'You need a role-play response that is practical and specific.',
          openingLine: 'Walk me through your recovery plan.',
          followUpQuestions: [
            'How would you reinforce the change with staff?',
            'What would you measure after the first month?',
          ],
          closingLine: 'Thank you for your work today.',
        },
      }),
      usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 6 },
    });

    const scenario = await generateAIScenario({
      userId: 'user-requested-pi',
      request: {
        type: 'deca',
        cluster: 'businessManagementAdmin',
        eventCode: 'HRM',
        eventName: 'Human Resources Management',
        requestedPerformanceIndicators: ['Assess company learning needs.'],
        selectedExamples: [
          {
            title: 'Hotel Clancy Post-Pandemic Training',
            topic: 'Organizational Development',
            description: 'Organizational development and customer relations focused scenario.',
            pdfUrl: 'https://example.com/hrm.pdf',
          },
        ],
      },
    });

    if (scenario.type !== 'deca') {
      throw new Error('Expected DECA scenario');
    }

    expect(scenario.performanceIndicators[0]).toBe('Assess company learning needs.');
    expect(scenario.performanceIndicators.filter((value) => value === 'Assess company learning needs.')).toHaveLength(1);
  });

  it('accepts DECA model output when valid JSON is followed by extra trailing text', async () => {
    const decaPayload = JSON.stringify({
      type: 'deca',
      title: 'Service Recovery Reset',
      summary: 'Quick service recovery plan',
      eventCode: 'HRM',
      eventName: 'Human Resources Management',
      cluster: 'businessManagementAdmin',
      performanceIndicators: ['Assess company learning needs.'],
      eventSituation: {
        role: 'Store manager',
        organization: 'Summit Hospitality Group',
        context: ['Guest satisfaction has declined after a service change.'],
        task: 'Prepare a recovery plan for frontline teams.',
        presentationSetup: 'Present your recommendations to the regional director.',
      },
      judgeRolePlay: {
        role: 'Regional director',
        motivation: 'You need a role-play response that is practical and specific.',
        openingLine: 'Walk me through your recovery plan.',
        followUpQuestions: [
          'How would you reinforce the change with staff?',
          'What would you measure after the first month?',
        ],
        closingLine: 'Thank you for your work today.',
      },
    });

    mockGenerateText.mockResolvedValue({
      provider: 'gemini',
      model: 'gemini-3-flash-preview',
      text: `${decaPayload}\n\nAdditional note that should be ignored.`,
      usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 6 },
    });

    const scenario = await generateAIScenario({
      userId: 'user-trailing-json',
      request: {
        type: 'deca',
        cluster: 'businessManagementAdmin',
        eventCode: 'HRM',
        eventName: 'Human Resources Management',
        selectedExamples: [
          {
            title: 'Hotel Clancy Post-Pandemic Training',
            topic: 'Organizational Development',
            description: 'Organizational development and customer relations focused scenario.',
            pdfUrl: 'https://example.com/hrm.pdf',
          },
        ],
      },
    });

    expect(scenario.type).toBe('deca');
    if (scenario.type !== 'deca') {
      throw new Error('Expected DECA scenario');
    }

    expect(scenario.title).toBe('Service Recovery Reset');
    expect(scenario.summary).toBe('Quick service recovery plan');
  });

  it('replaces generic event-header titles with a scenario-specific title', async () => {
    mockGenerateText.mockResolvedValue({
      provider: 'gemini',
      model: 'gemini-3-flash-preview',
      text: JSON.stringify({
        type: 'deca',
        title: 'HRM - Human Resources Management',
        summary: 'Frontline training reset plan',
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
            'How would you roll this out to managers?',
          ],
          closingLine: 'Thank you for your recommendation.',
        },
      }),
      usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 6 },
    });

    const scenario = await generateAIScenario({
      userId: 'user-generic-title',
      request: {
        type: 'deca',
        cluster: 'businessManagementAdmin',
        eventCode: 'HRM',
        eventName: 'Human Resources Management',
        requestedPerformanceIndicators: ['Assess company learning needs.'],
        selectedExamples: [
          {
            title: 'Hotel Clancy Post-Pandemic Training',
            topic: 'Organizational Development',
            description: 'Organizational development and customer relations focused scenario.',
            pdfUrl: 'https://example.com/hrm.pdf',
          },
        ],
      },
    });

    expect(scenario.type).toBe('deca');
    if (scenario.type !== 'deca') {
      throw new Error('Expected DECA scenario');
    }

    expect(scenario.title).toBe('Harbor Point Hotels Retraining Outline For Frontline Employees');
  });

  it('uses caller-provided DECA examples when they are supplied', async () => {
    mockGenerateText.mockResolvedValue({
      provider: 'gemini',
      model: 'gemini-3-flash-preview',
      text: JSON.stringify({
        title: 'Service Recovery Reset',
        summary: 'Custom service recovery plan',
        performanceIndicators: ['Requested PI'],
        eventSituation: {
          role: 'Store manager',
          organization: 'Summit Hospitality Group',
          context: ['Guest satisfaction has declined after a service change.'],
          task: 'Prepare a recovery plan for frontline teams.',
          presentationSetup: 'Present your recommendations to the regional director.',
        },
        judgeRolePlay: {
          role: 'Regional director',
          motivation: 'You need a role-play response that is practical and specific.',
          openingLine: 'Walk me through your recovery plan.',
          followUpQuestions: [
            'How would you reinforce the change with staff?',
            'What would you measure after the first month?',
          ],
          closingLine: 'Thank you for your work today.',
        },
      }),
      usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 6 },
    });

    await generateAIScenario({
      userId: 'user-seed-override',
      request: {
        type: 'deca',
        cluster: 'marketing',
        eventCode: 'ASM',
        eventName: 'Automotive Services Marketing',
        requestedPerformanceIndicators: ['Requested PI'],
        selectedExamples: [
          {
            title: 'Custom Seed Title',
            topic: 'Custom Topic',
            description: 'Custom example description.',
            pdfUrl: 'https://example.com/custom-seed.pdf',
          },
        ],
      },
    });

    expect(mockGenerateText).toHaveBeenCalledWith(expect.objectContaining({
      contents: expect.stringContaining('Custom Seed Title'),
    }));
    expect(mockGenerateText).toHaveBeenCalledWith(expect.objectContaining({
      contents: expect.stringContaining('Custom Topic'),
    }));
  });

  it('does not require the model to return DECA fixed sections that the server already owns', async () => {
    mockGenerateText.mockResolvedValue({
      provider: 'gemini',
      model: 'gemini-3-flash-preview',
      text: JSON.stringify({
        title: 'Hotel Training Reset',
        summary: 'Hotel staff retraining outline',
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
            'How would you roll this out to managers?',
          ],
          closingLine: 'Thank you for your work today.',
        },
      }),
      usageMetadata: { promptTokenCount: 9, candidatesTokenCount: 4 },
    });

    const scenario = await generateAIScenario({
      userId: 'user-3',
      request: {
        type: 'deca',
        cluster: 'businessManagementAdmin',
        eventCode: 'HRM',
        eventName: 'Human Resources Management',
        requestedPerformanceIndicators: ['Assess company learning needs.'],
        selectedExamples: [
          {
            title: 'Hotel Clancy Post-Pandemic Training',
            topic: 'Organizational Development',
            description: 'Organizational development and customer relations focused scenario.',
            pdfUrl: 'https://example.com/hrm.pdf',
          },
        ],
      },
    });

    expect(scenario).toMatchObject({
      type: 'deca',
      eventCode: 'HRM',
      eventName: 'Human Resources Management',
      cluster: 'businessManagementAdmin',
      participantInstructions: DEFAULT_DECA_PARTICIPANT_INSTRUCTIONS,
      twentyFirstCenturySkills: DEFAULT_DECA_21ST_CENTURY_SKILLS,
    });
    if (scenario.type !== 'deca') {
      throw new Error('Expected DECA scenario');
    }
    expect(scenario.performanceIndicators).toHaveLength(5);
    expect(scenario.performanceIndicators[0]).toBe('Assess company learning needs.');
  });

  it('normalizes verbose DECA model output instead of failing validation', async () => {
    mockGenerateText.mockResolvedValue({
      provider: 'gemini',
      model: 'gemini-3-flash-preview',
      text: JSON.stringify({
        title: 'Warehouse Retraining Reset',
        summary: 'Warehouse retraining rollout plan',
        performanceIndicators: [
          'Assess company learning needs.',
          'Determine learning objectives.',
          'Choose learning methods.',
          'Choose and use appropriate channel for workplace communication.',
          'Explain the role of training and development.',
          'Evaluate retraining effectiveness.',
        ],
        eventSituation: {
          role: 'Human resources director',
          organization: 'Harbor Point Hotels',
          context: [
            'Paragraph 1',
            'Paragraph 2',
            'Paragraph 3',
            'Paragraph 4',
            'Paragraph 5',
            'Paragraph 6',
            'Paragraph 7',
          ],
          task: 'Prepare a retraining outline for frontline employees.',
          presentationSetup: 'Present your recommendations to the chief HR officer.',
        },
        judgeRolePlay: {
          role: 'Chief HR officer',
          motivation: 'You want a practical retraining plan that protects guest experience.',
          openingLine: 'Thanks for meeting with me. Walk me through your plan.',
          followUpQuestions: [
            'Question 1?',
            'Question 2?',
            'Question 3?',
            'Question 4?',
            'Question 5?',
          ],
          closingLine: 'Thank you for your work today.',
        },
      }),
      usageMetadata: { promptTokenCount: 14, candidatesTokenCount: 7 },
    });

    const scenario = await generateAIScenario({
      userId: 'user-4',
      request: {
        type: 'deca',
        cluster: 'businessManagementAdmin',
        eventCode: 'HRM',
        eventName: 'Human Resources Management',
        requestedPerformanceIndicators: ['Assess company learning needs.'],
        selectedExamples: [
          {
            title: 'Hotel Clancy Post-Pandemic Training',
            topic: 'Organizational Development',
            description: 'Organizational development and customer relations focused scenario.',
            pdfUrl: 'https://example.com/hrm.pdf',
          },
        ],
      },
    });

    expect(scenario.type).toBe('deca');
    if (scenario.type !== 'deca') {
      throw new Error('Expected DECA scenario');
    }
    expect(scenario.performanceIndicators).toHaveLength(5);
    expect(scenario.eventSituation.context).toHaveLength(7);
    expect(scenario.judgeRolePlay.followUpQuestions).toHaveLength(2);
  });

  it('uses the requested DECA instructional area when selecting internal examples', async () => {
    mockGenerateText.mockResolvedValue({
      provider: 'gemini',
      model: 'gemini-3-flash-preview',
      text: JSON.stringify({
        type: 'deca',
        title: 'Training Reset for Returning Staff',
        summary: 'Employee retraining refresh',
        performanceIndicators: [
          'Assess company learning needs.',
          'Determine learning objectives.',
          'Explain the nature of effective communication.',
          'Describe positive customer relations.',
          'Explain the nature of staff development.',
        ],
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
      }),
      usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 },
    });

    await generateAIScenario({
      userId: 'user-1',
      request: {
        type: 'deca',
        cluster: 'businessManagementAdmin',
        eventCode: 'PBM',
        eventName: 'Principles of Business Management & Administration',
        seedTopic: 'Communications',
        requestedPerformanceIndicators: [],
      },
    });

    const prompt = mockGenerateText.mock.calls[0][0].contents as string;
    expect(prompt).toContain('Effective Communication');
    expect(prompt).not.toContain('Human Resources Interview');
  });

  it('matches instructional areas whose aliases normalize punctuation', async () => {
    mockGenerateText.mockResolvedValue({
      provider: 'gemini',
      model: 'gemini-3-flash-preview',
      text: JSON.stringify({
        type: 'deca',
        title: 'Retail Product Refresh',
        summary: 'Merchandising update plan',
        performanceIndicators: [
          'Analyze customer needs.',
          'Recommend a product improvement.',
          'Explain the value proposition clearly.',
          'Support the recommendation with evidence.',
          'Present the solution professionally.',
        ],
        eventSituation: {
          role: 'Retail merchandising manager',
          organization: 'Bullseye Stores',
          context: ['A teen-focused product line is underperforming in stores.'],
          task: 'Recommend a product and service strategy update.',
          presentationSetup: 'Present your recommendation to the district manager.',
        },
        judgeRolePlay: {
          role: 'District manager',
          motivation: 'You want a focused plan that improves assortment performance.',
          openingLine: 'Walk me through your product strategy recommendation.',
          followUpQuestions: [
            'Why does this change fit the target customer?',
            'How would you measure whether it works?',
          ],
          closingLine: 'Thanks for the recommendation.',
        },
      }),
      usageMetadata: { promptTokenCount: 11, candidatesTokenCount: 6 },
    });

    await generateAIScenario({
      userId: 'user-2',
      request: {
        type: 'deca',
        cluster: 'marketing',
        eventCode: 'RMS',
        eventName: 'Retail Merchandising Series',
        seedTopic: 'Product/Service Management',
        requestedPerformanceIndicators: [],
      },
    });

    const prompt = mockGenerateText.mock.calls[0][0].contents as string;
    expect(prompt).toContain('BULLSEYE Gen Z Teen Products');
  });

  it('uses gpt-5.4-mini as the OpenAI fallback for standard DECA generation', async () => {
    mockGenerateText.mockResolvedValue({
      provider: 'openai',
      model: 'gpt-5.4-mini',
      text: JSON.stringify({
        type: 'deca',
        title: 'Workplace Communication Reset',
        summary: 'Internal comms improvement plan',
        performanceIndicators: [
          'Assess company learning needs.',
          'Determine learning objectives.',
          'Explain the nature of effective communication.',
          'Explain positive working relationships.',
          'Describe staff development activities.',
        ],
        eventSituation: {
          role: 'Human resources director',
          organization: 'Northshore Services',
          context: ['Internal communication has broken down across teams.'],
          task: 'Recommend a communication improvement plan.',
          presentationSetup: 'Present your recommendations to the chief operating officer.',
        },
        judgeRolePlay: {
          role: 'Chief operating officer',
          motivation: 'You need a plan the team can implement quickly.',
          openingLine: 'Walk me through your recommendation.',
          followUpQuestions: [
            'How would you measure success?',
            'How would you gain manager buy-in?',
          ],
          closingLine: 'Thank you for your recommendation.',
        },
      }),
      usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 },
    });

    await generateAIScenario({
      userId: 'user-1',
      request: {
        type: 'deca',
        cluster: 'businessManagementAdmin',
        eventCode: 'HRM',
        eventName: 'Human Resources Management',
        requestedPerformanceIndicators: [],
      },
    });

    expect(mockGenerateText.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        geminiModel: 'gemini-3-flash-preview',
        openaiModel: 'gpt-5.4-mini',
      })
    );
  });

  it('accepts a DECA response wrapped in a single-item array', async () => {
    mockGenerateText.mockResolvedValue({
      provider: 'gemini',
      model: 'gemini-3-flash-preview',
      text: JSON.stringify([
        {
          title: 'Wrapped Roleplay',
          summary: 'Wrapped retraining scenario',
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
              'How would you track adoption across teams?',
            ],
            closingLine: 'Thank you for your work today.',
          },
        },
      ]),
      usageMetadata: { promptTokenCount: 8, candidatesTokenCount: 4 },
    });

    const scenario = await generateAIScenario({
      userId: 'user-5',
      request: {
        type: 'deca',
        cluster: 'businessManagementAdmin',
        eventCode: 'HRM',
        eventName: 'Human Resources Management',
        requestedPerformanceIndicators: ['Assess company learning needs.'],
        selectedExamples: [
          {
            title: 'Hotel Clancy Post-Pandemic Training',
            topic: 'Organizational Development',
            description: 'Organizational development and customer relations focused scenario.',
            pdfUrl: 'https://example.com/hrm.pdf',
          },
        ],
      },
    });

    expect(scenario.type).toBe('deca');
    if (scenario.type !== 'deca') {
      throw new Error('Expected DECA scenario');
    }
    expect(scenario.title).toBe('Wrapped Roleplay');
  });

  it('normalizes overlong DECA raw strings instead of rejecting them', async () => {
    mockGenerateText.mockResolvedValue({
      provider: 'gemini',
      model: 'gemini-3-flash-preview',
      text: JSON.stringify({
        title: 'A'.repeat(220),
        summary: 'A'.repeat(120),
        performanceIndicators: ['Assess company learning needs.'],
        eventSituation: {
          role: 'R'.repeat(180),
          organization: 'O'.repeat(220),
          context: ['C'.repeat(320)],
          task: 'T'.repeat(520),
          presentationSetup: 'P'.repeat(320),
        },
        judgeRolePlay: {
          role: 'J'.repeat(180),
          motivation: 'M'.repeat(320),
          openingLine: 'L'.repeat(280),
          followUpQuestions: ['Q'.repeat(220), 'R'.repeat(220)],
          closingLine: 'Z'.repeat(260),
        },
      }),
      usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 },
    });

    const scenario = await generateAIScenario({
      userId: 'user-6',
      request: {
        type: 'deca',
        cluster: 'businessManagementAdmin',
        eventCode: 'HRM',
        eventName: 'Human Resources Management',
        requestedPerformanceIndicators: ['Assess company learning needs.'],
        selectedExamples: [
          {
            title: 'Hotel Clancy Post-Pandemic Training',
            topic: 'Organizational Development',
            description: 'Organizational development and customer relations focused scenario.',
            pdfUrl: 'https://example.com/hrm.pdf',
          },
        ],
      },
    });

    expect(scenario.type).toBe('deca');
    if (scenario.type !== 'deca') {
      throw new Error('Expected DECA scenario');
    }
    expect(scenario.title.length).toBeLessThanOrEqual(160);
    expect(scenario.eventSituation.role.length).toBeLessThanOrEqual(120);
    expect(scenario.eventSituation.organization.length).toBeLessThanOrEqual(160);
    expect(scenario.eventSituation.context[0]?.length ?? 0).toBeLessThanOrEqual(320);
    expect(scenario.eventSituation.task.length).toBeLessThanOrEqual(700);
    expect(scenario.eventSituation.presentationSetup.length).toBeLessThanOrEqual(320);
    expect(scenario.judgeRolePlay.role.length).toBeLessThanOrEqual(120);
    expect(scenario.judgeRolePlay.motivation.length).toBeLessThanOrEqual(280);
    expect(scenario.judgeRolePlay.openingLine.length).toBeLessThanOrEqual(280);
    expect(scenario.judgeRolePlay.followUpQuestions[0]?.length ?? 0).toBeLessThanOrEqual(180);
    expect(scenario.judgeRolePlay.closingLine.length).toBeLessThanOrEqual(180);
  });

  it('trims long DECA narrative fields at readable boundaries', async () => {
    mockGenerateText.mockResolvedValue({
      provider: 'gemini',
      model: 'gemini-3-flash-preview',
      text: JSON.stringify({
        title: 'Retention Strategy',
        summary: 'Customer retention improvement plan',
        performanceIndicators: ['Develop a marketing-mix plan for a service business.'],
        eventSituation: {
          role: 'Marketing consultant',
          organization: 'Apex Auto Care',
          context: [
            'Apex Auto Care has relied on one-time emergency repair visits for years. The owner now wants to convert those customers into recurring preventive-maintenance clients. Local competitors are winning repeat business with scheduled reminders, loyalty rewards, and bundled service offers. The company needs a plan that improves retention without blowing through its acquisition budget. This final sentence should be trimmed cleanly before the unfinished fragment begins and should not end mid word because that looks broken in the packet preview.',
          ],
          task: 'Develop a comprehensive retention strategy that improves repeat visits, introduces a loyalty offer, and defines how the business should measure customer response over time. The generated packet should preserve complete thoughts instead of cutting the paragraph in the middle of a sentence or in the middle of a word because that makes the event situation look unfinished to the user.',
          presentationSetup: 'You will present your ideas to the owner in the office. The role-play should still read cleanly even when the raw model output is too long and needs to be shortened for storage or display purposes.',
        },
        judgeRolePlay: {
          role: 'Owner',
          motivation: 'You want practical ideas that increase repeat visits without wasting budget.',
          openingLine: 'Walk me through the retention strategy you would recommend for our current customer base.',
          followUpQuestions: [
            'How would you segment the current customer database?',
            'What would you test first with existing customers?',
          ],
          closingLine: 'Thank you for your work today.',
        },
      }),
      usageMetadata: { promptTokenCount: 11, candidatesTokenCount: 5 },
    });

    const scenario = await generateAIScenario({
      userId: 'user-7',
      request: {
        type: 'deca',
        cluster: 'marketing',
        eventCode: 'ASM',
        eventName: 'Automotive Services Marketing',
        requestedPerformanceIndicators: [],
        selectedExamples: [
          {
            title: 'Automotive retention example',
            topic: 'Customer retention',
            description: 'Automotive service customer retention focused scenario.',
            pdfUrl: 'https://example.com/asm.pdf',
          },
        ],
      },
    });

    expect(scenario.type).toBe('deca');
    if (scenario.type !== 'deca') {
      throw new Error('Expected DECA scenario');
    }
    const contextLine = scenario.eventSituation.context[0] ?? '';
    expect(contextLine.endsWith('.')).toBe(true);
    expect(contextLine.endsWith('mid word')).toBe(false);
    expect(scenario.eventSituation.task.endsWith('.')).toBe(true);
  });

  it('does not record interview usage when the model output fails validation', async () => {
    mockGenerateText.mockResolvedValue({
      provider: 'gemini',
      model: 'gemini-3-flash-preview',
      text: JSON.stringify({
        title: 'Broken Interview Output',
        description: 'Missing questions should fail validation.',
        interviewerContext: {
          role: 'Hiring manager',
          setting: 'Panel interview',
          openingLine: 'Tell me about yourself.',
        },
      }),
      usageMetadata: { promptTokenCount: 11, candidatesTokenCount: 4 },
    });

    await expect(generateAIScenario({
      userId: 'user-8',
      request: {
        type: 'interview',
        cluster: 'general',
        mode: 'prep-time',
        questionCount: 3,
        selectedExamples: [
          {
            title: 'General interview example',
            description: 'A baseline interview scenario.',
            questions: [{ text: 'Tell me about yourself.', type: 'general' }],
          },
        ],
      },
    })).rejects.toThrow('Generated scenario failed validation');

    expect(mockRecordGeminiUsageCost).not.toHaveBeenCalled();
    expect(mockRecordOpenAIUsageCost).not.toHaveBeenCalled();
  });

  it('does not record DECA usage when the model output fails validation', async () => {
    mockGenerateText.mockResolvedValue({
      provider: 'openai',
      model: 'gpt-5-mini',
      text: JSON.stringify({
        title: 'Broken DECA Output',
        performanceIndicators: ['Assess company learning needs.'],
        judgeRolePlay: {
          role: 'Chief HR officer',
          motivation: 'You want a practical retraining plan that protects guest experience.',
          openingLine: 'Thanks for meeting with me. Walk me through your plan.',
          followUpQuestions: [
            'How would you make the training stick?',
            'How would you track manager readiness?',
          ],
          closingLine: 'Thank you for your work today.',
        },
      }),
      usageMetadata: { prompt_tokens: 25, completion_tokens: 9 },
    });

    await expect(generateAIScenario({
      userId: 'user-9',
      request: {
        type: 'deca',
        cluster: 'businessManagementAdmin',
        eventCode: 'HRM',
        eventName: 'Human Resources Management',
        selectedExamples: [
          {
            title: 'Hotel Clancy Post-Pandemic Training',
            topic: 'Organizational Development',
            description: 'Organizational development and customer relations focused scenario.',
            pdfUrl: 'https://example.com/hrm.pdf',
          },
        ],
      },
    })).rejects.toThrow('Generated scenario failed validation');

    expect(mockRecordGeminiUsageCost).not.toHaveBeenCalled();
    expect(mockRecordOpenAIUsageCost).not.toHaveBeenCalled();
  });

  it('pads DECA performance indicators to exactly five when generation is sparse', async () => {
    mockGenerateText.mockResolvedValue({
      provider: 'gemini',
      model: 'gemini-3-flash-preview',
      text: JSON.stringify({
        title: 'Hospitality Training Reset',
        summary: 'Hospitality training refresh plan',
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
            'How would you know the training is working?',
          ],
          closingLine: 'Thank you for your work today.',
        },
      }),
      usageMetadata: { promptTokenCount: 9, candidatesTokenCount: 4 },
    });

    const scenario = await generateAIScenario({
      userId: 'user-10',
      request: {
        type: 'deca',
        cluster: 'businessManagementAdmin',
        eventCode: 'HRM',
        eventName: 'Human Resources Management',
        requestedPerformanceIndicators: [],
        selectedExamples: [
          {
            title: 'Hotel Clancy Post-Pandemic Training',
            topic: 'Organizational Development',
            description: 'Organizational development and customer relations focused scenario.',
            pdfUrl: 'https://example.com/hrm.pdf',
          },
        ],
      },
    });

    expect(scenario.type).toBe('deca');
    if (scenario.type !== 'deca') {
      throw new Error('Expected DECA scenario');
    }
    expect(scenario.performanceIndicators).toHaveLength(5);
    expect(scenario.performanceIndicators.every(Boolean)).toBe(true);
  });
});
