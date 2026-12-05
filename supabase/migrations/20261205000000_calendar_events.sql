CREATE TABLE IF NOT EXISTS public.calendar_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 160),
  description TEXT CHECK (description IS NULL OR char_length(description) <= 2000),
  category TEXT NOT NULL CHECK (category IN ('stream', 'community', 'studio', 'announcement', 'other')),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL CHECK (ends_at > starts_at),
  timezone TEXT NOT NULL DEFAULT 'America/Los_Angeles',
  location TEXT CHECK (location IS NULL OR char_length(location) <= 200),
  event_url TEXT CHECK (event_url IS NULL OR event_url ~ '^https://'),
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_by TEXT NOT NULL,
  created_by_name TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  updated_by_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS calendar_events_published_start_idx
  ON public.calendar_events (starts_at ASC)
  WHERE is_published = TRUE;

ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.calendar_events FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.calendar_events TO service_role;
