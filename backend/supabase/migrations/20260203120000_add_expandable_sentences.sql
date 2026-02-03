-- Add expandable_sentences column to llm_coach_notes for storing interactive feedback elements
-- This column stores an array of {text, topic} objects that can be expanded in the UI

ALTER TABLE public.llm_coach_notes
ADD COLUMN IF NOT EXISTS expandable_sentences jsonb DEFAULT '[]'::jsonb;

-- Add comment for documentation
COMMENT ON COLUMN public.llm_coach_notes.expandable_sentences IS 'Array of {text: string, topic: string} objects for interactive expandable feedback';
