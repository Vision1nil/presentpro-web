import { PDFParse } from 'pdf-parse';
import { z } from 'zod';
import { validateUrlForSSRF } from '../security/ssrf.js';
import { generateText } from './aiProvider.js';
import { recordGeminiUsageCost } from './geminiUsageCost.js';
import { recordOpenAIUsageCost } from './openaiUsageCost.js';
import { extractDecaRubricFromScenarioText } from './decaRubricExtraction.js';
import { listDecaSeedsByEvent } from '../config/decaRoleplaySeeds.js';
import { buildInterviewScenarioPrompt } from '../prompts/aiScenarios/interview.js';
import { buildDecaScenarioPrompt } from '../prompts/aiScenarios/deca.js';
import {
  DEFAULT_DECA_PARTICIPANT_INSTRUCTIONS,
  DEFAULT_DECA_21ST_CENTURY_SKILLS,
} from '../prompts/aiScenarios/contracts.js';

const QUESTION_TYPES = ['behavioral', 'technical', 'motivational', 'situational', 'general'] as const;
const INTERVIEW_CLUSTERS = ['general', 'finance', 'consulting', 'technical'] as const;
const DECA_CLUSTERS = ['marketing', 'finance', 'hospitalityTourism', 'businessManagementAdmin', 'entrepreneurship'] as const;
const GENERATED_INTERVIEW_QUESTION_COUNTS = [3, 4, 5, 6, 7] as const;

const MAX_FETCH_BYTES = 10 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_DECA_FOLLOW_UP_QUESTIONS = 2;
const MAX_DECA_SUMMARY_WORDS = 5;
const MAX_DECA_SUMMARY_LENGTH = 80;
const MAX_DECA_TITLE_TASK_WORDS = 5;
const REQUIRED_DECA_PERFORMANCE_INDICATOR_COUNT = 5;
const DEFAULT_DECA_FALLBACK_PERFORMANCE_INDICATORS = [
  'Analyze the business situation and present a practical recommendation.',
  'Recommend an actionable business solution.',
  'Support the recommendation with clear evidence.',
  'Communicate the plan clearly and professionally.',
  'Address stakeholder needs and likely objections.',
] as const;
const DECA_GENERATION_MODEL_KEYS = [
  'gemini-3-flash-preview',
  'gemini-3.1-pro',
  'gemini-3.1-flash-lite-preview',
  'gpt-5.4-mini',
  'gpt-5.4-nano',
] as const;
type DecaGenerationModelKey = typeof DECA_GENERATION_MODEL_KEYS[number];
const NON_PI_PATTERNS: RegExp[] = [
  /\bturn\s+in\s+all\s+of\s+your\s+notes\s+and\s+event\s+materials\b/i,
  /\byou\s+will\s+have\s+up\s+to\b/i,
  /\byou\s+will\s+be\s+evaluated\b/i,
  /\boverall\s+impression\s+and\s+responses\s+to\s+the\s+judge/i,
];

const InterviewQuestionSchema = z.object({
  text: z.string().min(1).max(500),
  type: z.enum(QUESTION_TYPES),
});

const InterviewExampleSchema = z.object({
  title: z.string().min(1).max(120),
  description: z.string().min(1).max(300),
  questions: z.array(InterviewQuestionSchema).min(1).max(7),
});

const GeneratedInterviewQuestionCountSchema = z.union(
  GENERATED_INTERVIEW_QUESTION_COUNTS.map((count) => z.literal(count)) as [
    z.ZodLiteral<3>,
    z.ZodLiteral<4>,
    z.ZodLiteral<5>,
    z.ZodLiteral<6>,
    z.ZodLiteral<7>,
  ]
);

const LooseStringArraySchema = z.preprocess((value) => {
  if (typeof value === 'string') {
    return [value];
  }

  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string');
  }

  return value;
}, z.array(z.string().min(1)));

const DecaExampleSchema = z.object({
  title: z.string().min(1).max(160),
  topic: z.string().min(1).max(120),
  description: z.string().min(1).max(300),
  pdfUrl: z.string().url().max(2000),
});

export const GenerateAIScenarioRequestSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('interview'),
    cluster: z.enum(INTERVIEW_CLUSTERS),
    mode: z.enum(['prep-time', 'real-time']),
    questionCount: GeneratedInterviewQuestionCountSchema,
    userContext: z.string().trim().min(1).max(1000).optional(),
    selectedExamples: z.array(InterviewExampleSchema).min(1).max(3),
  }),
  z.object({
    type: z.literal('deca'),
    cluster: z.enum(DECA_CLUSTERS),
    eventCode: z.string().min(2).max(10),
    eventName: z.string().min(2).max(120),
    seedTopic: z.string().trim().min(1).max(120).optional(),
    selectedExamples: z.array(DecaExampleSchema).min(1).max(3).optional(),
    requestedPerformanceIndicators: z.array(z.string().min(1).max(200)).max(5).optional(),
  }),
]);

const InterviewScenarioModelOutputSchema = z.object({
  title: z.string().min(1).max(120),
  description: z.string().min(1).max(400),
  interviewerContext: z.object({
    role: z.string().min(1).max(80),
    setting: z.string().min(1).max(160),
    openingLine: z.string().min(1).max(200),
  }),
  questions: z.array(InterviewQuestionSchema).min(1).max(7),
});

export const InterviewScenarioOutputSchema = z.object({
  type: z.literal('interview'),
  title: z.string().min(1).max(120),
  cluster: z.enum(INTERVIEW_CLUSTERS),
  mode: z.enum(['prep-time', 'real-time']),
  questionCount: GeneratedInterviewQuestionCountSchema,
  description: z.string().min(1).max(400),
  interviewerContext: z.object({
    role: z.string().min(1).max(80),
    setting: z.string().min(1).max(160),
    openingLine: z.string().min(1).max(200),
  }),
  questions: z.array(InterviewQuestionSchema).min(3).max(7),
}).superRefine((value, ctx) => {
  if (value.questions.length !== value.questionCount) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Question count does not match generated questions length',
      path: ['questions'],
    });
  }
});

const RawDecaScenarioOutputSchema = z.object({
  type: z.literal('deca'),
  title: z.string().min(1).max(160),
  summary: z.string().min(1).max(MAX_DECA_SUMMARY_LENGTH).optional(),
  eventCode: z.string().min(2).max(10),
  eventName: z.string().min(2).max(120),
  cluster: z.enum(DECA_CLUSTERS),
  participantInstructions: z.array(z.string().min(1).max(240)).min(1).max(6),
  twentyFirstCenturySkills: z.array(z.string().min(1).max(120)).min(4).max(5),
  performanceIndicators: z.array(z.string().min(1).max(200)).min(1).max(REQUIRED_DECA_PERFORMANCE_INDICATOR_COUNT),
  eventSituation: z.object({
    role: z.string().min(1).max(120),
    organization: z.string().min(1).max(160),
    context: z.array(z.string().min(1).max(520)).min(1).max(8),
    task: z.string().min(1).max(1000),
    presentationSetup: z.string().min(1).max(420),
  }),
  judgeRolePlay: z.object({
    role: z.string().min(1).max(120),
    motivation: z.string().min(1).max(280),
    openingLine: z.string().min(1).max(280),
    followUpQuestions: z.array(z.string().min(1).max(180)).length(MAX_DECA_FOLLOW_UP_QUESTIONS),
    closingLine: z.string().min(1).max(180),
  }),
});

export const DecaScenarioOutputSchema = RawDecaScenarioOutputSchema.transform((value) => ({
  ...value,
  title: buildDecaTitle({
    title: value.title,
    eventCode: value.eventCode,
    eventName: value.eventName,
    organization: value.eventSituation.organization,
    task: value.eventSituation.task,
  }),
  summary: buildDecaSummary({
    summary: value.summary,
    title: value.title,
    task: value.eventSituation.task,
  }),
  performanceIndicators: ensureDecaPerformanceIndicators(value.performanceIndicators),
}));

const DecaScenarioModelOutputSchema = z.object({
  type: z.literal('deca').optional(),
  title: z.string().min(1),
  summary: z.string().min(1),
  participantInstructions: z.array(z.string().min(1)).min(1).optional(),
  twentyFirstCenturySkills: z.array(z.string().min(1)).min(1).optional(),
  performanceIndicators: LooseStringArraySchema.optional(),
  eventSituation: z.object({
    role: z.string().min(1),
    organization: z.string().min(1),
    context: LooseStringArraySchema,
    task: z.string().min(1),
    presentationSetup: z.string().min(1),
  }),
  judgeRolePlay: z.object({
    role: z.string().min(1),
    motivation: z.string().min(1),
    openingLine: z.string().min(1),
    followUpQuestions: LooseStringArraySchema,
    closingLine: z.string().min(1),
  }),
});

