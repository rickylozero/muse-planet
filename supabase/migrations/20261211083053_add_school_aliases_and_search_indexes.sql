-- Add aliases array + trigram-indexed aliases_text shadow column and explicit
-- single-column category index for fast fuzzy & abbreviation school search.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

ALTER TABLE public.schools
  ADD COLUMN IF NOT EXISTS aliases text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS aliases_text text NOT NULL DEFAULT '';

CREATE OR REPLACE FUNCTION public.sync_school_aliases_text()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $function$
BEGIN
  NEW.aliases := COALESCE(NEW.aliases, '{}');
  NEW.aliases_text := array_to_string(NEW.aliases, ' ');
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS schools_sync_aliases_text_trigger ON public.schools;
CREATE TRIGGER schools_sync_aliases_text_trigger
  BEFORE INSERT OR UPDATE OF aliases
  ON public.schools
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_school_aliases_text();

CREATE INDEX IF NOT EXISTS schools_active_category_idx
  ON public.schools (category)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS schools_aliases_gin_idx
  ON public.schools USING gin (aliases);

CREATE INDEX IF NOT EXISTS schools_aliases_text_trgm_idx
  ON public.schools USING gin (aliases_text extensions.gin_trgm_ops);

COMMIT;
