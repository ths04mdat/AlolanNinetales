import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { createSeedSiteConfig } from '../../shared/seedConfig';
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
  resolveShortlink,
  upsertShortlink,
} from '../services/shortlinkRepo';
import {
  AnalyticsValidationError,
  getAnalyticsSummary,
  recordEvent,
} from '../services/analyticsRepo';

beforeAll(async () => {
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
});

beforeEach(async () => {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM site_configs'),
    env.DB.prepare('DELETE FROM config_revisions'),
    env.DB.prepare('DELETE FROM shortlinks'),
    env.DB.prepare('DELETE FROM analytics_events'),
  ]);
});

describe('configRepo', () => {
  it('auto-seeds both published and draft configs when D1 is empty', async () => {
    const published = await getConfig(env.DB, 'published');
    const draft = await getConfig(env.DB, 'draft');
    const seed = createSeedSiteConfig();

    expect(published.config.profile.displayName).toBe(seed.profile.displayName);
    expect(draft.config.profile.displayName).toBe(seed.profile.displayName);
    expect(published.etag).toMatch(/^[a-f0-9]{16}$/);
    expect(published.etag).toBe(draft.etag);
    expect(published.updatedAt).toBeTruthy();

    const rowCount = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM site_configs').first<{
      cnt: number;
    }>();
    expect(rowCount?.cnt).toBe(2);
  });

  it('saveDraftConfig updates only draft and never mutates published', async () => {
    const initialPublished = await getConfig(env.DB, 'published');
    const updatedDraft = structuredClone(initialPublished.config);
    updatedDraft.profile.bio = 'Draft bio update — not live yet';

    const saveResult = await saveDraftConfig(env.DB, updatedDraft);
    expect(saveResult.etag).toMatch(/^[a-f0-9]{16}$/);
    expect(saveResult.etag).not.toBe(initialPublished.etag);

    const publishedAfter = await getConfig(env.DB, 'published');
    const draftAfter = await getConfig(env.DB, 'draft');

    expect(publishedAfter.config.profile.bio).toBe(initialPublished.config.profile.bio);
    expect(publishedAfter.etag).toBe(initialPublished.etag);
    expect(draftAfter.config.profile.bio).toBe('Draft bio update — not live yet');
  });

  it('publishDraftConfig promotes draft to published, creates revision, and keeps strictly latest 20', async () => {
    const initial = await getConfig(env.DB, 'published');
    const createdIds: string[] = [];

    for (let i = 1; i <= 25; i++) {
      const cfg = structuredClone(initial.config);
      cfg.profile.bio = `Bio revision #${i}`;
      await saveDraftConfig(env.DB, cfg);
      const published = await publishDraftConfig(env.DB, `Publish #${i}`);
      createdIds.push(published.revisionId);
    }

    const latestPublished = await getConfig(env.DB, 'published');
    expect(latestPublished.config.profile.bio).toBe('Bio revision #25');

    const revisions = await listRevisions(env.DB);
    expect(revisions).toHaveLength(20);
    expect(revisions[0]?.summary).toBe('Publish #25');
    expect(revisions[0]?.id).toBe(createdIds[24]);
    expect(revisions[19]?.summary).toBe('Publish #6');
    expect(revisions[19]?.id).toBe(createdIds[5]);

    const totalRows = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM config_revisions').first<{
      cnt: number;
    }>();
    expect(totalRows?.cnt).toBe(20);
  });

  it('discardDraftConfig overwrites draft with published', async () => {
    const initial = await getConfig(env.DB, 'published');
    const modified = structuredClone(initial.config);
    modified.profile.bio = 'Temporary unsaved draft change';
    await saveDraftConfig(env.DB, modified);

    const restored = await discardDraftConfig(env.DB);
    const draftAfter = await getConfig(env.DB, 'draft');

    expect(restored.profile.bio).toBe(initial.config.profile.bio);
    expect(draftAfter.config.profile.bio).toBe(initial.config.profile.bio);
  });

  it('rollbackToRevision restores both draft and published, and throws RevisionNotFoundError when missing', async () => {
    const initial = await getConfig(env.DB, 'published');

    const v1 = structuredClone(initial.config);
    v1.profile.bio = 'Stable version 1';
    await saveDraftConfig(env.DB, v1);
    const rev1 = await publishDraftConfig(env.DB, 'v1');

    const v2 = structuredClone(initial.config);
    v2.profile.bio = 'Broken version 2';
    await saveDraftConfig(env.DB, v2);
    await publishDraftConfig(env.DB, 'v2');

    const rolledBack = await rollbackToRevision(env.DB, rev1.revisionId);
    expect(rolledBack.profile.bio).toBe('Stable version 1');

    const draftNow = await getConfig(env.DB, 'draft');
    const publishedNow = await getConfig(env.DB, 'published');
    expect(draftNow.config.profile.bio).toBe('Stable version 1');
    expect(publishedNow.config.profile.bio).toBe('Stable version 1');

    await expect(rollbackToRevision(env.DB, 'non-existent-id')).rejects.toBeInstanceOf(
      RevisionNotFoundError,
    );
  });
});

