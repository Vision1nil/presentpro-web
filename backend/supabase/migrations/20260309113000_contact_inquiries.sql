-- =============================================================================
-- Public contact intake for product feedback, recommendations, questions, support
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.contact_inquiries (
  id bigserial PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL,
  topic text NOT NULL,
  page_context text,
  subject text,
  message text NOT NULL,
  desired_outcome text,
  source text,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.contact_inquiries
IS 'Public contact submissions captured from the /contact page';

COMMENT ON COLUMN public.contact_inquiries.topic
IS 'Submission category (feedback, recommendation, question, support, bug_report, billing, partnership, other)';

COMMENT ON COLUMN public.contact_inquiries.page_context
IS 'Page area referenced by the user (landing, pricing, signup, login, other)';

CREATE INDEX IF NOT EXISTS idx_contact_inquiries_created_at
  ON public.contact_inquiries (created_at DESC);

ALTER TABLE public.contact_inquiries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "contact_inquiries_no_direct_access_authenticated" ON public.contact_inquiries;
CREATE POLICY "contact_inquiries_no_direct_access_authenticated"
ON public.contact_inquiries
FOR ALL
TO authenticated
USING (false);

DROP POLICY IF EXISTS "contact_inquiries_no_direct_access_anon" ON public.contact_inquiries;
CREATE POLICY "contact_inquiries_no_direct_access_anon"
ON public.contact_inquiries
FOR ALL
TO anon
USING (false);

REVOKE ALL ON public.contact_inquiries FROM authenticated;
REVOKE ALL ON public.contact_inquiries FROM anon;
