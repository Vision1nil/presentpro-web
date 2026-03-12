ALTER TABLE public.llm_coach_notes
ADD COLUMN IF NOT EXISTS suggested_questions JSONB DEFAULT '[]'::jsonb;

COMMENT ON COLUMN public.llm_coach_notes.suggested_questions
IS 'Array of follow-up question suggestions shown beneath coach notes and chat replies';
