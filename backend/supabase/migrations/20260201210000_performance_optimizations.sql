-- Performance and Security Optimizations
-- Addresses Supabase Dashboard warnings for:
-- 1. Mutable search_path on functions
-- 2. RLS policy performance (auth.uid() re-evaluation)

-- ============================================================================
-- PART 1: Fix mutable search_path on functions
-- ============================================================================

-- Fix set_updated_at function - add explicit search_path
-- This prevents search_path manipulation attacks
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  new.updated_at = now();
  RETURN new;
END;
$$;

-- Fix get_practice_insights function - add explicit search_path
-- Using empty search_path and fully qualified names for maximum security
CREATE OR REPLACE FUNCTION public.get_practice_insights()
RETURNS TABLE (
  total_sessions bigint,
  total_seconds bigint,
  last_practiced_at timestamptz,
  total_words bigint,
  total_filler_words bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    count(*)::bigint AS total_sessions,
    coalesce(sum(duration_seconds), 0)::bigint AS total_seconds,
    max(created_at) AS last_practiced_at,
    coalesce(sum(word_count), 0)::bigint AS total_words,
    coalesce(sum(filler_word_count), 0)::bigint AS total_filler_words
  FROM public.practice_sessions
  WHERE user_id = auth.uid();
$$;

-- ============================================================================
-- PART 2: Fix RLS policy performance
-- Wrapping auth.uid() in (SELECT ...) ensures single evaluation per query
-- instead of per-row evaluation
-- ============================================================================

-- profiles table policies
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own"
ON public.profiles
FOR SELECT
TO authenticated
USING (id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
ON public.profiles
FOR UPDATE
TO authenticated
USING (id = (SELECT auth.uid()))
WITH CHECK (id = (SELECT auth.uid()));

-- Note: profiles_insert_denied policy uses WITH CHECK (false), no auth.uid() call

-- practice_sessions table policies
DROP POLICY IF EXISTS "practice_sessions_select_own" ON public.practice_sessions;
CREATE POLICY "practice_sessions_select_own"
ON public.practice_sessions
FOR SELECT
TO authenticated
USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "practice_sessions_insert_own" ON public.practice_sessions;
CREATE POLICY "practice_sessions_insert_own"
ON public.practice_sessions
FOR INSERT
TO authenticated
WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "practice_sessions_update_own" ON public.practice_sessions;
CREATE POLICY "practice_sessions_update_own"
ON public.practice_sessions
FOR UPDATE
TO authenticated
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "practice_sessions_delete_own" ON public.practice_sessions;
CREATE POLICY "practice_sessions_delete_own"
ON public.practice_sessions
FOR DELETE
TO authenticated
USING (user_id = (SELECT auth.uid()));

-- llm_coach_notes table policies
DROP POLICY IF EXISTS "llm_coach_notes_select_own" ON public.llm_coach_notes;
CREATE POLICY "llm_coach_notes_select_own"
ON public.llm_coach_notes
FOR SELECT
TO authenticated
USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "llm_coach_notes_insert_own" ON public.llm_coach_notes;
CREATE POLICY "llm_coach_notes_insert_own"
ON public.llm_coach_notes
FOR INSERT
TO authenticated
WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "llm_coach_notes_update_own" ON public.llm_coach_notes;
CREATE POLICY "llm_coach_notes_update_own"
ON public.llm_coach_notes
FOR UPDATE
TO authenticated
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "llm_coach_notes_delete_own" ON public.llm_coach_notes;
CREATE POLICY "llm_coach_notes_delete_own"
ON public.llm_coach_notes
FOR DELETE
TO authenticated
USING (user_id = (SELECT auth.uid()));
