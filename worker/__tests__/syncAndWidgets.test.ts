import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { createApp } from '../index';
import type { Env } from '../types';
import { getConfig, publishDraftConfig, saveDraftConfig } from '../services/configRepo';
import { getGitHubSnapshot, getSpotifyWidget } from '../services/liveWidgetsService';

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
    env.DB.prepare('DELETE FROM site_configs'),
    env.DB.prepare('DELETE FROM config_revisions'),
  ]);
  await clearKv();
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

    expect(await getGitHubSnapshot(testEnv, 'ths04mdat', rateLimitedFetcher)).toBeNull();
    expect(rateLimitedFetcher).toHaveBeenCalledTimes(2);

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

    const second = await getGitHubSnapshot(testEnv, 'THS04MDAT', okFetcher);
    expect(second).toEqual(first);
    expect(okFetcher).toHaveBeenCalledTimes(2);
  });
});

describe('Public bootstrap and Edge HTML hydration', () => {
  it('hydrates liveWidgets into /api/public/bootstrap and HTML script payload without overriding uploaded thumbnails', async () => {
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

    const app = createApp({ externalFetcher });

    const bootRes = await app.fetch(
      new Request('https://ths04.id.vn/api/public/bootstrap'),
      testEnv,
    );
    expect(bootRes.status).toBe(200);
    const bootJson = (await bootRes.json()) as {
      config: { sections: Array<{ items: Array<{ id: string; thumbnailUrl?: string }> }> };
      liveWidgets: {
        spotify: { isPlaying: boolean; trackName: string; playedAt?: string } | null;
        github: { username: string; publicRepos: number } | null;
      };
    };

    const igItem = bootJson.config.sections
      .flatMap((s) => s.items)
      .find((item) => item.id === 'item-instagram');
    expect(igItem?.thumbnailUrl).toBe('/assets/media/instagram-featured.jpeg');
    expect(bootJson.liveWidgets.spotify).toMatchObject({
      isPlaying: false,
      trackName: 'Em Gái Mưa',
      playedAt: '2026-12-26T09:00:00.000Z',
    });
    expect(bootJson.liveWidgets.github).toMatchObject({
      username: 'ths04mdat',
      publicRepos: 10,
    });

    const html = await (await app.fetch(new Request('https://ths04.id.vn/'), testEnv)).text();
    const match = html.match(
      /<script id="hwgh-bootstrap" type="application\/json">([\s\S]*?)<\/script>/,
    );
    expect(match).toBeTruthy();
    const parsedHtmlBoot = JSON.parse(match![1]!) as typeof bootJson;
    expect(parsedHtmlBoot.liveWidgets.github?.username).toBe('ths04mdat');
    expect(parsedHtmlBoot.liveWidgets.spotify?.trackName).toBe('Em Gái Mưa');
  });
});
