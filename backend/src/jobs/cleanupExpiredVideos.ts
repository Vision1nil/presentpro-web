/**
 * Cleanup Expired Videos
 * Deletes videos older than 7 days from Supabase Storage
 */

import { createSupabaseAdminClient } from '../supabase.js';

// Use 7.5 days to add safety margin for uploads still in progress
const VIDEO_RETENTION_DAYS = 7.5;
const CLEANUP_BATCH_SIZE = 100;
const MAX_CONSECUTIVE_ERRORS = 10; // Circuit breaker for persistent failures

async function cleanupExpiredDemoArtifacts(
  supabase: NonNullable<ReturnType<typeof createSupabaseAdminClient>>,
  nowIso: string
): Promise<void> {
  // Delete demo coach notes/messages once retention expires.
  const { error: demoNoteDeleteError } = await supabase
    .from('llm_coach_notes')
    .delete()
    .eq('is_demo', true)
    .lte('demo_retention_expires_at', nowIso);

  if (demoNoteDeleteError) {
    console.error('[VideoCleanup] Failed deleting expired demo coach notes:', demoNoteDeleteError);
  }

  // Clear persisted session artifacts for expired demo sessions.
  const { error: demoSessionUpdateError } = await supabase
    .from('practice_sessions')
    .update({
      transcript: null,
      video_upload_status: 'none',
      video_upload_error: null,
      video_uploaded_at: null,
    })
    .eq('is_demo', true)
    .lte('demo_retention_expires_at', nowIso);

  if (demoSessionUpdateError) {
    console.error('[VideoCleanup] Failed clearing expired demo session artifacts:', demoSessionUpdateError);
  }

  const { error: demoProfileExpiryError } = await supabase
    .from('profiles')
    .update({
      demo_status: 'expired',
    })
    .lte('demo_expires_at', nowIso);

  if (demoProfileExpiryError) {
    console.error('[VideoCleanup] Failed updating expired demo profile state:', demoProfileExpiryError);
  }
}

export async function cleanupExpiredVideos(): Promise<void> {
  // Only run on designated instance to prevent duplicate cleanup in scaled deployments
  const runCleanup = process.env.RUN_VIDEO_CLEANUP !== 'false';
  if (!runCleanup) {
    return;
  }

  console.log('[VideoCleanup] Starting cleanup job...');

  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    console.error('[VideoCleanup] No Supabase client available');
    return;
  }

  try {
    const nowIso = new Date().toISOString();
    await cleanupExpiredDemoArtifacts(supabase, nowIso);

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - VIDEO_RETENTION_DAYS);

    let deletedCount = 0;
    let errorCount = 0;
    let offset = 0;
    let hasMore = true;

    while (hasMore) {
      // Paginate through sessions to handle large datasets
      const { data: oldSessions, error: queryError } = await supabase
        .from('practice_sessions')
        .select('id, user_id')
        .lt('created_at', cutoffDate.toISOString())
        .range(offset, offset + CLEANUP_BATCH_SIZE - 1);

      if (queryError) {
        console.error('[VideoCleanup] Query error:', queryError);
        return;
      }

      if (!oldSessions || oldSessions.length === 0) {
        break;
      }

      console.log(`[VideoCleanup] Processing batch of ${oldSessions.length} sessions (offset: ${offset})`);

      let consecutiveErrors = 0;

      for (const session of oldSessions) {
        const filePath = `${session.user_id}/${session.id}.webm`;

        const { error: deleteError } = await supabase.storage
          .from('practice-videos')
          .remove([filePath]);

        if (deleteError) {
          // File might not exist, which is fine
          if (!deleteError.message?.includes('not found')) {
            console.warn(`[VideoCleanup] Error deleting ${filePath}:`, deleteError);
            errorCount++;
            consecutiveErrors++;

            // Circuit breaker: abort if too many consecutive errors
            if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
              console.error('[VideoCleanup] Too many consecutive errors, aborting batch');
              return;
            }
          }
        } else {
          deletedCount++;
          consecutiveErrors = 0; // Reset on success
        }
      }

      offset += CLEANUP_BATCH_SIZE;
      hasMore = oldSessions.length === CLEANUP_BATCH_SIZE;
    }

    console.log(`[VideoCleanup] Completed: ${deletedCount} deleted, ${errorCount} errors`);
  } catch (error) {
    console.error('[VideoCleanup] Unexpected error:', error);
  }
}