describe('shortlinkRepo', () => {
  it('upserts, lists, updates while preserving createdAt, and deletes shortlinks', async () => {
    const created = await upsertShortlink(env.DB, {
      slug: 'CV',
      targetUrl: 'https://ths04.id.vn/work',
      linkItemId: 'item-cv',
      label: 'Resume / Work',
      enabled: true,
    });
    expect(created.slug).toBe('cv');
    expect(created.enabled).toBe(true);

    const updated = await upsertShortlink(env.DB, {
      slug: 'cv',
      targetUrl: 'https://github.com/ths04mdat',
      linkItemId: null,
      label: 'Updated Resume',
      enabled: false,
    });
    expect(updated.createdAt).toBe(created.createdAt);
    expect(updated.targetUrl).toBe('https://github.com/ths04mdat');
    expect(updated.enabled).toBe(false);

    const list = await listShortlinks(env.DB);
    expect(list).toHaveLength(1);
    expect(list[0]?.label).toBe('Updated Resume');

    expect(await deleteShortlink(env.DB, 'CV')).toBe(true);
    expect(await deleteShortlink(env.DB, 'cv')).toBe(false);
    expect(await listShortlinks(env.DB)).toHaveLength(0);
  });

  it('rejects reserved slugs and unsafe URLs', async () => {
    for (const reserved of ['work', 'en', 'studio', 'api', 'WORK']) {
      await expect(
        upsertShortlink(env.DB, {
          slug: reserved,
          targetUrl: 'https://example.com',
          label: 'Reserved',
          enabled: true,
        }),
      ).rejects.toBeInstanceOf(ShortlinkValidationError);
    }

    for (const badUrl of [
      'javascript:alert(1)',
      '//evil.example/steal',
      'data:text/html,<script>alert(1)</script>',
      'https://evil.example\\@good.example',
    ]) {
      await expect(
        upsertShortlink(env.DB, {
          slug: 'safe-slug',
          targetUrl: badUrl,
          label: 'Unsafe',
          enabled: true,
        }),
      ).rejects.toBeInstanceOf(ShortlinkValidationError);
    }
  });

  it('resolveShortlink returns only enabled valid slugs', async () => {
    await upsertShortlink(env.DB, {
      slug: 'active-link',
      targetUrl: 'https://github.com/ths04mdat',
      linkItemId: 'item-github',
      label: 'GitHub',
      enabled: true,
    });
    await upsertShortlink(env.DB, {
      slug: 'disabled-link',
      targetUrl: 'https://example.com',
      linkItemId: null,
      label: 'Disabled',
      enabled: false,
    });

    expect(await resolveShortlink(env.DB, ' ACTIVE-LINK ')).toEqual({
      slug: 'active-link',
      targetUrl: 'https://github.com/ths04mdat',
      linkItemId: 'item-github',
    });
    expect(await resolveShortlink(env.DB, 'disabled-link')).toBeNull();
    expect(await resolveShortlink(env.DB, 'work')).toBeNull();
    expect(await resolveShortlink(env.DB, 'missing')).toBeNull();
  });
});

