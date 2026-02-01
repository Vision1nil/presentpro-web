-- Enable pg_cron extension if not already enabled
-- Note: This requires the pg_cron extension to be enabled in your Supabase project
-- Go to Database > Extensions in Supabase dashboard and enable pg_cron

-- Schedule daily cleanup of expired coach notes at 3 AM UTC
SELECT cron.schedule(
  'cleanup-expired-coach-notes',
  '0 3 * * *',
  $$DELETE FROM public.llm_coach_notes WHERE expires_at < NOW()$$
);

-- Add comment for documentation
COMMENT ON FUNCTION cron.schedule IS 'Scheduled job to clean up expired coach notes daily at 3 AM UTC';
