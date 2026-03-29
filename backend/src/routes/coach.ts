import { Router } from 'express';
import { z } from 'zod';
import { authMiddleware } from '../middleware/auth.js';
import { coachLimiter } from '../middleware/rateLimit.js';
import { buildCoachPrompt, buildCoachUserDataPrompt, type PracticeMode, type DecaCluster, type InterviewCluster } from '../prompts/index.js';
import { buildTranscriptContextPrompt } from '../prompts/transcriptContext.js';
import { createSupabaseAdminClient } from '../supabase.js';
import { env } from '../env.js';
import type { AuthenticatedRequest } from '../types/api.js';
import type { TranscriptContext } from '../types/coach.js';
import { NON_DISCLOSURE_SYSTEM_RULE, guardOutputAgainstPromptLeak, sanitizeUntrustedUserText } from '../security/promptSafety.js';
import { generateText, hasTextGenerationProvider } from '../services/aiProvider.js';
import { recordGeminiUsageCost } from '../services/geminiUsageCost.js';
import { recordOpenAIUsageCost } from '../services/openaiUsageCost.js';
import { extractDecaRubricFromScenarioText, DEFAULT_DECA_21ST_CENTURY_SKILLS } from '../services/decaRubricExtraction.js';
import { getBillingStatus, getChatMessagesPerSessionLimit } from '../services/billingUsage.js';
import { buildDemoRetentionExpiryIso, isDemoMountedRoute } from '../services/demoAccess.js';

const USER_VISIBLE_MODEL_FALLBACK = 'gemini-3-flash-preview';
const INTERNAL_ANALYSIS_MODEL = 'gemini-2.5-flash-lite';
// gemini-2.5-flash-lite enforces a minimum thinking budget of 512.
const INTERNAL_ANALYSIS_THINKING_BUDGET = 512;
const MAX_SUBJECT_LENGTH = 20000;
const SUGGESTED_QUESTION_MAX_CHARS = 100;
type ModeBudgetProfile = {
  feedbackMaxOutputTokens: number;
  feedbackThinkingBudget: number;
  contextMaxOutputTokens: number;
  contextThinkingBudget: number;
};

const MODE_BUDGET_PROFILES: Record<'deca' | 'jobInterviewPrep' | 'generalPresentation', ModeBudgetProfile> = {
  deca: { feedbackMaxOutputTokens: 1200, feedbackThinkingBudget: 200, contextMaxOutputTokens: 5000, contextThinkingBudget: 1500 },
  jobInterviewPrep: { feedbackMaxOutputTokens: 1200, feedbackThinkingBudget: 200, contextMaxOutputTokens: 5000, contextThinkingBudget: 1500 },
  generalPresentation: { feedbackMaxOutputTokens: 1200, feedbackThinkingBudget: 200, contextMaxOutputTokens: 5000, contextThinkingBudget: 1500 },
};

const GENERIC_INTAKE_QUESTION_PATTERNS: RegExp[] = [
  /\b(?:what|which)\s+(?:specific\s+)?(?:company|firm|bank|role|title|position)\s+(?:are|is)\s+you\s+(?:targeting|interviewing)\b/i,
  /\b(?:what|which)\s+(?:specific\s+)?(?:company|firm|bank|role|title|position)\s+are\s+you\s+targeting\b/i,
  /\b(?:what|which)\s+role(?:\s+or\s+internship)?\s+are\s+you\s+targeting\b/i,
  /\b(?:are|r)\s+you\s+targeting\s+(?:for\s+)?this\s+interview\b/i,
];

function isPaidAccessActive(accessLevel: string | null | undefined, isActive: boolean): boolean {
  if (!isActive) return false;
  return accessLevel !== 'none';
}

