import type { Env } from '../types';

const DOC_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/;
const HEX_64_RE = /^[a-f0-9]{64}$/;
const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d] as const; // %PDF-
const RIFF_MAGIC = [0x52, 0x49, 0x46, 0x46] as const; // RIFF
const WEBP_MAGIC = [0x57, 0x45, 0x42, 0x50] as const; // WEBP

const DEFAULT_TTL_SECONDS = 300;
const DEFAULT_WATERMARK_TEXT = 'Viewed on ths04.id.vn';
const MIN_PAGES = 1;
const MAX_PAGES = 50;
const MAX_PAGE_BYTES = 4 * 1024 * 1024; // 4 MB
const MAX_TEXT_LENGTH = 200;

const textEncoder = new TextEncoder();

export const PRIVATE_VAULT_HEADERS = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
} as const;

export class VaultValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VaultValidationError';
  }
}

export class VaultConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VaultConfigError';
  }
}

export interface VaultDocumentMeta {
  id: string;
  title: string;
  pageCount: number;
  r2Prefix: string;
  watermarkText: string;
  createdAt: string;
}

export interface SignedVaultPage {
  page: number;
  url: string;
  exp: number;
}

interface VaultDocumentRow {
  id: string;
  title: string;
  page_count: number;
  r2_prefix: string;
  watermark_text: string;
  created_at: string;
}

export function isValidVaultDocId(docId: string): boolean {
  return typeof docId === 'string' && DOC_ID_RE.test(docId);
}

function assertValidDocId(docId: string): void {
  if (!isValidVaultDocId(docId)) {
    throw new VaultValidationError(
      'Invalid vault docId: must match /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/',
    );
  }
}

function isValidPageNum(pageNum: number): boolean {
  return typeof pageNum === 'number' && Number.isSafeInteger(pageNum) && pageNum >= 1;
}

function hasSecret(secret: string | undefined): secret is string {
  return typeof secret === 'string' && secret.trim().length > 0;
}

function matchesBytes(buffer: Uint8Array, offset: number, expected: readonly number[]): boolean {
  if (buffer.byteLength < offset + expected.length) {
    return false;
  }
  for (let i = 0; i < expected.length; i++) {
    if (buffer[offset + i] !== expected[i]) {
      return false;
    }
  }
  return true;
}

function isPdfMagic(bytes: Uint8Array): boolean {
  return matchesBytes(bytes, 0, PDF_MAGIC);
}

function isWebpMagic(bytes: Uint8Array): boolean {
  return bytes.byteLength >= 12 && matchesBytes(bytes, 0, RIFF_MAGIC) && matchesBytes(bytes, 8, WEBP_MAGIC);
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    out += bytes[i]!.toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array | null {
  if (typeof hex !== 'string' || !HEX_64_RE.test(hex)) {
    return null;
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.byteLength; i++) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength !== b.byteLength) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.byteLength; i++) {
    diff |= a[i]! ^ b[i]!;
  }
  return diff === 0;
}

async function computeHmacBytes(secret: string, message: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, textEncoder.encode(message));
  return new Uint8Array(sig);
}

function canonicalSigningInput(docId: string, pageNum: number, exp: number): string {
  return `vault:v1:${docId}:${pageNum}:${exp}`;
}

function mapRowToMeta(row: VaultDocumentRow): VaultDocumentMeta {
  return {
    id: row.id,
    title: row.title,
    pageCount: Number(row.page_count),
    r2Prefix: row.r2_prefix,
    watermarkText: row.watermark_text,
    createdAt: row.created_at,
  };
}

function buildVaultPrefix(docId: string): string {
  return `vault/${docId}/`;
}

function buildVaultPageKey(docId: string, pageNum: number): string {
  return `${buildVaultPrefix(docId)}page-${pageNum}.webp`;
}

