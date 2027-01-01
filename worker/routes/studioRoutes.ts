import { Hono } from 'hono';
import { SiteConfigSchema, type ShortlinkInput } from '../../shared/schema';
import type { AppBindings } from '../middleware/cfAccessAuth';
import { getAnalyticsSummary, type AnalyticsRangeDays } from '../services/analyticsRepo';
import {
  listSyncedAvatars,
  runAvatarSyncJob,
  syncSingleHandle,
} from '../services/avatarSyncService';
import {
  RevisionNotFoundError,
  discardDraftConfig,
  getConfig,
  listRevisions,
  publishDraftConfig,
  rollbackToRevision,
  saveDraftConfig,
} from '../services/configRepo';
import {
  ShortlinkValidationError,
  deleteShortlink,
  listShortlinks,
  upsertShortlink,
} from '../services/shortlinkRepo';
import {
  VaultValidationError,
  deleteVaultDocument,
  listVaultDocuments,
  saveBakedVaultPages,
} from '../services/vaultService';

export interface StudioRoutesOptions {
  externalFetcher?: typeof fetch;
}

const MAX_THUMBNAIL_BYTES = 2 * 1024 * 1024;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_AUDIO_BYTES = 8 * 1024 * 1024;
const MAX_OG_PNG_BYTES = 2 * 1024 * 1024;
const MAX_VAULT_PAGE_BYTES = 4 * 1024 * 1024;

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const JPEG_MAGIC = [0xff, 0xd8, 0xff] as const;
const RIFF_MAGIC = [0x52, 0x49, 0x46, 0x46] as const;
const WEBP_MAGIC = [0x57, 0x45, 0x42, 0x50] as const;
const WAVE_MAGIC = [0x57, 0x41, 0x56, 0x45] as const;
const ID3_MAGIC = [0x49, 0x44, 0x33] as const;
const OGG_MAGIC = [0x4f, 0x67, 0x67, 0x53] as const;
const FTYP_MAGIC = [0x66, 0x74, 0x79, 0x70] as const;
const M4A_BRANDS = new Set(['M4A ', 'M4B ', 'mp42', 'isom', 'dash']);
const GIF87_MAGIC = [0x47, 0x49, 0x46, 0x38, 0x37, 0x61] as const;
const GIF89_MAGIC = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61] as const;
const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d] as const;
const ZIP_LOCAL_MAGIC = [0x50, 0x4b, 0x03, 0x04] as const;
const ZIP_EMPTY_MAGIC = [0x50, 0x4b, 0x05, 0x06] as const;
const ZIP_SPANNED_MAGIC = [0x50, 0x4b, 0x07, 0x08] as const;

const PNG_DATA_URI_PREFIX_RE = /^data:image\/png;base64,/i;
const WEBP_DATA_URI_PREFIX_RE = /^data:image\/webp;base64,/i;
const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

const DISALLOWED_DECLARED_MIMES = new Set([
  'image/svg+xml',
  'text/html',
  'application/xhtml+xml',
  'application/javascript',
  'text/javascript',
  'application/xml',
  'text/xml',
]);

const DISALLOWED_TEXT_PREFIXES = ['<svg', '<html', '<script', '<?xml'];
const DOCTYPE_HTML_RE = /^<!doctype\s+html/i;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isBlobLike(value: unknown): value is Blob {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Blob).arrayBuffer === 'function'
  );
}

function matchesBytes(bytes: Uint8Array, offset: number, expected: readonly number[]): boolean {
  if (bytes.byteLength < offset + expected.length) {
    return false;
  }
  for (let i = 0; i < expected.length; i++) {
    if (bytes[offset + i] !== expected[i]) {
      return false;
    }
  }
  return true;
}

function isPngMagic(bytes: Uint8Array): boolean {
  return matchesBytes(bytes, 0, PNG_MAGIC);
}

function detectRasterImage(
  bytes: Uint8Array,
): { contentType: 'image/webp' | 'image/png' | 'image/jpeg' | 'image/gif'; ext: string } | null {
  if (bytes.byteLength >= 12 && matchesBytes(bytes, 0, RIFF_MAGIC) && matchesBytes(bytes, 8, WEBP_MAGIC)) {
    return { contentType: 'image/webp', ext: 'webp' };
  }
  if (isPngMagic(bytes)) {
    return { contentType: 'image/png', ext: 'png' };
  }
  if (matchesBytes(bytes, 0, JPEG_MAGIC)) {
    return { contentType: 'image/jpeg', ext: 'jpeg' };
  }
  if (matchesBytes(bytes, 0, GIF87_MAGIC) || matchesBytes(bytes, 0, GIF89_MAGIC)) {
    return { contentType: 'image/gif', ext: 'gif' };
  }
  return null;
}

