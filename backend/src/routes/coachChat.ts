import { Router } from 'express';
import { z } from 'zod';
import { env } from '../env.js';
import { authMiddleware } from '../middleware/auth.js';
import { coachLimiter } from '../middleware/rateLimit.js';
import { buildCoachChatSystemPrompt } from '../prompts/coachChat.js';
import { createSupabaseAdminClient } from '../supabase.js';
import { getGeminiClient } from '../gemini.js';
import type { AuthenticatedRequest } from '../types/api.js';
import { CHAT_LIMITS, type ChatMessage, type CoachNoteRow, type MessageSummary } from '../types/coach.js';

/**
 * Coach Chat Router
 *
 * SECURITY ARCHITECTURE:
 * - All routes use authMiddleware to authenticate the user via JWT token
 * - User ID is obtained from req.user.id (set by middleware after token validation)
 * - ALL database queries include user_id filter to ensure users can only access their own data
 * - Session IDs from requests are always verified against the authenticated user's ownership
 * - We use the admin Supabase client which bypasses RLS, so authorization
 *   is enforced entirely at the application layer
 */
export const coachChatRouter = Router();

const ChatRequestSchema = z.object({
  sessionId: z.string().uuid(),
  message: z.string().min(1).max(1000),
});

/**
 * POST /v1/coach-chat
 * Sends a message in a coaching conversation and returns the AI response.
 * SECURITY: Session ownership is verified by filtering on both session_id AND user_id
 */
