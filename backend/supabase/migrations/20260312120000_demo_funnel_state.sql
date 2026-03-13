-- Demo funnel lifecycle state and demo artifact retention metadata

-- ---------------------------------------------------------------------------
-- Profiles: internal demo lifecycle state
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS demo_status text;

UPDATE public.profiles
SET demo_status = 'eligible'
WHERE demo_status IS NULL;

ALTER TABLE public.profiles
ALTER COLUMN demo_status SET DEFAULT 'eligible',
ALTER COLUMN demo_status SET NOT NULL;

ALTER TABLE public.profiles
DROP CONSTRAINT IF EXISTS profiles_demo_status_check;

ALTER TABLE public.profiles
ADD CONSTRAINT profiles_demo_status_check
CHECK (demo_status IN ('eligible', 'in_progress', 'completed', 'expired'));

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS demo_session_id uuid REFERENCES public.practice_sessions(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS demo_started_at timestamptz,
ADD COLUMN IF NOT EXISTS demo_completed_at timestamptz,
ADD COLUMN IF NOT EXISTS demo_expires_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_profiles_demo_status
ON public.profiles (demo_status);

CREATE INDEX IF NOT EXISTS idx_profiles_demo_session_id
ON public.profiles (demo_session_id)
WHERE demo_session_id IS NOT NULL;

COMMENT ON COLUMN public.profiles.demo_status IS 'Internal demo lifecycle status used for one-session demo access enforcement';
COMMENT ON COLUMN public.profiles.demo_session_id IS 'Primary demo session id associated with this user';
COMMENT ON COLUMN public.profiles.demo_started_at IS 'Timestamp when the user entered demo in-progress state';
COMMENT ON COLUMN public.profiles.demo_completed_at IS 'Timestamp when the user completed the one allowed demo session';
COMMENT ON COLUMN public.profiles.demo_expires_at IS 'Timestamp when demo artifacts should be treated as expired';

-- ---------------------------------------------------------------------------
-- Practice sessions: demo classification + retention marker
-- ---------------------------------------------------------------------------
ALTER TABLE public.practice_sessions
ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS demo_retention_expires_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_practice_sessions_user_demo_created
ON public.practice_sessions (user_id, is_demo, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_practice_sessions_demo_retention
ON public.practice_sessions (demo_retention_expires_at)
WHERE is_demo = true AND demo_retention_expires_at IS NOT NULL;

COMMENT ON COLUMN public.practice_sessions.is_demo IS 'Marks sessions created through the one-session demo funnel';
COMMENT ON COLUMN public.practice_sessions.demo_retention_expires_at IS 'Retention cutoff for demo session artifacts';

-- ---------------------------------------------------------------------------
-- Coach notes: demo classification + retention marker
-- ---------------------------------------------------------------------------
ALTER TABLE public.llm_coach_notes
ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS demo_retention_expires_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_llm_coach_notes_user_demo_created
ON public.llm_coach_notes (user_id, is_demo, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_llm_coach_notes_demo_retention
ON public.llm_coach_notes (demo_retention_expires_at)
WHERE is_demo = true AND demo_retention_expires_at IS NOT NULL;

COMMENT ON COLUMN public.llm_coach_notes.is_demo IS 'Marks coach notes generated from demo sessions';
COMMENT ON COLUMN public.llm_coach_notes.demo_retention_expires_at IS 'Retention cutoff for demo coach artifacts';

