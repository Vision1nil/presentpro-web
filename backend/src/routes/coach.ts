import { Router } from 'express';
import { z } from 'zod';
import { authMiddleware } from '../middleware/auth.js';
import { coachLimiter } from '../middleware/rateLimit.js';
import { buildCoachPrompt, type PracticeMode, type DecaCluster, type InterviewCluster } from '../prompts/index.js';
import { buildTranscriptContextPrompt } from '../prompts/transcriptContext.js';
import { createSupabaseAdminClient } from '../supabase.js';
import { getGeminiClient } from '../gemini.js';
import { env } from '../env.js';
import type { AuthenticatedRequest } from '../types/api.js';
import type { TranscriptContext } from '../types/coach.js';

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

export const CoachNotesRequestSchema = z.object({
  sessionId: z.string(),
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

    const { sessionId, transcript, durationSeconds, targetDurationSeconds, speechStats, postureStats, subject, mode, decaCluster, interviewCluster, interviewerRole, interviewingFor, performanceIndicators } = parsed.data;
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

    const model = genAI.getGenerativeModel({
      model: e.GEMINI_COACH_MODEL ?? 'gemini-2.0-flash',
    });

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

    if (postureStats) {
      const totalPostureTime = postureStats.goodSeconds + postureStats.armsCrossedSeconds +
                               postureStats.handsHiddenSeconds + postureStats.slouchingSeconds;
      if (totalPostureTime > 0) {
        const goodPercent = Math.round((postureStats.goodSeconds / totalPostureTime) * 100);
        contextParts.push(`Good posture: ${goodPercent}% of session`);
        if (postureStats.armsCrossedSeconds > 5) {
          contextParts.push(`Arms crossed: ${Math.round(postureStats.armsCrossedSeconds)}s`);
        }
        if (postureStats.handsHiddenSeconds > 5) {
          contextParts.push(`Hands hidden: ${Math.round(postureStats.handsHiddenSeconds)}s`);
        }
      }
    }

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
      performanceIndicators,
    });

    const contextPrompt = buildTranscriptContextPrompt({
      transcript,
      subject: subject || '',
      mode: (mode as PracticeMode) || 'jobInterviewPrep',
      decaCluster: decaCluster as DecaCluster | undefined,
      interviewCluster: interviewCluster as InterviewCluster | undefined,
      durationSeconds,
      targetDurationSeconds,
    });

    // Run both AI calls in parallel to reduce response time
    const [coachResult, contextResult] = await Promise.all([
      model.generateContent(prompt),
      model.generateContent(contextPrompt).catch((err) => {
        console.error('[CoachNotes] Failed to generate transcript context:', err);
        return null;
      }),
    ]);

    const notesResult = coachResult.response.text();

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
      // If parsing fails, use raw response as feedback
      feedback = notesResult;
      console.warn('[Coach] Failed to parse structured response, using raw text');
    }

    // Parse transcript context for follow-up chats
    let transcriptContext: TranscriptContext | null = null;
    if (contextResult) {
      try {
        const contextText = contextResult.response.text();
        const cleanedJson = contextText.replace(/```json\n?|\n?```/g, '').trim();
        transcriptContext = JSON.parse(cleanedJson) as TranscriptContext;
      } catch (parseError) {
        console.error('[CoachNotes] Failed to parse transcript context:', parseError);
        // Continue without transcript context - chat will have limited context
      }
    }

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
