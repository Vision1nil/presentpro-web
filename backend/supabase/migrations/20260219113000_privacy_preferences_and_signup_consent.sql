-- =============================================================================
-- Privacy preferences and signup legal acceptance tracking
-- =============================================================================

-- Keep legacy recording preference column available (defensive if prior migration order drifted).
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS save_practice_videos boolean DEFAULT true;

-- Store user-level PostHog analytics preference in profiles.
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS posthog_analytics_enabled boolean DEFAULT true;

-- Ensure compatibility for existing rows/users:
-- 1) any existing NULLs are backfilled to true
-- 2) future inserts default to true
-- 3) column is enforced non-null
ALTER TABLE public.profiles
ALTER COLUMN posthog_analytics_enabled SET DEFAULT true;

UPDATE public.profiles
SET posthog_analytics_enabled = true
WHERE posthog_analytics_enabled IS NULL;

ALTER TABLE public.profiles
ALTER COLUMN posthog_analytics_enabled SET NOT NULL;

COMMENT ON COLUMN public.profiles.posthog_analytics_enabled
IS 'User preference for product analytics/event tracking via PostHog';

-- Keep profile update grants aligned with editable preference fields.
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (first_name, last_name, date_of_birth, save_practice_videos, posthog_analytics_enabled)
  ON public.profiles TO authenticated;

-- Keep a legal/audit trail for signup acceptance of terms/privacy policy.
ALTER TABLE public.billing_signup_intents
ADD COLUMN IF NOT EXISTS terms_privacy_accepted_at timestamptz;

COMMENT ON COLUMN public.billing_signup_intents.terms_privacy_accepted_at
IS 'Timestamp when user accepted Terms and Privacy policy during signup';
