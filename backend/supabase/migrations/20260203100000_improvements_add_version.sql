-- Add version column for optimistic locking on chat updates
-- This prevents race conditions when multiple requests try to update messages simultaneously

ALTER TABLE public.improvements
ADD COLUMN update_version integer DEFAULT 0 NOT NULL;

-- Comment for documentation
COMMENT ON COLUMN public.improvements.update_version IS 'Optimistic locking version counter. Incremented on each chat message update to prevent race conditions.';
