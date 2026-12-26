import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { createApp } from '../index';
import type { Env } from '../types';
import {
  VaultConfigError,
  VaultValidationError,
  deleteVaultDocument,
  getVaultDocumentMeta,
  listVaultDocuments,
  saveBakedVaultPages,
  signVaultPageToken,
  streamVaultPage,
  verifyVaultPageToken,
  type VaultDocumentMeta,
} from '../services/vaultService';

const TEST_SECRET = 'vault-test-hmac-secret-material-do-not-use-in-prod';
const FIXED_NOW_SEC = 1_767_000_000;

function makeWebp(tag = 1): Uint8Array {
  // Minimal valid RIFF....WEBP header followed by deterministic payload bytes
  return new Uint8Array([
    0x52, 0x49, 0x46, 0x46, // RIFF
    0x10, 0x00, 0x00, 0x00, // size placeholder
    0x57, 0x45, 0x42, 0x50, // WEBP
    0x56, 0x50, 0x38, 0x20, // VP8 
    tag & 0xff,
  ]);
}

function makePdf(): Uint8Array {
  return new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF');
}

function makeTestEnv(overrides: Partial<Env> = {}): Env {
  return {
    DB: env.DB,
    MEDIA: env.MEDIA,
    CACHE: env.CACHE,
    ASSETS: {
      fetch: async () => new Response('Not Found', { status: 404 }),
    } as unknown as Fetcher,
    ENVIRONMENT: 'production',
    SITE_URL: 'https://ths04.id.vn',
    VAULT_HMAC_SECRET: TEST_SECRET,
    ...overrides,
  };
}

async function computeExpectedHmacHex(
  secret: string,
  docId: string,
  pageNum: number,
  exp: number,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const msg = new TextEncoder().encode(`vault:v1:${docId}:${pageNum}:${exp}`);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg));
  return Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function clearVaultR2(): Promise<void> {
  const listed = await env.MEDIA.list({ prefix: 'vault/' });
  if (listed.objects.length > 0) {
    await env.MEDIA.delete(listed.objects.map((o) => o.key));
  }
}

function expectPrivateNoIndexHeaders(res: Response): void {
  expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
  expect(res.headers.get('Cache-Control')).toBe('private, no-store');
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
});

beforeEach(async () => {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM vault_documents'),
    env.DB.prepare('DELETE FROM analytics_events'),
  ]);
  await clearVaultR2();
});

