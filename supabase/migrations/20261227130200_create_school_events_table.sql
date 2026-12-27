CREATE TABLE IF NOT EXISTS public.school_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid REFERENCES public.schools(school_id) ON DELETE CASCADE,
  school_name_raw text NOT NULL,
  title text NOT NULL,
  event_type text NOT NULL CHECK (
    event_type IN ('open_day', 'info_session', 'admission_deadline', 'interview', 'other')
  ),
  event_date date,
  event_time text,
  registration_deadline date,
  registration_url text,
  source_url text,
  summary text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT school_events_school_title_date_key UNIQUE (school_id, title, event_date)
);

CREATE INDEX IF NOT EXISTS school_events_school_date_idx
  ON public.school_events (school_id, event_date);

CREATE INDEX IF NOT EXISTS school_events_event_date_idx
  ON public.school_events (event_date);

CREATE OR REPLACE FUNCTION public.set_school_events_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS school_events_set_updated_at ON public.school_events;
CREATE TRIGGER school_events_set_updated_at
  BEFORE UPDATE ON public.school_events
  FOR EACH ROW
  EXECUTE FUNCTION public.set_school_events_updated_at();

ALTER TABLE public.school_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read school events" ON public.school_events;
CREATE POLICY "Public read school events"
  ON public.school_events
  FOR SELECT
  TO anon, authenticated
  USING (true);

GRANT SELECT ON public.school_events TO anon, authenticated;
GRANT ALL ON public.school_events TO service_role;
