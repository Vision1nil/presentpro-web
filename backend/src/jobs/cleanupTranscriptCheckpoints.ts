/**
 * Cleanup Transcript Checkpoints
 * Deletes transcript checkpoint rows where purge_after <= now()
 */

import { getSupabaseAdminClient } from '../supabase.js';

/**
 * Deletes expired transcript checkpoints and returns the count of deleted rows
 * @returns The number of rows deleted
 */
export async function cleanupTranscriptCheckpoints(): Promise<number> {
  const runCleanup = process.env.RUN_TRANSCRIPT_CLEANUP !== 'false';
  if (!runCleanup) {
    return 0;
  }

  console.log('[TranscriptCleanup] Starting cleanup job...');

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    console.error('[TranscriptCleanup] No Supabase client available');
    return 0;
  }

  try {
    const now = new Date().toISOString();

    // Delete rows where purge_after has passed
    // Only delete non-final rows (is_final_flush = false) as final rows may have no purge_after
    const { error, count } = await supabase
      .from('session_transcript_checkpoints')
      .delete({ count: 'exact' })
      .eq('is_final_flush', false)
      .lte('purge_after', now);

    if (error) {
      console.error('[TranscriptCleanup] Delete error:', error);
      return 0;
    }

    const deletedCount = count ?? 0;
    console.log(`[TranscriptCleanup] Completed: ${deletedCount} rows deleted`);
    return deletedCount;
  } catch (error) {
    console.error('[TranscriptCleanup] Unexpected error:', error);
    return 0;
  }
}