async function deleteR2KeysByPrefix(
  bucket: R2Bucket,
  prefix: string,
  keepKeys?: ReadonlySet<string>,
): Promise<void> {
  let cursor: string | undefined;
  do {
    const listed = await bucket.list(cursor ? { prefix, cursor } : { prefix });
    const keysToDelete = listed.objects
      .map((obj) => obj.key)
      .filter((key) => !keepKeys || !keepKeys.has(key));
    if (keysToDelete.length > 0) {
      await bucket.delete(keysToDelete);
    }
    cursor = listed.truncated ? listed.cursor : undefined;
  } while (cursor);
}

export async function signVaultPageToken(
  secret: string,
  docId: string,
  pageNum: number,
  ttlSeconds: number = DEFAULT_TTL_SECONDS,
  nowSec: number = Math.floor(Date.now() / 1000),
): Promise<{ sig: string; exp: number }> {
  if (!hasSecret(secret)) {
    throw new VaultConfigError('VAULT_HMAC_SECRET is not configured');
  }
  assertValidDocId(docId);
  if (!isValidPageNum(pageNum)) {
    throw new VaultValidationError('Invalid vault pageNum: must be a positive safe integer');
  }
  if (!Number.isSafeInteger(ttlSeconds) || ttlSeconds <= 0) {
    throw new VaultValidationError('Invalid ttlSeconds: must be a positive safe integer');
  }
  if (!Number.isSafeInteger(nowSec)) {
    throw new VaultValidationError('Invalid nowSec: must be a safe integer');
  }

  const exp = nowSec + ttlSeconds;
  const sigBytes = await computeHmacBytes(secret, canonicalSigningInput(docId, pageNum, exp));
  return { sig: bytesToHex(sigBytes), exp };
}

export async function verifyVaultPageToken(
  secret: string,
  docId: string,
  pageNum: number,
  sig: string,
  exp: number,
  nowSec: number = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  if (!hasSecret(secret)) {
    return false;
  }
  if (!isValidVaultDocId(docId) || !isValidPageNum(pageNum)) {
    return false;
  }
  if (typeof exp !== 'number' || !Number.isSafeInteger(exp) || !Number.isSafeInteger(nowSec)) {
    return false;
  }
  if (exp <= nowSec) {
    return false;
  }

  const providedBytes = hexToBytes(sig);
  if (!providedBytes) {
    return false;
  }

  const expectedBytes = await computeHmacBytes(secret, canonicalSigningInput(docId, pageNum, exp));
  return constantTimeEqual(expectedBytes, providedBytes);
}

export async function saveBakedVaultPages(
  env: Env,
  docId: string,
  title: string,
  watermarkText: string,
  pages: Uint8Array[],
): Promise<VaultDocumentMeta> {
  assertValidDocId(docId);

  const cleanTitle = typeof title === 'string' ? title.trim() : '';
  if (!cleanTitle || cleanTitle.length > MAX_TEXT_LENGTH) {
    throw new VaultValidationError(
      `Invalid vault title: must be 1..${MAX_TEXT_LENGTH} non-whitespace characters`,
    );
  }

  const rawWatermark = typeof watermarkText === 'string' ? watermarkText.trim() : '';
  if (rawWatermark.length > MAX_TEXT_LENGTH) {
    throw new VaultValidationError(
      `Invalid watermarkText: must be at most ${MAX_TEXT_LENGTH} characters`,
    );
  }
  const cleanWatermark = rawWatermark || DEFAULT_WATERMARK_TEXT;

  if (!Array.isArray(pages) || pages.length < MIN_PAGES || pages.length > MAX_PAGES) {
    throw new VaultValidationError(
      `Invalid page count: must provide between ${MIN_PAGES} and ${MAX_PAGES} WebP pages`,
    );
  }

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    if (!(page instanceof Uint8Array)) {
      throw new VaultValidationError(`Page ${i + 1} must be a Uint8Array`);
    }
    if (page.byteLength < 1 || page.byteLength > MAX_PAGE_BYTES) {
      throw new VaultValidationError(
        `Page ${i + 1} size must be between 1 byte and ${MAX_PAGE_BYTES} bytes`,
      );
    }
    if (isPdfMagic(page)) {
      throw new VaultValidationError(
        `Page ${i + 1} is a PDF (%PDF-); raw PDFs are strictly forbidden in the Vault`,
      );
    }
    if (!isWebpMagic(page)) {
      throw new VaultValidationError(
        `Page ${i + 1} must be a valid WebP image (RIFF....WEBP header required)`,
      );
    }
  }

  const r2Prefix = buildVaultPrefix(docId);
  const writtenKeys = new Set<string>();
  const createdAt = new Date().toISOString();

  await Promise.all(
    pages.map((bytes, index) => {
      const key = buildVaultPageKey(docId, index + 1);
      writtenKeys.add(key);
      return env.MEDIA.put(key, bytes, {
        httpMetadata: { contentType: 'image/webp' },
      });
    }),
  );

  await env.DB.prepare(
    `INSERT INTO vault_documents (id, title, page_count, r2_prefix, watermark_text, created_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title,
       page_count = excluded.page_count,
       r2_prefix = excluded.r2_prefix,
       watermark_text = excluded.watermark_text,
       created_at = excluded.created_at`,
  )
    .bind(docId, cleanTitle, pages.length, r2Prefix, cleanWatermark, createdAt)
    .run();

  await deleteR2KeysByPrefix(env.MEDIA, r2Prefix, writtenKeys);

  return {
    id: docId,
    title: cleanTitle,
    pageCount: pages.length,
    r2Prefix,
    watermarkText: cleanWatermark,
    createdAt,
  };
}