export type GenerateAIScenarioRequest = z.infer<typeof GenerateAIScenarioRequestSchema>;
export type GenerateAIScenarioResponse = z.infer<typeof InterviewScenarioOutputSchema> | z.infer<typeof DecaScenarioOutputSchema>;
export const InterviewGenerationResponseSchema = InterviewScenarioOutputSchema;
export const DecaGenerationResponseSchema = DecaScenarioOutputSchema;

function normalizeJson(text: string): unknown {
  const cleaned = text.replace(/```json\n?|\n?```/g, '').trim();
  const parsed = JSON.parse(cleaned);

  if (Array.isArray(parsed) && parsed.length === 1) {
    return parsed[0];
  }

  return parsed;
}

export function mergeRequestedAndHintedPerformanceIndicators(requested: string[] = [], hinted: string[] = []): string[] {
  return Array.from(
    new Set([...requested, ...hinted].map((value) => value.trim()).filter(Boolean))
  ).slice(0, REQUIRED_DECA_PERFORMANCE_INDICATOR_COUNT);
}

function normalizeString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

function normalizeNarrativeText(value: string, maxLength: number): string {
  const normalized = value.trim().replace(/\s+/g, ' ');
  if (normalized.length <= maxLength) {
    return normalized;
  }

  const clipped = normalized.slice(0, maxLength);
  const sentenceBoundary = Math.max(
    clipped.lastIndexOf('. '),
    clipped.lastIndexOf('! '),
    clipped.lastIndexOf('? ')
  );
  if (sentenceBoundary >= Math.floor(maxLength * 0.55)) {
    return clipped.slice(0, sentenceBoundary + 1).trim();
  }

  const wordBoundary = clipped.lastIndexOf(' ');
  if (wordBoundary >= Math.floor(maxLength * 0.7)) {
    return clipped.slice(0, wordBoundary).trim();
  }

  return clipped.trim();
}

function normalizeDecaSummaryWords(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .slice(0, MAX_DECA_SUMMARY_WORDS)
    .join(' ')
    .slice(0, MAX_DECA_SUMMARY_LENGTH)
    .trim()
    .replace(/[.!?,;:]+$/g, '');
}

function normalizeComparableText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[|:;,\-–—&/\\()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function toTitleCaseWord(word: string): string {
  if (!word) {
    return '';
  }

  if (/^[A-Z0-9]{2,}$/.test(word)) {
    return word;
  }

  return `${word.charAt(0).toUpperCase()}${word.slice(1).toLowerCase()}`;
}

function extractDecaTitleTaskPhrase(task: string): string {
  const normalizedTask = normalizeNarrativeText(task, 160)
    .replace(/[.!?,;:]+$/g, '')
    .replace(/^(prepare|create|develop|recommend|design|build|draft|present|explain|outline|propose|deliver|write|plan)\s+/i, '')
    .replace(/^(a|an|the)\s+/i, '');

  return normalizedTask
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, MAX_DECA_TITLE_TASK_WORDS)
    .map((word) => toTitleCaseWord(word))
    .join(' ');
}

function buildDecaTitle(params: {
  title: string;
  eventCode: string;
  eventName: string;
  organization: string;
  task: string;
}): string {
  const normalizedTitle = normalizeNarrativeText(params.title, 160);
  const comparableTitle = normalizeComparableText(normalizedTitle);
  const comparableEventCode = normalizeComparableText(params.eventCode);
  const comparableEventName = normalizeComparableText(params.eventName);
  const isGenericEventHeaderTitle =
    comparableTitle.startsWith(comparableEventCode) ||
    comparableTitle.includes(comparableEventName);

  if (!isGenericEventHeaderTitle) {
    return normalizedTitle;
  }

  const organization = normalizeString(params.organization, 120);
  const taskPhrase = extractDecaTitleTaskPhrase(params.task);
  if (organization && taskPhrase) {
    return normalizeString(`${organization} ${taskPhrase}`, 160);
  }

  if (taskPhrase) {
    return normalizeString(taskPhrase, 160);
  }

  return normalizedTitle;
}

function buildDecaSummary(params: {
  summary?: string;
  title: string;
  task: string;
}): string {
  const normalizedSummary = params.summary
    ? normalizeDecaSummaryWords(params.summary)
    : '';
  if (normalizedSummary) {
    return normalizedSummary;
  }

  const taskSummary = normalizeDecaSummaryWords(params.task);
  if (taskSummary) {
    return taskSummary;
  }

  return normalizeDecaSummaryWords(params.title) || 'Generated roleplay scenario';
}