function logGenerationDiagnostics(scope: string, result: { candidates?: Array<{ finishReason?: unknown }>; usageMetadata?: unknown }): void {
  const finishReason = result.candidates?.[0]?.finishReason;
  const usage = (result.usageMetadata || {}) as Record<string, unknown>;
  const promptTokenCount = Number(usage.promptTokenCount || 0);
  const responseTokenCount = Number(usage.responseTokenCount || 0);
  const candidatesTokenCount = Number(usage.candidatesTokenCount || responseTokenCount || 0);
  const totalTokenCount = Number(usage.totalTokenCount || 0);
  const cachedContentTokenCount = Number(usage.cachedContentTokenCount || 0);
  const thoughtsTokenCount = Number(usage.thoughtsTokenCount || 0);
  const toolUsePromptTokenCount = Number(usage.toolUsePromptTokenCount || 0);
  const unaccountedTokenCount =
    totalTokenCount -
    (promptTokenCount + candidatesTokenCount + cachedContentTokenCount + thoughtsTokenCount + toolUsePromptTokenCount);

  console.log(`${scope} diagnostics:`, {
    finishReason,
    promptTokenCount,
    candidatesTokenCount,
    responseTokenCount,
    thoughtsTokenCount,
    toolUsePromptTokenCount,
    cachedContentTokenCount,
    totalTokenCount,
    unaccountedTokenCount,
    rawUsageMetadata: usage,
  });
}

