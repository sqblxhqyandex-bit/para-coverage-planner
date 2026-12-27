-- Para Coverage Planner: site tables (events, contact inbox, reviews, saved grids).
-- Add-only schema. Cleanup of old rows stays a separate, explicit step.

CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT,
  props TEXT,
  occurred_at TEXT NOT NULL,
  sid TEXT
);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred_at ON shipsite_events (occurred_at);

CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT,
  payload TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipsite_contact_created_at ON shipsite_contact_messages (created_at);

CREATE TABLE IF NOT EXISTS shipsite_reviews (
  id TEXT PRIMARY KEY,
  rating INTEGER,
  comment TEXT,
  public INTEGER,
  path TEXT,
  version TEXT,
  status TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS shipsite_grids (
  id TEXT PRIMARY KEY,
  owner TEXT,
  name TEXT,
  grid TEXT,
  created_at TEXT NOT NULL
);
