/**
 * Cleanup Expired Videos
 * Deletes videos older than 7 days from Supabase Storage
 */

import { createSupabaseAdminClient } from '../supabase.js';

const VIDEO_RETENTION_DAYS = 7;

export async function cleanupExpiredVideos(): Promise<void> {
  console.log('[VideoCleanup] Starting cleanup job...');

  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    console.error('[VideoCleanup] No Supabase client available');
    return;
  }

  try {
    // Get all practice sessions older than retention period
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - VIDEO_RETENTION_DAYS);

    const { data: oldSessions, error: queryError } = await supabase
      .from('practice_sessions')
      .select('id, user_id')
      .lt('created_at', cutoffDate.toISOString());

    if (queryError) {
      console.error('[VideoCleanup] Query error:', queryError);
      return;
    }

    if (!oldSessions || oldSessions.length === 0) {
      console.log('[VideoCleanup] No expired videos to clean up');
      return;
    }

    console.log(`[VideoCleanup] Found ${oldSessions.length} sessions to check`);

    let deletedCount = 0;
    let errorCount = 0;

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
        }
      } else {
        deletedCount++;
      }
    }

    console.log(`[VideoCleanup] Completed: ${deletedCount} deleted, ${errorCount} errors`);
  } catch (error) {
    console.error('[VideoCleanup] Unexpected error:', error);
  }
}
