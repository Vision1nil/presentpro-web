-- Enable pg_cron extension if not already enabled
-- Note: On Supabase, you may need to enable this in Database > Extensions first
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Make reruns safe: remove existing job with the same name before scheduling.
DO $$
BEGIN
  PERFORM cron.unschedule(jobid)
  FROM cron.job
  WHERE jobname = 'cleanup-expired-coach-notes';
EXCEPTION
  WHEN undefined_table THEN
    -- cron.job may not be visible until extension initialization is complete.
    NULL;
END;
$$;

-- Schedule daily cleanup of expired coach notes at 3 AM UTC
SELECT cron.schedule(
  'cleanup-expired-coach-notes',
  '0 3 * * *',
  $$DELETE FROM public.llm_coach_notes WHERE expires_at < NOW()$$
);