coachChatRouter.post('/', authMiddleware, coachLimiter, async (req, res, next) => {
  try {
    const genAI = getGeminiClient();
    if (!genAI) {
      res.status(501).json({ error: 'Coach chat not configured.' });
      return;
    }
    const e = env();

    const parsed = ChatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request', details: parsed.error.issues });
      return;
    }

    const { sessionId, message } = parsed.data;
    // SECURITY: User ID from authenticated token, used to verify session ownership
    const userId = (req as AuthenticatedRequest).user.id;

    // Get Supabase client
    const supabase = createSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Database not configured' });
      return;
    }

    // SECURITY: Fetch coach notes with ownership verification
    // Both session_id AND user_id must match - prevents accessing other users' sessions
    const { data: noteRow, error: fetchError } = await supabase
      .from('llm_coach_notes')
      .select('*')
      .eq('session_id', sessionId)
      .eq('user_id', userId)
      .single();

    if (fetchError || !noteRow) {
      res.status(404).json({ error: 'Coach notes not found for this session' });
      return;
    }

    const coachNote = noteRow as CoachNoteRow;

    // Fetch practice session to get mode/cluster for coaching guidelines
    const { data: sessionRow } = await supabase
      .from('practice_sessions')
      .select('mode, deca_cluster, interview_cluster, duration_seconds')
      .eq('id', sessionId)
      .eq('user_id', userId)
      .single();

    const sessionMode = sessionRow?.mode as 'deca' | 'jobInterviewPrep' | 'classPresentation' | 'publicSpeaking' | undefined;
    const sessionDecaCluster = sessionRow?.deca_cluster as 'marketing' | 'finance' | 'hospitalityTourism' | 'businessManagementAdmin' | 'entrepreneurship' | undefined;
    const sessionInterviewCluster = sessionRow?.interview_cluster as 'general' | 'finance' | 'consulting' | 'technical' | undefined;
    // Use actual duration as fallback until target_duration is stored
    const sessionTargetDuration = sessionRow?.duration_seconds as number | undefined;
    const messages: ChatMessage[] = coachNote.messages || [];

    // Check message limit
    if (messages.length >= CHAT_LIMITS.MAX_MESSAGES) {
      res.status(400).json({
        error: 'Conversation limit reached',
        limitReached: true,
        messageCount: messages.length,
      });
      return;
    }

    // Check if we need to summarize older messages
    let messageSummary = coachNote.message_summary;
    if (messages.length >= CHAT_LIMITS.SUMMARIZE_AFTER_MESSAGES && !messageSummary) {
      messageSummary = await generateMessageSummary(
        messages.slice(0, CHAT_LIMITS.SUMMARIZE_AFTER_MESSAGES),
        '', // apiKey no longer needed - using singleton client
        e.GEMINI_COACH_MODEL
      );
    }

    // Build context for LLM
    if (!coachNote.transcript_context) {
      res.status(400).json({ error: 'No transcript context available for chat' });
      return;
    }

    const systemPrompt = buildCoachChatSystemPrompt({
      transcriptContext: coachNote.transcript_context,
      initialCoachNotes: coachNote.notes,
      messageSummary,
      mode: sessionMode,
      decaCluster: sessionDecaCluster,
      interviewCluster: sessionInterviewCluster,
      targetDurationSeconds: sessionTargetDuration,
    });

    // Get recent messages (after summary cutoff if summarized)
    const startIndex = messageSummary ? messageSummary.covers_through_index + 1 : 0;
    let recentMessages = messages.slice(startIndex);

    // Gemini requires history to start with a user message
    // Skip any leading assistant messages (they're captured in the summary/system prompt)
    while (recentMessages.length > 0 && recentMessages[0].role === 'assistant') {
      recentMessages = recentMessages.slice(1);
    }

    // Build conversation for LLM
    const conversationHistory = recentMessages.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    // Call LLM
    const model = genAI.getGenerativeModel({
      model: e.GEMINI_COACH_MODEL ?? 'gemini-2.0-flash',
      systemInstruction: systemPrompt,
    });

    const chat = model.startChat({ history: conversationHistory });
    const result = await chat.sendMessage(message);
    const reply = result.response.text();

    // Append messages
    const now = new Date().toISOString();
    const newUserMessage: ChatMessage = { role: 'user', content: message, created_at: now };
    const newAssistantMessage: ChatMessage = { role: 'assistant', content: reply, created_at: now };

    const updatedMessages = [...messages, newUserMessage, newAssistantMessage];

    // Update database
    const updateData: Record<string, unknown> = {
      messages: updatedMessages,
    };

    if (messageSummary && !coachNote.message_summary) {
      updateData.message_summary = messageSummary;
    }

    // SECURITY: Update with ownership verification (defense-in-depth)
    // Even though we verified ownership on fetch, we verify again on update
    // to prevent TOCTOU (time-of-check-to-time-of-use) race conditions
    const { error: updateError } = await supabase
      .from('llm_coach_notes')
      .update(updateData)
      .eq('id', coachNote.id)
      .eq('user_id', userId);

    if (updateError) {
      console.error('[CoachChat] Failed to save messages:', updateError);
    }

    res.json({
      reply,
      messageCount: updatedMessages.length,
      limitReached: updatedMessages.length >= CHAT_LIMITS.MAX_MESSAGES,
      persistenceError: !!updateError, // Let frontend know if save failed
    });
  } catch (error) {
    console.error('[CoachChat] Error:', error);
    next(error);
  }
});

async function generateMessageSummary(
  messages: ChatMessage[],
  _apiKey: string, // kept for backward compatibility
  modelName?: string
): Promise<MessageSummary> {
  const genAI = getGeminiClient();
  if (!genAI) {
    throw new Error('Gemini client not configured');
  }
  const model = genAI.getGenerativeModel({
    model: modelName ?? 'gemini-2.0-flash',
  });

  const conversationText = messages
    .map(m => `${m.role === 'assistant' ? 'Coach' : 'Student'}: ${m.content}`)
    .join('\n\n');

  const prompt = `Summarize this coaching conversation in 2-3 sentences. Focus on: questions asked, advice given, topics covered.

CONVERSATION:
${conversationText}

SUMMARY:`;

  const result = await model.generateContent(prompt);
  const summary = result.response.text();

  return {
    content: summary,
    covers_through_index: messages.length - 1,
  };
}
