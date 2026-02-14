-- Improve common practice_sessions query patterns used by insights and improvement analysis

CREATE INDEX IF NOT EXISTS idx_practice_sessions_user_mode_created
ON public.practice_sessions(user_id, mode, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_practice_sessions_user_created_transcript
ON public.practice_sessions(user_id, created_at DESC)
WHERE transcript IS NOT NULL;
