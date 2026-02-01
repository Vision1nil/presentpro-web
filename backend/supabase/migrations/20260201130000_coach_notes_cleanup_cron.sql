-- Enable pg_cron extension if not already enabled
-- Note: On Supabase, you may need to enable this in Database > Extensions first
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Schedule daily cleanup of expired coach notes at 3 AM UTC
SELECT cron.schedule(
  'cleanup-expired-coach-notes',
  '0 3 * * *',
  $$DELETE FROM public.llm_coach_notes WHERE expires_at < NOW()$$
);

-- Add comment for documentation
COMMENT ON FUNCTION cron.schedule IS 'Scheduled job to clean up expired coach notes daily at 3 AM UTC';