function normalizeStringArray(values: string[] = [], params: { maxItems: number; maxItemLength: number }): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => normalizeString(value, params.maxItemLength))
        .filter(Boolean)
    )
  ).slice(0, params.maxItems);
}

function normalizeNarrativeArray(values: string[] = [], params: { maxItems: number; maxItemLength: number }): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => normalizeNarrativeText(value, params.maxItemLength))
        .filter(Boolean)
    )
  ).slice(0, params.maxItems);
}

function filterPerformanceIndicators(values: string[]): string[] {
  return values.filter((value) => !NON_PI_PATTERNS.some((pattern) => pattern.test(value)));
}

export function composeDecaPerformanceIndicators(params: {
  requested: string[];
  model: string[];
  hinted: string[];
}): string[] {
  const requested = filterPerformanceIndicators(params.requested);
  const model = filterPerformanceIndicators(params.model);
  const hinted = filterPerformanceIndicators(params.hinted);

  if (requested.length > 0) {
    return ensureDecaPerformanceIndicators(mergeRequestedAndHintedPerformanceIndicators(
      requested,
      [...model, ...hinted]
    ));
  }

  return ensureDecaPerformanceIndicators(mergeRequestedAndHintedPerformanceIndicators(model, hinted));
}

function ensureDecaPerformanceIndicators(values: string[]): string[] {
  return Array.from(
    new Set([
      ...values.map((value) => value.trim()).filter(Boolean),
      ...DEFAULT_DECA_FALLBACK_PERFORMANCE_INDICATORS,
    ])
  ).slice(0, REQUIRED_DECA_PERFORMANCE_INDICATOR_COUNT);
}

function extractDecaEventSituationExcerpt(subjectText: string): string[] {
  const normalized = subjectText.replace(/\r\n?/g, '\n');
  const match = normalized.match(
    /\bEVENT\s+SITUATION\b([\s\S]*?)(?:\bJUDGE(?:'S)?\s+INSTRUCTIONS\b|\bJUDGE\s+ROLE-?PLAY\b|\bEVALUATION\s+INSTRUCTIONS\b|\bJUDGE['’]S\s+EVALUATION\b)/i
  );

  const sectionText = (match?.[1] ?? '').trim();
  if (!sectionText) {
    return [];
  }

  return sectionText
    .split(/\n+/)
    .map((line) => normalizeNarrativeText(line.replace(/\s+/g, ' '), 320))
    .filter(Boolean)
    .slice(0, 5);
}

interface DecaExampleSignal {
  title: string;
  topic: string;
  description: string;
  performanceIndicators: string[];
  eventSituationExcerpt: string[];
}

async function readResponseBuffer(response: Response): Promise<Buffer | null> {
  const contentLength = Number(response.headers.get('content-length') || '0');
  if (contentLength && contentLength > MAX_FETCH_BYTES) {
    return null;
  }

  const reader = response.body?.getReader();
  if (!reader) {
    return null;
  }

  const chunks: Uint8Array[] = [];
  let received = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    received += value.byteLength;
    if (received > MAX_FETCH_BYTES) {
      return null;
    }
    chunks.push(value);
  }

  return Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)));
}