function isPdfMagic(bytes: Uint8Array): boolean {
  return matchesBytes(bytes, 0, PDF_MAGIC);
}

function isZipMagic(bytes: Uint8Array): boolean {
  return (
    matchesBytes(bytes, 0, ZIP_LOCAL_MAGIC) ||
    matchesBytes(bytes, 0, ZIP_EMPTY_MAGIC) ||
    matchesBytes(bytes, 0, ZIP_SPANNED_MAGIC)
  );
}

function isSafeUtf8PlainText(bytes: Uint8Array): boolean {
  if (bytes.byteLength === 0 || bytes.includes(0)) {
    return false;
  }
  let decoded: string;
  try {
    decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return false;
  }
  const normalized = decoded.replace(/^\uFEFF/, '').trimStart().toLowerCase();
  if (DOCTYPE_HTML_RE.test(normalized)) {
    return false;
  }
  for (const prefix of DISALLOWED_TEXT_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      return false;
    }
  }
  return true;
}

function detectAudioFile(
  bytes: Uint8Array,
): { contentType: 'audio/mpeg' | 'audio/ogg' | 'audio/wav' | 'audio/mp4'; ext: string } | null {
  if (
    matchesBytes(bytes, 0, ID3_MAGIC) ||
    (bytes.byteLength >= 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0 && (bytes[1] & 0x06) !== 0x00)
  ) {
    return { contentType: 'audio/mpeg', ext: 'mp3' };
  }
  if (matchesBytes(bytes, 0, OGG_MAGIC)) {
    return { contentType: 'audio/ogg', ext: 'ogg' };
  }
  if (bytes.byteLength >= 12 && matchesBytes(bytes, 0, RIFF_MAGIC) && matchesBytes(bytes, 8, WAVE_MAGIC)) {
    return { contentType: 'audio/wav', ext: 'wav' };
  }
  if (bytes.byteLength >= 12 && matchesBytes(bytes, 4, FTYP_MAGIC)) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (M4A_BRANDS.has(brand)) {
      return { contentType: 'audio/mp4', ext: 'm4a' };
    }
  }
  return null;
}

function detectUploadedFile(
  bytes: Uint8Array,
  kind: 'thumbnail' | 'file' | 'audio',
  declaredMime: string,
): { contentType: string; ext: string } | null {
  const normalizedDeclared = declaredMime.split(';')[0]?.trim().toLowerCase() ?? '';
  if (normalizedDeclared && DISALLOWED_DECLARED_MIMES.has(normalizedDeclared)) {
    return null;
  }

  if (kind === 'audio') {
    return detectAudioFile(bytes);
  }

  const raster = detectRasterImage(bytes);
  if (raster) {
    return raster;
  }

  if (kind === 'thumbnail') {
    return null;
  }

  if (isPdfMagic(bytes)) {
    return { contentType: 'application/pdf', ext: 'pdf' };
  }
  if (isZipMagic(bytes)) {
    return { contentType: 'application/zip', ext: 'zip' };
  }
  if (isSafeUtf8PlainText(bytes)) {
    return { contentType: 'text/plain', ext: 'txt' };
  }

  return null;
}

