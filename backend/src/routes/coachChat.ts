import { Router } from 'express';
import { z } from 'zod';
import { env } from '../env.js';
import { authMiddleware } from '../middleware/auth.js';
import { coachLimiter } from '../middleware/rateLimit.js';
import { buildCoachChatSystemPrompt } from '../prompts/coachChat.js';
import { createSupabaseAdminClient } from '../supabase.js';
import { getGeminiClient } from '../gemini.js';
import type { AuthenticatedRequest } from '../types/api.js';
import { CHAT_LIMITS, type ChatMessage, type CoachNoteRow } from '../types/coach.js';
import { CHAT_TOOL_DEFINITIONS, executeToolCall, ToolCall } from '../services/chatTools.js';

const USER_VISIBLE_MODEL_FALLBACK = 'gemini-3-flash-preview';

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

async function generateRollingSummary(
  messages: ChatMessage[],
  existingSummary: string | null
): Promise<string> {
  const genAI = getGeminiClient();
  if (!genAI) {
    throw new Error('Gemini client not configured');
  }

  const e = env();
  // Rolling summaries use cheaper/faster model
  const model = genAI.getGenerativeModel({
    model: 'gemini-2.0-flash',
    generationConfig: {
      maxOutputTokens: 150,
    },
  });

  const conversationText = messages
    .map((m: ChatMessage) => `${m.role}: ${m.content}`)
    .join('\n');

  const prompt = existingSummary
    ? `You have an existing conversation summary:
${existingSummary}

New messages to incorporate:
${conversationText}

Create a consolidated summary (3-4 sentences) that:
1. Merges the existing summary with new information
2. Removes redundant or repeated themes
3. Preserves key advice given and questions asked
4. Keeps only the most important context for continuing the conversation`
    : `Summarize this coaching conversation in 3-4 sentences:
${conversationText}

Include: main topics discussed, key advice given, any action items mentioned.`;

  const result = await model.generateContent(prompt);
  return result.response.text();
}

export const coachChatRouter = Router();

