import { describe, expect, it } from 'vitest';
import {
  RESERVED_SLUGS,
  sanitizeExternalUrl,
  sanitizeImageUrl,
  sanitizeSlug,
} from '../sanitize';
import {
  BIOME_META,
  CHALK_MOTIFS,
  CHALK_MOTIF_IDS,
  resolveItemVisual,
} from '../motifs';
import {
  filterSectionsForSurface,
  getScheduleState,
  isItemScheduledVisible,
} from '../schedule';
import { resolveLocalizedText } from '../i18n';
import {
  AnalyticsEventInputSchema,
  LinkItemSchema,
  ShortlinkInputSchema,
  SiteConfigSchema,
  VaultCreateSchema,
} from '../schema';
import { createSeedSiteConfig } from '../seedConfig';

describe('shared/sanitize', () => {
  it('blocks XSS schemes, SVG data URLs, protocol-relative URLs, and reserved slugs in any case', () => {
    expect(sanitizeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeExternalUrl('JAVASCRIPT:alert(1)')).toBeNull();
    expect(sanitizeExternalUrl('vbscript:msgbox(1)')).toBeNull();
    expect(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeExternalUrl('//evil.example/a')).toBeNull();
    expect(sanitizeExternalUrl('/\\evil.example/a')).toBeNull();
    expect(sanitizeExternalUrl('https:\\\\evil.example')).toBeNull();
    expect(sanitizeExternalUrl('http:\\evil.example')).toBeNull();
    expect(sanitizeExternalUrl('http:/evil.example')).toBeNull();
    expect(sanitizeExternalUrl('https://evil.example/\nalert')).toBeNull();
    expect(sanitizeExternalUrl('')).toBeNull();
    expect(sanitizeExternalUrl('   ')).toBeNull();

    expect(sanitizeExternalUrl('mailto:contact@ths04.id.vn')).toBe('mailto:contact@ths04.id.vn');
    expect(sanitizeExternalUrl('tel:+84123456789')).toBe('tel:+84123456789');
    expect(sanitizeExternalUrl('https://ths04.id.vn/work')).toBe('https://ths04.id.vn/work');
    expect(sanitizeExternalUrl('http://localhost:5173')).toBe('http://localhost:5173');

    expect(sanitizeImageUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBeNull();
    expect(sanitizeImageUrl('data:text/html;base64,PGh0bWw+')).toBeNull();
    expect(sanitizeImageUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeImageUrl('//evil.example/img.png')).toBeNull();
    expect(sanitizeImageUrl('/assets/../secrets.png')).toBeNull();
    expect(sanitizeImageUrl('/assets/media/avatar.gif')).toBe('/assets/media/avatar.gif');
    expect(sanitizeImageUrl('./assets/media/tiktok.jpeg')).toBe('./assets/media/tiktok.jpeg');
    expect(sanitizeImageUrl('/media/avatars/github-ths04mdat.webp')).toBe('/media/avatars/github-ths04mdat.webp');
    expect(sanitizeImageUrl('data:image/png;base64,iVBORw0KGgo=')).toBe('data:image/png;base64,iVBORw0KGgo=');
    expect(sanitizeImageUrl('https://cdn.example.com/photo.webp')).toBe('https://cdn.example.com/photo.webp');

    for (const bad of ['work', ' STUDIO ', 'Api', 'media', 'assets', 'og', 'og.png', 'robots.txt', 'sitemap.xml', 'favicon.ico', 'en', 'vi', 'de']) {
      expect(sanitizeSlug(bad).ok).toBe(false);
    }
    expect(RESERVED_SLUGS.size).toBe(13);
    expect(sanitizeSlug('IG')).toEqual({ ok: true, slug: 'ig' });
    expect(sanitizeSlug('my-cv_2027')).toEqual({ ok: true, slug: 'my-cv_2027' });
    expect(sanitizeSlug('-leading')).toEqual(expect.objectContaining({ ok: false }));
    expect(sanitizeSlug('has space')).toEqual(expect.objectContaining({ ok: false }));
    expect(sanitizeSlug('a'.repeat(65))).toEqual(expect.objectContaining({ ok: false }));
  });
});

describe('shared/schedule', () => {
  it('enforces link scheduling boundaries and inverted windows (Review Focus #4)', () => {
    const now = new Date('2027-02-01T12:00:00Z');
    expect(isItemScheduledVisible({ enabled: false }, now)).toBe(false);
    expect(getScheduleState({ enabled: false }, now)).toBe('hidden');
    expect(isItemScheduledVisible({ enabled: true, publishAt: '2027-02-02T00:00:00Z' }, now)).toBe(false);
    expect(getScheduleState({ enabled: true, publishAt: '2027-02-02T00:00:00Z' }, now)).toBe('scheduled');
    expect(isItemScheduledVisible({ enabled: true, expireAt: '2027-01-31T00:00:00Z' }, now)).toBe(false);
    expect(getScheduleState({ enabled: true, expireAt: '2027-01-31T00:00:00Z' }, now)).toBe('expired');
    expect(getScheduleState({ enabled: true, expireAt: '2027-02-01T12:00:00Z' }, now)).toBe('expired');
    expect(getScheduleState({ enabled: true, publishAt: '2027-02-05T00:00:00Z', expireAt: '2027-02-01T00:00:00Z' }, now)).toBe('invalid');
    expect(isItemScheduledVisible({ enabled: true, publishAt: '2027-02-05T00:00:00Z', expireAt: '2027-02-01T00:00:00Z' }, now)).toBe(false);
    expect(getScheduleState({ enabled: true, publishAt: 'not-a-date' }, now)).toBe('invalid');
    expect(isItemScheduledVisible({ enabled: true, publishAt: '2027-02-01T00:00:00Z', expireAt: '2027-02-05T00:00:00Z' }, now)).toBe(true);
    expect(getScheduleState({ enabled: true, publishAt: '2027-02-01T00:00:00Z', expireAt: '2027-02-05T00:00:00Z' }, now)).toBe('live');
  });

  it('filters sections and items by surface audience and schedule, dropping empty sections', () => {
    const seed = createSeedSiteConfig();
    const now = new Date('2027-02-01T12:00:00Z');
    const sections = [
      ...seed.sections,
      {
        id: 'sec-future-only',
        biome: 'end-archive' as const,
        title: 'Future Only',
        layout: 'list' as const,
        audience: 'both' as const,
        enabled: true,
        items: [
          LinkItemSchema.parse({
            id: 'future-item',
            title: 'Launching Soon',
            url: 'https://ths04.id.vn',
            publishAt: '2030-01-01T00:00:00Z',
          }),
        ],
      },
    ];

    const overworld = filterSectionsForSurface(sections, 'overworld', now);
    const work = filterSectionsForSurface(sections, 'work', now);

    expect(overworld.some((s) => s.id === 'sec-future-only')).toBe(false);
    expect(work.some((s) => s.id === 'sec-future-only')).toBe(false);
    expect(work.every((s) => s.audience === 'work' || s.audience === 'both')).toBe(true);
    expect(work.flatMap((s) => s.items).every((i) => i.audience === 'work' || i.audience === 'both')).toBe(true);
    expect(overworld.flatMap((s) => s.items).every((i) => i.audience === 'personal' || i.audience === 'both')).toBe(true);
    expect(work.flatMap((s) => s.items).some((i) => i.id === 'item-contact-email')).toBe(true);
  });
});

describe('shared/motifs and shared/i18n', () => {
  it('defines all 16 chalk motifs and 6 biomes mapped strictly to CSS token names', () => {
    expect(CHALK_MOTIFS).toHaveLength(16);
    expect(CHALK_MOTIF_IDS).toHaveLength(16);
    expect(Object.keys(BIOME_META)).toHaveLength(6);

    for (const motif of CHALK_MOTIFS) {
      expect(motif.assetPath).toBe(`/assets/chalk/motifs/${motif.id}.webp`);
      expect(motif.tokenVar.startsWith('--')).toBe(true);
      expect(motif.tokenVar).not.toMatch(/#|rgb/i);
    }
    for (const biome of Object.values(BIOME_META)) {
      expect(biome.tokenVar.startsWith('--')).toBe(true);
      expect(biome.surfaceVar.startsWith('--')).toBe(true);
    }
  });

  it('resolves item visuals across image, motif, and icon modes', () => {
    const imgItem = LinkItemSchema.parse({
      id: 'v1',
      title: 'Photo Card',
      thumbnailUrl: '/assets/media/tiktok.jpeg',
    });
    expect(resolveItemVisual(imgItem)).toEqual({
      kind: 'image',
      src: '/assets/media/tiktok.jpeg',
    });

    const motifItem = LinkItemSchema.parse({
      id: 'v2',
      title: 'Motif Card',
      visualMode: 'motif',
      motifId: 'diamond-ore',
    });
    expect(resolveItemVisual(motifItem)).toEqual(
      expect.objectContaining({ kind: 'motif', motifId: 'diamond-ore' }),
    );

    const iconItem = LinkItemSchema.parse({
      id: 'v3',
      title: 'Icon Card',
      visualMode: 'icon',
      icon: 'github',
    });
    expect(resolveItemVisual(iconItem)).toEqual({
      kind: 'icon',
      iconName: 'github',
    });
  });

  it('resolves localized text with fallback to base English string', () => {
    expect(resolveLocalizedText('Projects', { vi: 'Dự án', de: 'Projekte' }, 'en')).toBe('Projects');
    expect(resolveLocalizedText('Projects', { vi: 'Dự án', de: 'Projekte' }, 'vi')).toBe('Dự án');
    expect(resolveLocalizedText('Projects', { vi: 'Dự án' }, 'de')).toBe('Projects');
    expect(resolveLocalizedText('Projects', undefined, 'vi')).toBe('Projects');
  });
});

describe('shared/schema and shared/seedConfig', () => {
  it('validates clean English seedConfig with zero Linktree/Alolan/ToQGer residue and 16 motifs', () => {
    const seed = createSeedSiteConfig();
    const parsed = SiteConfigSchema.safeParse(seed);
    expect(parsed.error?.issues ?? []).toEqual([]);
    expect(parsed.success).toBe(true);

    const serialized = JSON.stringify(seed);
    expect(serialized).not.toMatch(/utm_source=linktree|alolan|toqger|studioAuth|283|iigvietnam\.com|unavatar\.io/i);
    expect(serialized).not.toContain('...');
    expect(serialized).not.toMatch(/#[0-9a-f]{3,8}/i);
    expect(CHALK_MOTIFS).toHaveLength(16);

    const threadsSocial = seed.socials.find((s) => s.platform === 'threads');
    expect(threadsSocial?.url).toBe('https://www.threads.com/@ths04.mdat__');

    const allItems = seed.sections.flatMap((s) => s.items);
    const vaultItem = allItems.find((i) => i.fileMeta?.mode === 'vault');
    expect(vaultItem?.actionType).toBe('vault');
    expect(allItems.some((i) => i.contactMeta?.email === 'contact@ths04.id.vn')).toBe(true);
    expect(allItems.some((i) => i.url === 'https://chronicles.ths04.id.vn')).toBe(true);
    expect(allItems.some((i) => i.title.includes('DynamicIsland'))).toBe(true);
    expect(allItems.some((i) => i.title.includes('CoralWave'))).toBe(true);
    expect(allItems.some((i) => i.title.includes('TapAI'))).toBe(true);
    expect(seed.enabledLocales).toEqual(['en']);
    expect(seed.workOverrides.minecraftIntensity).toBe('subtle');
  });

  it('validates ShortlinkInputSchema, VaultCreateSchema, and AnalyticsEventInputSchema', () => {
    expect(
      ShortlinkInputSchema.safeParse({
        slug: 'IG',
        targetUrl: 'https://www.instagram.com/ths04.mdat__',
        label: 'Instagram',
      }).data?.slug,
    ).toBe('ig');
    expect(
      ShortlinkInputSchema.safeParse({
        slug: 'work',
        targetUrl: 'https://example.com',
        label: 'Bad Reserved',
      }).success,
    ).toBe(false);
    expect(
      ShortlinkInputSchema.safeParse({
        slug: 'xss',
        targetUrl: 'javascript:alert(1)',
        label: 'Bad URL',
      }).success,
    ).toBe(false);

    expect(
      VaultCreateSchema.safeParse({
        title: 'Achievement Certificate',
        pageCount: 1,
      }).success,
    ).toBe(true);
    expect(
      VaultCreateSchema.safeParse({
        title: 'Invalid',
        pageCount: 0,
      }).success,
    ).toBe(false);

    expect(
      AnalyticsEventInputSchema.safeParse({
        eventType: 'link_click',
        surface: 'overworld',
        targetId: 'item-github',
        referrerHost: 'google.com',
      }).success,
    ).toBe(true);
  });
});