function decodeStrictBase64(
  raw: string,
  maxBytes: number,
  expectedDataUriPrefix: RegExp,
): Uint8Array | null {
  const trimmed = raw.trim();
  let b64 = trimmed;
  if (trimmed.toLowerCase().startsWith('data:')) {
    if (!expectedDataUriPrefix.test(trimmed)) {
      return null;
    }
    b64 = trimmed.replace(expectedDataUriPrefix, '');
  }

  if (!b64 || b64.length % 4 !== 0 || !BASE64_RE.test(b64)) {
    return null;
  }

  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  const estimatedBytes = (b64.length / 4) * 3 - padding;
  if (estimatedBytes < 1 || estimatedBytes > maxBytes) {
    return null;
  }

  let binary: string;
  try {
    binary = atob(b64);
  } catch {
    return null;
  }

  if (binary.length < 1 || binary.length > maxBytes) {
    return null;
  }

  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function readOptionalJsonObject(
  req: Request,
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false }> {
  let text: string;
  try {
    text = await req.text();
  } catch {
    return { ok: false };
  }

  if (text.trim().length === 0) {
    return { ok: true, data: {} };
  }

  try {
    const parsed: unknown = JSON.parse(text);
    if (!isPlainObject(parsed)) {
      return { ok: false };
    }
    return { ok: true, data: parsed };
  } catch {
    return { ok: false };
  }
}

export function createStudioRoutes(options: StudioRoutesOptions = {}) {
  const routes = new Hono<AppBindings>();
  const { externalFetcher } = options;

  routes.get('/state', async (c) => {
    const [draft, published, revisions, shortlinks, syncedAvatars, vaultDocs] = await Promise.all([
      getConfig(c.env.DB, 'draft'),
      getConfig(c.env.DB, 'published'),
      listRevisions(c.env.DB),
      listShortlinks(c.env.DB),
      listSyncedAvatars(c.env.DB),
      listVaultDocuments(c.env.DB),
    ]);

    return c.json({
      draft: draft.config,
      published: published.config,
      draftEtag: draft.etag,
      publishedEtag: published.etag,
      draftUpdatedAt: draft.updatedAt,
      publishedUpdatedAt: published.updatedAt,
      hasUnpublishedChanges: draft.etag !== published.etag,
      revisions,
      shortlinks,
      syncedAvatars,
      vaultDocs,
    });
  });

  routes.put('/draft', async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }

    const parsed = SiteConfigSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        {
          error: 'Invalid site configuration',
          issues: parsed.error.issues,
        },
        400,
      );
    }

    const saved = await saveDraftConfig(c.env.DB, parsed.data);
    return c.json({
      ok: true,
      etag: saved.etag,
      updatedAt: saved.updatedAt,
    });
  });

  routes.post('/publish', async (c) => {
    const bodyResult = await readOptionalJsonObject(c.req.raw);
    if (!bodyResult.ok) {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }

    const { summary, ogOverworldPngBase64, ogWorkPngBase64 } = bodyResult.data;

    if (summary !== undefined && typeof summary !== 'string') {
      return c.json({ error: 'summary must be a string' }, 400);
    }

    let overworldPngBytes: Uint8Array | null = null;
    if (ogOverworldPngBase64 !== undefined) {
      if (typeof ogOverworldPngBase64 !== 'string') {
        return c.json({ error: 'ogOverworldPngBase64 must be a base64 PNG string' }, 400);
      }
      const decoded = decodeStrictBase64(
        ogOverworldPngBase64,
        MAX_OG_PNG_BYTES,
        PNG_DATA_URI_PREFIX_RE,
      );
      if (!decoded || !isPngMagic(decoded)) {
        return c.json({ error: 'Invalid ogOverworldPngBase64 PNG image' }, 400);
      }
      overworldPngBytes = decoded;
    }

    let workPngBytes: Uint8Array | null = null;
    if (ogWorkPngBase64 !== undefined) {
      if (typeof ogWorkPngBase64 !== 'string') {
        return c.json({ error: 'ogWorkPngBase64 must be a base64 PNG string' }, 400);
      }
      const decoded = decodeStrictBase64(
        ogWorkPngBase64,
        MAX_OG_PNG_BYTES,
        PNG_DATA_URI_PREFIX_RE,
      );
      if (!decoded || !isPngMagic(decoded)) {
        return c.json({ error: 'Invalid ogWorkPngBase64 PNG image' }, 400);
      }
      workPngBytes = decoded;
    }

    const r2Writes: Promise<unknown>[] = [];
    if (overworldPngBytes) {
      r2Writes.push(
        c.env.MEDIA.put('og/overworld.png', overworldPngBytes, {
          httpMetadata: { contentType: 'image/png' },
        }),
      );
    }
    if (workPngBytes) {
      r2Writes.push(
        c.env.MEDIA.put('og/work.png', workPngBytes, {
          httpMetadata: { contentType: 'image/png' },
        }),
      );
    }
    if (r2Writes.length > 0) {
      await Promise.all(r2Writes);
    }

    const published = await publishDraftConfig(c.env.DB, summary);
    return c.json({
      ok: true,
      revisionId: published.revisionId,
      etag: published.etag,
      publishedAt: published.publishedAt,
    });
  });

  routes.post('/discard', async (c) => {
    const config = await discardDraftConfig(c.env.DB);
    return c.json({ ok: true, config });
  });

  routes.post('/rollback/:revisionId', async (c) => {
    const revisionId = c.req.param('revisionId');
    try {
      const config = await rollbackToRevision(c.env.DB, revisionId);
      return c.json({ ok: true, config });
    } catch (error) {
      if (error instanceof RevisionNotFoundError) {
        return c.json({ error: error.message }, 404);
      }
      throw error;
    }
  });

  routes.post('/media', async (c) => {
    let formData: FormData;
    try {
      formData = await c.req.formData();
    } catch {
      return c.json({ error: 'Expected multipart/form-data payload' }, 400);
    }

    const rawKind = formData.get('kind');
    let kind: 'thumbnail' | 'file' | 'audio';
    if (rawKind === null) {
      kind = 'thumbnail';
    } else if (rawKind === 'thumbnail' || rawKind === 'file' || rawKind === 'audio') {
      kind = rawKind;
    } else {
      return c.json({ error: 'Invalid upload kind; expected "thumbnail", "file", or "audio"' }, 400);
    }

    const fileEntry = formData.get('file');
    if (!isBlobLike(fileEntry)) {
      return c.json({ error: 'Missing multipart file field' }, 400);
    }

    const maxBytes =
      kind === 'thumbnail'
        ? MAX_THUMBNAIL_BYTES
        : kind === 'audio'
          ? MAX_AUDIO_BYTES
          : MAX_FILE_BYTES;
    if (typeof fileEntry.size === 'number' && (fileEntry.size < 1 || fileEntry.size > maxBytes)) {
      return c.json(
        { error: `File size must be between 1 byte and ${maxBytes} bytes` },
        400,
      );
    }

    const bytes = new Uint8Array(await fileEntry.arrayBuffer());
    if (bytes.byteLength < 1 || bytes.byteLength > maxBytes) {
      return c.json(
        { error: `File size must be between 1 byte and ${maxBytes} bytes` },
        400,
      );
    }

    const detected = detectUploadedFile(bytes, kind, fileEntry.type ?? '');
    if (!detected) {
      return c.json({ error: 'Unsupported or disallowed file format' }, 400);
    }

    const prefix = kind === 'audio' ? 'uploads/audio-' : 'uploads/';
    const key = `${prefix}${crypto.randomUUID()}.${detected.ext}`;
    await c.env.MEDIA.put(key, bytes, {
      httpMetadata: { contentType: detected.contentType },
    });

    return c.json(
      {
        ok: true,
        key,
        url: `/media/${key}`,
        contentType: detected.contentType,
        size: bytes.byteLength,
      },
      201,
    );
  });

  routes.post('/vault', async (c) => {
    const contentType = (c.req.header('Content-Type') ?? '').toLowerCase();
    let docId: string;
    let title: string;
    let watermarkText: string;
    let pages: Uint8Array[];

    if (contentType.includes('multipart/form-data')) {
      let formData: FormData;
      try {
        formData = await c.req.formData();
      } catch {
        return c.json({ error: 'Invalid multipart/form-data payload' }, 400);
      }

      const titleEntry = formData.get('title');
      if (typeof titleEntry !== 'string') {
        return c.json({ error: 'Vault document title is required' }, 400);
      }
      title = titleEntry;

      const docIdEntry = formData.get('docId');
      if (docIdEntry === null) {
        docId = crypto.randomUUID();
      } else if (typeof docIdEntry === 'string') {
        docId = docIdEntry.trim() || crypto.randomUUID();
      } else {
        return c.json({ error: 'Invalid vault docId field' }, 400);
      }

      const watermarkEntry = formData.get('watermarkText');
      if (watermarkEntry === null) {
        watermarkText = '';
      } else if (typeof watermarkEntry === 'string') {
        watermarkText = watermarkEntry;
      } else {
        return c.json({ error: 'Invalid vault watermarkText field' }, 400);
      }

      const pageEntries = formData.getAll('pages');
      if (pageEntries.length === 0) {
        return c.json({ error: 'At least one WebP page is required' }, 400);
      }

      pages = [];
      for (const entry of pageEntries) {
        if (!isBlobLike(entry)) {
          return c.json({ error: 'Each vault page entry must be a binary WebP file' }, 400);
        }
        if (typeof entry.size === 'number' && entry.size > MAX_VAULT_PAGE_BYTES) {
          return c.json({ error: 'Vault page exceeds maximum allowed size' }, 400);
        }
        pages.push(new Uint8Array(await entry.arrayBuffer()));
      }
    } else {
      let rawBody: unknown;
      try {
        rawBody = await c.req.json();
      } catch {
        return c.json({ error: 'Invalid JSON body' }, 400);
      }

      if (!isPlainObject(rawBody)) {
        return c.json({ error: 'JSON body must be an object' }, 400);
      }

      if (typeof rawBody.title !== 'string') {
        return c.json({ error: 'Vault document title is required' }, 400);
      }
      title = rawBody.title;

      if (rawBody.docId === undefined) {
        docId = crypto.randomUUID();
      } else if (typeof rawBody.docId === 'string') {
        docId = rawBody.docId;
      } else {
        return c.json({ error: 'docId must be a string' }, 400);
      }

      if (rawBody.watermarkText === undefined) {
        watermarkText = '';
      } else if (typeof rawBody.watermarkText === 'string') {
        watermarkText = rawBody.watermarkText;
      } else {
        return c.json({ error: 'watermarkText must be a string' }, 400);
      }

      if (!Array.isArray(rawBody.pagesBase64) || rawBody.pagesBase64.length === 0) {
        return c.json({ error: 'pagesBase64 must be a non-empty array of WebP base64 strings' }, 400);
      }

      pages = [];
      for (let i = 0; i < rawBody.pagesBase64.length; i++) {
        const item = rawBody.pagesBase64[i];
        if (typeof item !== 'string') {
          return c.json({ error: `pagesBase64[${i}] must be a string` }, 400);
        }
        const decoded = decodeStrictBase64(item, MAX_VAULT_PAGE_BYTES, WEBP_DATA_URI_PREFIX_RE);
        if (!decoded) {
          return c.json({ error: `pagesBase64[${i}] is not valid base64 WebP data` }, 400);
        }
        pages.push(decoded);
      }
    }

    try {
      const document = await saveBakedVaultPages(c.env, docId, title, watermarkText, pages);
      return c.json({ ok: true, document }, 201);
    } catch (error) {
      if (error instanceof VaultValidationError) {
        return c.json({ error: error.message }, 400);
      }
      throw error;
    }
  });

  routes.delete('/vault/:docId', async (c) => {
    const docId = c.req.param('docId');
    try {
      const deleted = await deleteVaultDocument(c.env, docId);
      if (!deleted) {
        return c.json({ error: 'Vault document not found' }, 404);
      }
      return c.json({ ok: true });
    } catch (error) {
      if (error instanceof VaultValidationError) {
        return c.json({ error: error.message }, 400);
      }
      throw error;
    }
  });

  routes.put('/shortlinks/:slug', async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }

    if (!isPlainObject(body)) {
      return c.json({ error: 'JSON body must be an object' }, 400);
    }

    try {
      const shortlink = await upsertShortlink(c.env.DB, {
        ...(body as Record<string, unknown>),
        slug: c.req.param('slug'),
      } as ShortlinkInput);
      return c.json({ ok: true, shortlink });
    } catch (error) {
      if (error instanceof ShortlinkValidationError) {
        return c.json({ error: error.message }, 400);
      }
      throw error;
    }
  });

  routes.delete('/shortlinks/:slug', async (c) => {
    const deleted = await deleteShortlink(c.env.DB, c.req.param('slug'));
    if (!deleted) {
      return c.json({ error: 'Shortlink not found' }, 404);
    }
    return c.json({ ok: true });
  });

  routes.get('/analytics', async (c) => {
    const rawDays = c.req.query('days');
    let rangeDays: AnalyticsRangeDays;

    if (rawDays === undefined) {
      rangeDays = 30;
    } else if (rawDays === '7' || rawDays === '30' || rawDays === '90') {
      rangeDays = Number(rawDays) as AnalyticsRangeDays;
    } else {
      return c.json({ error: 'Query parameter days must be 7, 30, or 90' }, 400);
    }

    const summary = await getAnalyticsSummary(c.env.DB, rangeDays);
    return c.json(summary);
  });

  routes.post('/sync-avatars', async (c) => {
    const bodyResult = await readOptionalJsonObject(c.req.raw);
    if (!bodyResult.ok) {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }

    const { platform, handle } = bodyResult.data;
    const hasPlatform = platform !== undefined;
    const hasHandle = handle !== undefined;

    if (hasPlatform !== hasHandle) {
      return c.json(
        { error: 'Both platform and handle are required when syncing a single account' },
        400,
      );
    }

    if (hasPlatform && hasHandle) {
      if (
        typeof platform !== 'string' ||
        typeof handle !== 'string' ||
        !platform.trim() ||
        !handle.trim()
      ) {
        return c.json({ error: 'platform and handle must be non-empty strings' }, 400);
      }

      const avatar = await syncSingleHandle(
        c.env,
        platform.trim(),
        handle.trim(),
        externalFetcher,
      );
      return c.json({ ok: true, mode: 'single', avatar });
    }

    const report = await runAvatarSyncJob(c.env, externalFetcher);
    return c.json({ ok: true, mode: 'all', report });
  });

  return routes;
}

export const studioRoutes = createStudioRoutes();
