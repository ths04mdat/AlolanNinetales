import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { createApp } from '../index';
import type { Env } from '../types';
import { getConfig } from '../services/configRepo';
import { recordEvent } from '../services/analyticsRepo';

const TEAM_DOMAIN = 'ths04.cloudflareaccess.com';
const EXPECTED_AUD = 'test-studio-aud-123456';
const EXPECTED_ISS = `https://${TEAM_DOMAIN}`;
const FIXED_NOW_SEC = 1_767_000_000;

// Valid minimal magic-byte payloads for tests
const VALID_PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const VALID_PNG_BYTES_2 = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x53,
]);
const VALID_WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, // RIFF
  0x24, 0x00, 0x00, 0x00,
  0x57, 0x45, 0x42, 0x50, // WEBP
  0x56, 0x50, 0x38, 0x20,
]);
const VALID_JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const VALID_GIF_BYTES = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00]);
const VALID_PDF_BYTES = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n');
const VALID_ZIP_BYTES = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00]);

interface TestKeyMaterial {
  privateKey: CryptoKey;
  jwksResponseBody: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function stringToBase64Url(input: string): string {
  return bytesToBase64Url(new TextEncoder().encode(input));
}

async function generateRs256KeyMaterial(kid = 'test-key-1'): Promise<TestKeyMaterial> {
  const pair = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  );

  const publicJwk = (await crypto.subtle.exportKey('jwk', pair.publicKey)) as JsonWebKey & {
    kid?: string;
    alg?: string;
    use?: string;
  };
  publicJwk.kid = kid;
  publicJwk.alg = 'RS256';
  publicJwk.use = 'sig';

  return {
    privateKey: pair.privateKey,
    jwksResponseBody: JSON.stringify({ keys: [publicJwk] }),
  };
}

async function signJwt(
  privateKey: CryptoKey,
  payload: Record<string, unknown>,
  header: Record<string, unknown> = { alg: 'RS256', typ: 'JWT', kid: 'test-key-1' },
): Promise<string> {
  const headerPart = stringToBase64Url(JSON.stringify(header));
  const payloadPart = stringToBase64Url(JSON.stringify(payload));
  const signingInput = new TextEncoder().encode(`${headerPart}.${payloadPart}`);
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', privateKey, signingInput);
  return `${headerPart}.${payloadPart}.${bytesToBase64Url(new Uint8Array(signature))}`;
}

