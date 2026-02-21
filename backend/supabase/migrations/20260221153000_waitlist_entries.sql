-- =============================================================================
-- Waitlist intake for beta signup gating
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.waitlist_entries (
  email text PRIMARY KEY,
  first_name text NOT NULL,
  last_name text NOT NULL,
  intended_use text,
  comments text,
  source text,
  selected_plan_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.waitlist_entries
IS 'Public waitlist submissions captured while signup and billing are paused';

COMMENT ON COLUMN public.waitlist_entries.source
IS 'Client-reported source where waitlist modal was opened (e.g. pricing page)';

COMMENT ON COLUMN public.waitlist_entries.selected_plan_code
IS 'Plan code selected when user joined waitlist, if any';

DROP TRIGGER IF EXISTS waitlist_entries_set_updated_at ON public.waitlist_entries;
CREATE TRIGGER waitlist_entries_set_updated_at
BEFORE UPDATE ON public.waitlist_entries
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.waitlist_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "waitlist_entries_no_direct_access_authenticated" ON public.waitlist_entries;
CREATE POLICY "waitlist_entries_no_direct_access_authenticated"
ON public.waitlist_entries
FOR ALL
TO authenticated
USING (false);

DROP POLICY IF EXISTS "waitlist_entries_no_direct_access_anon" ON public.waitlist_entries;
CREATE POLICY "waitlist_entries_no_direct_access_anon"
ON public.waitlist_entries
FOR ALL
TO anon
USING (false);

REVOKE ALL ON public.waitlist_entries FROM authenticated;
REVOKE ALL ON public.waitlist_entries FROM anon;