export async function getVaultDocumentMeta(
  db: D1Database,
  docId: string,
): Promise<VaultDocumentMeta | null> {
  if (!isValidVaultDocId(docId)) {
    return null;
  }

  const row = await db
    .prepare(
      `SELECT id, title, page_count, r2_prefix, watermark_text, created_at
       FROM vault_documents
       WHERE id = ?1`,
    )
    .bind(docId)
    .first<VaultDocumentRow>();

  return row ? mapRowToMeta(row) : null;
}

export async function listVaultDocuments(db: D1Database): Promise<VaultDocumentMeta[]> {
  const result = await db
    .prepare(
      `SELECT id, title, page_count, r2_prefix, watermark_text, created_at
       FROM vault_documents
       ORDER BY created_at DESC, id ASC`,
    )
    .all<VaultDocumentRow>();

  return (result.results ?? []).map(mapRowToMeta);
}

export async function streamVaultPage(
  env: Env,
  docId: string,
  pageNum: number,
  sig: string,
  exp: number,
  nowSec: number = Math.floor(Date.now() / 1000),
): Promise<Response> {
  if (!hasSecret(env.VAULT_HMAC_SECRET)) {
    return new Response('Vault unavailable', {
      status: 503,
      headers: PRIVATE_VAULT_HEADERS,
    });
  }

  const valid = await verifyVaultPageToken(env.VAULT_HMAC_SECRET, docId, pageNum, sig, exp, nowSec);
  if (!valid) {
    return new Response('Forbidden', {
      status: 403,
      headers: PRIVATE_VAULT_HEADERS,
    });
  }

  const object = await env.MEDIA.get(buildVaultPageKey(docId, pageNum));
  if (!object) {
    return new Response('Not Found', {
      status: 404,
      headers: PRIVATE_VAULT_HEADERS,
    });
  }

  return new Response(object.body, {
    status: 200,
    headers: {
      'Content-Type': 'image/webp',
      'Content-Disposition': 'inline',
      ...PRIVATE_VAULT_HEADERS,
    },
  });
}

export async function deleteVaultDocument(env: Env, docId: string): Promise<boolean> {
  assertValidDocId(docId);

  await deleteR2KeysByPrefix(env.MEDIA, buildVaultPrefix(docId));
  const result = await env.DB.prepare('DELETE FROM vault_documents WHERE id = ?1')
    .bind(docId)
    .run();

  return Number(result.meta?.changes ?? 0) > 0;
}
