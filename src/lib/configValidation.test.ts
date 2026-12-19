import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import seedConfig from '../test/fixtures/seed.profile.config.json';
import liveConfig from '../data/profile.config.json';
import {
  sanitizeExternalUrl,
  resolveAssetUrl,
  resolveAtmosphereSettings,
  computeTotalFollowers,
  computeConfigFingerprint,
  validateProfileConfig,
} from './configValidation';
import type { ProfileConfig } from '../types/config';

describe('seed profile.config.json and validateProfileConfig', () => {
  it('validates the cloned mdat.ths04 seed config with all 16 exact items and 283 total followers', () => {
    const result = validateProfileConfig(seedConfig);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const cfg = result.value;
    expect(cfg.profile.displayName).toBe('Minh Đạt');
    expect(cfg.profile.handle).toBe('mdat.ths04');
    expect(cfg.profile.bio).toBe("bạc 'hà' xỉu");
    expect(cfg.profile.avatarUrl).toBe('./assets/media/avatar.gif');
    expect(cfg.profile.headerStyle).toBe('classic');

    expect(cfg.socials).toHaveLength(5);
    expect(cfg.followers).toHaveLength(3);
    expect(computeTotalFollowers(cfg)).toBe(283);

    expect(cfg.sections).toHaveLength(3);
    expect(cfg.sections.map((s) => s.title)).toEqual([
      'Soziale Medien',
      'Musik Express',
      'Arbeitszimmer Depot',
    ]);

    const allItems = cfg.sections.flatMap((s) => s.items);
    expect(allItems).toHaveLength(16);

    const instagram = allItems[0];
    expect(instagram.title).toBe('Instagram');
    expect(instagram.displayMode).toBe('featured');
    expect(instagram.thumbnailUrl).toBe('./assets/media/instagram-featured.jpeg');

    const biere = allItems[9];
    expect(biere.title).toBe('bière');
    expect(biere.displayMode).toBe('cards');
    expect(biere.subtitle).toBe('YouTube · Bùi Công Nam - Topic');
    expect(biere.platformBadge).toBe('youtube');
    expect(biere.mediaItems?.map((m) => m.imageUrl)).toEqual([
      './assets/media/biere-front.jpg',
      './assets/media/biere-left.jpg',
      './assets/media/biere-right.jpg',
    ]);

    // Items #11-#14 must preserve literal trailing '...'
    expect(allItems[10].title).toBe('Dành hết xuân thì để chờ em...');
    expect(allItems[10].actionType).toBe('embed');
    expect(allItems[10].embedUrl).toBe(
      'https://open.spotify.com/embed/playlist/4gSAd0Lt6ik2UMDIPPhxOR',
    );
    expect(allItems[11].title).toBe('Anh đếch cần gì nhiều ngoài em...');
    expect(allItems[12].title).toBe('Hay là em đi theo anh đến nơi...');
    expect(allItems[13].title).toBe('Anh vẫn sẽ luôn yêu em dẫu ai chê bai ngu si...');

    expect(allItems[14].title).toBe('GitHub');
    expect(allItems[14].icon).toBe('github');
    expect(allItems[15].title).toBe('My best Achievement');
    expect(allItems[15].icon).toBe('award');
    expect(allItems[15].url).toBe(
      'https://iigvietnam.com/wp-content/uploads/2023/05/DSTS-dat-giai-W16.pdf',
    );

    expect(cfg.studioAuth.algorithm).toBe('PBKDF2-SHA256');
    expect(cfg.studioAuth.iterations).toBe(100000);
    expect(cfg.studioAuth.salt).toMatch(/^[0-9a-f]{16,}$/i);
    expect(cfg.studioAuth.hash).toMatch(/^[0-9a-f]{64}$/i);

    // Every vendored ./assets/media/ path referenced in seedConfig must exist on disk
    const referencedMedia = new Set<string>([cfg.profile.avatarUrl]);
    for (const item of allItems) {
      if (item.thumbnailUrl) referencedMedia.add(item.thumbnailUrl);
      for (const m of item.mediaItems ?? []) {
        referencedMedia.add(m.imageUrl);
      }
    }
    expect(referencedMedia.size).toBe(17);
    for (const rel of referencedMedia) {
      const diskPath = resolve(__dirname, '../../public', rel.replace(/^\.\//, ''));
      expect(existsSync(diskPath), `Missing vendored media ${rel}`).toBe(true);
    }
  });

  it('validates the live deployed src/data/profile.config.json cleanly across personal edits and password rotations', () => {
    const result = validateProfileConfig(liveConfig);
    expect(result.ok, result.ok ? '' : result.errors.join('; ')).toBe(true);
  });

  it('rejects unsafe URLs inside link items and mediaItems', () => {
    const badUrl = structuredClone(seedConfig) as unknown as ProfileConfig;
    badUrl.sections[0].items[0].url = 'javascript:alert(1)';
    const urlRes = validateProfileConfig(badUrl);
    expect(urlRes.ok).toBe(false);
    if (!urlRes.ok) {
      expect(urlRes.errors.some((e) => e.includes('sections[0].items[0].url'))).toBe(true);
    }

    const badMediaUrl = structuredClone(seedConfig) as unknown as ProfileConfig;
    badMediaUrl.sections[1].items[0].mediaItems![1].imageUrl = 'data:image/svg+xml,<svg/>';
    const mediaRes = validateProfileConfig(badMediaUrl);
    expect(mediaRes.ok).toBe(false);
    if (!mediaRes.ok) {
      expect(mediaRes.errors.some((e) => e.includes('mediaItems[1].imageUrl'))).toBe(true);
    }
  });

  it('rejects missing profile, invalid headerStyle, invalid displayMode, or non-array sections with descriptive errors', () => {
    const missingProfile = validateProfileConfig({ sections: [] });
    expect(missingProfile.ok).toBe(false);
    if (!missingProfile.ok) {
      expect(missingProfile.errors.some((e) => e.toLowerCase().includes('profile'))).toBe(true);
    }

    const badHeader = structuredClone(seedConfig) as unknown as Record<string, unknown>;
    (badHeader.profile as Record<string, unknown>).headerStyle = 'invalid-style';
    const headerRes = validateProfileConfig(badHeader);
    expect(headerRes.ok).toBe(false);
    if (!headerRes.ok) {
      expect(headerRes.errors.some((e) => e.includes('headerStyle'))).toBe(true);
    }

    const badDisplayMode = structuredClone(seedConfig) as unknown as ProfileConfig;
    (badDisplayMode.sections[0].items[0] as unknown as Record<string, unknown>).displayMode =
      'unsupported-mode';
    const modeRes = validateProfileConfig(badDisplayMode);
    expect(modeRes.ok).toBe(false);
    if (!modeRes.ok) {
      expect(modeRes.errors.some((e) => e.includes('displayMode'))).toBe(true);
    }

    const nonArraySections = structuredClone(seedConfig) as unknown as Record<string, unknown>;
    nonArraySections.sections = 'not-an-array';
    const secRes = validateProfileConfig(nonArraySections);
    expect(secRes.ok).toBe(false);
    if (!secRes.ok) {
      expect(secRes.errors.some((e) => e.includes('sections'))).toBe(true);
    }
  });

  it('accepts valid section.layout values (list, grid, carousel, showcase) and rejects invalid layout values', () => {
    for (const layout of ['list', 'grid', 'carousel', 'showcase'] as const) {
      const validCfg = structuredClone(seedConfig) as unknown as Record<string, unknown>;
      const sections = validCfg.sections as Array<Record<string, unknown>>;
      sections[0].layout = layout;
      const res = validateProfileConfig(validCfg);
      expect(res.ok, `Expected layout "${layout}" to be valid`).toBe(true);
    }

    const badLayoutCfg = structuredClone(seedConfig) as unknown as Record<string, unknown>;
    const badSections = badLayoutCfg.sections as Array<Record<string, unknown>>;
    badSections[0].layout = 'masonry';
    const badRes = validateProfileConfig(badLayoutCfg);
    expect(badRes.ok).toBe(false);
    if (!badRes.ok) {
      expect(badRes.errors.some((e) => e.includes('sections[0].layout'))).toBe(true);
    }
  });

  it('validates syncSettings and connectedAccount references, rejecting unsafe sync endpoints', () => {
    const validCfg = structuredClone(seedConfig) as unknown as ProfileConfig;
    validCfg.syncSettings = {
      autoSyncOnLoad: true,
      staticSyncPath: './assets/live-sync.json',
      customSyncEndpoint: 'https://sync.example.com/feed.json',
    };
    expect(validateProfileConfig(validCfg).ok).toBe(true);

    const badEndpointCfg = structuredClone(seedConfig) as unknown as ProfileConfig;
    badEndpointCfg.syncSettings = {
      autoSyncOnLoad: true,
      customSyncEndpoint: 'javascript:alert(1)',
    };
    const badEndpointRes = validateProfileConfig(badEndpointCfg);
    expect(badEndpointRes.ok).toBe(false);
    if (!badEndpointRes.ok) {
      expect(badEndpointRes.errors.some((e) => e.includes('customSyncEndpoint'))).toBe(true);
    }

    const badStaticCfg = structuredClone(seedConfig) as unknown as ProfileConfig;
    badStaticCfg.syncSettings = {
      autoSyncOnLoad: false,
      staticSyncPath: 'mailto:bad@example.com',
    };
    const badStaticRes = validateProfileConfig(badStaticCfg);
    expect(badStaticRes.ok).toBe(false);
    if (!badStaticRes.ok) {
      expect(badStaticRes.errors.some((e) => e.includes('staticSyncPath'))).toBe(true);
    }
  });

  it('validates resshaId, lineCode, lineColor and accepts both atmosphereEnabled and legacy snowEnabled', () => {
    const validToqger = structuredClone(seedConfig) as unknown as ProfileConfig;
    validToqger.sections[0].lineCode = '01';
    validToqger.sections[0].lineColor = 'red';
    validToqger.sections[2].items[0].resshaId = 'diesel-utility';
    validToqger.sections[2].items[1].resshaId = 'none';
    validToqger.theme = {
      atmosphereEnabled: true,
      atmosphereIntensity: 'subtle',
      showQrWidget: false,
    };
    expect(validateProfileConfig(validToqger).ok).toBe(true);

    const legacyCfg = structuredClone(seedConfig) as unknown as Record<string, unknown>;
    legacyCfg.theme = {
      snowEnabled: false,
      snowIntensity: 'gentle',
    };
    const legacyRes = validateProfileConfig(legacyCfg);
    expect(legacyRes.ok).toBe(true);
    if (legacyRes.ok) {
      expect(resolveAtmosphereSettings(legacyRes.value.theme)).toEqual({
        enabled: false,
        intensity: 'gentle',
      });
    }

    const badLegacyIntensity = structuredClone(seedConfig) as unknown as Record<string, unknown>;
    badLegacyIntensity.theme = {
      snowEnabled: true,
      snowIntensity: 'blizzard',
    };
    const badLegacyRes = validateProfileConfig(badLegacyIntensity);
    expect(badLegacyRes.ok).toBe(false);
    if (!badLegacyRes.ok) {
      expect(badLegacyRes.errors.some((e) => e.includes('snowIntensity'))).toBe(true);
    }

    const badRessha = structuredClone(seedConfig) as unknown as Record<string, unknown>;
    const badSections = structuredClone(seedConfig.sections) as unknown as Array<Record<string, unknown>>;
    (badSections[0].items as Array<Record<string, unknown>>)[0].resshaId = 'shadow-line';
    badRessha.sections = badSections;
    const badResshaRes = validateProfileConfig(badRessha);
    expect(badResshaRes.ok).toBe(false);
    if (!badResshaRes.ok) {
      expect(badResshaRes.errors.some((e) => e.includes('resshaId'))).toBe(true);
    }

    const badLineColor = structuredClone(seedConfig) as unknown as Record<string, unknown>;
    const badColorSections = structuredClone(seedConfig.sections) as unknown as Array<Record<string, unknown>>;
    badColorSections[0].lineColor = 'neon-purple';
    badLineColor.sections = badColorSections;
    const badColorRes = validateProfileConfig(badLineColor);
    expect(badColorRes.ok).toBe(false);
    if (!badColorRes.ok) {
      expect(badColorRes.errors.some((e) => e.includes('lineColor'))).toBe(true);
    }
  });
});

describe('sanitizeExternalUrl', () => {
  it('rejects unsafe schemes, protocol-relative /\\ and \\\\ bypasses, and control-character obfuscated URLs', () => {
    expect(sanitizeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeExternalUrl('JAVASCRIPT:void(0)')).toBeNull();
    expect(sanitizeExternalUrl('  java\tscript:alert(1)  ')).toBeNull();
    expect(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeExternalUrl('data:image/svg+xml,<svg onload=alert(1)>')).toBeNull();
    expect(sanitizeExternalUrl('vbscript:msgbox(1)')).toBeNull();
    expect(sanitizeExternalUrl('')).toBeNull();
    expect(sanitizeExternalUrl('   ')).toBeNull();
    expect(sanitizeExternalUrl('//evil.example/phish')).toBeNull();
    expect(sanitizeExternalUrl('/\\evil.example')).toBeNull();
    expect(sanitizeExternalUrl('\\/evil.example')).toBeNull();
    expect(sanitizeExternalUrl('\\\\evil.example')).toBeNull();
  });

  it('accepts safe https, mailto, tel, relative asset paths, and raster data/blob URLs', () => {
    expect(sanitizeExternalUrl('https://instagram.com/ths04.mdat__')).toBe(
      'https://instagram.com/ths04.mdat__',
    );
    expect(sanitizeExternalUrl('mailto:test@example.com')).toBe('mailto:test@example.com');
    expect(sanitizeExternalUrl('tel:+84901234567')).toBe('tel:+84901234567');
    expect(sanitizeExternalUrl('./assets/files/cv.pdf')).toBe('./assets/files/cv.pdf');
    expect(sanitizeExternalUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(
      'data:image/png;base64,iVBORw0KGgo=',
    );
    expect(sanitizeExternalUrl('blob:https://example.com/123e4567')).toBe(
      'blob:https://example.com/123e4567',
    );
  });
});

describe('resolveAssetUrl', () => {
  it('resolves relative ./assets/ paths against custom GitHub Pages subpaths and root ./', () => {
    expect(resolveAssetUrl('./assets/media/avatar.gif', '/AlolanNinetales/')).toBe(
      '/AlolanNinetales/assets/media/avatar.gif',
    );
    expect(resolveAssetUrl('./assets/media/avatar.gif', './')).toBe('./assets/media/avatar.gif');
    expect(resolveAssetUrl('https://example.com/photo.jpg', '/AlolanNinetales/')).toBe(
      'https://example.com/photo.jpg',
    );
  });
});

describe('computeConfigFingerprint', () => {
  it('returns a deterministic fingerprint that changes when profile, section, or link values change', () => {
    const valid = validateProfileConfig(seedConfig);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;

    const fp1 = computeConfigFingerprint(valid.value);
    const fp2 = computeConfigFingerprint(structuredClone(valid.value));
    expect(fp1).toBe(fp2);
    expect(fp1.length).toBeGreaterThan(0);

    const modifiedProfile = structuredClone(valid.value);
    modifiedProfile.profile.bio = 'updated bio';
    expect(computeConfigFingerprint(modifiedProfile)).not.toBe(fp1);

    const modifiedLink = structuredClone(valid.value);
    modifiedLink.sections[0].items[0].displayMode = 'classic';
    expect(computeConfigFingerprint(modifiedLink)).not.toBe(fp1);
  });
});