function createAssetsFetcher(): Fetcher {
  return {
    fetch: async (input: RequestInfo | URL) => {
      const url = new URL(
        typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url,
      );
      if (url.pathname === '/index.html') {
        return new Response('<!doctype html><html><head><!--__EDGE_META__--></head><body><!--__EDGE_BOOTSTRAP__--></body></html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        });
      }
      return new Response('Not Found', { status: 404 });
    },
  } as unknown as Fetcher;
}

function makeTestEnv(overrides: Partial<Env> = {}): Env {
  return {
    DB: env.DB,
    MEDIA: env.MEDIA,
    CACHE: env.CACHE,
    ASSETS: createAssetsFetcher(),
    ENVIRONMENT: 'production',
    SITE_URL: 'https://ths04.id.vn',
    CF_ACCESS_TEAM_DOMAIN: TEAM_DOMAIN,
    CF_ACCESS_AUD: EXPECTED_AUD,
    VAULT_HMAC_SECRET: 'test-vault-secret',
    ...overrides,
  };
}

let keyMaterial: TestKeyMaterial;
let certsFetcher: typeof fetch;
let validAdminJwt: string;

const stubExternalFetcher: typeof fetch = async (input) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  if (url === 'https://api.github.com/users/ths04mdat') {
    return new Response(
      JSON.stringify({
        login: 'ths04mdat',
        avatar_url: 'https://avatars.githubusercontent.com/u/12345?v=4',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }
  if (url === 'https://avatars.githubusercontent.com/u/12345?v=4') {
    return new Response(VALID_PNG_BYTES, {
      status: 200,
      headers: { 'Content-Type': 'image/png' },
    });
  }
  if (url.startsWith('https://unavatar.io/')) {
    return new Response(VALID_WEBP_BYTES, {
      status: 200,
      headers: { 'Content-Type': 'image/webp' },
    });
  }
  if (url.startsWith('https://www.reddit.com/user/')) {
    return new Response(
      JSON.stringify({ data: { icon_img: 'https://styles.redditmedia.com/avatar.png' } }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }
  if (url === 'https://styles.redditmedia.com/avatar.png') {
    return new Response(VALID_PNG_BYTES, {
      status: 200,
      headers: { 'Content-Type': 'image/png' },
    });
  }
  return new Response('Not Found', { status: 404 });
};

async function clearR2Bucket(bucket: R2Bucket): Promise<void> {
  let cursor: string | undefined;
  do {
    const list = await bucket.list(cursor ? { cursor } : undefined);
    const keys = list.objects.map((o) => o.key);
    if (keys.length > 0) {
      await bucket.delete(keys);
    }
    cursor = list.truncated ? list.cursor : undefined;
  } while (cursor);
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
  keyMaterial = await generateRs256KeyMaterial();
  certsFetcher = async (input) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url === `${EXPECTED_ISS}/cdn-cgi/access/certs`) {
      return new Response(keyMaterial.jwksResponseBody, {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response('Not Found', { status: 404 });
  };
  validAdminJwt = await signJwt(keyMaterial.privateKey, {
    iss: EXPECTED_ISS,
    aud: [EXPECTED_AUD],
    exp: FIXED_NOW_SEC + 3600,
    nbf: FIXED_NOW_SEC - 60,
    email: 'owner@ths04.id.vn',
    sub: 'owner-sub',
  });
});

beforeEach(async () => {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM site_configs'),
    env.DB.prepare('DELETE FROM config_revisions'),
    env.DB.prepare('DELETE FROM shortlinks'),
    env.DB.prepare('DELETE FROM synced_avatars'),
    env.DB.prepare('DELETE FROM vault_documents'),
    env.DB.prepare('DELETE FROM analytics_events'),
  ]);
  await clearR2Bucket(env.MEDIA);
});

describe('Studio API auth fail-closed enforcement (Review Focus #1)', () => {
  it('returns 401 and performs zero D1/R2 mutations for unauthenticated PUT /draft, POST /publish, and POST /vault in production', async () => {
    const app = createApp({
      certsFetcher,
      externalFetcher: stubExternalFetcher,
      nowSec: () => FIXED_NOW_SEC,
    });
    const prodEnv = makeTestEnv({ ENVIRONMENT: 'production' });

    const baseline = await getConfig(env.DB, 'published');
    const modified = structuredClone(baseline.config);
    modified.profile.displayName = 'Hijacked Name';

    const putDraftRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/draft', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(modified),
      }),
      prodEnv,
    );
    expect(putDraftRes.status).toBe(401);

    const publishRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          summary: 'Unauthorized publish',
          ogOverworldPngBase64: bytesToBase64(VALID_PNG_BYTES),
        }),
      }),
      prodEnv,
    );
    expect(publishRes.status).toBe(401);

    const vaultRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/vault', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          docId: 'unauth-doc',
          title: 'Secret Doc',
          pagesBase64: [bytesToBase64(VALID_WEBP_BYTES)],
        }),
      }),
      prodEnv,
    );
    expect(vaultRes.status).toBe(401);

    const currentDraft = await getConfig(env.DB, 'draft');
    expect(currentDraft.config.profile.displayName).toBe(baseline.config.profile.displayName);
    const revCount = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM config_revisions').first<{ cnt: number }>();
    expect(revCount?.cnt ?? 0).toBe(0);
    const vaultCount = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM vault_documents').first<{ cnt: number }>();
    expect(vaultCount?.cnt ?? 0).toBe(0);
    const r2Objects = await env.MEDIA.list();
    expect(r2Objects.objects).toHaveLength(0);
  });
});