function extractFeedbackFromMalformedJson(rawText: string): string {
  const cleaned = rawText.replace(/```json\n?|\n?```/g, '').trim();
  const feedbackKey = /"feedback"\s*:\s*"/;
  const match = cleaned.match(feedbackKey);

  if (!match || match.index === undefined) {
    return cleaned;
  }

  const start = match.index + match[0].length;
  let segment = cleaned.slice(start);

  // If other fields are present, keep only the feedback segment.
  const nextFieldIndex = segment.search(/"\s*,\s*"(expandableSentences|suggestedQuestions|transcriptContext)"\s*:/);
  if (nextFieldIndex !== -1) {
    segment = segment.slice(0, nextFieldIndex);
  }

  // Remove trailing JSON punctuation and best-effort unescape.
  segment = segment.replace(/"\s*[,}]?\s*$/, '');
  segment = segment
    .replace(/\\n/g, '\n')
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\')
    .trim();

  return segment || cleaned;
}

function parseTranscriptContextFromRaw(rawText: string): TranscriptContext | null {
  const cleaned = rawText.replace(/```json\n?|\n?```/g, '').trim();
  try {
    return JSON.parse(cleaned) as TranscriptContext;
  } catch {
    return null;
  }
}

function firstNWords(text: string, limit: number): string {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .slice(0, limit)
    .join(' ');
}

function fallbackTranscriptPoints(transcript: string, limit: number): string[] {
  const sentenceCandidates = transcript
    .split(/[.!?]+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  return sentenceCandidates.slice(0, limit).map((s) => firstNWords(s, 18));
}

function buildFallbackTranscriptContext(transcript: string, subject?: string): TranscriptContext {
  const keyPoints = fallbackTranscriptPoints(transcript, 4);
  const notableQuotes = keyPoints.slice(0, 2);

  return {
    summary: firstNWords(transcript, 50) || 'Transcript context fallback summary generated from transcript text.',
    scenario: (subject || '').trim() || 'General practice session',
    keyPoints,
    notableQuotes,
    structure: 'Fallback context generated from transcript text because structured JSON parsing failed.',
    strengths: [],
    identifiedIssues: ['Structured transcript context parsing failed; fallback context was used.'],
    deliveryNotes: 'Limited delivery analysis available in fallback context.',
    questionsAsked: null,
    keyTerminology: null,
    rubricGrading: null,
  };
}

function normalizeQuestionText(question: string): string {
  let normalized = question
    .replace(/^[\s"'`-]+|[\s"'`]+$/g, '')
    .replace(/^\d+[\).:\-]\s*/, '')
    .replace(/^[-*]\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) {
    return '';
  }

  if (!normalized.endsWith('?')) {
    normalized = normalized.replace(/[.!]+$/, '').trim();
    normalized = `${normalized}?`;
  }

  if (normalized.length > SUGGESTED_QUESTION_MAX_CHARS) {
    const cutoff = normalized.slice(0, SUGGESTED_QUESTION_MAX_CHARS - 1).trim();
    normalized = `${cutoff.replace(/[.?!]+$/, '')}?`;
  }

  return normalized;
}

function buildFallbackSuggestedQuestions(feedback: string): string[] {
  const lower = feedback.toLowerCase();

  const q1 = lower.includes('specific') || lower.includes('detail')
    ? 'Can you rewrite one of my lines to make it more specific and memorable?'
    : 'Can you show me the strongest rewrite of my answer in my own voice?';

  const q2 = lower.includes('structure') || lower.includes('story')
    ? 'What structure should I use next time to make this answer easier to follow?'
    : 'What is the single highest-impact fix I should apply in my next attempt?';

  return [q1, q2];
}

function isGenericIntakeQuestion(question: string): boolean {
  return GENERIC_INTAKE_QUESTION_PATTERNS.some((pattern) => pattern.test(question));
}

function normalizeSuggestedQuestions(rawQuestions: unknown, feedback: string): string[] {
  const candidateQuestions = Array.isArray(rawQuestions)
    ? rawQuestions.map((q) => (typeof q === 'string' ? normalizeQuestionText(q) : '')).filter(Boolean)
    : [];

  const filtered = candidateQuestions.filter((q) =>
    /^(how|what|which|can|could|would|should|why|where|when)\b/i.test(q)
    && !isGenericIntakeQuestion(q)
  );
  const deduped = Array.from(new Set(filtered));

  if (deduped.length >= 2) {
    return deduped.slice(0, 2);
  }

  const fallback = buildFallbackSuggestedQuestions(feedback).map(normalizeQuestionText);
  const merged = Array.from(new Set([...deduped, ...fallback])).filter(Boolean);
  return merged.slice(0, 2);
}

function redactPromptInjectionLines(text: string): string {
  return sanitizeUntrustedUserText(text);
}

/**
 * Coach Router
 *
 * SECURITY ARCHITECTURE:
 * - All routes use authMiddleware to authenticate the user via JWT token
 * - User ID is obtained from req.user.id (set by middleware after token validation)
 * - Session ownership is verified before generating AI coaching feedback
 * - We use the admin Supabase client which bypasses RLS, so authorization
 *   is enforced entirely at the application layer
 */
export const coachRouter = Router();

/**
 * SECURITY NOTE: This schema intentionally does NOT include userId.
 * The user's identity is determined solely from the authenticated JWT token
 * via authMiddleware. Never trust client-provided user IDs for authorization.
 */
// SECURITY: Limit transcript length to prevent abuse of Gemini API with huge payloads
const MAX_TRANSCRIPT_LENGTH = 50000;

/**
 * Schema for question timing data in real-time interview drills
 */
const QuestionTimingSchema = z.object({
  questionNumber: z.number().min(1),
  questionText: z.string().max(2000),
  questionType: z.enum(['behavioral', 'technical', 'motivational', 'situational', 'general']),
  startTime: z.number().min(0),
  endTime: z.number().min(0),
  durationSeconds: z.number().min(0),
});

const CoachTranscriptUtteranceSchema = z.object({
  speakerId: z.enum(['speaker_1', 'speaker_2']),
  text: z.string().max(10000),
  startTimeSeconds: z.number().min(0),
  endTimeSeconds: z.number().min(0),
});

const CoachTranscriptUtterancesSchema = z
  .array(CoachTranscriptUtteranceSchema)
  .max(1000)
  .optional()
  .superRefine((utterances, ctx) => {
    if (!utterances) {
      return;
    }

    const totalLength = utterances.reduce((sum, utterance) => sum + utterance.text.length, 0);
    if (totalLength > MAX_TRANSCRIPT_LENGTH) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Total utterance text exceeds ${MAX_TRANSCRIPT_LENGTH} characters`,
      });
    }
  });

export const CoachNotesRequestSchema = z.object({
  sessionId: z.string().uuid(),
  transcript: z.string().max(MAX_TRANSCRIPT_LENGTH, `Transcript exceeds maximum length of ${MAX_TRANSCRIPT_LENGTH} characters`),
  utterances: CoachTranscriptUtterancesSchema,
  durationSeconds: z.number(),
  targetDurationSeconds: z.number().optional(),  // User's selected session length
  mode: z.enum(['jobInterviewPrep', 'deca', 'generalPresentation']).optional(),
  decaCluster: z.enum(['marketing', 'finance', 'hospitalityTourism', 'businessManagementAdmin', 'entrepreneurship']).optional(),
  interviewCluster: z.enum(['general', 'finance', 'consulting', 'technical']).optional(),
  interviewerRole: z.string().max(50).optional(),
  interviewingFor: z.string().max(50).optional(),
  speechStats: z.object({
    wordCount: z.number(),
    fillerWordCount: z.number(),
    weakLanguageCount: z.number(),
    averageWPM: z.number(),
  }).optional(),
  postureStats: z.object({
    goodSeconds: z.number(),
    armsCrossedSeconds: z.number(),
    handsHiddenSeconds: z.number(),
    slouchingSeconds: z.number(),
  }).optional(),
  subject: z.string().max(MAX_SUBJECT_LENGTH, `Subject exceeds maximum length of ${MAX_SUBJECT_LENGTH} characters`).optional(),
  performanceIndicators: z.array(z.string()).optional(),
  questionTimings: z.array(QuestionTimingSchema).max(10).optional(),
  origin: z.enum(['drills', 'self-practice', 'custom-practice']).optional(),
});

export type CoachNotesRequest = z.infer<typeof CoachNotesRequestSchema>;

function formatSpeakerLabel(speakerId: 'speaker_1' | 'speaker_2'): 'Speaker 1' | 'Speaker 2' {
  return speakerId === 'speaker_1' ? 'Speaker 1' : 'Speaker 2';
}

function buildCoachTranscriptInput(
  transcript: string,
  utterances?: Array<{
    speakerId: 'speaker_1' | 'speaker_2';
    text: string;
  }>
): string {
  if (!Array.isArray(utterances) || utterances.length === 0) {
    return transcript;
  }

  const labeledTranscript = utterances
    .map((utterance) => {
      const text = utterance.text.trim();
      if (!text) {
        return null;
      }
      return `${formatSpeakerLabel(utterance.speakerId)}: ${text}`;
    })
    .filter((line): line is string => line !== null);

  return labeledTranscript.length > 0 ? labeledTranscript.join('\n') : transcript;
}

function getCoachNotesValidationMessage(error: z.ZodError<CoachNotesRequest>): string {
  const firstIssue = error.issues[0];
  const firstPathSegment = firstIssue?.path[0];

  if (
    typeof firstPathSegment === 'string'
    && (firstPathSegment === 'subject' || firstPathSegment === 'transcript' || firstPathSegment === 'utterances')
    && typeof firstIssue.message === 'string'
    && firstIssue.message.trim().length > 0
  ) {
    return firstIssue.message;
  }

  return 'Invalid request body';
}

/**
 * POST /v1/coach
 * Generates AI coaching feedback for a practice session transcript.
 * SECURITY: Session ownership is verified before processing
 */
coachRouter.post('/', authMiddleware, coachLimiter, async (req, res, next) => {
  try {
    if (!hasTextGenerationProvider()) {
      res.status(501).json({
        error: 'Coach notes not configured.',
      });
      return;
    }
    const e = env();

    const parsed = CoachNotesRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: getCoachNotesValidationMessage(parsed.error) });
      return;
    }

    // NOTE: postureStats is destructured but unused - kept for backwards compatibility with old clients
    const { sessionId, transcript, utterances, durationSeconds, targetDurationSeconds, speechStats, postureStats: _postureStats, subject, mode, decaCluster, interviewCluster, interviewerRole, interviewingFor, performanceIndicators, questionTimings, origin } = parsed.data;
    // SECURITY: User ID from authenticated token, used to verify session ownership
    const userId = (req as AuthenticatedRequest).user.id;
    const demoMounted = isDemoMountedRoute(req.baseUrl, '/demo/coach-notes');
    if (demoMounted) {
      const billing = await getBillingStatus(userId);
      if (isPaidAccessActive(billing.entitlement.accessLevel, billing.entitlement.isActive)) {
        res.status(403).json({ error: 'Demo access is only available for unpaid accounts' });
        return;
      }
    }
    let perSessionMessageLimit = await getChatMessagesPerSessionLimit(userId);
    let isDemoSession = false;
    let demoRetentionExpiresAt: string | null = null;
    let isTeamRoleplaySession = false;
    let expectedSpeakerCount: 2 | undefined;

    // SECURITY: Verify the authenticated user owns this session before generating coach notes
    // This prevents users from requesting AI feedback for other users' sessions
    const supabase = createSupabaseAdminClient();
    if (supabase) {
      const { data: session, error: sessionError } = await supabase
        .from('practice_sessions')
        .select('id, is_demo, demo_retention_expires_at, is_team_roleplay, expected_speaker_count')
        .eq('id', sessionId)
        .eq('user_id', userId)
        .single();

      if (sessionError || !session) {
        res.status(403).json({ error: 'You do not have access to this session' });
        return;
      }
      isDemoSession = session.is_demo === true;
      isTeamRoleplaySession = mode === 'deca' && session.is_team_roleplay === true;
      expectedSpeakerCount = session.expected_speaker_count === 2 ? 2 : undefined;
      if (demoMounted !== isDemoSession) {
        res.status(404).json({ error: 'Session not found' });
        return;
      }
      demoRetentionExpiresAt = session.demo_retention_expires_at ?? (isDemoSession ? buildDemoRetentionExpiryIso() : null);
      perSessionMessageLimit = await getChatMessagesPerSessionLimit(userId, undefined, isDemoSession);

      // Store transcript for chat tool retrieval
      const { error: transcriptError } = await supabase
        .from('practice_sessions')
        .update({ transcript })
        .eq('id', sessionId)
        .eq('user_id', userId);

      if (transcriptError) {
        console.warn('[Coach] Failed to store transcript:', transcriptError);
        // Non-blocking - continue even if transcript storage fails
      }
    }

    // User-facing coach feedback uses configured coach model.
    // Internal analysis tasks use a faster/cheaper stable model.
    const userVisibleModelName = e.GEMINI_COACH_MODEL ?? USER_VISIBLE_MODEL_FALLBACK;
    const internalModelName = INTERNAL_ANALYSIS_MODEL;

    // Get budget profile based on mode
    const effectiveMode = ((mode as PracticeMode) || 'jobInterviewPrep');
    const budgetProfile = MODE_BUDGET_PROFILES[effectiveMode];

    // Extract DECA rubric details from scenario text.
    let extractedPIs = performanceIndicators || [];
    let extractedTwentyFirstCenturySkills: string[] = mode === 'deca'
      ? [...DEFAULT_DECA_21ST_CENTURY_SKILLS]
      : [];
    const shouldExtractPisFromSubject =
      mode === 'deca'
      && origin !== 'self-practice'
      && subject
      && subject.trim().length > 0;

    if (shouldExtractPisFromSubject) {
      const extractedRubric = extractDecaRubricFromScenarioText(subject);
      if (!performanceIndicators || performanceIndicators.length === 0) {
        extractedPIs = extractedRubric.performanceIndicators;
      }
      console.log('[Coach] Extracted DECA rubric details:', {
        origin,
        performanceIndicators: extractedPIs,
        twentyFirstCenturySkills: extractedTwentyFirstCenturySkills,
      });
    }

    if (
      mode === 'deca'
      && shouldExtractPisFromSubject
      && (!performanceIndicators || performanceIndicators.length === 0)
      && extractedPIs.length !== 5
    ) {
      console.warn('[Coach] DECA PI extraction returned fewer than 5 indicators; continuing with fallback.', {
        sessionId,
        extractedCount: extractedPIs.length,
      });
    }

    const contextParts: string[] = [];

    if (subject) {
      contextParts.push(`Topic: ${subject.substring(0, 200)}...`);
    }
    contextParts.push(`Duration: ${Math.round(durationSeconds / 60)} minutes`);

    if (speechStats) {
      contextParts.push(`Speech: ${speechStats.wordCount} words, ${speechStats.averageWPM} WPM avg`);
      if (speechStats.fillerWordCount > 0) {
        contextParts.push(`Filler words: ${speechStats.fillerWordCount}`);
      }
      if (speechStats.weakLanguageCount > 0) {
        contextParts.push(`Weak language phrases: ${speechStats.weakLanguageCount}`);
      }
    }

    // NOTE: postureStats is kept in schema for backwards compatibility with old clients,
    // but posture detection has been removed from the frontend

    // Add interview context if provided
    if (interviewerRole) {
      contextParts.push(`Interviewer role: ${interviewerRole}`);
    }
    if (interviewingFor) {
      contextParts.push(`Interviewing for: ${interviewingFor}`);
    }

    const coachTranscriptInput = buildCoachTranscriptInput(transcript, utterances);
    const redactedTranscript = redactPromptInjectionLines(coachTranscriptInput);

    const sessionContext = contextParts.join('\n');
    const systemPrompt = buildCoachPrompt({
      mode: (mode as PracticeMode) || 'jobInterviewPrep',
      decaCluster: decaCluster as DecaCluster | undefined,
      interviewCluster: interviewCluster as InterviewCluster | undefined,
      sessionContext,
      transcript: redactedTranscript,
      performanceIndicators: extractedPIs.length > 0 ? extractedPIs : undefined,
      twentyFirstCenturySkills: extractedTwentyFirstCenturySkills.length > 0
        ? extractedTwentyFirstCenturySkills
        : undefined,
      questionTimings: questionTimings,
      isTeamRoleplay: isTeamRoleplaySession,
      expectedSpeakerCount,
    });
    const userDataPrompt = buildCoachUserDataPrompt({
      sessionContext,
      transcript: redactedTranscript,
    });

    const coachResult = await generateText({
      task: 'coach-feedback',
      geminiModel: userVisibleModelName,
      contents: userDataPrompt,
      config: {
        systemInstruction: systemPrompt,
        maxOutputTokens: budgetProfile.feedbackMaxOutputTokens,
        responseMimeType: 'application/json',
        thinkingBudget: budgetProfile.feedbackThinkingBudget,
      },
    });

    const notesResult = coachResult.text || '';
    logGenerationDiagnostics('[Coach] Feedback generation', { usageMetadata: coachResult.usageMetadata });
    try {
      if (coachResult.provider === 'gemini') {
        await recordGeminiUsageCost({
          userId,
          source: 'gemini_coach',
          model: coachResult.model,
          usageMetadata: coachResult.usageMetadata,
          meta: { sessionId },
        });
      } else {
        await recordOpenAIUsageCost({
          userId,
          source: 'openai_coach_fallback',
          model: coachResult.model,
          usageMetadata: coachResult.usageMetadata,
          meta: { sessionId },
        });
      }
    } catch (err) {
      console.error('[Coach] Failed to record coach cost event:', err);
    }

    // Parse the structured response from the LLM
    let feedback = '';
    let expandableSentences: Array<{ text: string; topic: string }> = [];
    let suggestedQuestions: string[] = [];

    try {
      const cleanedJson = notesResult.replace(/```json\n?|\n?```/g, '').trim();
      const parsed = JSON.parse(cleanedJson);
      feedback = parsed.feedback || notesResult;
      expandableSentences = parsed.expandableSentences || [];
      suggestedQuestions = normalizeSuggestedQuestions(parsed.suggestedQuestions, feedback);
    } catch {
      // If parsing fails, extract best-effort feedback text and avoid rendering raw JSON blobs.
      feedback = extractFeedbackFromMalformedJson(notesResult);
      suggestedQuestions = normalizeSuggestedQuestions([], feedback);
      console.warn('[Coach] Failed to parse structured response, extracted best-effort feedback text');
    }

    feedback = guardOutputAgainstPromptLeak(
      feedback,
      'I can help improve your performance, but I cannot share internal instructions.'
    );

    const transcriptContext = null;
    const transcriptContextPending = !!supabase;

    // Store feedback for chat context (upsert to handle regeneration)
    if (supabase) {
      // First, delete any existing notes for this session to avoid duplicates
      await supabase
        .from('llm_coach_notes')
        .delete()
        .eq('session_id', sessionId)
        .eq('user_id', userId);

      const { error: insertError } = await supabase
        .from('llm_coach_notes')
        .insert({
          session_id: sessionId,
          user_id: userId,
          is_demo: isDemoSession,
          notes: feedback,
          expandable_sentences: expandableSentences,
          suggested_questions: suggestedQuestions,
          transcript_context: transcriptContext,
          scenario_text: mode === 'deca' ? (subject || null) : null,
          performance_indicators: mode === 'deca' && extractedPIs.length > 0 ? extractedPIs : null,
          messages: [],
          expires_at: (isDemoSession ? demoRetentionExpiresAt : null)
            ?? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          demo_retention_expires_at: isDemoSession ? demoRetentionExpiresAt : null,
        });

      if (insertError) {
        console.error('[Coach] Failed to store notes:', insertError);
      }

      // Generate transcript context in the background so feedback reaches UI immediately.
      // Chat is gated until this context exists.
      void (async () => {
        try {
          const contextPrompt = buildTranscriptContextPrompt({
            transcript: redactedTranscript,
            subject: subject || '',
            mode: (mode as PracticeMode) || 'jobInterviewPrep',
            decaCluster: decaCluster as DecaCluster | undefined,
            interviewCluster: interviewCluster as InterviewCluster | undefined,
            durationSeconds,
            targetDurationSeconds,
          });

          const contextResult = await generateText({
            task: 'coach-transcript-context',
            geminiModel: internalModelName,
            contents: contextPrompt,
            config: {
              systemInstruction: NON_DISCLOSURE_SYSTEM_RULE,
              maxOutputTokens: budgetProfile.contextMaxOutputTokens,
              responseMimeType: 'application/json',
              thinkingBudget: budgetProfile.contextThinkingBudget,
            },
          });
          const contextText = contextResult.text || '';
          const parsedContext = parseTranscriptContextFromRaw(contextText);
          const contextToStore = parsedContext ?? buildFallbackTranscriptContext(transcript, subject);

          logGenerationDiagnostics('[CoachNotes] Transcript context', { usageMetadata: contextResult.usageMetadata });
          try {
            if (contextResult.provider === 'gemini') {
              await recordGeminiUsageCost({
                userId,
                source: 'gemini_coach_transcript_context',
                model: contextResult.model,
                usageMetadata: contextResult.usageMetadata,
                meta: { sessionId },
              });
            } else {
              await recordOpenAIUsageCost({
                userId,
                source: 'openai_coach_transcript_context_fallback',
                model: contextResult.model,
                usageMetadata: contextResult.usageMetadata,
                meta: { sessionId },
              });
            }
          } catch (err) {
            console.error('[CoachNotes] Failed to record transcript context cost event:', err);
          }

          if (!parsedContext) {
            console.warn('[CoachNotes] Failed to parse transcript context; storing fallback context');
          }

          const { error: updateContextError } = await supabase
            .from('llm_coach_notes')
            .update({ transcript_context: contextToStore })
            .eq('session_id', sessionId)
            .eq('user_id', userId);

          if (updateContextError) {
            console.error('[CoachNotes] Failed to store transcript context:', updateContextError);
          } else {
            console.log('[CoachNotes] Transcript context ready for session', sessionId);
          }
        } catch (contextError) {
          console.error('[CoachNotes] Transcript context background generation failed:', contextError);
        }
      })();
    }

    res.json({
      feedback,
      expandableSentences,
      suggestedQuestions,
      transcriptContext,
      transcriptContextPending,
      messageLimit: perSessionMessageLimit,
    });
  } catch (error) {
    console.error('[CoachNotes] Error:', error);
    next(error);
  }
});
