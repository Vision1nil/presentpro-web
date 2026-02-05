import { Router } from 'express';
import { z } from 'zod';
import { authMiddleware } from '../middleware/auth.js';
import { coachLimiter } from '../middleware/rateLimit.js';
import { buildCoachPrompt, type PracticeMode, type DecaCluster, type InterviewCluster } from '../prompts/index.js';
import { createSupabaseAdminClient } from '../supabase.js';
import { getGeminiClient } from '../gemini.js';
import { env } from '../env.js';
import type { AuthenticatedRequest } from '../types/api.js';
import type { GoogleGenerativeAI } from '@google/generative-ai';

const USER_VISIBLE_MODEL_FALLBACK = 'gemini-3-flash-preview';
const INTERNAL_ANALYSIS_MODEL = 'gemini-2.0-flash';
const COACH_FEEDBACK_MAX_OUTPUT_TOKENS = 1200;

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

/**
 * Extract Performance Indicators from DECA scenario text using LLM
 */
async function extractPerformanceIndicators(
  genAI: GoogleGenerativeAI,
  subjectText: string,
  modelName: string
): Promise<string[]> {
  try {
    const model = genAI.getGenerativeModel({ model: modelName });

    const prompt = `Extract the Performance Indicators (PIs) from this DECA roleplay scenario.

SCENARIO TEXT:
${subjectText.substring(0, 5000)}

INSTRUCTIONS:
- Find the Performance Indicators section (usually labeled "Performance Indicators" or "PIs")
- Extract each PI as a separate item
- Return ONLY a JSON array of strings, no other text
- If no PIs are found, return an empty array []

Example output: ["Explain the nature of effective communications", "Discuss the nature of emotional intelligence"]

Return ONLY the JSON array:`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text().trim();

    // Parse and validate the JSON array
    const cleanedJson = responseText.replace(/```json\n?|\n?```/g, '').trim();
    const pis = JSON.parse(cleanedJson);

    // Validate: must be array of strings, max 20 PIs, max 500 chars each
    if (Array.isArray(pis) && pis.every((pi) => typeof pi === 'string')) {
      return pis
        .slice(0, 20) // Max 20 PIs
        .map((pi) => pi.substring(0, 500)) // Max 500 chars per PI
        .filter((pi) => pi.trim().length > 0); // Remove empty strings
    }

    return [];
  } catch (error) {
    console.warn('[Coach] Failed to extract PIs from subject:', error);
    return [];
  }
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

export const CoachNotesRequestSchema = z.object({
  sessionId: z.string().uuid(),
  transcript: z.string().max(MAX_TRANSCRIPT_LENGTH, `Transcript exceeds maximum length of ${MAX_TRANSCRIPT_LENGTH} characters`),
  durationSeconds: z.number(),
  targetDurationSeconds: z.number().optional(),  // User's selected session length
  mode: z.enum(['jobInterviewPrep', 'deca']).optional(),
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
  subject: z.string().optional(),
  performanceIndicators: z.array(z.string()).optional(),
  questionTimings: z.array(QuestionTimingSchema).max(10).optional(),
});

export type CoachNotesRequest = z.infer<typeof CoachNotesRequestSchema>;

/**
 * POST /v1/coach
 * Generates AI coaching feedback for a practice session transcript.
 * SECURITY: Session ownership is verified before processing
 */
coachRouter.post('/', authMiddleware, coachLimiter, async (req, res, next) => {
  try {
    const genAI = getGeminiClient();
    if (!genAI) {
      res.status(501).json({
        error: 'Coach notes not configured. Set GEMINI_API_KEY environment variable.',
      });
      return;
    }
    const e = env();

    const parsed = CoachNotesRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request body' });
      return;
    }

    // NOTE: postureStats is destructured but unused - kept for backwards compatibility with old clients
    const { sessionId, transcript, durationSeconds, targetDurationSeconds, speechStats, postureStats: _postureStats, subject, mode, decaCluster, interviewCluster, interviewerRole, interviewingFor, performanceIndicators, questionTimings } = parsed.data;
    // SECURITY: User ID from authenticated token, used to verify session ownership
    const userId = (req as AuthenticatedRequest).user.id;

    // SECURITY: Verify the authenticated user owns this session before generating coach notes
    // This prevents users from requesting AI feedback for other users' sessions
    const supabase = createSupabaseAdminClient();
    if (supabase) {
      const { data: session, error: sessionError } = await supabase
        .from('practice_sessions')
        .select('id')
        .eq('id', sessionId)
        .eq('user_id', userId)
        .single();

      if (sessionError || !session) {
        res.status(403).json({ error: 'You do not have access to this session' });
        return;
      }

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

    const coachFeedbackModel = genAI.getGenerativeModel({
      model: userVisibleModelName,
      generationConfig: {
        maxOutputTokens: COACH_FEEDBACK_MAX_OUTPUT_TOKENS,
        responseMimeType: 'application/json',
        // Best-effort minimal reasoning for faster/shorter structured output.
        // The installed SDK types may not include thinkingConfig yet.
        thinkingConfig: {
          thinkingBudget: 0,
        },
      } as any,
    });
    // Extract PIs from subject text for DECA sessions if not provided
    let extractedPIs = performanceIndicators || [];
    if (mode === 'deca' && subject && subject.trim().length > 0 && (!performanceIndicators || performanceIndicators.length === 0)) {
      console.log('[Coach] Extracting PIs from subject text for DECA session');
      extractedPIs = await extractPerformanceIndicators(genAI, subject, internalModelName);
      console.log('[Coach] Extracted PIs:', extractedPIs);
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

    const prompt = buildCoachPrompt({
      mode: (mode as PracticeMode) || 'jobInterviewPrep',
      decaCluster: decaCluster as DecaCluster | undefined,
      interviewCluster: interviewCluster as InterviewCluster | undefined,
      sessionContext: contextParts.join('\n'),
      transcript: transcript,
      performanceIndicators: extractedPIs.length > 0 ? extractedPIs : undefined,
      questionTimings: questionTimings,
    });

    // TEMP: transcript context generation disabled while debugging initial feedback quality.
    const coachResult = await coachFeedbackModel.generateContent(prompt);

    const notesResult = coachResult.response.text();
    const finishReason = coachResult.response.candidates?.[0]?.finishReason;
    const usage = (coachResult.response.usageMetadata || {}) as Record<string, unknown>;
    const promptTokenCount = Number(usage.promptTokenCount || 0);
    const candidatesTokenCount = Number(usage.candidatesTokenCount || 0);
    const totalTokenCount = Number(usage.totalTokenCount || 0);
    const cachedContentTokenCount = Number(usage.cachedContentTokenCount || 0);
    const thoughtsTokenCount = Number((usage as any).thoughtsTokenCount || 0);
    const toolUsePromptTokenCount = Number((usage as any).toolUsePromptTokenCount || 0);
    const unaccountedTokenCount =
      totalTokenCount -
      (promptTokenCount + candidatesTokenCount + cachedContentTokenCount + thoughtsTokenCount + toolUsePromptTokenCount);

    console.log('[Coach] Feedback generation diagnostics:', {
      finishReason,
      promptTokenCount,
      candidatesTokenCount,
      thoughtsTokenCount,
      toolUsePromptTokenCount,
      cachedContentTokenCount,
      totalTokenCount,
      unaccountedTokenCount,
      rawUsageMetadata: usage,
    });

    // Parse the structured response from the LLM
    let feedback = '';
    let expandableSentences: Array<{ text: string; topic: string }> = [];
    let suggestedQuestions: string[] = [];

    try {
      const cleanedJson = notesResult.replace(/```json\n?|\n?```/g, '').trim();
      const parsed = JSON.parse(cleanedJson);
      feedback = parsed.feedback || notesResult;
      expandableSentences = parsed.expandableSentences || [];
      suggestedQuestions = parsed.suggestedQuestions || [];
    } catch {
      // If parsing fails, extract best-effort feedback text and avoid rendering raw JSON blobs.
      feedback = extractFeedbackFromMalformedJson(notesResult);
      console.warn('[Coach] Failed to parse structured response, extracted best-effort feedback text');
    }

    // TEMP: transcript context generation disabled while debugging initial feedback quality.
    const transcriptContext = null;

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
          notes: feedback,
          expandable_sentences: expandableSentences,
          transcript_context: transcriptContext,
          scenario_text: mode === 'deca' ? (subject || null) : null,
          performance_indicators: mode === 'deca' && extractedPIs.length > 0 ? extractedPIs : null,
          messages: [],
          expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        });

      if (insertError) {
        console.error('[Coach] Failed to store notes:', insertError);
      }
    }

    res.json({
      feedback,
      expandableSentences,
      suggestedQuestions,
      transcriptContext,
    });
  } catch (error) {
    console.error('[CoachNotes] Error:', error);
    next(error);
  }
});
