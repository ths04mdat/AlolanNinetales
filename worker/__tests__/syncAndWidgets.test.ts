import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { createApp } from '../index';
import type { Env } from '../types';
import { getConfig, publishDraftConfig, saveDraftConfig } from '../services/configRepo';
import {
  applySyncedAvatarsToConfig,
  listSyncedAvatars,
  runAvatarSyncJob,
  syncSingleHandle,
} from '../services/avatarSyncService';
import { getGitHubSnapshot, getSpotifyWidget } from '../services/liveWidgetsService';

function makeGif(seed = 0x31): Uint8Array {
  // GIF89a header + deterministic trailing bytes
  return new Uint8Array([
    0x47, 0x49, 0x46, 0x38, 0x39, 0x61,
    0x01, 0x00, 0x01, 0x00, 0x00, 0x00,
    seed & 0xff,
  ]);
}

function makeGif87a(seed = 0x32): Uint8Array {
  return new Uint8Array([
    0x47, 0x49, 0x46, 0x38, 0x37, 0x61,
    0x01, 0x00, 0x01, 0x00, 0x00, 0x00,
    seed & 0xff,
  ]);
}

function makeWebp(seed = 0x10): Uint8Array {
  return new Uint8Array([
    0x52, 0x49, 0x46, 0x46,
    0x10, 0x00, 0x00, 0x00,
    0x57, 0x45, 0x42, 0x50,
    0x56, 0x50, 0x38, 0x20,
    seed & 0xff,
  ]);
}

function makePng(seed = 0x20): Uint8Array {
  return new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d,
    seed & 0xff,
  ]);
}

function makeJpeg(seed = 0x30): Uint8Array {
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, seed & 0xff]);
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.slice().buffer;
}

function createAssetsFetcher(): Fetcher {
  const html = `<!doctype html>
<html lang="en">
  <head><!--__EDGE_META__--></head>
  <body><div id="root"></div><!--__EDGE_BOOTSTRAP__--></body>
</html>`;

  return {
    fetch: async () =>
      new Response(html, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      }),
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
    VAULT_HMAC_SECRET: 'test-vault-secret',
    ...overrides,
  };
}

async function clearAvatarsR2(): Promise<void> {
  const listed = await env.MEDIA.list({ prefix: 'avatars/' });
  if (listed.objects.length > 0) {
    await env.MEDIA.delete(listed.objects.map((obj) => obj.key));
  }
}

async function clearKv(): Promise<void> {
  const listed = await env.CACHE.list();
  for (const key of listed.keys) {
    await env.CACHE.delete(key.name);
  }
}

function requestUrl(input: RequestInfo | URL): string {
  return typeof input === 'string'
    ? input
    : input instanceof URL
      ? input.toString()
      : input.url;
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
});

beforeEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM synced_avatars'),
    env.DB.prepare('DELETE FROM site_configs'),
    env.DB.prepare('DELETE FROM config_revisions'),
  ]);
  await clearAvatarsR2();
  await clearKv();
});

