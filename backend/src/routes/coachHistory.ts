import { Router } from 'express';
import { z } from 'zod';
import { createSupabaseAdminClient } from '../supabase.js';
import { authMiddleware } from '../middleware/auth.js';
import { defaultLimiter, readLimiter } from '../middleware/rateLimit.js';
import type { AuthenticatedRequest } from '../types/api.js';
import { getChatMessagesPerSessionLimit } from '../services/billingUsage.js';

/**
 * Coach History Router
 *
 * SECURITY ARCHITECTURE:
 * - All routes use authMiddleware to authenticate the user via JWT token
 * - User ID is obtained from req.user.id (set by middleware after token validation)
 * - ALL database queries are filtered by the authenticated user's ID
 * - Session IDs in URL params are verified against the authenticated user's ownership
 * - We use the admin Supabase client which bypasses RLS, so authorization
 *   is enforced entirely at the application layer via user_id filtering
 */
export const coachHistoryRouter = Router();

const HistoryQuerySchema = z.object({
  limit: z.coerce.number().min(1).max(50).default(20),
  offset: z.coerce.number().min(0).default(0),
});
const NoteIdParamsSchema = z.object({
  noteId: z.string().uuid(),
});

/**
 * GET /v1/coach-history
 * Lists all coaching conversations for the authenticated user.
 * SECURITY: All queries filtered by authenticated user's ID
 */
coachHistoryRouter.get('/', authMiddleware, defaultLimiter, async (req, res, next) => {
  try {
    // SECURITY: User ID from authenticated token, not from request params
    const userId = (req as AuthenticatedRequest).user.id;
    const perSessionMessageLimit = await getChatMessagesPerSessionLimit(userId);

    const parsed = HistoryQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid query parameters' });
      return;
    }

    const { limit, offset } = parsed.data;

    const supabase = createSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Database service unavailable' });
      return;
    }

    // Get total count
    const { count } = await supabase
      .from('llm_coach_notes')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gt('expires_at', new Date().toISOString());

    // Get conversations with session info
    const { data: notes, error } = await supabase
      .from('llm_coach_notes')
      .select(`
        id,
        session_id,
        notes,
        messages,
        expires_at,
        created_at,
        practice_sessions (
          title,
          subject,
          mode,
          deca_cluster,
          interview_cluster,
          duration_seconds,
          video_upload_status,
          video_upload_error,
          video_uploaded_at
        )
      `)
      .eq('user_id', userId)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('[CoachHistory] Error fetching history:', error);
      res.status(500).json({ error: 'Failed to fetch history' });
      return;
    }

    const conversations = (notes || []).map((note) => {
      const session = note.practice_sessions as {
        title?: string;
        subject?: string;
        mode?: string;
        deca_cluster?: string;
        interview_cluster?: string;
        duration_seconds?: number;
      } | null;

      const messages = (note.messages as Array<{ role: string; content: string }>) || [];

      return {
        sessionId: note.session_id,
        title: session?.title || session?.subject || 'Practice Session',
        mode: session?.mode || 'jobInterviewPrep',
        cluster: session?.deca_cluster || session?.interview_cluster || null,
        date: note.created_at,
        durationSeconds: session?.duration_seconds || 0,
        messageCount: messages.length,
        messageLimit: perSessionMessageLimit,
        limitReached: messages.length >= perSessionMessageLimit,
        coachSnippet: note.notes.slice(0, 100) + (note.notes.length > 100 ? '...' : ''),
        expiresAt: note.expires_at,
      };
    });

    res.json({
      conversations,
      total: count || 0,
      limit,
      offset,
    });
  } catch (error) {
    console.error('[CoachHistory] Error:', error);
    next(error);
  }
});

/**
 * DELETE /v1/coach-history/note/:noteId
 * Deletes a single coach note row owned by the authenticated user.
 */
coachHistoryRouter.delete('/note/:noteId', authMiddleware, defaultLimiter, async (req, res, next) => {
  try {
    const parsed = NoteIdParamsSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid note ID' });
      return;
    }

    const userId = (req as AuthenticatedRequest).user.id;
    const supabase = createSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Database service unavailable' });
      return;
    }

    const { noteId } = parsed.data;
    const { error } = await supabase
      .from('llm_coach_notes')
      .delete()
      .eq('id', noteId)
      .eq('user_id', userId);

    if (error) {
      console.error('[CoachHistory] Error deleting coach note:', error);
      res.status(500).json({ error: 'Failed to delete note' });
      return;
    }

    res.json({ success: true });
  } catch (error) {
    console.error('[CoachHistory] Error:', error);
    next(error);
  }
});

/**
 * GET /v1/coach-history/:sessionId
 * Returns a specific coaching conversation with full details.
 * SECURITY: Session ownership verified by filtering on both session_id AND user_id
 */
