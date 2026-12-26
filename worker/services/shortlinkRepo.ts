import { ShortlinkInputSchema, type ShortlinkInput } from '../../shared/schema';
import { sanitizeExternalUrl, sanitizeSlug } from '../../shared/sanitize';

export interface ShortlinkRecord {
  slug: string;
  targetUrl: string;
  linkItemId: string | null;
  label: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ResolvedShortlink {
  slug: string;
  targetUrl: string;
  linkItemId: string | null;
}

interface ShortlinkRow {
  slug: string;
  target_url: string;
  link_item_id: string | null;
  label: string;
  enabled: number;
  created_at: string;
  updated_at: string;
}

export class ShortlinkValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ShortlinkValidationError';
  }
}

function mapShortlinkRow(row: ShortlinkRow): ShortlinkRecord {
  return {
    slug: row.slug,
    targetUrl: row.target_url,
    linkItemId: row.link_item_id,
    label: row.label,
    enabled: row.enabled === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listShortlinks(db: D1Database): Promise<ShortlinkRecord[]> {
  const result = await db
    .prepare(
      `SELECT slug, target_url, link_item_id, label, enabled, created_at, updated_at
       FROM shortlinks
       ORDER BY updated_at DESC, slug ASC`,
    )
    .all<ShortlinkRow>();

  return result.results.map(mapShortlinkRow);
}

export async function upsertShortlink(
  db: D1Database,
  input: ShortlinkInput,
): Promise<ShortlinkRecord> {
  const slugCheck = sanitizeSlug(input.slug);
  if (!slugCheck.ok) {
    throw new ShortlinkValidationError(slugCheck.reason);
  }

  const safeUrl = sanitizeExternalUrl(input.targetUrl);
  if (!safeUrl) {
    throw new ShortlinkValidationError('Shortlink target URL must be a valid http, https, mailto, or tel URL');
  }

  const parsed = ShortlinkInputSchema.safeParse({
    ...input,
    slug: slugCheck.slug,
    targetUrl: safeUrl,
  });

  if (!parsed.success) {
    const detail = parsed.error.issues.map((issue) => issue.message).join('; ');
    throw new ShortlinkValidationError(detail || 'Invalid shortlink input');
  }

  const now = new Date().toISOString();
  const normalized = parsed.data;
  const linkItemId = normalized.linkItemId && normalized.linkItemId.trim() ? normalized.linkItemId.trim() : null;

  const row = await db
    .prepare(
      `INSERT INTO shortlinks (slug, target_url, link_item_id, label, enabled, created_at, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
       ON CONFLICT(slug) DO UPDATE SET
         target_url = excluded.target_url,
         link_item_id = excluded.link_item_id,
         label = excluded.label,
         enabled = excluded.enabled,
         updated_at = excluded.updated_at
       RETURNING slug, target_url, link_item_id, label, enabled, created_at, updated_at`,
    )
    .bind(
      normalized.slug,
      normalized.targetUrl,
      linkItemId,
      normalized.label,
      normalized.enabled ? 1 : 0,
      now,
      now,
    )
    .first<ShortlinkRow>();

  if (!row) {
    throw new Error(`Failed to persist shortlink "${normalized.slug}"`);
  }

  return mapShortlinkRow(row);
}

export async function deleteShortlink(db: D1Database, slug: string): Promise<boolean> {
  const normalized = slug.trim().toLowerCase();
  if (!normalized) {
    return false;
  }

  const result = await db
    .prepare('DELETE FROM shortlinks WHERE slug = ?1')
    .bind(normalized)
    .run();

  return (result.meta.changes ?? 0) > 0;
}

export async function resolveShortlink(
  db: D1Database,
  slug: string,
): Promise<ResolvedShortlink | null> {
  const slugCheck = sanitizeSlug(slug);
  if (!slugCheck.ok) {
    return null;
  }

  const row = await db
    .prepare(
      `SELECT slug, target_url, link_item_id
       FROM shortlinks
       WHERE slug = ?1 AND enabled = 1`,
    )
    .bind(slugCheck.slug)
    .first<{ slug: string; target_url: string; link_item_id: string | null }>();

  if (!row) {
    return null;
  }

  return {
    slug: row.slug,
    targetUrl: row.target_url,
    linkItemId: row.link_item_id,
  };
}
