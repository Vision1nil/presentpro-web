-- Additional performance indexes for PresentPro Web
-- Addresses query patterns identified in performance audit

-- ============================================================================
-- Index 1: Composite index for session + user lookup on llm_coach_notes
-- Optimizes: /v1/coach-history/:sessionId, /v1/coach-chat ownership checks
-- ============================================================================

-- Drop the single-column index (superseded by composite)
DROP INDEX IF EXISTS llm_coach_notes_session_idx;

-- Create composite index for ownership-verified session lookups
CREATE INDEX IF NOT EXISTS idx_llm_coach_notes_session_user
ON public.llm_coach_notes (session_id, user_id);

-- ============================================================================
-- Index 2: Composite index for user + expires for history listing
-- Optimizes: /v1/coach-history with expires_at filter
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_llm_coach_notes_user_expires
ON public.llm_coach_notes (user_id, expires_at, created_at DESC);

-- ============================================================================
-- Analyze tables to update statistics after index creation
-- ============================================================================

ANALYZE public.practice_sessions;
ANALYZE public.llm_coach_notes;
ANALYZE public.profiles;