describe('Studio config lifecycle: state, draft, publish + OG PNG, discard, rollback', () => {
  it('handles full config lifecycle and rejects invalid draft/OG payloads atomically', async () => {
    const app = createApp({
      certsFetcher,
      externalFetcher: stubExternalFetcher,
      nowSec: () => FIXED_NOW_SEC,
    });
    const prodEnv = makeTestEnv({ ENVIRONMENT: 'production' });
    const authHeaders = {
      'Cf-Access-Jwt-Assertion': validAdminJwt,
      'Content-Type': 'application/json',
    };

    // Health still works
    const healthRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/health', {
        headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
      }),
      prodEnv,
    );
    expect(healthRes.status).toBe(200);

    // 1. Initial GET /api/studio/state
    const initialStateRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/state', {
        headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
      }),
      prodEnv,
    );
    expect(initialStateRes.status).toBe(200);
    const initialState = (await initialStateRes.json()) as {
      draft: { profile: { displayName: string; bio: string } };
      published: { profile: { displayName: string; bio: string } };
      draftEtag: string;
      publishedEtag: string;
      draftUpdatedAt: string;
      publishedUpdatedAt: string;
      hasUnpublishedChanges: boolean;
      revisions: Array<{ id: string; summary: string | null; publishedAt: string }>;
      shortlinks: unknown[];
      vaultDocs: unknown[];
    };
    expect(initialState.hasUnpublishedChanges).toBe(false);
    expect(initialState.draftEtag).toBe(initialState.publishedEtag);
    expect(initialState.revisions).toEqual([]);

    // 2. PUT /api/studio/draft -> invalid schema rejected with 400
    const badDraftRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/draft', {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({ profile: { displayName: '' } }),
      }),
      prodEnv,
    );
    expect(badDraftRes.status).toBe(400);

    // 3. PUT /api/studio/draft -> valid update saved
    const v1Config = structuredClone(initialState.draft);
    v1Config.profile.displayName = 'Dat V1';
    const putV1Res = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/draft', {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify(v1Config),
      }),
      prodEnv,
    );
    expect(putV1Res.status).toBe(200);
    const putV1Body = (await putV1Res.json()) as { ok: boolean; etag: string; updatedAt: string };
    expect(putV1Body.ok).toBe(true);
    expect(putV1Body.etag).toMatch(/^[a-f0-9]{16}$/);

    // Verify hasUnpublishedChanges === true
    const dirtyStateRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/state', {
        headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
      }),
      prodEnv,
    );
    const dirtyState = (await dirtyStateRes.json()) as typeof initialState;
    expect(dirtyState.hasUnpublishedChanges).toBe(true);
    expect(dirtyState.draft.profile.displayName).toBe('Dat V1');
    expect(dirtyState.published.profile.displayName).toBe(initialState.published.profile.displayName);

    // 4. POST /api/studio/publish -> invalid OG PNGs rejected BEFORE any R2/D1 writes
    const svgDataUri = `data:image/svg+xml;base64,${bytesToBase64(new TextEncoder().encode('<svg/>'))}`;
    const badOgSvgRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/publish', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          summary: 'Should fail',
          ogOverworldPngBase64: bytesToBase64(VALID_PNG_BYTES),
          ogWorkPngBase64: svgDataUri,
        }),
      }),
      prodEnv,
    );
    expect(badOgSvgRes.status).toBe(400);
    expect(await env.MEDIA.get('og/overworld.png')).toBeNull();
    expect(await env.MEDIA.get('og/work.png')).toBeNull();

    const badOgMagicRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/publish', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          ogOverworldPngBase64: bytesToBase64(VALID_WEBP_BYTES),
        }),
      }),
      prodEnv,
    );
    expect(badOgMagicRes.status).toBe(400);

    const badOgBase64Res = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/publish', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          ogOverworldPngBase64: '!!!not-base64!!!',
        }),
      }),
      prodEnv,
    );
    expect(badOgBase64Res.status).toBe(400);

    // Ensure published was NOT mutated by failed publish attempts
    const stillUnpublished = await getConfig(env.DB, 'published');
    expect(stillUnpublished.config.profile.displayName).toBe(initialState.published.profile.displayName);

    // 5. POST /api/studio/publish -> valid OG PNGs written to R2 & published atomically
    const publishV1Res = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/publish', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          summary: 'Release V1',
          ogOverworldPngBase64: `data:image/png;base64,${bytesToBase64(VALID_PNG_BYTES)}`,
          ogWorkPngBase64: bytesToBase64(VALID_PNG_BYTES_2),
        }),
      }),
      prodEnv,
    );
    expect(publishV1Res.status).toBe(200);
    const publishV1Body = (await publishV1Res.json()) as { ok: boolean; revisionId: string };
    expect(publishV1Body.ok).toBe(true);
    expect(publishV1Body.revisionId).toBeTruthy();

    // Public GET /og.png and GET /og/work.png now serve the baked PNGs from R2
    const ogOverworldRes = await app.fetch(new Request('https://ths04.id.vn/og.png'), prodEnv);
    expect(ogOverworldRes.status).toBe(200);
    expect(ogOverworldRes.headers.get('Content-Type')).toBe('image/png');
    expect(new Uint8Array(await ogOverworldRes.arrayBuffer())).toEqual(VALID_PNG_BYTES);

    const ogWorkRes = await app.fetch(new Request('https://ths04.id.vn/og/work.png'), prodEnv);
    expect(ogWorkRes.status).toBe(200);
    expect(ogWorkRes.headers.get('Content-Type')).toBe('image/png');
    expect(new Uint8Array(await ogWorkRes.arrayBuffer())).toEqual(VALID_PNG_BYTES_2);

    // 6. Edit draft, then publish V2 with empty body
    const v2Config = structuredClone(v1Config);
    v2Config.profile.displayName = 'Dat V2';
    await app.fetch(
      new Request('https://ths04.id.vn/api/studio/draft', {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify(v2Config),
      }),
      prodEnv,
    );
    const publishV2Res = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/publish', {
        method: 'POST',
        headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
      }),
      prodEnv,
    );
    expect(publishV2Res.status).toBe(200);

    // 7. Edit draft to V3, then POST /api/studio/discard resets draft to V2
    const v3Config = structuredClone(v2Config);
    v3Config.profile.displayName = 'Dat V3 Unsaved';
    await app.fetch(
      new Request('https://ths04.id.vn/api/studio/draft', {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify(v3Config),
      }),
      prodEnv,
    );
    const discardRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/discard', {
        method: 'POST',
        headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
      }),
      prodEnv,
    );
    expect(discardRes.status).toBe(200);
    const discardBody = (await discardRes.json()) as {
      ok: boolean;
      config: { profile: { displayName: string } };
    };
    expect(discardBody.ok).toBe(true);
    expect(discardBody.config.profile.displayName).toBe('Dat V2');

    // 8. POST /api/studio/rollback/:revisionId -> restores V1, unknown ID -> 404
    const rollbackOkRes = await app.fetch(
      new Request(`https://ths04.id.vn/api/studio/rollback/${publishV1Body.revisionId}`, {
        method: 'POST',
        headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
      }),
      prodEnv,
    );
    expect(rollbackOkRes.status).toBe(200);
    const rollbackOkBody = (await rollbackOkRes.json()) as {
      ok: boolean;
      config: { profile: { displayName: string } };
    };
    expect(rollbackOkBody.config.profile.displayName).toBe('Dat V1');

    const rollbackMissingRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/rollback/non-existent-rev', {
        method: 'POST',
        headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
      }),
      prodEnv,
    );
    expect(rollbackMissingRes.status).toBe(404);
  });
});

