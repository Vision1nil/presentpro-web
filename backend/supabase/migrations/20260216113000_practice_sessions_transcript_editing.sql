ALTER TABLE public.practice_sessions
  ADD COLUMN IF NOT EXISTS original_transcript text,
  ADD COLUMN IF NOT EXISTS edited_transcript text,
  ADD COLUMN IF NOT EXISTS transcript_edit_locked boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS transcript_edit_locked_at timestamptz,
  ADD COLUMN IF NOT EXISTS transcript_edit_word_limit integer;

UPDATE public.practice_sessions
SET original_transcript = transcript
WHERE original_transcript IS NULL AND transcript IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_practice_sessions_user_transcript_lock
  ON public.practice_sessions (user_id, transcript_edit_locked);

COMMENT ON COLUMN public.practice_sessions.original_transcript IS 'Immutable ASR transcript used for speech stats integrity';
COMMENT ON COLUMN public.practice_sessions.edited_transcript IS 'User-edited transcript text used for coach generation';
COMMENT ON COLUMN public.practice_sessions.transcript_edit_locked IS 'True after user clicks Generate Coach Notes; edits blocked permanently';
COMMENT ON COLUMN public.practice_sessions.transcript_edit_word_limit IS 'Maximum allowed word count for transcript editing, computed from session duration at 250 WPM';
