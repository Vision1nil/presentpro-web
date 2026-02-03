-- Add scenario and performance indicators to coach notes for chat context

ALTER TABLE public.llm_coach_notes
ADD COLUMN IF NOT EXISTS scenario_text TEXT,
ADD COLUMN IF NOT EXISTS performance_indicators JSONB DEFAULT '[]'::jsonb;

-- Comment on new columns
COMMENT ON COLUMN public.llm_coach_notes.scenario_text IS 'Raw scenario/subject text from PDF or user input for chat context';
COMMENT ON COLUMN public.llm_coach_notes.performance_indicators IS 'Array of performance indicators extracted from the scenario';