describe('Studio media upload (POST /api/studio/media)', () => {
  it('accepts valid raster thumbnails and files, serves via /media/uploads/..., and rejects SVG/oversized/unknown payloads', async () => {
    const app = createApp({
      certsFetcher,
      externalFetcher: stubExternalFetcher,
      nowSec: () => FIXED_NOW_SEC,
    });
    const prodEnv = makeTestEnv({ ENVIRONMENT: 'production' });

    // 1. Valid WebP thumbnail -> 201 and servable
    const webpForm = new FormData();
    webpForm.append('file', new File([VALID_WEBP_BYTES], 'thumb.webp', { type: 'image/webp' }));
    webpForm.append('kind', 'thumbnail');
    const webpRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/media', {
        method: 'POST',
        headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
        body: webpForm,
      }),
      prodEnv,
    );
    expect(webpRes.status).toBe(201);
    const webpBody = (await webpRes.json()) as {
      ok: boolean;
      key: string;
      url: string;
      contentType: string;
      size: number;
    };
    expect(webpBody.ok).toBe(true);
    expect(webpBody.key).toMatch(/^uploads\/[a-f0-9-]+\.webp$/);
    expect(webpBody.url).toBe(`/media/${webpBody.key}`);
    expect(webpBody.contentType).toBe('image/webp');
    expect(webpBody.size).toBe(VALID_WEBP_BYTES.byteLength);

    const serveUploaded = await app.fetch(new Request(`https://ths04.id.vn${webpBody.url}`), prodEnv);
    expect(serveUploaded.status).toBe(200);
    expect(serveUploaded.headers.get('Content-Type')).toBe('image/webp');

    // 2. Valid JPEG and GIF thumbnails
    for (const [bytes, name, type, expectedType] of [
      [VALID_JPEG_BYTES, 'a.jpg', 'image/jpeg', 'image/jpeg'],
      [VALID_GIF_BYTES, 'a.gif', 'image/gif', 'image/gif'],
    ] as const) {
      const form = new FormData();
      form.append('file', new File([bytes], name, { type }));
      const res = await app.fetch(
        new Request('https://ths04.id.vn/api/studio/media', {
          method: 'POST',
          headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
          body: form,
        }),
        prodEnv,
      );
      expect(res.status).toBe(201);
      const body = (await res.json()) as { contentType: string };
      expect(body.contentType).toBe(expectedType);
    }

    // 3. Valid PDF, ZIP, and UTF-8 plain text with kind=file
    for (const [bytes, name, type, expectedType] of [
      [VALID_PDF_BYTES, 'cv.pdf', 'application/pdf', 'application/pdf'],
      [VALID_ZIP_BYTES, 'pack.zip', 'application/zip', 'application/zip'],
      [new TextEncoder().encode('Hello UTF-8 résumé'), 'notes.txt', 'text/plain', 'text/plain'],
    ] as const) {
      const form = new FormData();
      form.append('file', new File([bytes], name, { type }));
      form.append('kind', 'file');
      const res = await app.fetch(
        new Request('https://ths04.id.vn/api/studio/media', {
          method: 'POST',
          headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
          body: form,
        }),
        prodEnv,
      );
      expect(res.status).toBe(201);
      const body = (await res.json()) as { key: string; contentType: string };
      expect(body.key.startsWith('uploads/')).toBe(true);
      expect(body.key.startsWith('vault/')).toBe(false);
      expect(body.contentType).toBe(expectedType);
    }

    // 4. SVG rejected (thumbnail and file)
    const svgBytes = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    for (const kind of ['thumbnail', 'file'] as const) {
      const svgForm = new FormData();
      svgForm.append('file', new File([svgBytes], 'icon.svg', { type: 'image/svg+xml' }));
      svgForm.append('kind', kind);
      const svgRes = await app.fetch(
        new Request('https://ths04.id.vn/api/studio/media', {
          method: 'POST',
          headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
          body: svgForm,
        }),
        prodEnv,
      );
      expect(svgRes.status).toBe(400);
    }

    // Disguised SVG as text/plain also rejected
    const disguisedSvgForm = new FormData();
    disguisedSvgForm.append('file', new File([svgBytes], 'note.txt', { type: 'text/plain' }));
    disguisedSvgForm.append('kind', 'file');
    const disguisedSvgRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/media', {
        method: 'POST',
        headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
        body: disguisedSvgForm,
      }),
      prodEnv,
    );
    expect(disguisedSvgRes.status).toBe(400);

    // 5. Oversized thumbnail (> 2 MB) rejected
    const oversizedBytes = new Uint8Array(2 * 1024 * 1024 + 1);
    oversizedBytes.set(VALID_PNG_BYTES, 0);
    const bigForm = new FormData();
    bigForm.append('file', new File([oversizedBytes], 'huge.png', { type: 'image/png' }));
    bigForm.append('kind', 'thumbnail');
    const bigRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/media', {
        method: 'POST',
        headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
        body: bigForm,
      }),
      prodEnv,
    );
    expect(bigRes.status).toBe(400);

    // 6. Empty file rejected
    const emptyForm = new FormData();
    emptyForm.append('file', new File([], 'empty.png', { type: 'image/png' }));
    const emptyRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/media', {
        method: 'POST',
        headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
        body: emptyForm,
      }),
      prodEnv,
    );
    expect(emptyRes.status).toBe(400);
  });

  it('accepts valid MP3/OGG/WAV audio uploads via kind=audio, supports HTTP Range streaming on /media/*, and rejects forged audio', async () => {
    const app = createApp({
      certsFetcher,
      externalFetcher: stubExternalFetcher,
      nowSec: () => FIXED_NOW_SEC,
    });
    const prodEnv = makeTestEnv({ ENVIRONMENT: 'production' });

    const mp3Bytes = new Uint8Array(64);
    mp3Bytes.set([0x49, 0x44, 0x33, 0x04, 0x00, 0x00, 0x00, 0x00, 0x00, 0x10], 0);
    const oggBytes = new Uint8Array([0x4f, 0x67, 0x67, 0x53, 0x00, 0x02, 0x00, 0x00]);
    const wavBytes = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45,
    ]);

    let uploadedMp3Url = '';
    for (const [bytes, name, mime, expectedMime, expectedExt] of [
      [mp3Bytes, 'dusk.mp3', 'audio/mpeg', 'audio/mpeg', 'mp3'],
      [oggBytes, 'rain.ogg', 'audio/ogg', 'audio/ogg', 'ogg'],
      [wavBytes, 'chime.wav', 'audio/wav', 'audio/wav', 'wav'],
    ] as const) {
      const form = new FormData();
      form.append('file', new File([bytes], name, { type: mime }));
      form.append('kind', 'audio');
      const res = await app.fetch(
        new Request('https://ths04.id.vn/api/studio/media', {
          method: 'POST',
          headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
          body: form,
        }),
        prodEnv,
      );
      expect(res.status).toBe(201);
      const body = (await res.json()) as { key: string; url: string; contentType: string };
      expect(body.key).toMatch(new RegExp(`^uploads/audio-[a-f0-9-]+\\.${expectedExt}$`));
      expect(body.contentType).toBe(expectedMime);
      if (expectedExt === 'mp3') uploadedMp3Url = body.url;
    }

    // Verify Range streaming returns 206 Partial Content with Accept-Ranges + Content-Range
    const fullRes = await app.fetch(new Request(`https://ths04.id.vn${uploadedMp3Url}`), prodEnv);
    expect(fullRes.status).toBe(200);
    expect(fullRes.headers.get('Accept-Ranges')).toBe('bytes');

    const rangeRes = await app.fetch(
      new Request(`https://ths04.id.vn${uploadedMp3Url}`, {
        headers: { Range: 'bytes=0-15' },
      }),
      prodEnv,
    );
    expect(rangeRes.status).toBe(206);
    expect(rangeRes.headers.get('Accept-Ranges')).toBe('bytes');
    expect(rangeRes.headers.get('Content-Range')).toBe('bytes 0-15/64');
    expect((await rangeRes.arrayBuffer()).byteLength).toBe(16);

    // Reject forged HTML/SVG disguised as audio/mpeg
    const forgedForm = new FormData();
    forgedForm.append(
      'file',
      new File([new TextEncoder().encode('<html>evil</html>')], 'fake.mp3', { type: 'audio/mpeg' }),
    );
    forgedForm.append('kind', 'audio');
    const forgedRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/media', {
        method: 'POST',
        headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
        body: forgedForm,
      }),
      prodEnv,
    );
    expect(forgedRes.status).toBe(400);
  });
});

