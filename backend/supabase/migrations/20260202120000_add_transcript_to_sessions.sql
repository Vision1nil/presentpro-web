-- Add transcript column to practice_sessions for tool retrieval
-- This allows the chat tools to fetch the full transcript on demand

ALTER TABLE public.practice_sessions
ADD COLUMN IF NOT EXISTS transcript text;

-- Index for faster lookups when tools fetch transcript
CREATE INDEX IF NOT EXISTS idx_practice_sessions_transcript_lookup
ON public.practice_sessions(id, user_id)
WHERE transcript IS NOT NULL;

COMMENT ON COLUMN public.practice_sessions.transcript IS 'Full practice session transcript, stored for chat tool retrieval';