describe('Vault HMAC-SHA256 signing and verification', () => {
  it('signs with canonical vault:v1:{docId}:{pageNum}:{exp} lowercase hex and defaults TTL to 300s', async () => {
    const token = await signVaultPageToken(TEST_SECRET, 'resume-2026', 1, undefined, FIXED_NOW_SEC);
    expect(token.exp).toBe(FIXED_NOW_SEC + 300);
    expect(token.sig).toMatch(/^[a-f0-9]{64}$/);

    const expectedHex = await computeExpectedHmacHex(TEST_SECRET, 'resume-2026', 1, token.exp);
    expect(token.sig).toBe(expectedHex);

    const valid = await verifyVaultPageToken(
      TEST_SECRET,
      'resume-2026',
      1,
      token.sig,
      token.exp,
      FIXED_NOW_SEC,
    );
    expect(valid).toBe(true);

    // Still valid 1s before expiry
    expect(
      await verifyVaultPageToken(
        TEST_SECRET,
        'resume-2026',
        1,
        token.sig,
        token.exp,
        token.exp - 1,
      ),
    ).toBe(true);
  });

  it('fails closed on empty secret, expiry boundary, tampered sig, uppercase hex, and cross-doc/page replay', async () => {
    const token = await signVaultPageToken(TEST_SECRET, 'docA', 1, 300, FIXED_NOW_SEC);

    // Empty / whitespace secret
    expect(await verifyVaultPageToken('', 'docA', 1, token.sig, token.exp, FIXED_NOW_SEC)).toBe(
      false,
    );
    expect(await verifyVaultPageToken('   ', 'docA', 1, token.sig, token.exp, FIXED_NOW_SEC)).toBe(
      false,
    );

    // Expired: exp === nowSec and exp < nowSec
    expect(
      await verifyVaultPageToken(TEST_SECRET, 'docA', 1, token.sig, token.exp, token.exp),
    ).toBe(false);
    expect(
      await verifyVaultPageToken(TEST_SECRET, 'docA', 1, token.sig, token.exp, token.exp + 10),
    ).toBe(false);

    // Tampered single character / wrong length / uppercase
    const flipped = `${token.sig[0] === 'a' ? 'b' : 'a'}${token.sig.slice(1)}`;
    expect(
      await verifyVaultPageToken(TEST_SECRET, 'docA', 1, flipped, token.exp, FIXED_NOW_SEC),
    ).toBe(false);
    expect(
      await verifyVaultPageToken(
        TEST_SECRET,
        'docA',
        1,
        token.sig.slice(0, 62),
        token.exp,
        FIXED_NOW_SEC,
      ),
    ).toBe(false);
    expect(
      await verifyVaultPageToken(
        TEST_SECRET,
        'docA',
        1,
        token.sig.toUpperCase(),
        token.exp,
        FIXED_NOW_SEC,
      ),
    ).toBe(false);

    // Cross-page and cross-doc replay
    expect(
      await verifyVaultPageToken(TEST_SECRET, 'docA', 2, token.sig, token.exp, FIXED_NOW_SEC),
    ).toBe(false);
    expect(
      await verifyVaultPageToken(TEST_SECRET, 'docB', 1, token.sig, token.exp, FIXED_NOW_SEC),
    ).toBe(false);

    // Invalid docId / pageNum
    expect(
      await verifyVaultPageToken(TEST_SECRET, 'doc:1', 1, token.sig, token.exp, FIXED_NOW_SEC),
    ).toBe(false);
    expect(
      await verifyVaultPageToken(TEST_SECRET, '../docA', 1, token.sig, token.exp, FIXED_NOW_SEC),
    ).toBe(false);
    expect(
      await verifyVaultPageToken(TEST_SECRET, 'docA', 0, token.sig, token.exp, FIXED_NOW_SEC),
    ).toBe(false);
    expect(
      await verifyVaultPageToken(TEST_SECRET, 'docA', 1.5, token.sig, token.exp, FIXED_NOW_SEC),
    ).toBe(false);
  });

  it('throws typed errors on invalid signing arguments', async () => {
    await expect(signVaultPageToken('', 'docA', 1)).rejects.toBeInstanceOf(VaultConfigError);
    await expect(signVaultPageToken('   ', 'docA', 1)).rejects.toBeInstanceOf(VaultConfigError);
    await expect(signVaultPageToken(TEST_SECRET, 'bad:id', 1)).rejects.toBeInstanceOf(
      VaultValidationError,
    );
    await expect(signVaultPageToken(TEST_SECRET, '../evil', 1)).rejects.toBeInstanceOf(
      VaultValidationError,
    );
    await expect(signVaultPageToken(TEST_SECRET, '-leading', 1)).rejects.toBeInstanceOf(
      VaultValidationError,
    );
    await expect(signVaultPageToken(TEST_SECRET, 'a'.repeat(101), 1)).rejects.toBeInstanceOf(
      VaultValidationError,
    );
    await expect(signVaultPageToken(TEST_SECRET, 'docA', 0)).rejects.toBeInstanceOf(
      VaultValidationError,
    );
    await expect(signVaultPageToken(TEST_SECRET, 'docA', 1, 0)).rejects.toBeInstanceOf(
      VaultValidationError,
    );
  });
});

