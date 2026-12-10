-- Hong Kong schools directory table synced into Edu-Platform.
-- Public visitors can read active school records; writes remain server-only.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

CREATE TABLE IF NOT EXISTS public.schools (
  school_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edb_reg_no text NOT NULL UNIQUE,
  name_zh text,
  name_en text,
  category text,
  finance_type text,
  district text,
  school_net text,
  address_zh text,
  address_en text,
  phone text,
  website text,
  religion text,
  gender text,
  principal_name text,
  moi text,
  banding text,
  admission_status text,
  app_end_date text,
  tuition_fee text,
  progression_primary text,
  progression_secondary text,
  progression_uni text,
  coordinates jsonb,
  metadata jsonb,
  is_active boolean NOT NULL DEFAULT true,
  last_updated timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS schools_active_category_district_idx
  ON public.schools (category, district)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS schools_active_district_idx
  ON public.schools (district)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS schools_active_finance_type_idx
  ON public.schools (finance_type)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS schools_active_full_category_idx
  ON public.schools ((metadata->>'full_category'))
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS schools_name_zh_trgm_idx
  ON public.schools USING gin (name_zh extensions.gin_trgm_ops);

CREATE INDEX IF NOT EXISTS schools_name_en_trgm_idx
  ON public.schools USING gin (name_en extensions.gin_trgm_ops);

CREATE INDEX IF NOT EXISTS schools_address_zh_trgm_idx
  ON public.schools USING gin (address_zh extensions.gin_trgm_ops);

ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.schools FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON TABLE public.schools TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.schools TO service_role;

DROP POLICY IF EXISTS "public_read_active_schools" ON public.schools;
CREATE POLICY "public_read_active_schools"
  ON public.schools
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

COMMIT;