coachHistoryRouter.get('/:sessionId', authMiddleware, readLimiter, async (req, res, next) => {
  try {
    // SECURITY: User ID from authenticated token, used to verify session ownership
    const userId = (req as AuthenticatedRequest).user.id;
    const perSessionMessageLimit = await getChatMessagesPerSessionLimit(userId);
    const { sessionId } = req.params;

    if (!sessionId || !z.string().uuid().safeParse(sessionId).success) {
      res.status(400).json({ error: 'Invalid session ID' });
      return;
    }

    const supabase = createSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Database service unavailable' });
      return;
    }

    // SECURITY: Verify ownership by filtering on both session_id AND user_id
    // This prevents users from accessing other users' coaching sessions
    const { data: note, error } = await supabase
      .from('llm_coach_notes')
      .select(`
        id,
        session_id,
        notes,
        expandable_sentences,
        suggested_questions,
        messages,
        transcript_context,
        expires_at,
        created_at,
        practice_sessions (
          title,
          subject,
          mode,
          deca_cluster,
          interview_cluster,
          duration_seconds,
          video_upload_status,
          video_upload_error,
          video_uploaded_at
        )
      `)
      .eq('session_id', sessionId)
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      console.error('[CoachHistory] Error fetching conversation:', error);
      res.status(500).json({ error: 'Failed to fetch conversation' });
      return;
    }

    // Check if expired
    if (note && new Date(note.expires_at) < new Date()) {
      res.status(410).json({ error: 'This conversation has expired' });
      return;
    }

    type ConversationSession = {
      title?: string;
      subject?: string;
      mode?: string;
      deca_cluster?: string;
      interview_cluster?: string;
      duration_seconds?: number;
      created_at?: string;
      video_upload_status?: string | null;
      video_upload_error?: string | null;
      video_uploaded_at?: string | null;
    };

    let session = (note?.practice_sessions as ConversationSession | null) ?? null;

    if (!session) {
      const { data: practiceSession, error: sessionError } = await supabase
        .from('practice_sessions')
        .select(`
          title,
          subject,
          mode,
          deca_cluster,
          interview_cluster,
          duration_seconds,
          created_at,
          video_upload_status,
          video_upload_error,
          video_uploaded_at
        `)
        .eq('id', sessionId)
        .eq('user_id', userId)
        .maybeSingle();

      if (sessionError) {
        console.error('[CoachHistory] Error fetching session metadata:', sessionError);
        res.status(500).json({ error: 'Failed to fetch session metadata' });
        return;
      }

      if (!practiceSession) {
        res.status(404).json({ error: 'Conversation not found' });
        return;
      }

      session = practiceSession as ConversationSession;
    }

    const messages = (note?.messages as Array<{ role: string; content: string; created_at: string }>) || [];
    const expandableSentences = (note?.expandable_sentences as Array<{ text: string; topic: string }>) || [];
    const suggestedQuestions = (note?.suggested_questions as string[]) || [];

    // Generate signed URL for video if it exists
    const videoUploadStatus = session?.video_upload_status ?? 'none';
    const videoUploadError = session?.video_upload_error ?? null;
    const videoUploadedAt = session?.video_uploaded_at ?? null;

    let videoUrl: string | null = null;
    if (videoUploadStatus === 'complete' || videoUploadStatus === 'none') {
      const filePath = `${userId}/${sessionId}.webm`;
      const { data: signedUrlData } = await supabase.storage
        .from('practice-videos')
        .createSignedUrl(filePath, 14400); // 4 hours

      if (signedUrlData?.signedUrl) {
        videoUrl = signedUrlData.signedUrl;
      }
    }

    res.json({
      noteId: note?.id ?? null,
      sessionId,
      title: session?.title || session?.subject || 'Practice Session',
      mode: session?.mode || 'jobInterviewPrep',
      cluster: session?.deca_cluster || session?.interview_cluster || null,
      date: note?.created_at ?? session?.created_at ?? new Date().toISOString(),
      durationSeconds: session?.duration_seconds || 0,
      notes: note?.notes ?? '',
      expandableSentences,
      suggestedQuestions,
      messages,
      messageCount: messages.length,
      messageLimit: perSessionMessageLimit,
      limitReached: !!note && messages.length >= perSessionMessageLimit,
      expiresAt: note?.expires_at ?? null,
      videoUploadStatus,
      videoUploadError,
      videoUploadedAt,
      videoUrl,
    });
  } catch (error) {
    console.error('[CoachHistory] Error:', error);
    next(error);
  }
});

/**
 * DELETE /v1/coach-history/:sessionId
 * Deletes a coaching conversation and its associated practice session.
 * SECURITY: Session ownership verified by filtering on both session_id AND user_id
 */
coachHistoryRouter.delete('/:sessionId', authMiddleware, defaultLimiter, async (req, res, next) => {
  try {
    // SECURITY: User ID from authenticated token, used to verify session ownership
    const userId = (req as AuthenticatedRequest).user.id;
    const { sessionId } = req.params;

    if (!sessionId || !z.string().uuid().safeParse(sessionId).success) {
      res.status(400).json({ error: 'Invalid session ID' });
      return;
    }

    const supabase = createSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Database service unavailable' });
      return;
    }

    // SECURITY: Verify ownership before deletion by checking user_id
    const { data: existingNote, error: checkError } = await supabase
      .from('llm_coach_notes')
      .select('id')
      .eq('session_id', sessionId)
      .eq('user_id', userId)
      .single();

    if (checkError || !existingNote) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }

    // Delete the coach notes (this will cascade or we delete explicitly)
    const { error: deleteNotesError } = await supabase
      .from('llm_coach_notes')
      .delete()
      .eq('session_id', sessionId)
      .eq('user_id', userId);

    if (deleteNotesError) {
      console.error('[CoachHistory] Error deleting coach notes:', deleteNotesError);
      res.status(500).json({ error: 'Failed to delete session' });
      return;
    }

    // Delete the practice session
    const { error: deleteSessionError } = await supabase
      .from('practice_sessions')
      .delete()
      .eq('id', sessionId)
      .eq('user_id', userId);

    if (deleteSessionError) {
      console.error('[CoachHistory] Error deleting practice session:', deleteSessionError);
      // Coach notes already deleted, but session deletion failed
      // Log this but still return success since the main data is gone
    }

    // Try to delete the video from storage (non-blocking)
    const filePath = `${userId}/${sessionId}.webm`;
    await supabase.storage.from('practice-videos').remove([filePath]).catch(() => {
      // Ignore storage deletion errors - file may not exist
    });

    res.json({ success: true });
  } catch (error) {
    console.error('[CoachHistory] Error:', error);
    next(error);
  }
});
