-- 001_init.sql: core schema (providers, matches, events, fingerprints)

-- providers table
CREATE TABLE IF NOT EXISTS providers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  type text NOT NULL,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS providers_name_idx ON providers (name);

-- matches table (baseline)
CREATE TABLE IF NOT EXISTS matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_match_ids jsonb DEFAULT '[]'::jsonb,
  start_time timestamptz,
  status text,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- canonical events table
CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid REFERENCES matches(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  occurred_at timestamptz NOT NULL,
  payload jsonb NOT NULL,
  canonical_fingerprint text NOT NULL,
  provider_refs jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS events_match_idx ON events (match_id);
CREATE INDEX IF NOT EXISTS events_fingerprint_idx ON events (canonical_fingerprint);

-- dedupe / fingerprints (fast lookup, TTL via background cleanup)
CREATE TABLE IF NOT EXISTS fingerprints (
  fingerprint text PRIMARY KEY,
  event_id uuid REFERENCES events(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Optional: trigger to notify on new events (useful if you prefer NOTIFY instead of Supabase Realtime)
CREATE OR REPLACE FUNCTION notify_new_event() RETURNS trigger AS $$
BEGIN
  PERFORM pg_notify('events_inserted', NEW.id::text);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS events_notify_trigger ON events;
CREATE TRIGGER events_notify_trigger
AFTER INSERT ON events
FOR EACH ROW EXECUTE PROCEDURE notify_new_event();
