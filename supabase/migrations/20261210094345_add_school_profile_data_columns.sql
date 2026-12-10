-- Extend public.schools with structured official EDB school profile data
-- and supporting indexes for school_net filtering and scheduled sync queues.

BEGIN;

ALTER TABLE public.schools
  ADD COLUMN IF NOT EXISTS profile_data jsonb,
  ADD COLUMN IF NOT EXISTS profile_updated_at timestamptz;

CREATE INDEX IF NOT EXISTS schools_active_school_net_idx
  ON public.schools (school_net)
  WHERE is_active = true AND school_net IS NOT NULL;

CREATE INDEX IF NOT EXISTS schools_profile_sync_queue_idx
  ON public.schools (profile_updated_at ASC NULLS FIRST)
  WHERE is_active = true;

COMMIT;