describe('saveBakedVaultPages, metadata CRUD, and deleteVaultDocument', () => {
  it('rejects raw %PDF- payloads and non-WebP payloads without persisting partial pages', async () => {
    const testEnv = makeTestEnv();

    // Raw PDF
    await expect(
      saveBakedVaultPages(testEnv, 'cv-pdf', 'CV', 'Watermark', [makePdf()]),
    ).rejects.toBeInstanceOf(VaultValidationError);

    // Mixed valid page 1 + raw PDF page 2 -> nothing persisted
    await expect(
      saveBakedVaultPages(testEnv, 'cv-mixed', 'CV', 'Watermark', [makeWebp(1), makePdf()]),
    ).rejects.toBeInstanceOf(VaultValidationError);

    // PNG magic bytes
    await expect(
      saveBakedVaultPages(testEnv, 'cv-png', 'CV', 'Watermark', [
        new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 1]),
      ]),
    ).rejects.toBeInstanceOf(VaultValidationError);

    // RIFF without WEBP (e.g., WAVE)
    await expect(
      saveBakedVaultPages(testEnv, 'cv-wav', 'CV', 'Watermark', [
        new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45]),
      ]),
    ).rejects.toBeInstanceOf(VaultValidationError);

    // Short buffer / empty page / oversized page (> 4MB)
    await expect(
      saveBakedVaultPages(testEnv, 'cv-empty-byte', 'CV', 'Watermark', [new Uint8Array(0)]),
    ).rejects.toBeInstanceOf(VaultValidationError);

    const oversized = new Uint8Array(4 * 1024 * 1024 + 1);
    oversized.set(makeWebp(1), 0);
    await expect(
      saveBakedVaultPages(testEnv, 'cv-huge', 'CV', 'Watermark', [oversized]),
    ).rejects.toBeInstanceOf(VaultValidationError);

    // Page count bounds (0 and 51)
    await expect(
      saveBakedVaultPages(testEnv, 'cv-zero', 'CV', 'Watermark', []),
    ).rejects.toBeInstanceOf(VaultValidationError);
    await expect(
      saveBakedVaultPages(
        testEnv,
        'cv-51',
        'CV',
        'Watermark',
        Array.from({ length: 51 }, (_, i) => makeWebp(i + 1)),
      ),
    ).rejects.toBeInstanceOf(VaultValidationError);

    // Invalid docId and empty title
    await expect(
      saveBakedVaultPages(testEnv, 'bad:id', 'CV', 'Watermark', [makeWebp(1)]),
    ).rejects.toBeInstanceOf(VaultValidationError);
    await expect(
      saveBakedVaultPages(testEnv, 'bad/id', 'CV', 'Watermark', [makeWebp(1)]),
    ).rejects.toBeInstanceOf(VaultValidationError);
    await expect(
      saveBakedVaultPages(testEnv, 'valid-id', '   ', 'Watermark', [makeWebp(1)]),
    ).rejects.toBeInstanceOf(VaultValidationError);

    const docs = await listVaultDocuments(env.DB);
    expect(docs).toEqual([]);
    const objects = await env.MEDIA.list({ prefix: 'vault/' });
    expect(objects.objects).toEqual([]);
  });

  it('stores validated WebP pages privately under vault/{docId}/, cleans stale pages on overwrite, and blocks /media/vault/*', async () => {
    const testEnv = makeTestEnv();

    const saved = await saveBakedVaultPages(
      testEnv,
      'resume_2026',
      'Resume 2026',
      'Viewed on ths04.id.vn',
      [makeWebp(1), makeWebp(2), makeWebp(3)],
    );
    expect(saved.id).toBe('resume_2026');
    expect(saved.title).toBe('Resume 2026');
    expect(saved.pageCount).toBe(3);
    expect(saved.r2Prefix).toBe('vault/resume_2026/');
    expect(saved.watermarkText).toBe('Viewed on ths04.id.vn');
    expect(saved.createdAt).toBeTruthy();

    expect(await getVaultDocumentMeta(env.DB, 'resume_2026')).toEqual(saved);
    expect(await getVaultDocumentMeta(env.DB, 'missing-doc')).toBeNull();
    expect(await getVaultDocumentMeta(env.DB, 'bad:id')).toBeNull();

    // Must not be accessible through /media/*
    const app = createApp({ nowSec: () => FIXED_NOW_SEC });
    const mediaRes = await app.fetch(
      new Request('https://ths04.id.vn/media/vault/resume_2026/page-1.webp'),
      testEnv,
    );
    expect(mediaRes.status).toBe(403);

    // Overwrite with fewer pages -> stale page-2 and page-3 removed from R2
    const overwritten = await saveBakedVaultPages(
      testEnv,
      'resume_2026',
      'Resume 2026 v2',
      'Custom WM',
      [makeWebp(9)],
    );
    expect(overwritten.pageCount).toBe(1);
    expect(overwritten.title).toBe('Resume 2026 v2');

    expect(await env.MEDIA.get('vault/resume_2026/page-1.webp')).not.toBeNull();
    expect(await env.MEDIA.get('vault/resume_2026/page-2.webp')).toBeNull();
    expect(await env.MEDIA.get('vault/resume_2026/page-3.webp')).toBeNull();

    const listed = await listVaultDocuments(env.DB);
    expect(listed).toEqual([overwritten]);

    // Delete removes R2 objects and D1 row
    expect(await deleteVaultDocument(testEnv, 'resume_2026')).toBe(true);
    expect(await deleteVaultDocument(testEnv, 'resume_2026')).toBe(false);
    expect(await env.MEDIA.get('vault/resume_2026/page-1.webp')).toBeNull();
    expect(await getVaultDocumentMeta(env.DB, 'resume_2026')).toBeNull();
    await expect(deleteVaultDocument(testEnv, 'bad:id')).rejects.toBeInstanceOf(
      VaultValidationError,
    );
  });
});