describe('analyticsRepo', () => {
  it('records cookie-free events without storing IP or PII and aggregates summary accurately', async () => {
    const now = new Date();
    const todayIso = now.toISOString();
    const twoDaysAgoIso = new Date(now.getTime() - 2 * 86_400_000).toISOString();
    const tenDaysAgoIso = new Date(now.getTime() - 10 * 86_400_000).toISOString();

    await recordEvent(env.DB, {
      eventType: 'page_view',
      surface: 'overworld',
      referrerHost: 'google.com',
      country: 'VN',
      deviceType: 'mobile',
      createdAt: todayIso,
    });
    await recordEvent(env.DB, {
      eventType: 'page_view',
      surface: 'overworld',
      referrerHost: 'google.com',
      country: 'VN',
      deviceType: 'desktop',
      createdAt: twoDaysAgoIso,
    });
    await recordEvent(env.DB, {
      eventType: 'page_view',
      surface: 'work',
      referrerHost: 'github.com',
      country: 'DE',
      deviceType: 'desktop',
      createdAt: todayIso,
    });
    await recordEvent(env.DB, {
      eventType: 'link_click',
      surface: 'overworld',
      targetId: 'item-github',
      referrerHost: 'google.com',
      country: 'VN',
      deviceType: 'desktop',
      createdAt: todayIso,
    });
    await recordEvent(env.DB, {
      eventType: 'link_click',
      surface: 'overworld',
      targetId: 'item-github',
      country: 'VN',
      deviceType: 'mobile',
      createdAt: todayIso,
    });
    await recordEvent(env.DB, {
      eventType: 'link_click',
      surface: 'work',
      targetId: 'item-chronicles',
      country: 'DE',
      deviceType: 'desktop',
      createdAt: todayIso,
    });
    await recordEvent(env.DB, {
      eventType: 'shortlink_hit',
      surface: 'shortlink',
      targetId: 'cv',
      country: 'VN',
      deviceType: 'mobile',
      createdAt: todayIso,
    });
    await recordEvent(env.DB, {
      eventType: 'vault_view',
      surface: 'work',
      targetId: 'achievement-w16',
      country: 'US',
      deviceType: 'desktop',
      createdAt: todayIso,
    });
    // Outside 7-day window; must be excluded from 7d summary and included in 30d
    await recordEvent(env.DB, {
      eventType: 'page_view',
      surface: 'overworld',
      country: 'JP',
      deviceType: 'mobile',
      createdAt: tenDaysAgoIso,
    });

    const columns = await env.DB.prepare('PRAGMA table_info(analytics_events)').all<{
      name: string;
    }>();
    const columnNames = columns.results.map((c) => c.name);
    expect(columnNames).not.toContain('ip');
    expect(columnNames).not.toContain('ip_address');
    expect(columnNames).not.toContain('user_agent');
    expect(columnNames).not.toContain('cookie_id');

    const summary7 = await getAnalyticsSummary(env.DB, 7);
    expect(summary7.rangeDays).toBe(7);
    expect(summary7.totalViews).toBe(3);
    expect(summary7.totalClicks).toBe(3);
    expect(summary7.shortlinkHits).toBe(1);
    expect(summary7.vaultViews).toBe(1);
    expect(summary7.ctr).toBeCloseTo(1, 5);
    expect(summary7.topLinks).toEqual([
      { key: 'item-github', count: 2 },
      { key: 'item-chronicles', count: 1 },
    ]);
    expect(summary7.topReferrers[0]).toEqual({ key: 'google.com', count: 3 });
    expect(summary7.bySurface).toEqual(
      expect.arrayContaining([
        { key: 'overworld', count: 4 },
        { key: 'work', count: 3 },
        { key: 'shortlink', count: 1 },
      ]),
    );
    expect(summary7.byDevice).toEqual(
      expect.arrayContaining([
        { key: 'desktop', count: 5 },
        { key: 'mobile', count: 3 },
      ]),
    );
    expect(summary7.byCountry[0]).toEqual({ key: 'VN', count: 5 });
    expect(summary7.dailySeries.length).toBeGreaterThanOrEqual(2);

    const summary30 = await getAnalyticsSummary(env.DB, 30);
    expect(summary30.totalViews).toBe(4);
  });

  it('returns zero CTR safely when there are zero views and rejects invalid event types', async () => {
    const empty = await getAnalyticsSummary(env.DB, 7);
    expect(empty.totalViews).toBe(0);
    expect(empty.totalClicks).toBe(0);
    expect(empty.ctr).toBe(0);
    expect(empty.dailySeries).toEqual([]);

    await expect(
      recordEvent(env.DB, {
        eventType: 'invalid_event' as 'page_view',
        surface: 'overworld',
      }),
    ).rejects.toBeInstanceOf(AnalyticsValidationError);
  });
});
