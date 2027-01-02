import { describe, expect, it } from 'vitest';
import { createSeedSiteConfig } from '../../../shared/seedConfig';
import type { SyncedAvatarRow } from '../studioApiClient';
import {
  getAvatarPlatformHint,
  hydrateConfigWithSyncedAvatars,
  inferSocialAccountFromUrl,
  mergeSyncedAvatarRow,
  resolveAvatarTarget,
} from '../studioAvatarHelpers';

describe('inferSocialAccountFromUrl', () => {
  it('parses handles for supported social profile URLs and ignores non-profile paths', () => {
    expect(inferSocialAccountFromUrl('https://github.com/ths04mdat')).toEqual({
      platform: 'github',
      handle: 'ths04mdat',
    });
    expect(inferSocialAccountFromUrl('https://github.com/ths04mdat/dynamic-island-android')).toBeNull();

    expect(inferSocialAccountFromUrl('https://www.instagram.com/ths04.mdat__/')).toEqual({
      platform: 'instagram',
      handle: 'ths04.mdat__',
    });
    expect(inferSocialAccountFromUrl('https://www.instagram.com/reel/abc123/')).toBeNull();

    expect(inferSocialAccountFromUrl('https://www.facebook.com/mdatchuyenhoa')).toEqual({
      platform: 'facebook',
      handle: 'mdatchuyenhoa',
    });
    expect(inferSocialAccountFromUrl('https://www.facebook.com/watch/?v=123')).toBeNull();

    expect(inferSocialAccountFromUrl('https://www.tiktok.com/@ths04.mdat__')).toEqual({
      platform: 'tiktok',
      handle: 'ths04.mdat__',
    });

    expect(inferSocialAccountFromUrl('https://www.threads.com/@ths04.mdat__')).toEqual({
      platform: 'threads',
      handle: 'ths04.mdat__',
    });

    expect(inferSocialAccountFromUrl('https://www.youtube.com/@ths04mdat')).toEqual({
      platform: 'youtube',
      handle: 'ths04mdat',
    });
    expect(
      inferSocialAccountFromUrl('https://www.youtube.com/channel/UCi3GeTmqiImBannM0-dm-zA'),
    ).toEqual({
      platform: 'youtube',
      handle: 'UCi3GeTmqiImBannM0-dm-zA',
    });
    expect(
      inferSocialAccountFromUrl('https://youtube.com/playlist?list=PLKbdNhcZupNOQKh0SsXVhn1m6VMlJsdyf'),
    ).toBeNull();

    expect(inferSocialAccountFromUrl('https://t.me/ths04mdat')).toEqual({
      platform: 'telegram',
      handle: 'ths04mdat',
    });
    expect(inferSocialAccountFromUrl('https://t.me/+inviteSecret')).toBeNull();

    expect(inferSocialAccountFromUrl('https://www.reddit.com/user/ths04mdat/')).toEqual({
      platform: 'reddit',
      handle: 'ths04mdat',
    });
    expect(inferSocialAccountFromUrl('https://reddit.com/u/ths04mdat')).toEqual({
      platform: 'reddit',
      handle: 'ths04mdat',
    });

    expect(inferSocialAccountFromUrl('https://x.com/ths04mdat')).toEqual({
      platform: 'x',
      handle: 'ths04mdat',
    });
    expect(inferSocialAccountFromUrl('https://x.com/ths04mdat/status/123456')).toBeNull();

    expect(inferSocialAccountFromUrl('https://locket.cam/mdat0409')).toEqual({
      platform: 'locket',
      handle: 'mdat0409',
    });

    expect(inferSocialAccountFromUrl('javascript:alert(1)')).toBeNull();
    expect(inferSocialAccountFromUrl('mailto:contact@ths04.id.vn')).toBeNull();
  });
});

describe('resolveAvatarTarget & getAvatarPlatformHint', () => {
  it('prefers real connectedAccount, falls back to URL when handle is placeholder or absent, and flags unsupported platforms', () => {
    expect(
      resolveAvatarTarget({
        url: 'https://github.com/otheruser',
        connectedAccount: {
          platform: 'github',
          handle: '@ths04mdat',
          confirmed: true,
          autoSyncAvatar: false,
        },
      }),
    ).toEqual({ platform: 'github', handle: 'ths04mdat', source: 'connected' });

    expect(
      resolveAvatarTarget({
        url: 'https://www.instagram.com/real.user/',
        connectedAccount: {
          platform: 'instagram',
          handle: 'yourhandle',
          confirmed: false,
          autoSyncAvatar: false,
        },
      }),
    ).toEqual({ platform: 'instagram', handle: 'real.user', source: 'url' });

    expect(resolveAvatarTarget({ url: 'https://t.me/ths04mdat' })).toEqual({
      platform: 'telegram',
      handle: 'ths04mdat',
      source: 'url',
    });

    expect(getAvatarPlatformHint('locket').supported).toBe(false);
    expect(getAvatarPlatformHint('github').supported).toBe(true);
  });
});

describe('hydrateConfigWithSyncedAvatars & mergeSyncedAvatarRow', () => {
  it('hydrates ok/stale R2 avatars for Live Preview, ignores error/unsafe keys, and merges rows cleanly', () => {
    const seed = createSeedSiteConfig();
    const rows: SyncedAvatarRow[] = [
      {
        accountKey: 'instagram:ths04.mdat__',
        platform: 'instagram',
        handle: 'ths04.mdat__',
        r2Key: 'avatars/instagram-ths04-11223344.webp',
        contentType: 'image/webp',
        sourceHash: '11223344',
        sourceProvider: 'unavatar',
        lastCheckedAt: '2027-01-01T00:00:00.000Z',
        lastChangedAt: '2027-01-01T00:00:00.000Z',
        status: 'ok',
      },
      {
        accountKey: 'facebook:mdatchuyenhoa',
        platform: 'facebook',
        handle: 'mdatchuyenhoa',
        r2Key: '../unsafe.webp',
        contentType: 'image/webp',
        sourceHash: 'bad',
        sourceProvider: 'unavatar',
        lastCheckedAt: '2027-01-01T00:00:00.000Z',
        lastChangedAt: '2027-01-01T00:00:00.000Z',
        status: 'ok',
      },
      {
        accountKey: 'github:ths04mdat',
        platform: 'github',
        handle: 'ths04mdat',
        r2Key: '',
        contentType: '',
        sourceHash: null,
        sourceProvider: 'github-api',
        lastCheckedAt: '2027-01-01T00:00:00.000Z',
        lastChangedAt: '',
        status: 'error',
      },
    ];

    const hydrated = hydrateConfigWithSyncedAvatars(seed, rows);
    const items = hydrated.sections.flatMap((s) => s.items);
    const ig = items.find((i) => i.id === 'item-instagram')!;
    const fb = items.find((i) => i.id === 'item-facebook')!;
    const gh = items.find((i) => i.id === 'item-github')!;

    expect(ig.thumbnailUrl).toBe('/media/avatars/instagram-ths04-11223344.webp');
    expect(ig.fallbackThumbnailUrl).toBe('/assets/media/instagram-featured.jpeg');
    expect(fb.thumbnailUrl).toBe('/assets/media/facebook.jpeg');
    expect(gh.thumbnailUrl).toBeUndefined();

    const updatedIg: SyncedAvatarRow = { ...rows[0], r2Key: 'avatars/instagram-new.webp' };
    const merged = mergeSyncedAvatarRow(rows, updatedIg);
    expect(merged).toHaveLength(3);
    expect(merged[0].r2Key).toBe('avatars/instagram-new.webp');
  });
});