describe('streamVaultPage and public /api/vault/* routes', () => {
  it('issues 300s signed URLs from GET /api/vault/:docId/meta and logs async vault_view analytics', async () => {
    const testEnv = makeTestEnv();
    await saveBakedVaultPages(testEnv, 'docA', 'Portfolio PDF', 'Viewed on ths04.id.vn', [
      makeWebp(11),
      makeWebp(22),
    ]);

    const app = createApp({ nowSec: () => FIXED_NOW_SEC });
    const pending: Promise<unknown>[] = [];
    const ctx = {
      waitUntil: (p: Promise<unknown>) => {
        pending.push(p);
      },
      passThroughOnException: () => {},
      props: {},
    } as unknown as ExecutionContext;

    const beforeSec = Math.floor(Date.now() / 1000);
    const metaRes = await app.fetch(
      new Request('https://ths04.id.vn/api/vault/docA/meta?surface=work', {
        headers: {
          Referer: 'https://linkedin.com/in/example',
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
        },
      }),
      testEnv,
      ctx,
    );
    const afterSec = Math.floor(Date.now() / 1000);

    expect(metaRes.status).toBe(200);
    expectPrivateNoIndexHeaders(metaRes);

    const meta = (await metaRes.json()) as Omit<VaultDocumentMeta, 'r2Prefix'> & {
      pages: Array<{ page: number; url: string; exp: number }>;
    };
    expect(meta.id).toBe('docA');
    expect(meta.title).toBe('Portfolio PDF');
    expect(meta.pageCount).toBe(2);
    expect(meta.watermarkText).toBe('Viewed on ths04.id.vn');
    expect(meta.pages).toHaveLength(2);
    expect(meta.pages[0]!.page).toBe(1);
    expect(meta.pages[0]!.exp).toBeGreaterThanOrEqual(beforeSec + 300);
    expect(meta.pages[0]!.exp).toBeLessThanOrEqual(afterSec + 300);
    expect(meta.pages[0]!.url).toMatch(/^\/api\/vault\/docA\/page\/1\?sig=[a-f0-9]{64}&exp=\d+$/);
    expect(meta.pages[1]!.page).toBe(2);

    // End-to-end: issued URL actually streams page 1 inline
    const streamRes = await app.fetch(
      new Request(`https://ths04.id.vn${meta.pages[0]!.url}`),
      testEnv,
      ctx,
    );
    expect(streamRes.status).toBe(200);
    expect(streamRes.headers.get('Content-Type')).toBe('image/webp');
    expect(streamRes.headers.get('Content-Disposition')).toBe('inline');
    expectPrivateNoIndexHeaders(streamRes);
    expect(new Uint8Array(await streamRes.arrayBuffer())).toEqual(makeWebp(11));

    await Promise.all(pending);

    const event = await env.DB.prepare(
      `SELECT event_type, surface, target_id, referrer_host, device_type
       FROM analytics_events
       WHERE event_type = 'vault_view'`,
    ).first();
    expect(event).toEqual({
      event_type: 'vault_view',
      surface: 'work',
      target_id: 'docA',
      referrer_host: 'linkedin.com',
      device_type: 'desktop',
    });

    // Default surface is overworld
    const defaultSurfaceRes = await app.fetch(
      new Request('https://ths04.id.vn/api/vault/docA/meta'),
      testEnv,
      ctx,
    );
    expect(defaultSurfaceRes.status).toBe(200);
    await Promise.all(pending);

    const overworldEvent = await env.DB.prepare(
      `SELECT surface FROM analytics_events WHERE event_type = 'vault_view' AND surface = 'overworld'`,
    ).first();
    expect(overworldEvent).toEqual({ surface: 'overworld' });

    // Error status codes still carry noindex + private, no-store
    const badIdRes = await app.fetch(
      new Request('https://ths04.id.vn/api/vault/bad:id/meta'),
      testEnv,
      ctx,
    );
    expect(badIdRes.status).toBe(400);
    expectPrivateNoIndexHeaders(badIdRes);

    const missingRes = await app.fetch(
      new Request('https://ths04.id.vn/api/vault/does-not-exist/meta'),
      testEnv,
      ctx,
    );
    expect(missingRes.status).toBe(404);
    expectPrivateNoIndexHeaders(missingRes);

    const noSecretRes = await app.fetch(
      new Request('https://ths04.id.vn/api/vault/docA/meta'),
      makeTestEnv({ VAULT_HMAC_SECRET: '' }),
      ctx,
    );
    expect(noSecretRes.status).toBe(503);
    expectPrivateNoIndexHeaders(noSecretRes);
  });

  it('streams valid WebP inline and returns 403 with zero R2 reads on missing, tampered, expired, or replayed tokens', async () => {
    const page1Bytes = makeWebp(42);
    const getSpy = vi.spyOn(env.MEDIA, 'get');
    const testEnv = makeTestEnv();

    await saveBakedVaultPages(testEnv, 'docA', 'Doc A', 'WM', [page1Bytes, makeWebp(43)]);
    await saveBakedVaultPages(testEnv, 'docB', 'Doc B', 'WM', [makeWebp(99)]);

    const nowSec = Math.floor(Date.now() / 1000);
    const app = createApp();
    const validDocAPage1 = await signVaultPageToken(TEST_SECRET, 'docA', 1, 300, nowSec);
    const validDocAPage3Missing = await signVaultPageToken(TEST_SECRET, 'docA', 3, 300, nowSec);

    // Valid request -> 200 image/webp inline
    const okRes = await app.fetch(
      new Request(
        `https://ths04.id.vn/api/vault/docA/page/1?sig=${validDocAPage1.sig}&exp=${validDocAPage1.exp}`,
      ),
      testEnv,
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('Content-Type')).toBe('image/webp');
    expect(okRes.headers.get('Content-Disposition')).toBe('inline');
    expectPrivateNoIndexHeaders(okRes);
    expect(new Uint8Array(await okRes.arrayBuffer())).toEqual(page1Bytes);

    getSpy.mockClear();

    // Missing token -> 403, zero R2 reads
    const missingTokenRes = await app.fetch(
      new Request('https://ths04.id.vn/api/vault/docA/page/1'),
      testEnv,
    );
    expect(missingTokenRes.status).toBe(403);
    expectPrivateNoIndexHeaders(missingTokenRes);
    expect(await missingTokenRes.text()).not.toContain('RIFF');

    // Tampered sig -> 403
    const tamperedSig = `${validDocAPage1.sig[0] === '0' ? '1' : '0'}${validDocAPage1.sig.slice(1)}`;
    const tamperedRes = await app.fetch(
      new Request(
        `https://ths04.id.vn/api/vault/docA/page/1?sig=${tamperedSig}&exp=${validDocAPage1.exp}`,
      ),
      testEnv,
    );
    expect(tamperedRes.status).toBe(403);
    expectPrivateNoIndexHeaders(tamperedRes);

    // Malformed exp -> 403
    const badExpRes = await app.fetch(
      new Request(
        `https://ths04.id.vn/api/vault/docA/page/1?sig=${validDocAPage1.sig}&exp=notanumber`,
      ),
      testEnv,
    );
    expect(badExpRes.status).toBe(403);
    expectPrivateNoIndexHeaders(badExpRes);

    // Expired token -> 403
    const expiredToken = await signVaultPageToken(TEST_SECRET, 'docA', 1, 60, nowSec - 120);
    const expiredRes = await app.fetch(
      new Request(
        `https://ths04.id.vn/api/vault/docA/page/1?sig=${expiredToken.sig}&exp=${expiredToken.exp}`,
      ),
      testEnv,
    );
    expect(expiredRes.status).toBe(403);
    expectPrivateNoIndexHeaders(expiredRes);

    // Replayed docA/page1 token on docA/page2 -> 403
    const replayPageRes = await app.fetch(
      new Request(
        `https://ths04.id.vn/api/vault/docA/page/2?sig=${validDocAPage1.sig}&exp=${validDocAPage1.exp}`,
      ),
      testEnv,
    );
    expect(replayPageRes.status).toBe(403);
    expectPrivateNoIndexHeaders(replayPageRes);

    // Replayed docA/page1 token on docB/page1 -> 403
    const replayDocRes = await app.fetch(
      new Request(
        `https://ths04.id.vn/api/vault/docB/page/1?sig=${validDocAPage1.sig}&exp=${validDocAPage1.exp}`,
      ),
      testEnv,
    );
    expect(replayDocRes.status).toBe(403);
    expectPrivateNoIndexHeaders(replayDocRes);

    // Direct streamVaultPage check with expired nowSec -> 403, zero R2 reads
    const directExpiredRes = await streamVaultPage(
      testEnv,
      'docA',
      1,
      validDocAPage1.sig,
      validDocAPage1.exp,
      validDocAPage1.exp + 1,
    );
    expect(directExpiredRes.status).toBe(403);
    expectPrivateNoIndexHeaders(directExpiredRes);

    // Zero R2 reads for all failed auth checks above
    expect(getSpy).not.toHaveBeenCalled();

    // Invalid docId / pageNum -> 400 with vault headers
    const badDocIdRes = await app.fetch(
      new Request(
        `https://ths04.id.vn/api/vault/doc:bad/page/1?sig=${validDocAPage1.sig}&exp=${validDocAPage1.exp}`,
      ),
      testEnv,
    );
    expect(badDocIdRes.status).toBe(400);
    expectPrivateNoIndexHeaders(badDocIdRes);

    const badPageNumRes = await app.fetch(
      new Request(
        `https://ths04.id.vn/api/vault/docA/page/01?sig=${validDocAPage1.sig}&exp=${validDocAPage1.exp}`,
      ),
      testEnv,
    );
    expect(badPageNumRes.status).toBe(400);
    expectPrivateNoIndexHeaders(badPageNumRes);

    // Valid token for nonexistent R2 object -> 404 with vault headers
    const missingObjRes = await app.fetch(
      new Request(
        `https://ths04.id.vn/api/vault/docA/page/3?sig=${validDocAPage3Missing.sig}&exp=${validDocAPage3Missing.exp}`,
      ),
      testEnv,
    );
    expect(missingObjRes.status).toBe(404);
    expectPrivateNoIndexHeaders(missingObjRes);

    // Missing secret -> 503 with vault headers
    const missingSecretRes = await app.fetch(
      new Request(
        `https://ths04.id.vn/api/vault/docA/page/1?sig=${validDocAPage1.sig}&exp=${validDocAPage1.exp}`,
      ),
      makeTestEnv({ VAULT_HMAC_SECRET: '' }),
    );
    expect(missingSecretRes.status).toBe(503);
    expectPrivateNoIndexHeaders(missingSecretRes);

    getSpy.mockRestore();
  });
});
