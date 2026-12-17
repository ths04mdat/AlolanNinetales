import { afterEach, describe, expect, it, vi } from 'vitest';
import seedConfigJson from '../test/fixtures/seed.profile.config.json';
import { resolveAssetUrl } from './configValidation';
import type { LiveSyncEntry, ProfileConfig } from '../types/config';
import {
  applyLiveSyncToConfig,
  buildPublicAvatarUrl,
  extractSocialFromUrl,
  fetchLiveSyncSnapshot,
  verifyAndFetchConnection,
} from './socialSync';

const seedConfig = seedConfigJson as ProfileConfig;

function cloneSeedConfig(): ProfileConfig {
  return JSON.parse(JSON.stringify(seedConfig)) as ProfileConfig;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('socialSync', () => {
  describe('buildPublicAvatarUrl', () => {
    it('builds safe HTTPS avatar URLs for all supported platforms', () => {
      expect(buildPublicAvatarUrl('github', 'ths04mdat')).toMatch(
        /^https:\/\/(?:avatars\.githubusercontent\.com|unavatar\.io\/github)\/ths04mdat/i,
      );
      expect(buildPublicAvatarUrl('facebook', 'mdatchuyenhoa')).toBe(
        'https://unavatar.io/facebook/mdatchuyenhoa',
      );
      expect(buildPublicAvatarUrl('instagram', '@ths04.mdat__')).toBe(
        'https://unavatar.io/instagram/ths04.mdat__',
      );
      expect(buildPublicAvatarUrl('tiktok', '@ths04.mdat__')).toBe(
        'https://unavatar.io/tiktok/ths04.mdat__',
      );
      expect(buildPublicAvatarUrl('youtube', 'UCi3GeTmqiImBannM0-dm-zA')).toBe(
        'https://unavatar.io/youtube/UCi3GeTmqiImBannM0-dm-zA',
      );
      expect(buildPublicAvatarUrl('threads', '@ths04.mdat__')).toBe(
        'https://unavatar.io/threads/ths04.mdat__',
      );
      expect(buildPublicAvatarUrl('x', '@ths04mdat')).toBe(
        'https://unavatar.io/x/ths04mdat',
      );
      expect(buildPublicAvatarUrl('twitter', 'ths04mdat')).toBe(
        'https://unavatar.io/x/ths04mdat',
      );
      expect(buildPublicAvatarUrl('reddit', 'ths04mdat')).toBe(
        'https://unavatar.io/reddit/ths04mdat',
      );
      expect(buildPublicAvatarUrl('telegram', 'ths04mdat')).toBe(
        'https://unavatar.io/telegram/ths04mdat',
      );
    });

    it('rejects empty, malformed, dot-only, path-traversal, and malicious handles or unknown platforms', () => {
      expect(buildPublicAvatarUrl('instagram', '')).toBeNull();
      expect(buildPublicAvatarUrl('instagram', '   ')).toBeNull();
      expect(buildPublicAvatarUrl('instagram', '@')).toBeNull();
      expect(buildPublicAvatarUrl('github', '.')).toBeNull();
      expect(buildPublicAvatarUrl('github', './')).toBeNull();
      expect(buildPublicAvatarUrl('github', '@.')).toBeNull();
      expect(buildPublicAvatarUrl('github', '...')).toBeNull();
      expect(buildPublicAvatarUrl('github', '../evil')).toBeNull();
      expect(buildPublicAvatarUrl('github', 'user/extra')).toBeNull();
      expect(buildPublicAvatarUrl('github', 'javascript:alert(1)')).toBeNull();
      expect(buildPublicAvatarUrl('x', 'user?redirect=evil')).toBeNull();
      expect(buildPublicAvatarUrl('unknown-platform', 'ths04mdat')).toBeNull();
    });
  });

  describe('extractSocialFromUrl', () => {
    it('extracts platform and handle from common profile URLs', () => {
      expect(extractSocialFromUrl('https://github.com/ths04mdat')).toEqual({
        platform: 'github',
        handle: 'ths04mdat',
      });
      expect(extractSocialFromUrl('https://www.instagram.com/ths04.mdat__')).toEqual({
        platform: 'instagram',
        handle: 'ths04.mdat__',
      });
      expect(extractSocialFromUrl('https://www.tiktok.com/@ths04.mdat__')).toEqual({
        platform: 'tiktok',
        handle: 'ths04.mdat__',
      });
      expect(
        extractSocialFromUrl('https://www.youtube.com/channel/UCi3GeTmqiImBannM0-dm-zA'),
      ).toEqual({
        platform: 'youtube',
        handle: 'UCi3GeTmqiImBannM0-dm-zA',
      });
      expect(extractSocialFromUrl('https://www.youtube.com/@ths04mdat')).toEqual({
        platform: 'youtube',
        handle: 'ths04mdat',
      });
      expect(extractSocialFromUrl('https://www.reddit.com/user/ths04mdat/')).toEqual({
        platform: 'reddit',
        handle: 'ths04mdat',
      });
      expect(extractSocialFromUrl('https://t.me/ths04mdat')).toEqual({
        platform: 'telegram',
        handle: 'ths04mdat',
      });
      expect(extractSocialFromUrl('https://x.com/ths04mdat')).toEqual({
        platform: 'x',
        handle: 'ths04mdat',
      });
      expect(extractSocialFromUrl('javascript:alert(1)')).toBeNull();
    });
  });

  describe('verifyAndFetchConnection', () => {
    it('verifies GitHub profiles via api.github.com and imports safe avatar, followers, and bio', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            avatar_url: 'https://avatars.githubusercontent.com/u/12345?v=4',
            followers: 42,
            bio: 'Buttercream coder',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

      const res = await verifyAndFetchConnection('github', '@ths04mdat');
      expect(fetchSpy).toHaveBeenCalledWith(
        'https://api.github.com/users/ths04mdat',
        expect.objectContaining({ headers: expect.any(Object) }),
      );
      expect(res).toMatchObject({
        ok: true,
        avatarUrl: 'https://avatars.githubusercontent.com/u/12345?v=4',
        followersCount: 42,
        displayBio: 'Buttercream coder',
        source: 'github',
      });
    });

    it('rejects unsafe avatar URLs and negative follower counts from external APIs', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            avatar_url: 'javascript:alert(1)',
            followers: -10,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

      const res = await verifyAndFetchConnection('github', 'ths04mdat');
      expect(res.ok).toBe(true);
      expect(res.avatarUrl).not.toMatch(/^javascript:/i);
      expect(res.avatarUrl).toMatch(/^https:\/\//i);
      expect(res.followersCount).toBeUndefined();
    });

    it('verifies Reddit profiles via reddit.com/user/<handle>/about.json', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              icon_img: 'https://styles.redditmedia.com/t5_avatar.png',
              subreddit: {
                subscribers: 19,
                public_description: 'Reddit bio',
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

      const res = await verifyAndFetchConnection('reddit', 'ths04mdat');
      expect(res).toMatchObject({
        ok: true,
        avatarUrl: 'https://styles.redditmedia.com/t5_avatar.png',
        followersCount: 19,
        displayBio: 'Reddit bio',
        source: 'reddit',
      });
    });

    it('returns ok: false on GitHub 404 and falls back cleanly on network throws or CORS blocks', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response('Not Found', { status: 404 }),
      );
      const notFound = await verifyAndFetchConnection('github', 'nonexistent-user-xyz');
      expect(notFound.ok).toBe(false);

      vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('CORS blocked'));
      const fallback = await verifyAndFetchConnection('reddit', 'ths04mdat');
      expect(fallback.ok).toBe(true);
      expect(fallback.avatarUrl).toBe('https://unavatar.io/reddit/ths04mdat');
      expect(fallback.source).toBe('unavatar');
    });

    it('returns unavatar result for social platforms without open browser follower APIs', async () => {
      const res = await verifyAndFetchConnection('instagram', '@ths04.mdat__');
      expect(res).toMatchObject({
        ok: true,
        avatarUrl: 'https://unavatar.io/instagram/ths04.mdat__',
        source: 'unavatar',
      });
    });
  });

  describe('fetchLiveSyncSnapshot', () => {
    it('fetches cache-busted ./assets/live-sync.json, customSyncEndpoint, GitHub, and Reddit APIs', async () => {
      const cfg = cloneSeedConfig();
      cfg.syncSettings = {
        autoSyncOnLoad: true,
        staticSyncPath: './assets/live-sync.json',
        customSyncEndpoint: 'https://sync.example.com/live.json',
      };
      cfg.followers.push({
        id: 'followers-github',
        platform: 'github',
        displayName: 'GitHub',
        count: 10,
        unit: 'followers',
        url: 'https://github.com/ths04mdat',
        connectedAccount: {
          platform: 'github',
          handle: 'ths04mdat',
          confirmed: true,
          autoSyncAvatar: true,
          autoSyncFollowers: true,
        },
      });
      cfg.sections[0].items[7].connectedAccount = {
        platform: 'reddit',
        handle: 'ths04mdat',
        confirmed: true,
        autoSyncAvatar: true,
        autoSyncFollowers: false,
      };

      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
        const url = String(input);
        if (url.startsWith(`${resolveAssetUrl('./assets/live-sync.json')}?t=`)) {
          return new Response(
            JSON.stringify({
              updatedAt: '2026-12-17T06:00:00.000Z',
              accounts: {
                'instagram:ths04.mdat__': {
                  key: 'instagram:ths04.mdat__',
                  platform: 'instagram',
                  handle: 'ths04.mdat__',
                  avatarUrl: 'https://cdn.example.com/ig-live.jpg',
                  followersCount: 175,
                  updatedAt: '2026-12-17T06:00:00.000Z',
                  source: 'meta-graph',
                },
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        if (url.startsWith('https://sync.example.com/live.json?t=')) {
          return new Response(
            JSON.stringify({
              updatedAt: '2026-12-17T06:05:00.000Z',
              accounts: {
                'tiktok:ths04.mdat__': {
                  key: 'tiktok:ths04.mdat__',
                  platform: 'tiktok',
                  handle: 'ths04.mdat__',
                  followersCount: 120,
                  updatedAt: '2026-12-17T06:05:00.000Z',
                  source: 'custom',
                },
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        if (url === 'https://api.github.com/users/ths04mdat') {
          return new Response(
            JSON.stringify({
              avatar_url: 'https://avatars.githubusercontent.com/u/999?v=4',
              followers: 88,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        if (url === 'https://www.reddit.com/user/ths04mdat/about.json') {
          return new Response(
            JSON.stringify({
              data: {
                icon_img: 'https://styles.redditmedia.com/reddit-live.png',
                subreddit: { subscribers: 5 },
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response('Not found', { status: 404 });
      });

      const snapshot = await fetchLiveSyncSnapshot(cfg);

      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringMatching(/assets\/live-sync\.json\?t=\d+$/),
        expect.any(Object),
      );
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringMatching(/^https:\/\/sync\.example\.com\/live\.json\?t=\d+$/),
        expect.any(Object),
      );
      expect(snapshot['instagram:ths04.mdat__']).toMatchObject({
        avatarUrl: 'https://cdn.example.com/ig-live.jpg',
        followersCount: 175,
      });
      expect(snapshot['tiktok:ths04.mdat__']).toMatchObject({
        followersCount: 120,
      });
      expect(snapshot['github:ths04mdat']).toMatchObject({
        avatarUrl: 'https://avatars.githubusercontent.com/u/999?v=4',
        followersCount: 88,
        source: 'github',
      });
      expect(snapshot['reddit:ths04mdat']).toMatchObject({
        avatarUrl: 'https://styles.redditmedia.com/reddit-live.png',
        followersCount: 5,
        source: 'reddit',
      });
    });

    it('rejects unsafe URLs, malicious custom endpoints, and negative/NaN follower counts, and degrades silently on errors/abort', async () => {
      const cfg = cloneSeedConfig();
      cfg.syncSettings = {
        autoSyncOnLoad: true,
        staticSyncPath: './assets/live-sync.json',
        customSyncEndpoint: 'javascript:alert(1)',
      };

      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
        const url = String(input);
        if (url.startsWith(`${resolveAssetUrl('./assets/live-sync.json')}?t=`)) {
          return new Response(
            JSON.stringify({
              updatedAt: '2026-12-17T06:00:00.000Z',
              accounts: {
                'instagram:ths04.mdat__': {
                  key: 'instagram:ths04.mdat__',
                  platform: 'instagram',
                  handle: 'ths04.mdat__',
                  avatarUrl: 'data:text/html,<script>alert(1)</script>',
                  followersCount: -50,
                  updatedAt: '2026-12-17T06:00:00.000Z',
                  source: 'evil',
                },
                'tiktok:ths04.mdat__': {
                  key: 'tiktok:ths04.mdat__',
                  platform: 'tiktok',
                  handle: 'ths04.mdat__',
                  avatarUrl: 'javascript:alert(1)',
                  followersCount: Number.NaN,
                  updatedAt: '2026-12-17T06:00:00.000Z',
                  source: 'evil',
                },
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        throw new Error('Unexpected fetch');
      });

      const sanitizedSnapshot = await fetchLiveSyncSnapshot(cfg);
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(sanitizedSnapshot['instagram:ths04.mdat__']?.avatarUrl).toBeUndefined();
      expect(sanitizedSnapshot['instagram:ths04.mdat__']?.followersCount).toBeUndefined();
      expect(sanitizedSnapshot['tiktok:ths04.mdat__']?.avatarUrl).toBeUndefined();
      expect(sanitizedSnapshot['tiktok:ths04.mdat__']?.followersCount).toBeUndefined();

      // HTTP 500, malformed JSON, network throw, and AbortError all return {} cleanly
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('Server Error', { status: 500 }));
      await expect(fetchLiveSyncSnapshot(cfg)).resolves.toEqual({});

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response('{not-valid-json', { status: 200 }),
      );
      await expect(fetchLiveSyncSnapshot(cfg)).resolves.toEqual({});

      vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'));
      await expect(fetchLiveSyncSnapshot(cfg)).resolves.toEqual({});

      const controller = new AbortController();
      controller.abort();
      await expect(fetchLiveSyncSnapshot(cfg, controller.signal)).resolves.toEqual({});
    });
  });

  describe('applyLiveSyncToConfig', () => {
    it('updates confirmed links, profile avatar, and follower accounts while preserving local fallbacks and non-connected entries', () => {
      const cfg = cloneSeedConfig();
      cfg.profile.connectedAvatar = {
        platform: 'instagram',
        handle: 'ths04.mdat__',
        confirmed: true,
        autoSyncAvatar: true,
      };
      // Connect Facebook link (autoSyncAvatar: true) and leave Instagram link unconnected
      cfg.sections[0].items[1].connectedAccount = {
        platform: 'facebook',
        handle: 'mdatchuyenhoa',
        confirmed: true,
        autoSyncAvatar: true,
      };

      const snapshot: Record<string, LiveSyncEntry> = {
        'instagram:ths04.mdat__': {
          key: 'instagram:ths04.mdat__',
          platform: 'instagram',
          handle: 'ths04.mdat__',
          avatarUrl: 'https://cdn.example.com/ig-avatar.jpg',
          followersCount: 190,
          updatedAt: '2026-12-17T07:00:00.000Z',
          source: 'meta-graph',
        },
        'facebook:mdatchuyenhoa': {
          key: 'facebook:mdatchuyenhoa',
          platform: 'facebook',
          handle: 'mdatchuyenhoa',
          avatarUrl: 'https://cdn.example.com/fb-avatar.jpg',
          updatedAt: '2026-12-17T07:00:00.000Z',
          source: 'unavatar',
        },
        'github:ths04mdat': {
          key: 'github:ths04mdat',
          platform: 'github',
          handle: 'ths04mdat',
          avatarUrl: 'https://avatars.githubusercontent.com/u/1?v=4',
          followersCount: 77,
          updatedAt: '2026-12-17T07:00:00.000Z',
          source: 'github',
        },
      };

      const updated = applyLiveSyncToConfig(cfg, snapshot);

      // Profile avatar updated & original ./assets/media/avatar.gif preserved as fallbackAvatarUrl
      expect(updated.profile.avatarUrl).toBe('https://cdn.example.com/ig-avatar.jpg');
      expect(updated.profile.fallbackAvatarUrl).toBe('./assets/media/avatar.gif');
      expect(updated.profile.connectedAvatar?.lastSyncedAt).toBe('2026-12-17T07:00:00.000Z');

      // Confirmed-connected Facebook link updated & original local fallback preserved
      expect(updated.sections[0].items[1].thumbnailUrl).toBe('https://cdn.example.com/fb-avatar.jpg');
      expect(updated.sections[0].items[1].fallbackThumbnailUrl).toBe('./assets/media/facebook.jpeg');

      // Unconnected Instagram link remains untouched
      expect(updated.sections[0].items[0].thumbnailUrl).toBe('./assets/media/instagram-featured.jpeg');
      expect(updated.sections[0].items[0].fallbackThumbnailUrl).toBeUndefined();

      // GitHub link has autoSyncAvatar: false -> keeps monochrome Octocat icon without forcing thumbnailUrl
      const githubItem = updated.sections[2].items[0];
      expect(githubItem.title).toBe('GitHub');
      expect(githubItem.thumbnailUrl).toBeUndefined();
      expect(githubItem.icon).toBe('github');

      // Confirmed-connected Instagram follower account updates count and avatarUrl
      expect(updated.followers[0].count).toBe(190);
      expect(updated.followers[0].avatarUrl).toBe('https://cdn.example.com/ig-avatar.jpg');
      expect(updated.followers[0].connectedAccount?.lastSyncedAt).toBe('2026-12-17T07:00:00.000Z');
      // TikTok unchanged (not in snapshot)
      expect(updated.followers[1].count).toBe(113);
    });

    it('never applies unsafe avatar URLs or negative follower counts from an untrusted snapshot', () => {
      const cfg = cloneSeedConfig();
      const unsafeSnapshot: Record<string, LiveSyncEntry> = {
        'instagram:ths04.mdat__': {
          key: 'instagram:ths04.mdat__',
          platform: 'instagram',
          handle: 'ths04.mdat__',
          avatarUrl: 'javascript:alert(1)',
          followersCount: -999,
          updatedAt: '2026-12-17T07:00:00.000Z',
          source: 'malicious',
        },
      };

      const result = applyLiveSyncToConfig(cfg, unsafeSnapshot);
      expect(result.followers[0].count).toBe(168);
      expect(result.followers[0].avatarUrl).toBeUndefined();
    });
  });
});