const ChatRequestSchema = z.object({
  sessionId: z.string().uuid(),
  message: z.string().min(1).max(CHAT_LIMITS.MAX_MESSAGE_CHARS),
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
      res.status(400).json({ error: 'Invalid request' });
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

    const sessionMode = sessionRow?.mode as 'deca' | 'jobInterviewPrep' | undefined;
    const sessionDecaCluster = sessionRow?.deca_cluster as 'marketing' | 'finance' | 'hospitalityTourism' | 'businessManagementAdmin' | 'entrepreneurship' | undefined;
    const sessionInterviewCluster = sessionRow?.interview_cluster as 'general' | 'finance' | 'consulting' | 'technical' | undefined;
    // Use actual duration as fallback until target_duration is stored
    const sessionTargetDuration = sessionRow?.duration_seconds as number | undefined;
    const existingMessages: ChatMessage[] = coachNote.messages || [];

    // Check message limit
    if (existingMessages.length >= CHAT_LIMITS.MAX_MESSAGES) {
      res.status(400).json({
        error: 'Conversation limit reached',
        limitReached: true,
        messageCount: existingMessages.length,
      });
      return;
    }

    // Build context for LLM
    // Transcript context is optional while coach notes pipeline is being debugged.

    // Rolling window summarization
    const messageCount = existingMessages.length;
    const shouldSummarize = messageCount > 0 &&
      messageCount % CHAT_LIMITS.SUMMARIZE_EVERY === 0 &&
      messageCount >= CHAT_LIMITS.ROLLING_WINDOW_SIZE;

    let messageSummary = coachNote.message_summary as { content: string; covers_through_index: number } | null;
    let messagesToSend: ChatMessage[] = [];

    if (shouldSummarize) {
      // Summarize messages that will fall outside the rolling window
      const messagesToSummarize = existingMessages.slice(
        messageSummary?.covers_through_index ?? 0,
        messageCount - CHAT_LIMITS.ROLLING_WINDOW_SIZE
      );

      if (messagesToSummarize.length > 0) {
        const newSummary = await generateRollingSummary(
          messagesToSummarize,
          messageSummary?.content || null
        );

        messageSummary = {
          content: newSummary,
          covers_through_index: messageCount - CHAT_LIMITS.ROLLING_WINDOW_SIZE,
        };
      }
    }

    // Always send last ROLLING_WINDOW_SIZE messages
    messagesToSend = existingMessages.slice(-CHAT_LIMITS.ROLLING_WINDOW_SIZE);

    const systemPrompt = buildCoachChatSystemPrompt({
      transcriptContext: coachNote.transcript_context,
      initialFeedback: coachNote.notes,
      messageSummary: messageSummary?.content,
      mode: sessionMode,
      cluster: sessionDecaCluster || sessionInterviewCluster,
      scenarioText: coachNote.scenario_text,
      performanceIndicators: coachNote.performance_indicators,
      isFirstMessage: existingMessages.length === 0,
    });

    // Gemini requires history to start with a user message
    // Skip any leading assistant messages (they're captured in the summary/system prompt)
    while (messagesToSend.length > 0 && messagesToSend[0].role === 'assistant') {
      messagesToSend = messagesToSend.slice(1);
    }

    // Build messages for Gemini
    const geminiMessages = [
      { role: 'user' as const, parts: [{ text: systemPrompt }] },
      ...messagesToSend.map((m: ChatMessage) => ({
        role: m.role === 'user' ? 'user' as const : 'model' as const,
        parts: [{ text: m.content }],
      })),
      { role: 'user' as const, parts: [{ text: message }] },
    ];

    // Call LLM with tools - limit tokens for follow-up responses
    const model = genAI.getGenerativeModel({
      model: e.GEMINI_COACH_MODEL ?? USER_VISIBLE_MODEL_FALLBACK,
      generationConfig: {
        maxOutputTokens: 375,
      },
    });

    // Start chat with tools
    const chat = model.startChat({
      history: geminiMessages.slice(0, -1),
      tools: [{ functionDeclarations: CHAT_TOOL_DEFINITIONS }],
    });

    let response = await chat.sendMessage(message);
    let responseText = '';

    // Handle tool calls (loop until no more tool calls)
    while (response.response.functionCalls()?.length) {
      const toolCalls = response.response.functionCalls();
      const toolResults = [];

      for (const call of toolCalls!) {
        const result = await executeToolCall(
          { name: call.name, parameters: call.args } as ToolCall,
          sessionId,
          userId,
          sessionMode || 'jobInterviewPrep',
          sessionDecaCluster || sessionInterviewCluster
        );
        toolResults.push({
          functionResponse: {
            name: call.name,
            response: { content: result.content },
          },
        });
      }

      response = await chat.sendMessage(toolResults);
    }

    responseText = response.response.text();

    // Append messages
    const now = new Date().toISOString();
    const newUserMessage: ChatMessage = { role: 'user', content: message, created_at: now };
    const newAssistantMessage: ChatMessage = { role: 'assistant', content: responseText, created_at: now };

    const updatedMessages = [...existingMessages, newUserMessage, newAssistantMessage];

    // Update database
    const updateData: Record<string, unknown> = {
      messages: updatedMessages,
    };

    // Update message_summary if we generated a new one
    if (messageSummary && (
      !coachNote.message_summary ||
      messageSummary.covers_through_index !== coachNote.message_summary.covers_through_index
    )) {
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
      reply: responseText,
      messageCount: updatedMessages.length,
      limitReached: updatedMessages.length >= CHAT_LIMITS.MAX_MESSAGES,
      persistenceError: !!updateError, // Let frontend know if save failed
    });
  } catch (error) {
    console.error('[CoachChat] Error:', error);
    next(error);
  }
});