describe('Studio vault, shortlinks, analytics, and avatar sync routes', () => {
  it('creates and deletes baked WebP vault docs via JSON and multipart while rejecting raw PDFs', async () => {
    const app = createApp({
      certsFetcher,
      externalFetcher: stubExternalFetcher,
      nowSec: () => FIXED_NOW_SEC,
    });
    const prodEnv = makeTestEnv({ ENVIRONMENT: 'production' });

    // 1. JSON pagesBase64 upload
    const jsonRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/vault', {
        method: 'POST',
        headers: {
          'Cf-Access-Jwt-Assertion': validAdminJwt,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          docId: 'resume-2026',
          title: 'Resume 2026',
          watermarkText: 'Confidential',
          pagesBase64: [`data:image/webp;base64,${bytesToBase64(VALID_WEBP_BYTES)}`],
        }),
      }),
      prodEnv,
    );
    expect(jsonRes.status).toBe(201);
    const jsonBody = (await jsonRes.json()) as {
      ok: boolean;
      document: { id: string; pageCount: number; r2Prefix: string };
    };
    expect(jsonBody.ok).toBe(true);
    expect(jsonBody.document.id).toBe('resume-2026');
    expect(jsonBody.document.pageCount).toBe(1);
    expect(jsonBody.document.r2Prefix).toBe('vault/resume-2026/');

    // 2. Multipart WebP upload (auto-generated docId)
    const multipartForm = new FormData();
    multipartForm.append('title', 'Transcript');
    multipartForm.append('pages', new File([VALID_WEBP_BYTES], 'page-1.webp', { type: 'image/webp' }));
    multipartForm.append('pages', new File([VALID_WEBP_BYTES], 'page-2.webp', { type: 'image/webp' }));
    const mpRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/vault', {
        method: 'POST',
        headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
        body: multipartForm,
      }),
      prodEnv,
    );
    expect(mpRes.status).toBe(201);
    const mpBody = (await mpRes.json()) as {
      ok: boolean;
      document: { id: string; pageCount: number };
    };
    expect(mpBody.document.pageCount).toBe(2);

    // 3. Raw %PDF- rejected with 400 (both JSON and multipart)
    const pdfJsonRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/vault', {
        method: 'POST',
        headers: {
          'Cf-Access-Jwt-Assertion': validAdminJwt,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: 'Raw PDF',
          pagesBase64: [bytesToBase64(VALID_PDF_BYTES)],
        }),
      }),
      prodEnv,
    );
    expect(pdfJsonRes.status).toBe(400);

    const pdfForm = new FormData();
    pdfForm.append('title', 'Raw PDF MP');
    pdfForm.append('pages', new File([VALID_PDF_BYTES], 'raw.pdf', { type: 'application/pdf' }));
    const pdfMpRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/vault', {
        method: 'POST',
        headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
        body: pdfForm,
      }),
      prodEnv,
    );
    expect(pdfMpRes.status).toBe(400);

    // 4. Delete vault doc -> 200, second delete -> 404
    const del1 = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/vault/resume-2026', {
        method: 'DELETE',
        headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
      }),
      prodEnv,
    );
    expect(del1.status).toBe(200);

    const del2 = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/vault/resume-2026', {
        method: 'DELETE',
        headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
      }),
      prodEnv,
    );
    expect(del2.status).toBe(404);
  });

  it('manages shortlinks (PUT/DELETE) and blocks reserved slugs and unsafe URLs', async () => {
    const app = createApp({
      certsFetcher,
      externalFetcher: stubExternalFetcher,
      nowSec: () => FIXED_NOW_SEC,
    });
    const prodEnv = makeTestEnv({ ENVIRONMENT: 'production' });
    const headers = {
      'Cf-Access-Jwt-Assertion': validAdminJwt,
      'Content-Type': 'application/json',
    };

    const putRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/shortlinks/gh', {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          targetUrl: 'https://github.com/ths04mdat',
          label: 'GitHub',
          enabled: true,
        }),
      }),
      prodEnv,
    );
    expect(putRes.status).toBe(200);
    const putBody = (await putRes.json()) as {
      ok: boolean;
      shortlink: { slug: string; targetUrl: string };
    };
    expect(putBody.ok).toBe(true);
    expect(putBody.shortlink.slug).toBe('gh');

    const reservedRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/shortlinks/work', {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          targetUrl: 'https://example.com',
          label: 'Reserved',
        }),
      }),
      prodEnv,
    );
    expect(reservedRes.status).toBe(400);

    const unsafeUrlRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/shortlinks/xss', {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          targetUrl: 'javascript:alert(1)',
          label: 'Unsafe',
        }),
      }),
      prodEnv,
    );
    expect(unsafeUrlRes.status).toBe(400);

    const del1 = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/shortlinks/gh', {
        method: 'DELETE',
        headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
      }),
      prodEnv,
    );
    expect(del1.status).toBe(200);

    const del2 = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/shortlinks/gh', {
        method: 'DELETE',
        headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
      }),
      prodEnv,
    );
    expect(del2.status).toBe(404);
  });

  it('returns analytics summary for valid days=7|30|90 and rejects invalid days', async () => {
    await recordEvent(env.DB, {
      eventType: 'page_view',
      surface: 'overworld',
      referrerHost: 'github.com',
      deviceType: 'desktop',
    });

    const app = createApp({
      certsFetcher,
      externalFetcher: stubExternalFetcher,
      nowSec: () => FIXED_NOW_SEC,
    });
    const prodEnv = makeTestEnv({ ENVIRONMENT: 'production' });

    const defaultRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/analytics', {
        headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
      }),
      prodEnv,
    );
    expect(defaultRes.status).toBe(200);
    const defaultBody = (await defaultRes.json()) as { rangeDays: number; totalViews: number };
    expect(defaultBody.rangeDays).toBe(30);
    expect(defaultBody.totalViews).toBe(1);

    const thirtyRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/analytics?days=30', {
        headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
      }),
      prodEnv,
    );
    expect(thirtyRes.status).toBe(200);

    const badDaysRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/analytics?days=14', {
        headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
      }),
      prodEnv,
    );
    expect(badDaysRes.status).toBe(400);

    const alphaDaysRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/analytics?days=abc', {
        headers: { 'Cf-Access-Jwt-Assertion': validAdminJwt },
      }),
      prodEnv,
    );
    expect(alphaDaysRes.status).toBe(400);
  });

  it('imports a thumbnail from a safe HTTPS image URL into R2 and blocks SSRF, SVG, mismatched magic bytes, and oversized payloads', async () => {
    const customFetcher: typeof fetch = async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url === 'https://cdn.example.com/avatar.webp') {
        return new Response(VALID_WEBP_BYTES, {
          status: 200,
          headers: { 'Content-Type': 'image/webp' },
        });
      }
      if (url === 'https://cdn.example.com/redirect-ssrf') {
        return new Response(null, {
          status: 302,
          headers: { Location: 'https://169.254.169.254/latest/meta-data' },
        });
      }
      if (url === 'https://cdn.example.com/bad.svg') {
        return new Response('<svg xmlns="http://www.w3.org/2000/svg"></svg>', {
          status: 200,
          headers: { 'Content-Type': 'image/svg+xml' },
        });
      }
      if (url === 'https://cdn.example.com/fake.png') {
        return new Response(VALID_GIF_BYTES, {
          status: 200,
          headers: { 'Content-Type': 'image/png' },
        });
      }
      return new Response('Not Found', { status: 404 });
    };

    const app = createApp({
      certsFetcher,
      externalFetcher: customFetcher,
      nowSec: () => FIXED_NOW_SEC,
    });
    const prodEnv = makeTestEnv({ ENVIRONMENT: 'production' });
    const authJson = {
      'Cf-Access-Jwt-Assertion': validAdminJwt,
      'Content-Type': 'application/json',
    };

    // Unauthenticated request rejected with 401
    const unauthRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/media/from-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: 'https://cdn.example.com/avatar.webp' }),
      }),
      prodEnv,
    );
    expect(unauthRes.status).toBe(401);

    // Valid HTTPS WebP URL -> stored in R2 and servable via /media/uploads/...
    const okRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/media/from-url', {
        method: 'POST',
        headers: authJson,
        body: JSON.stringify({ url: 'https://cdn.example.com/avatar.webp' }),
      }),
      prodEnv,
    );
    expect(okRes.status).toBe(201);
    const okBody = (await okRes.json()) as {
      ok: boolean;
      key: string;
      url: string;
      contentType: string;
      size: number;
    };
    expect(okBody.ok).toBe(true);
    expect(okBody.key).toMatch(/^uploads\/[a-f0-9-]+\.webp$/);
    expect(okBody.url).toBe(`/media/${okBody.key}`);
    expect(okBody.contentType).toBe('image/webp');

    const servedRes = await app.fetch(new Request(`https://ths04.id.vn${okBody.url}`), prodEnv);
    expect(servedRes.status).toBe(200);
    expect(servedRes.headers.get('Content-Type')).toBe('image/webp');

    // SSRF, HTTP, redirect-to-SSRF, SVG, and mismatched magic bytes all rejected with 400
    for (const badUrl of [
      'http://cdn.example.com/avatar.webp',
      'https://127.0.0.1/avatar.png',
      'https://[::1]/avatar.png',
      'https://169.254.169.254/latest/meta-data',
      'https://cdn.example.com/redirect-ssrf',
      'https://cdn.example.com/bad.svg',
      'https://cdn.example.com/fake.png',
    ]) {
      const res = await app.fetch(
        new Request('https://ths04.id.vn/api/studio/media/from-url', {
          method: 'POST',
          headers: authJson,
          body: JSON.stringify({ url: badUrl }),
        }),
        prodEnv,
      );
      expect(res.status, `Expected 400 for ${badUrl}`).toBe(400);
    }
  });
});