describe('Avatar sync service (Cron + R2 + SHA-256 deduplication)', () => {
  it('skips handles with confirmed: false or autoSyncAvatar: false and preserves .gif/.webp/.jpeg/.png', async () => {
    const initial = await getConfig(env.DB, 'published');
    const updated = structuredClone(initial.config);
    updated.sections = [
      {
        id: 'sec-sync',
        biome: 'overworld',
        title: 'Sync Accounts',
        layout: 'list',
        audience: 'both',
        enabled: true,
        items: [
          {
            id: 'ig-sync',
            title: 'Instagram',
            url: 'https://instagram.com/ths04.mdat__',
            enabled: true,
            audience: 'personal',
            displayMode: 'classic',
            contentType: 'social',
            actionType: 'link',
            highlight: 'none',
            statusEffectIds: [],
            visualMode: 'image',
            thumbnailUrl: '/assets/media/instagram-featured.jpeg',
            connectedAccount: {
              platform: 'instagram',
              handle: 'ths04.mdat__',
              confirmed: true,
              autoSyncAvatar: true,
            },
          },
          {
            id: 'gh-skip-auto',
            title: 'GitHub',
            url: 'https://github.com/ths04mdat',
            enabled: true,
            audience: 'both',
            displayMode: 'classic',
            contentType: 'link',
            actionType: 'link',
            highlight: 'none',
            statusEffectIds: [],
            visualMode: 'image',
            connectedAccount: {
              platform: 'github',
              handle: 'ths04mdat',
              confirmed: true,
              autoSyncAvatar: false,
            },
          },
          {
            id: 'x-skip-unconfirmed',
            title: 'X',
            url: 'https://x.com/unconfirmed_user',
            enabled: true,
            audience: 'personal',
            displayMode: 'classic',
            contentType: 'social',
            actionType: 'link',
            highlight: 'none',
            statusEffectIds: [],
            visualMode: 'image',
            connectedAccount: {
              platform: 'x',
              handle: 'unconfirmed_user',
              confirmed: false,
              autoSyncAvatar: true,
            },
          },
          {
            id: 'rd-sync',
            title: 'Reddit',
            url: 'https://www.reddit.com/user/ths04mdat/',
            enabled: true,
            audience: 'personal',
            displayMode: 'classic',
            contentType: 'social',
            actionType: 'link',
            highlight: 'none',
            statusEffectIds: [],
            visualMode: 'image',
            connectedAccount: {
              platform: 'reddit',
              handle: 'ths04mdat',
              confirmed: true,
              autoSyncAvatar: true,
            },
          },
          {
            id: 'yt-sync',
            title: 'YouTube',
            url: 'https://www.youtube.com/@ths04mdat',
            enabled: true,
            audience: 'personal',
            displayMode: 'classic',
            contentType: 'social',
            actionType: 'link',
            highlight: 'none',
            statusEffectIds: [],
            visualMode: 'image',
            connectedAccount: {
              platform: 'youtube',
              handle: 'ths04mdat',
              confirmed: true,
              autoSyncAvatar: true,
            },
          },
          {
            id: 'fb-sync',
            title: 'Facebook',
            url: 'https://www.facebook.com/mdatchuyenhoa',
            enabled: true,
            audience: 'personal',
            displayMode: 'classic',
            contentType: 'social',
            actionType: 'link',
            highlight: 'none',
            statusEffectIds: [],
            visualMode: 'image',
            connectedAccount: {
              platform: 'facebook',
              handle: 'mdatchuyenhoa',
              confirmed: true,
              autoSyncAvatar: true,
            },
          },
        ],
      },
    ];
    await saveDraftConfig(env.DB, updated);
    await publishDraftConfig(env.DB, 'Sync job fixture');

    const requestedUrls: string[] = [];
    const fetcher: typeof fetch = async (input) => {
      const url = requestUrl(input);
      requestedUrls.push(url);

      if (url === 'https://unavatar.io/instagram/ths04.mdat__') {
        return new Response(toArrayBuffer(makeGif(0x41)), {
          status: 200,
          headers: { 'Content-Type': 'image/gif' },
        });
      }
      if (url === 'https://www.reddit.com/user/ths04mdat/about.json') {
        return new Response(
          JSON.stringify({
            data: {
              icon_img: 'https://styles.redditmedia.com/icon.webp?width=256&amp;s=abc',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url === 'https://styles.redditmedia.com/icon.webp?width=256&s=abc') {
        return new Response(toArrayBuffer(makeWebp(0x42)), {
          status: 200,
          headers: { 'Content-Type': 'image/webp' },
        });
      }
      if (url === 'https://unavatar.io/youtube/ths04mdat') {
        return new Response(toArrayBuffer(makePng(0x43)), {
          status: 200,
          headers: { 'Content-Type': 'image/png' },
        });
      }
      if (url === 'https://unavatar.io/facebook/mdatchuyenhoa') {
        return new Response(toArrayBuffer(makeJpeg(0x44)), {
          status: 200,
          headers: { 'Content-Type': 'image/jpeg' },
        });
      }
      return new Response('Unexpected URL', { status: 404 });
    };

    const report = await runAvatarSyncJob(makeTestEnv(), fetcher);
    expect(report.total).toBe(4);
    expect(report.updated).toBe(4);
    expect(report.unchanged).toBe(0);
    expect(report.stale).toBe(0);
    expect(report.failed).toBe(0);

    // Ensure skipped handles were never queried
    expect(requestedUrls.some((u) => u.includes('github.com'))).toBe(false);
    expect(requestedUrls.some((u) => u.includes('unconfirmed_user'))).toBe(false);

    const rows = await listSyncedAvatars(env.DB);
    const byKey = new Map(rows.map((r) => [r.accountKey, r]));

    const ig = byKey.get('instagram:ths04.mdat__')!;
    expect(ig.contentType).toBe('image/gif');
    expect(ig.r2Key).toMatch(/^avatars\/instagram-ths04\.mdat__-[a-f0-9]{8}\.gif$/);
    expect(ig.status).toBe('ok');
    expect(await env.MEDIA.get(ig.r2Key)).not.toBeNull();

    const rd = byKey.get('reddit:ths04mdat')!;
    expect(rd.contentType).toBe('image/webp');
    expect(rd.r2Key).toMatch(/^avatars\/reddit-ths04mdat-[a-f0-9]{8}\.webp$/);
    expect(rd.sourceProvider).toBe('reddit-api');

    const yt = byKey.get('youtube:ths04mdat')!;
    expect(yt.contentType).toBe('image/png');
    expect(yt.r2Key).toMatch(/^avatars\/youtube-ths04mdat-[a-f0-9]{8}\.png$/);

    const fb = byKey.get('facebook:mdatchuyenhoa')!;
    expect(fb.contentType).toBe('image/jpeg');
    expect(fb.r2Key).toMatch(/^avatars\/facebook-mdatchuyenhoa-[a-f0-9]{8}\.jpeg$/);
  });

  it('performs 0 R2 writes when SHA-256 matches, keeps lastChangedAt unchanged, and updates lastCheckedAt', async () => {
    vi.useFakeTimers();
    const putSpy = vi.spyOn(env.MEDIA, 'put');
    const gifBytes = makeGif87a(0x77);
    const testEnv = makeTestEnv();

    const fetcher: typeof fetch = async () =>
      new Response(toArrayBuffer(gifBytes), {
        status: 200,
        headers: { 'Content-Type': 'image/gif; charset=binary' },
      });

    vi.setSystemTime(new Date('2026-12-26T10:00:00.000Z'));
    const first = await syncSingleHandle(testEnv, 'Instagram', '@ths04.mdat__', fetcher);
    expect(first.status).toBe('ok');
    expect(first.r2Key).toMatch(/\.gif$/);
    expect(first.lastCheckedAt).toBe('2026-12-26T10:00:00.000Z');
    expect(first.lastChangedAt).toBe('2026-12-26T10:00:00.000Z');
    expect(putSpy).toHaveBeenCalledTimes(1);

    putSpy.mockClear();

    vi.setSystemTime(new Date('2026-12-26T16:00:00.000Z'));
    const second = await syncSingleHandle(testEnv, 'instagram', 'ths04.mdat__', fetcher);
    expect(second.status).toBe('ok');
    expect(second.r2Key).toBe(first.r2Key);
    expect(second.sourceHash).toBe(first.sourceHash);
    expect(second.lastChangedAt).toBe('2026-12-26T10:00:00.000Z');
    expect(second.lastCheckedAt).toBe('2026-12-26T16:00:00.000Z');
    expect(putSpy).not.toHaveBeenCalled();

    // Now test updated bytes -> new R2 object & updated lastChangedAt
    const newGifBytes = makeGif(0x88);
    const changedFetcher: typeof fetch = async () =>
      new Response(toArrayBuffer(newGifBytes), {
        status: 200,
        headers: { 'Content-Type': 'image/gif' },
      });
    vi.setSystemTime(new Date('2026-12-26T22:00:00.000Z'));
    const third = await syncSingleHandle(testEnv, 'instagram', 'ths04.mdat__', changedFetcher);
    expect(third.status).toBe('ok');
    expect(third.sourceHash).not.toBe(first.sourceHash);
    expect(third.r2Key).not.toBe(first.r2Key);
    expect(third.lastChangedAt).toBe('2026-12-26T22:00:00.000Z');
    expect(putSpy).toHaveBeenCalledTimes(1);
  });

  it('rejects image/svg+xml, mismatched magic bytes, SSRF targets, and > 2 MB payloads', async () => {
    const testEnv = makeTestEnv();

    // 1) image/svg+xml
    const svgRes = await syncSingleHandle(
      testEnv,
      'instagram',
      'svg_bad',
      async () =>
        new Response('<svg xmlns="http://www.w3.org/2000/svg"></svg>', {
          status: 200,
          headers: { 'Content-Type': 'image/svg+xml' },
        }),
    );
    expect(svgRes.status).toBe('error');
    expect(svgRes.r2Key).toBe('');

    // 2) Mismatched MIME (claims image/png, sends GIF bytes)
    const mismatchRes = await syncSingleHandle(
      testEnv,
      'instagram',
      'mismatch_bad',
      async () =>
        new Response(toArrayBuffer(makeGif(0x11)), {
          status: 200,
          headers: { 'Content-Type': 'image/png' },
        }),
    );
    expect(mismatchRes.status).toBe('error');
    expect(mismatchRes.r2Key).toBe('');

    // 3) > 2 MB payload
    const oversized = new Uint8Array(2 * 1024 * 1024 + 1);
    oversized.set(makePng(0x99), 0);
    const bigRes = await syncSingleHandle(
      testEnv,
      'instagram',
      'huge_bad',
      async () =>
        new Response(toArrayBuffer(oversized), {
          status: 200,
          headers: { 'Content-Type': 'image/png' },
        }),
    );
    expect(bigRes.status).toBe('error');
    expect(bigRes.r2Key).toBe('');

    // 4) SSRF URLs returned by GitHub API must never be fetched
    const ssrfTargets = [
      'http://avatars.githubusercontent.com/u/1',
      'https://localhost/avatar.png',
      'https://127.0.0.1/avatar.png',
      'https://10.0.0.5/avatar.png',
      'https://172.16.0.1/avatar.png',
      'https://172.31.255.254/avatar.png',
      'https://192.168.1.10/avatar.png',
      'https://169.254.169.254/latest/meta-data',
      'https://0.0.0.0/avatar.png',
      'https://[::1]/avatar.png',
      'https://[::127.0.0.1]/avatar.png',
      'https://[::169.254.169.254]/avatar.png',
      'https://[64:ff9b::127.0.0.1]/avatar.png',
      'https://[fc00::1]/avatar.png',
      'https://[fe80::1]/avatar.png',
      'https://[fec0::1]/avatar.png',
      'https://[::ffff:127.0.0.1]/avatar.png',
      'https://printer.local/avatar.png',
      'https://metadata.internal/avatar.png',
    ];

    for (let idx = 0; idx < ssrfTargets.length; idx++) {
      const target = ssrfTargets[idx]!;
      let fetchedTarget = false;
      const ssrfFetcher: typeof fetch = async (input) => {
        const url = requestUrl(input);
        if (url.startsWith('https://api.github.com/users/')) {
          return new Response(JSON.stringify({ avatar_url: target }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        fetchedTarget = true;
        return new Response(toArrayBuffer(makePng(idx)), {
          status: 200,
          headers: { 'Content-Type': 'image/png' },
        });
      };

      const res = await syncSingleHandle(testEnv, 'github', `ssrf_${idx}`, ssrfFetcher);
      expect(res.status, `SSRF target should be blocked: ${target}`).toBe('error');
      expect(fetchedTarget, `Must not fetch blocked URL: ${target}`).toBe(false);
    }

    // Also block redirect-to-SSRF
    let hitRedirectTarget = false;
    const redirectSsrfRes = await syncSingleHandle(
      testEnv,
      'instagram',
      'redirect_ssrf',
      async (input) => {
        const url = requestUrl(input);
        if (url.includes('unavatar.io')) {
          return new Response(null, {
            status: 302,
            headers: { Location: 'https://169.254.169.254/secret.png' },
          });
        }
        hitRedirectTarget = true;
        return new Response(toArrayBuffer(makePng(1)), {
          status: 200,
          headers: { 'Content-Type': 'image/png' },
        });
      },
    );
    expect(redirectSsrfRes.status).toBe('error');
    expect(hitRedirectTarget).toBe(false);

    const listed = await env.MEDIA.list({ prefix: 'avatars/' });
    expect(listed.objects).toHaveLength(0);
  });

  it('marks existing avatar stale on upstream 500/429 while preserving r2_key so config hydration still serves it', async () => {
    vi.useFakeTimers();
    const testEnv = makeTestEnv();

    vi.setSystemTime(new Date('2026-12-26T08:00:00.000Z'));
    const okRow = await syncSingleHandle(
      testEnv,
      'github',
      'ths04mdat',
      async (input) => {
        const url = requestUrl(input);
        if (url === 'https://api.github.com/users/ths04mdat') {
          return new Response(
            JSON.stringify({ avatar_url: 'https://avatars.githubusercontent.com/u/123?v=4' }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response(toArrayBuffer(makePng(0x55)), {
          status: 200,
          headers: { 'Content-Type': 'image/png' },
        });
      },
    );
    expect(okRow.status).toBe('ok');

    // Upstream 500 -> stale, r2_key & lastChangedAt preserved
    vi.setSystemTime(new Date('2026-12-26T14:00:00.000Z'));
    const stale500 = await syncSingleHandle(
      testEnv,
      'github',
      'ths04mdat',
      async () => new Response('Server Error', { status: 500 }),
    );
    expect(stale500.status).toBe('stale');
    expect(stale500.r2Key).toBe(okRow.r2Key);
    expect(stale500.lastChangedAt).toBe('2026-12-26T08:00:00.000Z');
    expect(stale500.lastCheckedAt).toBe('2026-12-26T14:00:00.000Z');

    // Upstream 429 -> stays stale, r2_key preserved
    vi.setSystemTime(new Date('2026-12-26T20:00:00.000Z'));
    const stale429 = await syncSingleHandle(
      testEnv,
      'github',
      'ths04mdat',
      async () => new Response('Too Many Requests', { status: 429 }),
    );
    expect(stale429.status).toBe('stale');
    expect(stale429.r2Key).toBe(okRow.r2Key);

    const record = await getConfig(env.DB, 'published');
    const hydrated = await applySyncedAvatarsToConfig(env.DB, record.config);
    const ghItem = hydrated.sections
      .flatMap((s) => s.items)
      .find((item) => item.id === 'item-github');
    expect(ghItem?.thumbnailUrl).toBe(`/media/${okRow.r2Key}`);
    expect(ghItem?.connectedAccount?.lastSyncedAt).toBe('2026-12-26T08:00:00.000Z');
  });

  it('rejects malformed handles without calling fetcher', async () => {
    const fetcher = vi.fn<typeof fetch>();
    const res = await syncSingleHandle(makeTestEnv(), 'github', '../evil/path', fetcher);
    expect(res.status).toBe('error');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('extracts Telegram og:image directly, falls back to unavatar on generic Telegram logo, forwards UNAVATAR_API_KEY, and fails fast on unsupported locket', async () => {
    const testEnv = makeTestEnv({ UNAVATAR_API_KEY: 'unavatar-secret-key' });

    // 1) Telegram real avatar via t.me og:image
    const tgRes = await syncSingleHandle(testEnv, 'telegram', '@ths04mdat', async (input) => {
      const url = requestUrl(input);
      if (url === 'https://t.me/ths04mdat') {
        return new Response(
          '<html><head><meta property="og:image" content="https://cdn4.telesco.pe/file/avatar-real.jpg?size=1&amp;v=2" /></head></html>',
          { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
        );
      }
      if (url === 'https://cdn4.telesco.pe/file/avatar-real.jpg?size=1&v=2') {
        return new Response(toArrayBuffer(makeJpeg(0x61)), {
          status: 200,
          headers: { 'Content-Type': 'image/jpeg' },
        });
      }
      return new Response('Not Found', { status: 404 });
    });
    expect(tgRes.status).toBe('ok');
    expect(tgRes.sourceProvider).toBe('telegram-og');
    expect(tgRes.r2Key).toMatch(/^avatars\/telegram-ths04mdat-[a-f0-9]{8}\.jpeg$/);

    // 2) Telegram generic logo -> falls back to unavatar with x-api-key header
    let receivedUnavatarKey: string | null = null;
    const tgFallbackRes = await syncSingleHandle(
      testEnv,
      'telegram',
      'generic_user',
      async (input, init) => {
        const url = requestUrl(input);
        if (url === 'https://t.me/generic_user') {
          return new Response(
            '<html><head><meta property="og:image" content="https://telegram.org/img/t_logo_2x.png" /></head></html>',
            { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
          );
        }
        if (url === 'https://unavatar.io/telegram/generic_user') {
          receivedUnavatarKey = new Headers(init?.headers).get('x-api-key');
          return new Response(toArrayBuffer(makePng(0x62)), {
            status: 200,
            headers: { 'Content-Type': 'image/png' },
          });
        }
        return new Response('Not Found', { status: 404 });
      },
    );
    expect(tgFallbackRes.status).toBe('ok');
    expect(tgFallbackRes.sourceProvider).toBe('unavatar');
    expect(receivedUnavatarKey).toBe('unavatar-secret-key');

    // 3) Locket fails fast with explanatory errorReason without calling network
    const locketFetcher = vi.fn<typeof fetch>();
    const locketRes = await syncSingleHandle(testEnv, 'locket', 'mdat0409', locketFetcher);
    expect(locketRes.status).toBe('error');
    expect(locketRes.r2Key).toBe('');
    expect(locketRes.errorReason).toMatch(/locket/i);
    expect(locketFetcher).not.toHaveBeenCalled();
  });
});

describe('Live widgets service (Spotify 60s KV + GitHub 6h KV)', () => {
  it('returns null for Spotify when secrets are unset and caches 60s in KV when configured', async () => {
    const unusedFetcher = vi.fn<typeof fetch>();
    const unsetEnv = makeTestEnv({
      SPOTIFY_CLIENT_ID: undefined,
      SPOTIFY_CLIENT_SECRET: undefined,
      SPOTIFY_REFRESH_TOKEN: undefined,
    });
    expect(await getSpotifyWidget(unsetEnv, unusedFetcher)).toBeNull();
    expect(unusedFetcher).not.toHaveBeenCalled();

    const spotifyEnv = makeTestEnv({
      SPOTIFY_CLIENT_ID: 'cid',
      SPOTIFY_CLIENT_SECRET: 'csecret',
      SPOTIFY_REFRESH_TOKEN: 'rtoken',
    });

    const putSpy = vi.spyOn(env.CACHE, 'put');
    const fetcher = vi.fn<typeof fetch>(async (input, init) => {
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      const url = requestUrl(input);
      if (url === 'https://accounts.spotify.com/api/token') {
        return new Response(JSON.stringify({ access_token: 'tok-123' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === 'https://api.spotify.com/v1/me/player/currently-playing') {
        return new Response(
          JSON.stringify({
            is_playing: true,
            item: {
              name: 'Nơi Này Có Anh',
              artists: [{ name: 'Sơn Tùng M-TP' }],
              album: {
                name: 'm-tp',
                images: [{ url: 'https://i.scdn.co/image/cover.jpg' }],
              },
              external_urls: { spotify: 'https://open.spotify.com/track/abc123' },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('Not Found', { status: 404 });
    });

    const first = await getSpotifyWidget(spotifyEnv, fetcher);
    expect(first).toEqual({
      isPlaying: true,
      trackName: 'Nơi Này Có Anh',
      artistName: 'Sơn Tùng M-TP',
      albumName: 'm-tp',
      albumArtUrl: 'https://i.scdn.co/image/cover.jpg',
      trackUrl: 'https://open.spotify.com/track/abc123',
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(putSpy).toHaveBeenCalledWith('widget:spotify:v1', expect.any(String), {
      expirationTtl: 60,
    });

    // Second call served from KV cache -> 0 extra fetches
    const second = await getSpotifyWidget(spotifyEnv, fetcher);
    expect(second).toEqual(first);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('negative-caches Spotify empty/error responses for 60s with timeout signal', async () => {
    const putSpy = vi.spyOn(env.CACHE, 'put');
    const spotifyEnv = makeTestEnv({
      SPOTIFY_CLIENT_ID: 'cid',
      SPOTIFY_CLIENT_SECRET: 'csecret',
      SPOTIFY_REFRESH_TOKEN: 'rtoken',
    });

    const failingFetcher = vi.fn<typeof fetch>(async (_input, init) => {
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      return new Response('Upstream error', { status: 500 });
    });

    expect(await getSpotifyWidget(spotifyEnv, failingFetcher)).toBeNull();
    expect(failingFetcher).toHaveBeenCalledTimes(1);
    expect(putSpy).toHaveBeenCalledWith(
      'widget:spotify:v1',
      JSON.stringify({ empty: true }),
      { expirationTtl: 60 },
    );

    // Subsequent immediate call served from negative KV sentinel -> 0 extra fetches
    expect(await getSpotifyWidget(spotifyEnv, failingFetcher)).toBeNull();
    expect(failingFetcher).toHaveBeenCalledTimes(1);
  });

  it('caches GitHub snapshot for 6h in KV and negative-caches 429 rate limits for 120s', async () => {
    const putSpy = vi.spyOn(env.CACHE, 'put');
    const testEnv = makeTestEnv({ GITHUB_TOKEN: 'gh-test-token' });

    const rateLimitedFetcher = vi.fn<typeof fetch>(async (_input, init) => {
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      return new Response('Rate limit exceeded', { status: 429 });
    });
    expect(await getGitHubSnapshot(testEnv, 'ths04mdat', rateLimitedFetcher)).toBeNull();
    expect(rateLimitedFetcher).toHaveBeenCalledTimes(2);
    // Negative sentinel cached for 120s (NOT 21600s)
    expect(putSpy).toHaveBeenCalledWith(
      'widget:github:v1:ths04mdat',
      JSON.stringify({ empty: true }),
      { expirationTtl: 120 },
    );
    expect(putSpy).not.toHaveBeenCalledWith(
      'widget:github:v1:ths04mdat',
      expect.any(String),
      { expirationTtl: 21600 },
    );

    // Subsequent immediate call hits negative sentinel without re-fetching upstream
    expect(await getGitHubSnapshot(testEnv, 'ths04mdat', rateLimitedFetcher)).toBeNull();
    expect(rateLimitedFetcher).toHaveBeenCalledTimes(2);

    // Clear negative sentinel before verifying positive 6h caching
    await env.CACHE.delete('widget:github:v1:ths04mdat');
    putSpy.mockClear();

    const okFetcher = vi.fn<typeof fetch>(async (input, init) => {
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      const url = requestUrl(input);
      if (url === 'https://api.github.com/users/ths04mdat') {
        return new Response(
          JSON.stringify({
            login: 'ths04mdat',
            html_url: 'https://github.com/ths04mdat',
            public_repos: 18,
            followers: 42,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.startsWith('https://api.github.com/users/ths04mdat/repos')) {
        return new Response(
          JSON.stringify([
            {
              name: 'HowDidWeGetHere',
              description: 'Bio-link hub',
              html_url: 'https://github.com/ths04mdat/HowDidWeGetHere',
              stargazers_count: 12,
              language: 'TypeScript',
            },
            {
              name: 'dynamic-island-android',
              description: 'Compose island',
              html_url: 'https://github.com/ths04mdat/dynamic-island-android',
              stargazers_count: 30,
              language: 'Kotlin',
            },
            {
              name: 'chalk-utils',
              description: 'Helpers',
              html_url: 'https://github.com/ths04mdat/chalk-utils',
              stargazers_count: 5,
              language: 'TypeScript',
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('Not Found', { status: 404 });
    });

    const first = await getGitHubSnapshot(testEnv, 'ths04mdat', okFetcher);
    expect(first).toEqual({
      username: 'ths04mdat',
      profileUrl: 'https://github.com/ths04mdat',
      publicRepos: 18,
      followers: 42,
      topLanguages: ['TypeScript', 'Kotlin'],
      repos: [
        {
          name: 'dynamic-island-android',
          description: 'Compose island',
          url: 'https://github.com/ths04mdat/dynamic-island-android',
          stars: 30,
          language: 'Kotlin',
        },
        {
          name: 'HowDidWeGetHere',
          description: 'Bio-link hub',
          url: 'https://github.com/ths04mdat/HowDidWeGetHere',
          stars: 12,
          language: 'TypeScript',
        },
        {
          name: 'chalk-utils',
          description: 'Helpers',
          url: 'https://github.com/ths04mdat/chalk-utils',
          stars: 5,
          language: 'TypeScript',
        },
      ],
    });
    expect(okFetcher).toHaveBeenCalledTimes(2);
    expect(putSpy).toHaveBeenCalledWith('widget:github:v1:ths04mdat', expect.any(String), {
      expirationTtl: 21600,
    });

    // Cached hit -> 0 extra fetches
    const second = await getGitHubSnapshot(testEnv, 'THS04MDAT', okFetcher);
    expect(second).toEqual(first);
    expect(okFetcher).toHaveBeenCalledTimes(2);
  });
});

describe('Public bootstrap and Edge HTML hydration', () => {
  it('hydrates synced /media/avatars/... URL and liveWidgets into /api/public/bootstrap and HTML script payload', async () => {
    const initial = await getConfig(env.DB, 'published');
    const updated = structuredClone(initial.config);
    updated.liveWidgets = {
      spotifyEnabled: true,
      spotifyMode: 'recent',
      githubEnabled: true,
      githubUsername: 'ths04mdat',
    };
    await saveDraftConfig(env.DB, updated);
    await publishDraftConfig(env.DB, 'Enable live widgets');

    const externalFetcher: typeof fetch = async (input) => {
      const url = requestUrl(input);
      if (url === 'https://unavatar.io/instagram/ths04.mdat__') {
        return new Response(toArrayBuffer(makeGif(0x9a)), {
          status: 200,
          headers: { 'Content-Type': 'image/gif' },
        });
      }
      if (url === 'https://accounts.spotify.com/api/token') {
        return new Response(JSON.stringify({ access_token: 'tok-boot' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === 'https://api.spotify.com/v1/me/player/currently-playing') {
        return new Response(null, { status: 204 });
      }
      if (url.startsWith('https://api.spotify.com/v1/me/player/recently-played')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                played_at: '2026-12-26T09:00:00.000Z',
                track: {
                  name: 'Em Gái Mưa',
                  artists: [{ name: 'Hương Tràm' }],
                  album: {
                    name: 'Single',
                    images: [{ url: 'https://i.scdn.co/image/recent.jpg' }],
                  },
                  external_urls: { spotify: 'https://open.spotify.com/track/xyz' },
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url === 'https://api.github.com/users/ths04mdat') {
        return new Response(
          JSON.stringify({
            login: 'ths04mdat',
            html_url: 'https://github.com/ths04mdat',
            public_repos: 10,
            followers: 25,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.startsWith('https://api.github.com/users/ths04mdat/repos')) {
        return new Response(
          JSON.stringify([
            {
              name: 'HowDidWeGetHere',
              description: 'Hub',
              html_url: 'https://github.com/ths04mdat/HowDidWeGetHere',
              stargazers_count: 8,
              language: 'TypeScript',
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('Not Found', { status: 404 });
    };

    const testEnv = makeTestEnv({
      SPOTIFY_CLIENT_ID: 'cid',
      SPOTIFY_CLIENT_SECRET: 'csecret',
      SPOTIFY_REFRESH_TOKEN: 'rtoken',
    });

    const synced = await syncSingleHandle(testEnv, 'instagram', 'ths04.mdat__', externalFetcher);
    expect(synced.status).toBe('ok');

    const app = createApp({ externalFetcher });

    const bootRes = await app.fetch(
      new Request('https://ths04.id.vn/api/public/bootstrap'),
      testEnv,
    );
    expect(bootRes.status).toBe(200);
    const bootJson = (await bootRes.json()) as {
      config: {
        sections: Array<{
          items: Array<{
            id: string;
            thumbnailUrl?: string;
            fallbackThumbnailUrl?: string;
            connectedAccount?: { lastSyncedAt?: string };
          }>;
        }>;
      };
      liveWidgets: {
        spotify: { isPlaying: boolean; trackName: string; playedAt?: string } | null;
        github: { username: string; publicRepos: number } | null;
      };
    };

    const igItem = bootJson.config.sections
      .flatMap((s) => s.items)
      .find((item) => item.id === 'item-instagram');
    expect(igItem?.thumbnailUrl).toBe(`/media/${synced.r2Key}`);
    expect(igItem?.fallbackThumbnailUrl).toBe('/assets/media/instagram-featured.jpeg');
    expect(igItem?.connectedAccount?.lastSyncedAt).toBe(synced.lastChangedAt);
    expect(bootJson.liveWidgets.spotify).toMatchObject({
      isPlaying: false,
      trackName: 'Em Gái Mưa',
      playedAt: '2026-12-26T09:00:00.000Z',
    });
    expect(bootJson.liveWidgets.github).toMatchObject({
      username: 'ths04mdat',
      publicRepos: 10,
    });

    // Edge HTML bootstrap payload must also contain hydrated thumbnailUrl & liveWidgets
    const html = await (await app.fetch(new Request('https://ths04.id.vn/'), testEnv)).text();
    const match = html.match(
      /<script id="hwgh-bootstrap" type="application\/json">([\s\S]*?)<\/script>/,
    );
    expect(match).toBeTruthy();
    const parsedHtmlBoot = JSON.parse(match![1]!) as typeof bootJson;
    const igHtmlItem = parsedHtmlBoot.config.sections
      .flatMap((s) => s.items)
      .find((item) => item.id === 'item-instagram');
    expect(igHtmlItem?.thumbnailUrl).toBe(`/media/${synced.r2Key}`);
    expect(parsedHtmlBoot.liveWidgets.github?.username).toBe('ths04mdat');
    expect(parsedHtmlBoot.liveWidgets.spotify?.trackName).toBe('Em Gái Mưa');
  });
});
