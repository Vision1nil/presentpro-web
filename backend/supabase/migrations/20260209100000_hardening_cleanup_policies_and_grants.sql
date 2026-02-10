-- =============================================================================
-- Hardening cleanup: profile grants, billing policy consistency, cron metadata
-- =============================================================================

-- 1) Keep profile update grants aligned with current editable fields.
-- Existing migration granted only (first_name, last_name, date_of_birth).
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (first_name, last_name, date_of_birth, save_practice_videos)
  ON public.profiles TO authenticated;

-- 2) Keep billing select policies aligned with the RLS optimization pattern.
DROP POLICY IF EXISTS "billing_entitlements_select_own" ON public.billing_entitlements;
CREATE POLICY "billing_entitlements_select_own"
ON public.billing_entitlements
FOR SELECT
TO authenticated
USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "billing_usage_monthly_select_own" ON public.billing_usage_monthly;
CREATE POLICY "billing_usage_monthly_select_own"
ON public.billing_usage_monthly
FOR SELECT
TO authenticated
USING (user_id = (SELECT auth.uid()));

-- 3) Intentionally no COMMENT ON extension functions here.
-- Supabase roles do not own cron.schedule, so COMMENT ON FUNCTION can fail
-- with insufficient privilege in hosted environments.
