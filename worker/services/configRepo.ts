import { SiteConfigSchema, type SiteConfig } from '../../shared/schema';
import { createSeedSiteConfig } from '../../shared/seedConfig';

export type ConfigEnv = 'draft' | 'published';

export interface ConfigRecord {
  config: SiteConfig;
  etag: string;
  updatedAt: string;
}

export interface RevisionSummary {
  id: string;
  summary: string | null;
  publishedAt: string;
}

interface SiteConfigRow {
  payload_json: string;
  etag: string;
  updated_at: string;
}

interface RevisionRow {
  id: string;
  summary: string | null;
  published_at: string;
}

export class RevisionNotFoundError extends Error {
  readonly revisionId: string;

  constructor(revisionId: string) {
    super(`Config revision "${revisionId}" was not found`);
    this.name = 'RevisionNotFoundError';
    this.revisionId = revisionId;
  }
}

const MAX_REVISIONS = 20;

async function computeEtag(payloadJson: string): Promise<string> {
  const bytes = new TextEncoder().encode(payloadJson);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  return hex.slice(0, 16);
}

async function ensureSeeded(db: D1Database): Promise<void> {
  const seed = SiteConfigSchema.parse(createSeedSiteConfig());
  const payloadJson = JSON.stringify(seed);
  const etag = await computeEtag(payloadJson);
  const updatedAt = new Date().toISOString();

  await db.batch([
    db
      .prepare(
        `INSERT OR IGNORE INTO site_configs (env, schema_version, payload_json, etag, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5)`,
      )
      .bind('published', seed.schemaVersion, payloadJson, etag, updatedAt),
    db
      .prepare(
        `INSERT OR IGNORE INTO site_configs (env, schema_version, payload_json, etag, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5)`,
      )
      .bind('draft', seed.schemaVersion, payloadJson, etag, updatedAt),
  ]);
}

function parseConfigJson(payloadJson: string): SiteConfig {
  const raw: unknown = JSON.parse(payloadJson);
  return SiteConfigSchema.parse(raw);
}

export async function getConfig(db: D1Database, env: ConfigEnv): Promise<ConfigRecord> {
  let row = await db
    .prepare('SELECT payload_json, etag, updated_at FROM site_configs WHERE env = ?1')
    .bind(env)
    .first<SiteConfigRow>();

  if (!row) {
    await ensureSeeded(db);
    row = await db
      .prepare('SELECT payload_json, etag, updated_at FROM site_configs WHERE env = ?1')
      .bind(env)
      .first<SiteConfigRow>();
  }

  if (!row) {
    throw new Error(`Failed to initialize site_configs row for env "${env}"`);
  }

  return {
    config: parseConfigJson(row.payload_json),
    etag: row.etag,
    updatedAt: row.updated_at,
  };
}

export async function saveDraftConfig(
  db: D1Database,
  config: SiteConfig,
): Promise<{ etag: string; updatedAt: string }> {
  const validated = SiteConfigSchema.parse(config);
  const payloadJson = JSON.stringify(validated);
  const etag = await computeEtag(payloadJson);
  const updatedAt = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO site_configs (env, schema_version, payload_json, etag, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5)
       ON CONFLICT(env) DO UPDATE SET
         schema_version = excluded.schema_version,
         payload_json = excluded.payload_json,
         etag = excluded.etag,
         updated_at = excluded.updated_at`,
    )
    .bind('draft', validated.schemaVersion, payloadJson, etag, updatedAt)
    .run();

  return { etag, updatedAt };
}

export async function publishDraftConfig(
  db: D1Database,
  summary?: string,
): Promise<{ revisionId: string; etag: string; publishedAt: string }> {
  const draft = await getConfig(db, 'draft');
  const payloadJson = JSON.stringify(draft.config);
  const etag = await computeEtag(payloadJson);
  const revisionId = crypto.randomUUID();
  const publishedAt = new Date().toISOString();
  const cleanSummary = summary && summary.trim().length > 0 ? summary.trim().slice(0, 200) : null;

  await db.batch([
    db
      .prepare(
        `INSERT INTO site_configs (env, schema_version, payload_json, etag, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5)
         ON CONFLICT(env) DO UPDATE SET
           schema_version = excluded.schema_version,
           payload_json = excluded.payload_json,
           etag = excluded.etag,
           updated_at = excluded.updated_at`,
      )
      .bind('published', draft.config.schemaVersion, payloadJson, etag, publishedAt),
    db
      .prepare(
        `INSERT INTO config_revisions (id, payload_json, summary, published_at)
         VALUES (?1, ?2, ?3, ?4)`,
      )
      .bind(revisionId, payloadJson, cleanSummary, publishedAt),
    db
      .prepare(
        `DELETE FROM config_revisions
         WHERE id NOT IN (
           SELECT id FROM config_revisions ORDER BY published_at DESC, rowid DESC LIMIT ?1
         )`,
      )
      .bind(MAX_REVISIONS),
  ]);

  return { revisionId, etag, publishedAt };
}

export async function discardDraftConfig(db: D1Database): Promise<SiteConfig> {
  const published = await getConfig(db, 'published');
  const payloadJson = JSON.stringify(published.config);
  const etag = await computeEtag(payloadJson);
  const updatedAt = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO site_configs (env, schema_version, payload_json, etag, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5)
       ON CONFLICT(env) DO UPDATE SET
         schema_version = excluded.schema_version,
         payload_json = excluded.payload_json,
         etag = excluded.etag,
         updated_at = excluded.updated_at`,
    )
    .bind('draft', published.config.schemaVersion, payloadJson, etag, updatedAt)
    .run();

  return published.config;
}

export async function listRevisions(db: D1Database): Promise<RevisionSummary[]> {
  const result = await db
    .prepare(
      `SELECT id, summary, published_at
       FROM config_revisions
       ORDER BY published_at DESC, rowid DESC
       LIMIT ?1`,
    )
    .bind(MAX_REVISIONS)
    .all<RevisionRow>();

  return result.results.map((row) => ({
    id: row.id,
    summary: row.summary,
    publishedAt: row.published_at,
  }));
}

export async function rollbackToRevision(db: D1Database, revisionId: string): Promise<SiteConfig> {
  const row = await db
    .prepare('SELECT payload_json FROM config_revisions WHERE id = ?1')
    .bind(revisionId)
    .first<{ payload_json: string }>();

  if (!row) {
    throw new RevisionNotFoundError(revisionId);
  }

  const config = parseConfigJson(row.payload_json);
  const payloadJson = JSON.stringify(config);
  const etag = await computeEtag(payloadJson);
  const updatedAt = new Date().toISOString();

  const upsertStatement = `
    INSERT INTO site_configs (env, schema_version, payload_json, etag, updated_at)
    VALUES (?1, ?2, ?3, ?4, ?5)
    ON CONFLICT(env) DO UPDATE SET
      schema_version = excluded.schema_version,
      payload_json = excluded.payload_json,
      etag = excluded.etag,
      updated_at = excluded.updated_at
  `;

  await db.batch([
    db.prepare(upsertStatement).bind('published', config.schemaVersion, payloadJson, etag, updatedAt),
    db.prepare(upsertStatement).bind('draft', config.schemaVersion, payloadJson, etag, updatedAt),
  ]);

  return config;
}
