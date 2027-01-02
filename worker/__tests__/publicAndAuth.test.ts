import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { createApp } from '../index';
import type { Env } from '../types';
import { getConfig, publishDraftConfig, saveDraftConfig } from '../services/configRepo';
import { upsertShortlink } from '../services/shortlinkRepo';

const TEAM_DOMAIN = 'ths04.cloudflareaccess.com';
const EXPECTED_AUD = 'test-studio-aud-123456';
const EXPECTED_ISS = `https://${TEAM_DOMAIN}`;
const FIXED_NOW_SEC = 1_767_000_000;

interface TestKeyMaterial {
  privateKey: CryptoKey;
  jwksResponseBody: string;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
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

function createAssetsFetcher(indexHtml?: string): Fetcher {
  const defaultHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <!--__EDGE_META__-->
  </head>
  <body>
    <div id="root"></div>
    <!--__EDGE_BOOTSTRAP__-->
  </body>
</html>`;

  return {
    fetch: async (input: RequestInfo | URL) => {
      const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url);
      if (url.pathname === '/index.html') {
        return new Response(indexHtml ?? defaultHtml, {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        });
      }
      if (url.pathname === '/assets/og/og-overworld.png') {
        return new Response(new Uint8Array([137, 80, 78, 71]), {
          status: 200,
          headers: { 'Content-Type': 'image/png' },
        });
      }
      if (url.pathname === '/assets/og/og-work.png') {
        return new Response(new Uint8Array([137, 80, 78, 72]), {
          status: 200,
          headers: { 'Content-Type': 'image/png' },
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
const stubExternalFetcher: typeof fetch = async (input) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  if (url === 'https://api.github.com/users/ths04mdat') {
    return new Response(
      JSON.stringify({
        login: 'ths04mdat',
        html_url: 'https://github.com/ths04mdat',
        public_repos: 12,
        followers: 30,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }
  if (url.startsWith('https://api.github.com/users/ths04mdat/repos')) {
    return new Response(JSON.stringify([]), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  return new Response('Not Found', { status: 404 });
};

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
    return new Response('Not found', { status: 404 });
  };
});

beforeEach(async () => {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM site_configs'),
    env.DB.prepare('DELETE FROM config_revisions'),
    env.DB.prepare('DELETE FROM shortlinks'),
    env.DB.prepare('DELETE FROM analytics_events'),
  ]);
});

describe('Cloudflare Access RS256 auth guard', () => {
  it('allows valid RS256 JWT in production and rejects invalid/missing/expired/wrong-aud/wrong-iss/tampered tokens', async () => {
    const app = createApp({
      certsFetcher,
      externalFetcher: stubExternalFetcher,
      nowSec: () => FIXED_NOW_SEC,
    });
    const prodEnv = makeTestEnv({ ENVIRONMENT: 'production' });

    const validJwt = await signJwt(keyMaterial.privateKey, {
      iss: EXPECTED_ISS,
      aud: [EXPECTED_AUD],
      exp: FIXED_NOW_SEC + 600,
      nbf: FIXED_NOW_SEC - 60,
      email: 'owner@ths04.id.vn',
      sub: 'user-owner',
    });

    const okRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/health', {
        headers: { 'Cf-Access-Jwt-Assertion': validJwt },
      }),
      prodEnv,
    );
    expect(okRes.status).toBe(200);
    const okBody = (await okRes.json()) as { ok: boolean; user: { email?: string } };
    expect(okBody.ok).toBe(true);
    expect(okBody.user.email).toBe('owner@ths04.id.vn');

    // Missing header -> 401
    const missingRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/health'),
      prodEnv,
    );
    expect(missingRes.status).toBe(401);

    // Malformed JWT -> 401
    const malformedRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/health', {
        headers: { 'Cf-Access-Jwt-Assertion': 'not.a-valid-jwt' },
      }),
      prodEnv,
    );
    expect(malformedRes.status).toBe(401);

    // Expired JWT -> 401
    const expiredJwt = await signJwt(keyMaterial.privateKey, {
      iss: EXPECTED_ISS,
      aud: EXPECTED_AUD,
      exp: FIXED_NOW_SEC - 1,
      email: 'owner@ths04.id.vn',
    });
    const expiredRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/health', {
        headers: { 'Cf-Access-Jwt-Assertion': expiredJwt },
      }),
      prodEnv,
    );
    expect(expiredRes.status).toBe(401);

    // Wrong aud -> 403
    const wrongAudJwt = await signJwt(keyMaterial.privateKey, {
      iss: EXPECTED_ISS,
      aud: 'different-audience',
      exp: FIXED_NOW_SEC + 600,
    });
    const wrongAudRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/health', {
        headers: { 'Cf-Access-Jwt-Assertion': wrongAudJwt },
      }),
      prodEnv,
    );
    expect(wrongAudRes.status).toBe(403);

    // Wrong iss -> 403
    const wrongIssJwt = await signJwt(keyMaterial.privateKey, {
      iss: 'https://evil.cloudflareaccess.com',
      aud: EXPECTED_AUD,
      exp: FIXED_NOW_SEC + 600,
    });
    const wrongIssRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/health', {
        headers: { 'Cf-Access-Jwt-Assertion': wrongIssJwt },
      }),
      prodEnv,
    );
    expect(wrongIssRes.status).toBe(403);

    // Tampered payload -> 401
    const parts = validJwt.split('.');
    const tamperedPayload = stringToBase64Url(
      JSON.stringify({
        iss: EXPECTED_ISS,
        aud: [EXPECTED_AUD],
        exp: FIXED_NOW_SEC + 9999,
        email: 'attacker@evil.example',
      }),
    );
    const tamperedRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/health', {
        headers: { 'Cf-Access-Jwt-Assertion': `${parts[0]}.${tamperedPayload}.${parts[2]}` },
      }),
      prodEnv,
    );
    expect(tamperedRes.status).toBe(401);

    // Missing CF Access config in production -> fails closed (401)
    const misconfiguredEnv = makeTestEnv({
      ENVIRONMENT: 'production',
      CF_ACCESS_TEAM_DOMAIN: undefined,
      CF_ACCESS_AUD: undefined,
    });
    const misconfiguredRes = await app.fetch(
      new Request('https://ths04.id.vn/api/studio/health', {
        headers: { 'Cf-Access-Jwt-Assertion': validJwt },
      }),
      misconfiguredEnv,
    );
    expect(misconfiguredRes.status).toBe(401);
  });

  it('bypasses auth only when ENVIRONMENT is development', async () => {
    const app = createApp({
      certsFetcher,
      externalFetcher: stubExternalFetcher,
      nowSec: () => FIXED_NOW_SEC,
    });
    const devEnv = makeTestEnv({
      ENVIRONMENT: 'development',
      CF_ACCESS_TEAM_DOMAIN: undefined,
      CF_ACCESS_AUD: undefined,
    });

    const res = await app.fetch(new Request('https://ths04.id.vn/api/studio/health'), devEnv);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; user: { devBypass?: boolean } };
    expect(body.ok).toBe(true);
    expect(body.user.devBypass).toBe(true);
  });
});

describe('Security headers', () => {
  it('sets strict CSP (no unsafe-inline in script-src) and hardened headers on HTML and API responses', async () => {
    const app = createApp({
      certsFetcher,
      externalFetcher: stubExternalFetcher,
      nowSec: () => FIXED_NOW_SEC,
    });
    const testEnv = makeTestEnv({ ENVIRONMENT: 'development' });

    const htmlRes = await app.fetch(new Request('https://ths04.id.vn/'), testEnv);
    const apiRes = await app.fetch(new Request('https://ths04.id.vn/api/public/bootstrap'), testEnv);

    for (const res of [htmlRes, apiRes]) {
      const csp = res.headers.get('Content-Security-Policy') ?? '';
      expect(csp).toContain("default-src 'self'");
      const scriptSrc = csp
        .split(';')
        .map((part) => part.trim())
        .find((part) => part.startsWith('script-src'));
      expect(scriptSrc).toBeTruthy();
      expect(scriptSrc).not.toContain('unsafe-inline');
      expect(res.headers.get('Strict-Transport-Security')).toContain('max-age=31536000');
      expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
      expect(res.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
      expect(res.headers.get('Permissions-Policy')).toContain('camera=()');
    }
  });

  it('relaxes script-src/connect-src only for local loopback http requests in development and allows blob img/worker directives', async () => {
    const app = createApp({
      certsFetcher,
      externalFetcher: stubExternalFetcher,
      nowSec: () => FIXED_NOW_SEC,
    });

    const getDirective = (csp: string, name: string) =>
      csp
        .split(';')
        .map((part) => part.trim())
        .find((part) => part.startsWith(`${name} `));

    const devRes = await app.fetch(
      new Request('http://localhost:5173/studio'),
      makeTestEnv({ ENVIRONMENT: 'development' }),
    );
    const devCsp = devRes.headers.get('Content-Security-Policy') ?? '';
    expect(getDirective(devCsp, 'script-src')).toBe("script-src 'self' 'unsafe-inline'");
    expect(getDirective(devCsp, 'connect-src')).toBe("connect-src 'self' ws: wss:");
    expect(getDirective(devCsp, 'img-src')).toBe("img-src 'self' data: blob: https:");
    expect(getDirective(devCsp, 'worker-src')).toBe("worker-src 'self' blob:");

    const prodLocalRes = await app.fetch(
      new Request('http://localhost:5173/studio'),
      makeTestEnv({ ENVIRONMENT: 'production' }),
    );
    const prodLocalCsp = prodLocalRes.headers.get('Content-Security-Policy') ?? '';
    expect(getDirective(prodLocalCsp, 'script-src')).toBe("script-src 'self'");
    expect(getDirective(prodLocalCsp, 'connect-src')).toBe("connect-src 'self'");
    expect(getDirective(prodLocalCsp, 'img-src')).toBe("img-src 'self' data: blob: https:");
    expect(getDirective(prodLocalCsp, 'worker-src')).toBe("worker-src 'self' blob:");
  });
});

describe('Shortlinks, reserved routes, and analytics', () => {
  it('redirects /ig with 302 and records shortlink_hit while protecting /work, /studio, /en', async () => {
    await upsertShortlink(env.DB, {
      slug: 'ig',
      targetUrl: 'https://instagram.com/ths04.mdat',
      linkItemId: 'item-instagram',
      label: 'Instagram',
      enabled: true,
    });

    const app = createApp({
      certsFetcher,
      externalFetcher: stubExternalFetcher,
      nowSec: () => FIXED_NOW_SEC,
    });
    const testEnv = makeTestEnv({ ENVIRONMENT: 'development' });
    const pending: Promise<unknown>[] = [];
    const ctx = {
      waitUntil: (promise: Promise<unknown>) => {
        pending.push(promise);
      },
      passThroughOnException: () => {},
      props: {},
    } as unknown as ExecutionContext;

    const redirectRes = await app.fetch(
      new Request('https://ths04.id.vn/ig', {
        headers: {
          Referer: 'https://t.co/some-post',
          'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148',
        },
      }),
      testEnv,
      ctx,
    );
    expect(redirectRes.status).toBe(302);
    expect(redirectRes.headers.get('Location')).toBe('https://instagram.com/ths04.mdat');
    expect(redirectRes.headers.get('Cache-Control')).toBe('no-store');

    await Promise.all(pending);

    const hitRow = await env.DB.prepare(
      `SELECT event_type, surface, target_id, referrer_host, device_type
       FROM analytics_events
       WHERE event_type = 'shortlink_hit'`,
    ).first<{
      event_type: string;
      surface: string;
      target_id: string;
      referrer_host: string | null;
      device_type: string | null;
    }>();
    expect(hitRow).toEqual({
      event_type: 'shortlink_hit',
      surface: 'shortlink',
      target_id: 'ig',
      referrer_host: 't.co',
      device_type: 'mobile',
    });

    // Reserved routes must NEVER be intercepted as shortlinks
    const workRes = await app.fetch(new Request('https://ths04.id.vn/work'), testEnv, ctx);
    expect(workRes.status).toBe(200);
    expect(workRes.headers.get('Content-Type')).toContain('text/html');

    const studioRes = await app.fetch(new Request('https://ths04.id.vn/studio'), testEnv, ctx);
    expect(studioRes.status).toBe(200);
    expect(studioRes.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');

    const enRes = await app.fetch(new Request('https://ths04.id.vn/en'), testEnv, ctx);
    expect(enRes.status).toBe(404);

    const unknownRes = await app.fetch(
      new Request('https://ths04.id.vn/unknown-slug'),
      testEnv,
      ctx,
    );
    expect(unknownRes.status).toBe(404);
  });

  it('records cookie-free analytics hits via POST /api/analytics/hit', async () => {
    const app = createApp({
      certsFetcher,
      externalFetcher: stubExternalFetcher,
      nowSec: () => FIXED_NOW_SEC,
    });
    const testEnv = makeTestEnv();

    const badRes = await app.fetch(
      new Request('https://ths04.id.vn/api/analytics/hit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventType: 'bad_type', surface: 'overworld' }),
      }),
      testEnv,
    );
    expect(badRes.status).toBe(400);

    const okRes = await app.fetch(
      new Request('https://ths04.id.vn/api/analytics/hit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Referer: 'https://github.com/ths04mdat/HowDidWeGetHere',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        },
        body: JSON.stringify({
          eventType: 'link_click',
          surface: 'work',
          targetId: 'item-cv',
        }),
      }),
      testEnv,
    );
    expect(okRes.status).toBe(202);

    const row = await env.DB.prepare(
      'SELECT event_type, surface, target_id, referrer_host, device_type FROM analytics_events',
    ).first();
    expect(row).toEqual({
      event_type: 'link_click',
      surface: 'work',
      target_id: 'item-cv',
      referrer_host: 'github.com',
      device_type: 'desktop',
    });
  });
});

describe('Media R2 proxy and OG routes', () => {
  it('blocks vault/ and traversal paths with 403 and serves public R2 objects with immutable cache', async () => {
    await env.MEDIA.put('vault/secret/page-1.webp', new Uint8Array([1, 2, 3]), {
      httpMetadata: { contentType: 'image/webp' },
    });
    await env.MEDIA.put('avatars/main.webp', new Uint8Array([4, 5, 6]), {
      httpMetadata: { contentType: 'image/webp' },
    });

    const app = createApp({
      certsFetcher,
      externalFetcher: stubExternalFetcher,
      nowSec: () => FIXED_NOW_SEC,
    });
    const testEnv = makeTestEnv();

    const vaultRes = await app.fetch(
      new Request('https://ths04.id.vn/media/vault/secret/page-1.webp'),
      testEnv,
    );
    expect(vaultRes.status).toBe(403);

    const traversalSlashRes = await app.fetch(
      new Request('https://ths04.id.vn/media/..%2fsecret'),
      testEnv,
    );
    expect(traversalSlashRes.status).toBe(403);

    const doubleEncodedTraversalRes = await app.fetch(
      new Request('https://ths04.id.vn/media/%252e%252e/secret'),
      testEnv,
    );
    expect(doubleEncodedTraversalRes.status).toBe(403);

    const normalizedTraversalRes = await app.fetch(
      new Request('https://ths04.id.vn/media/%2e%2e/secret'),
      testEnv,
    );
    expect([403, 404]).toContain(normalizedTraversalRes.status);

    const publicRes = await app.fetch(
      new Request('https://ths04.id.vn/media/avatars/main.webp'),
      testEnv,
    );
    expect(publicRes.status).toBe(200);
    expect(publicRes.headers.get('Content-Type')).toBe('image/webp');
    expect(publicRes.headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable');
  });

  it('serves /og.png and /og/work.png from R2 with static asset fallback', async () => {
    const app = createApp({
      certsFetcher,
      externalFetcher: stubExternalFetcher,
      nowSec: () => FIXED_NOW_SEC,
    });
    const testEnv = makeTestEnv();

    const fallbackOverworld = await app.fetch(new Request('https://ths04.id.vn/og.png'), testEnv);
    expect(fallbackOverworld.status).toBe(200);
    expect(new Uint8Array(await fallbackOverworld.arrayBuffer())).toEqual(
      new Uint8Array([137, 80, 78, 71]),
    );

    const fallbackWork = await app.fetch(new Request('https://ths04.id.vn/og/work.png'), testEnv);
    expect(fallbackWork.status).toBe(200);
    expect(new Uint8Array(await fallbackWork.arrayBuffer())).toEqual(
      new Uint8Array([137, 80, 78, 72]),
    );

    await env.MEDIA.put('og/work.png', new Uint8Array([9, 8, 7, 6]), {
      httpMetadata: { contentType: 'image/png' },
    });
    const r2Work = await app.fetch(new Request('https://ths04.id.vn/og/work.png'), testEnv);
    expect(r2Work.status).toBe(200);
    expect(new Uint8Array(await r2Work.arrayBuffer())).toEqual(new Uint8Array([9, 8, 7, 6]));
  });
});

describe('Edge HTML injection and public bootstrap filtering', () => {
  it('escapes </script> payloads safely in bootstrap JSON and injects /og.png vs /og/work.png', async () => {
    const initial = await getConfig(env.DB, 'published');
    const updated = structuredClone(initial.config);
    updated.profile.bio = 'Hello </script><script>alert(1)</script> world';
    await saveDraftConfig(env.DB, updated);
    await publishDraftConfig(env.DB, 'XSS test');

    const app = createApp({
      certsFetcher,
      externalFetcher: stubExternalFetcher,
      nowSec: () => FIXED_NOW_SEC,
    });
    const testEnv = makeTestEnv();

    const homeHtml = await (await app.fetch(new Request('https://ths04.id.vn/'), testEnv)).text();
    expect(homeHtml).toContain('property="og:image" content="https://ths04.id.vn/og.png"');
    expect(homeHtml).toContain('<script id="hwgh-bootstrap" type="application/json">');
    expect(homeHtml).not.toContain('</script><script>alert(1)</script>');
    expect(homeHtml).toContain('\\u003c/script\\u003e\\u003cscript\\u003ealert(1)\\u003c/script\\u003e');

    const workHtml = await (
      await app.fetch(new Request('https://ths04.id.vn/work'), testEnv)
    ).text();
    expect(workHtml).toContain('property="og:image" content="https://ths04.id.vn/og/work.png"');
    expect(workHtml).not.toContain('</script><script>alert(1)</script>');
  });

  it('filters scheduled, expired, invalid, and disabled items from /api/public/bootstrap while keeping live personal & work items', async () => {
    const initial = await getConfig(env.DB, 'published');
    const updated = structuredClone(initial.config);
    const firstSection = updated.sections[0]!;
    firstSection.items = [
      {
        id: 'live-personal',
        title: 'Live Personal',
        url: 'https://example.com/personal',
        enabled: true,
        audience: 'personal',
        displayMode: 'classic',
        contentType: 'link',
        actionType: 'link',
        highlight: 'none',
        statusEffectIds: [],
        visualMode: 'auto',
      },
      {
        id: 'live-work',
        title: 'Live Work',
        url: 'https://example.com/work',
        enabled: true,
        audience: 'work',
        displayMode: 'classic',
        contentType: 'link',
        actionType: 'link',
        highlight: 'none',
        statusEffectIds: [],
        visualMode: 'auto',
      },
      {
        id: 'future-item',
        title: 'Future Item',
        url: 'https://example.com/future',
        enabled: true,
        audience: 'both',
        publishAt: '2099-01-01T00:00:00Z',
        displayMode: 'classic',
        contentType: 'link',
        actionType: 'link',
        highlight: 'none',
        statusEffectIds: [],
        visualMode: 'auto',
      },
      {
        id: 'expired-item',
        title: 'Expired Item',
        url: 'https://example.com/expired',
        enabled: true,
        audience: 'both',
        expireAt: '2020-01-01T00:00:00Z',
        displayMode: 'classic',
        contentType: 'link',
        actionType: 'link',
        highlight: 'none',
        statusEffectIds: [],
        visualMode: 'auto',
      },
      {
        id: 'inverted-item',
        title: 'Inverted Item',
        url: 'https://example.com/inverted',
        enabled: true,
        audience: 'both',
        publishAt: '2026-12-30T00:00:00Z',
        expireAt: '2026-12-01T00:00:00Z',
        displayMode: 'classic',
        contentType: 'link',
        actionType: 'link',
        highlight: 'none',
        statusEffectIds: [],
        visualMode: 'auto',
      },
      {
        id: 'disabled-item',
        title: 'Disabled Item',
        url: 'https://example.com/disabled',
        enabled: false,
        audience: 'both',
        displayMode: 'classic',
        contentType: 'link',
        actionType: 'link',
        highlight: 'none',
        statusEffectIds: [],
        visualMode: 'auto',
      },
    ];
    await saveDraftConfig(env.DB, updated);
    await publishDraftConfig(env.DB, 'Schedule filtering test');

    const app = createApp({
      certsFetcher,
      externalFetcher: stubExternalFetcher,
      nowSec: () => FIXED_NOW_SEC,
    });
    const res = await app.fetch(
      new Request('https://ths04.id.vn/api/public/bootstrap'),
      makeTestEnv(),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=60, stale-while-revalidate=300');

    const data = (await res.json()) as {
      config: { sections: Array<{ items: Array<{ id: string }> }> };
      etag: string;
      updatedAt: string;
    };
    const allIds = data.config.sections.flatMap((section) => section.items.map((item) => item.id));
    expect(allIds).toContain('live-personal');
    expect(allIds).toContain('live-work');
    expect(allIds).not.toContain('future-item');
    expect(allIds).not.toContain('expired-item');
    expect(allIds).not.toContain('inverted-item');
    expect(allIds).not.toContain('disabled-item');
    expect(data.etag).toMatch(/^[a-f0-9]{16}$/);
    expect(data.updatedAt).toBeTruthy();
  });

  it('redirects www.ths04.id.vn permanently (301) to apex https://ths04.id.vn preserving path and query', async () => {
    const app = createApp({
      certsFetcher,
      externalFetcher: stubExternalFetcher,
      nowSec: () => FIXED_NOW_SEC,
    });
    const res = await app.fetch(
      new Request('https://www.ths04.id.vn/work?ref=cv'),
      makeTestEnv(),
    );
    expect(res.status).toBe(301);
    expect(res.headers.get('Location')).toBe('https://ths04.id.vn/work?ref=cv');

    const robotsRedirect = await app.fetch(
      new Request('https://www.ths04.id.vn/robots.txt'),
      makeTestEnv(),
    );
    expect(robotsRedirect.status).toBe(301);
    expect(robotsRedirect.headers.get('Location')).toBe('https://ths04.id.vn/robots.txt');
  });

  it('serves /robots.txt, /sitemap.xml, and /.well-known/security.txt through the Worker with security headers', async () => {
    const app = createApp({
      certsFetcher,
      externalFetcher: stubExternalFetcher,
      nowSec: () => FIXED_NOW_SEC,
    });
    const testEnv = makeTestEnv();

    const robotsRes = await app.fetch(new Request('https://ths04.id.vn/robots.txt'), testEnv);
    expect(robotsRes.status).toBe(200);
    expect(robotsRes.headers.get('Content-Type')).toContain('text/plain');
    expect(robotsRes.headers.get('Strict-Transport-Security')).toContain('max-age=31536000');
    expect(robotsRes.headers.get('X-Content-Type-Options')).toBe('nosniff');
    const robotsText = await robotsRes.text();
    expect(robotsText).toContain('Sitemap: https://ths04.id.vn/sitemap.xml');
    expect(robotsText).toContain('Disallow: /studio');

    const sitemapRes = await app.fetch(new Request('https://ths04.id.vn/sitemap.xml'), testEnv);
    expect(sitemapRes.status).toBe(200);
    expect(sitemapRes.headers.get('Content-Type')).toContain('application/xml');
    expect(sitemapRes.headers.get('Strict-Transport-Security')).toContain('max-age=31536000');
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain('<loc>https://ths04.id.vn/</loc>');
    expect(sitemapXml).toContain('<loc>https://ths04.id.vn/work</loc>');

    const securityRes = await app.fetch(
      new Request('https://ths04.id.vn/.well-known/security.txt'),
      testEnv,
    );
    expect(securityRes.status).toBe(200);
    expect(securityRes.headers.get('Content-Type')).toContain('text/plain');
    expect(securityRes.headers.get('Strict-Transport-Security')).toContain('max-age=31536000');
    const securityText = await securityRes.text();
    expect(securityText).toContain('Contact: mailto:contact@ths04.id.vn');
    expect(securityText).toContain('Canonical: https://ths04.id.vn/.well-known/security.txt');
  });
});
