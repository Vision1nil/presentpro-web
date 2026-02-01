-- Coach Chat Expansion: Add conversation support to llm_coach_notes

-- Add new columns for chat functionality
ALTER TABLE public.llm_coach_notes
ADD COLUMN IF NOT EXISTS messages JSONB DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS transcript_context JSONB,
ADD COLUMN IF NOT EXISTS message_summary JSONB,
ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ DEFAULT (now() + interval '1 month');

-- Add index for efficient expiration cleanup
CREATE INDEX IF NOT EXISTS idx_coach_notes_expires_at
ON public.llm_coach_notes (expires_at);

-- Add update policy for chat messages (users need to update their own notes)
DROP POLICY IF EXISTS "llm_coach_notes_update_own" ON public.llm_coach_notes;
CREATE POLICY "llm_coach_notes_update_own"
ON public.llm_coach_notes
FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- Comment on new columns
COMMENT ON COLUMN public.llm_coach_notes.messages IS 'Array of chat messages: [{role, content, created_at}, ...]';
COMMENT ON COLUMN public.llm_coach_notes.transcript_context IS 'Structured extraction from transcript for context in follow-up chats';
COMMENT ON COLUMN public.llm_coach_notes.message_summary IS 'Summary of older messages for token optimization: {content, covers_through_index}';
COMMENT ON COLUMN public.llm_coach_notes.expires_at IS 'Auto-expiration timestamp, default 1 month from creation';