async function extractDecaExampleSignalFromPdf(example: z.infer<typeof DecaExampleSchema>): Promise<DecaExampleSignal> {
  const validation = await validateUrlForSSRF(example.pdfUrl);
  if (!validation.valid) {
    return {
      title: example.title,
      topic: example.topic,
      description: example.description,
      performanceIndicators: [],
      eventSituationExcerpt: [],
    };
  }

  const response = await fetch(example.pdfUrl, {
    headers: { 'User-Agent': 'PresentPro/1.0' },
    redirect: 'error',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    return {
      title: example.title,
      topic: example.topic,
      description: example.description,
      performanceIndicators: [],
      eventSituationExcerpt: [],
    };
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('pdf')) {
    return {
      title: example.title,
      topic: example.topic,
      description: example.description,
      performanceIndicators: [],
      eventSituationExcerpt: [],
    };
  }

  const buffer = await readResponseBuffer(response);
  if (!buffer) {
    return {
      title: example.title,
      topic: example.topic,
      description: example.description,
      performanceIndicators: [],
      eventSituationExcerpt: [],
    };
  }

  const parser = new PDFParse({ data: buffer });
  try {
    const textResult = await parser.getText({ first: 1 });
    const rubric = extractDecaRubricFromScenarioText(textResult.text || '');
    return {
      title: example.title,
      topic: example.topic,
      description: example.description,
      performanceIndicators: rubric.performanceIndicators.slice(0, 5),
      eventSituationExcerpt: extractDecaEventSituationExcerpt(textResult.text || ''),
    };
  } finally {
    await parser.destroy();
  }
}

async function resolveDecaExampleSignals(examples: z.infer<typeof DecaExampleSchema>[]): Promise<DecaExampleSignal[]> {
  return Promise.all(examples.map(async (example) => {
    try {
      return await extractDecaExampleSignalFromPdf(example);
    } catch {
      return {
        title: example.title,
        topic: example.topic,
        description: example.description,
        performanceIndicators: [],
        eventSituationExcerpt: [],
      };
    }
  }));
}

function selectInternalDecaExamples(eventCode: string, seedTopic?: string): z.infer<typeof DecaExampleSchema>[] {
  const seeds = listDecaSeedsByEvent(eventCode as Parameters<typeof listDecaSeedsByEvent>[0]);
  const normalizedSeedTopic = seedTopic?.trim().toLowerCase();
  const topicMatchedSeeds = normalizedSeedTopic
    ? seeds.filter((seed) => seed.topic.trim().toLowerCase() === normalizedSeedTopic)
    : [];
  const selectedSeeds = topicMatchedSeeds.length > 0
    ? topicMatchedSeeds
    : seeds;

  return selectedSeeds
    .slice(0, 3)
    .map((seed) => ({
      title: seed.title,
      topic: seed.topic,
      description: seed.description,
      pdfUrl: seed.pdfUrl,
    }));
}

async function recordUsage(params: {
  userId: string;
  request: GenerateAIScenarioRequest;
  provider: 'gemini' | 'openai';
  model: string;
  usageMetadata?: unknown;
}): Promise<void> {
  const meta = params.request.type === 'interview'
    ? {
        scenario_type: 'interview',
        cluster: params.request.cluster,
        mode: params.request.mode,
        question_count: params.request.questionCount,
        example_count: params.request.selectedExamples.length,
      }
    : {
        scenario_type: 'deca',
        cluster: params.request.cluster,
        event_code: params.request.eventCode,
        example_count: params.request.selectedExamples?.length ?? 0,
        requested_pi_count: params.request.requestedPerformanceIndicators?.length ?? 0,
      };

  if (params.provider === 'gemini') {
    await recordGeminiUsageCost({
      userId: params.userId,
      source: 'gemini_ai_scenario_generate',
      model: params.model,
      usageMetadata: params.usageMetadata,
      meta,
    });
    return;
  }

  await recordOpenAIUsageCost({
    userId: params.userId,
    source: 'openai_ai_scenario_generate_fallback',
    model: params.model,
    usageMetadata: params.usageMetadata,
    meta,
  });
}

export async function generateAIScenario(params: {
  userId: string;
  request: GenerateAIScenarioRequest;
  modelOverride?: DecaGenerationModelKey;
}): Promise<GenerateAIScenarioResponse> {
  const request = GenerateAIScenarioRequestSchema.parse(params.request);

  if (request.type === 'interview') {
    const prompt = buildInterviewScenarioPrompt(request);
    const result = await generateText({
      task: 'ai-scenario-generate-interview',
      geminiModel: 'gemini-3-flash-preview',
      contents: prompt.userPrompt,
      config: {
        systemInstruction: prompt.systemInstruction,
        responseMimeType: 'application/json',
        responseJsonShape: 'object',
        maxOutputTokens: 1500,
      },
    });

    const parsed = InterviewScenarioModelOutputSchema.safeParse(normalizeJson(result.text || '{}'));
    if (!parsed.success) {
      console.error('[AIScenarios] Interview generation validation failed:', parsed.error.flatten());
      throw new Error('Generated scenario failed validation');
    }

    const scenario = InterviewScenarioOutputSchema.parse({
      type: 'interview',
      ...parsed.data,
      cluster: request.cluster,
      mode: request.mode,
      questionCount: request.questionCount,
      questions: parsed.data.questions.slice(0, request.questionCount),
    });

    await recordUsage({
      userId: params.userId,
      request,
      provider: result.provider,
      model: result.model,
      usageMetadata: result.usageMetadata,
    });

    return scenario;
  }

  const selectedExamples = request.selectedExamples && request.selectedExamples.length > 0
    ? request.selectedExamples
    : selectInternalDecaExamples(request.eventCode, request.seedTopic);
  const exampleSignals = await resolveDecaExampleSignals(selectedExamples);
  const hintedPerformanceIndicators = Array.from(
    new Set(exampleSignals.flatMap((example) => example.performanceIndicators).map((value) => value.trim()).filter(Boolean))
  ).slice(0, REQUIRED_DECA_PERFORMANCE_INDICATOR_COUNT);

  const prompt = buildDecaScenarioPrompt({
    cluster: request.cluster,
    eventCode: request.eventCode,
    eventName: request.eventName,
    selectedExamples: exampleSignals,
    requestedPerformanceIndicators: request.requestedPerformanceIndicators ?? [],
    hintedPerformanceIndicators,
  });

  const decaModelKey = params.modelOverride ?? 'gemini-3-flash-preview';
  const shouldUseOpenAIOverride = decaModelKey.startsWith('gpt-');

  const result = await generateText({
    task: 'ai-scenario-generate-deca',
    geminiModel: decaModelKey,
    openaiModel: shouldUseOpenAIOverride ? decaModelKey : 'gpt-5.4-mini',
    contents: prompt.userPrompt,
    config: {
      systemInstruction: prompt.systemInstruction,
      responseMimeType: 'application/json',
      responseJsonShape: 'object',
      maxOutputTokens: 2200,
    },
  });

  const parsed = DecaScenarioModelOutputSchema.safeParse(normalizeJson(result.text || '{}'));
  if (!parsed.success) {
    console.error('[AIScenarios] DECA generation validation failed:', parsed.error.flatten());
    throw new Error('Generated scenario failed validation');
  }

  const normalizedPerformanceIndicators = normalizeStringArray(parsed.data.performanceIndicators ?? [], {
    maxItems: REQUIRED_DECA_PERFORMANCE_INDICATOR_COUNT,
    maxItemLength: 200,
  });
  const normalizedContext = normalizeNarrativeArray(parsed.data.eventSituation.context, {
    maxItems: 8,
    maxItemLength: 520,
  });
  const normalizedFollowUpQuestions = normalizeNarrativeArray(parsed.data.judgeRolePlay.followUpQuestions, {
    maxItems: MAX_DECA_FOLLOW_UP_QUESTIONS,
    maxItemLength: 180,
  });

  const performanceIndicators = ensureDecaPerformanceIndicators(composeDecaPerformanceIndicators({
    requested: request.requestedPerformanceIndicators ?? [],
    model: normalizedPerformanceIndicators,
    hinted: hintedPerformanceIndicators,
  }));

  const scenario = DecaScenarioOutputSchema.parse({
    type: 'deca',
    title: buildDecaTitle({
      title: parsed.data.title,
      eventCode: request.eventCode,
      eventName: request.eventName,
      organization: parsed.data.eventSituation.organization,
      task: parsed.data.eventSituation.task,
    }),
    summary: normalizeDecaSummaryWords(parsed.data.summary),
    eventCode: request.eventCode,
    eventName: request.eventName,
    cluster: request.cluster,
    participantInstructions: DEFAULT_DECA_PARTICIPANT_INSTRUCTIONS,
    twentyFirstCenturySkills: DEFAULT_DECA_21ST_CENTURY_SKILLS,
    performanceIndicators,
    eventSituation: {
      role: normalizeString(parsed.data.eventSituation.role, 120),
      organization: normalizeString(parsed.data.eventSituation.organization, 160),
      context: normalizedContext,
      task: normalizeNarrativeText(parsed.data.eventSituation.task, 1000),
      presentationSetup: normalizeNarrativeText(parsed.data.eventSituation.presentationSetup, 420),
    },
    judgeRolePlay: {
      role: normalizeString(parsed.data.judgeRolePlay.role, 120),
      motivation: normalizeNarrativeText(parsed.data.judgeRolePlay.motivation, 280),
      openingLine: normalizeNarrativeText(parsed.data.judgeRolePlay.openingLine, 280),
      followUpQuestions: normalizedFollowUpQuestions,
      closingLine: normalizeNarrativeText(parsed.data.judgeRolePlay.closingLine, 180),
    },
  });

  await recordUsage({
    userId: params.userId,
    request,
    provider: result.provider,
    model: result.model,
    usageMetadata: result.usageMetadata,
  });

  return scenario;
}
