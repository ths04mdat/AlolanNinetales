-- Active site configuration documents (draft vs published, full JSON validated by Zod)
CREATE TABLE site_configs (
  env TEXT PRIMARY KEY CHECK (env IN ('draft', 'published')),
  schema_version INTEGER NOT NULL DEFAULT 1,
  payload_json TEXT NOT NULL,
  etag TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Revision snapshots for 1-click rollback (capped to latest 20 on publish)
CREATE TABLE config_revisions (
  id TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL,
  summary TEXT,
  published_at TEXT NOT NULL
);

-- Branded shortlinks: ths04.id.vn/:slug
CREATE TABLE shortlinks (
  slug TEXT PRIMARY KEY,
  target_url TEXT NOT NULL,
  link_item_id TEXT,
  label TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Server-side synced social avatars cached in R2 (stored in native validated format)
CREATE TABLE synced_avatars (
  account_key TEXT PRIMARY KEY,
  platform TEXT NOT NULL,
  handle TEXT NOT NULL,
  r2_key TEXT NOT NULL,
  content_type TEXT NOT NULL,
  source_hash TEXT,
  source_provider TEXT NOT NULL,
  last_checked_at TEXT NOT NULL,
  last_changed_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ok'
);

-- View-Only Vault documents metadata (flattened redacted WebP pages live in private R2 prefix vault/; zero raw PDF stored)
CREATE TABLE vault_documents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  page_count INTEGER NOT NULL DEFAULT 1,
  r2_prefix TEXT NOT NULL,
  watermark_text TEXT NOT NULL DEFAULT 'Viewed on ths04.id.vn',
  created_at TEXT NOT NULL
);

-- Privacy-first cookie-free analytics (no IPs, no PII)
CREATE TABLE analytics_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type TEXT NOT NULL CHECK (event_type IN ('page_view', 'link_click', 'shortlink_hit', 'vault_view')),
  surface TEXT NOT NULL,
  target_id TEXT,
  referrer_host TEXT,
  country TEXT,
  device_type TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_analytics_created ON analytics_events(created_at);
CREATE INDEX idx_analytics_target ON analytics_events(target_id, created_at);
