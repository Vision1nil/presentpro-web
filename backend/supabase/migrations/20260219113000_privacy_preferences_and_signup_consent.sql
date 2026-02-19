-- =============================================================================
-- Privacy preferences and signup legal acceptance tracking
-- =============================================================================

-- Store user-level PostHog analytics preference in profiles.
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS posthog_analytics_enabled boolean NOT NULL DEFAULT true;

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
