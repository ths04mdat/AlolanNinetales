import { describe, expect, it } from 'vitest';
import type { LinkItem } from '../types/config';
import {
  getDefaultResshaIdForItem,
  getResshaById,
  getStationLineColorForIndex,
  RESSHA_CATALOG,
  RESSHA_IDS,
  RESSHA_LINE_COLORS,
  RESSHA_LINE_META,
  resolveItemThumbnail,
  STATION_LINE_CYCLE,
} from './resshaCatalog';

function makeBaseItem(overrides: Partial<LinkItem> = {}): LinkItem {
  return {
    id: 'item-test',
    title: 'Test Station Link',
    url: 'https://example.com',
    displayMode: 'classic',
    contentType: 'link',
    actionType: 'link',
    ...overrides,
  };
}

describe('resshaCatalog', () => {
  it('defines all 10 unique Super Sentai Ressha trains across steam, electric, and support categories', () => {
    expect(RESSHA_IDS).toHaveLength(10);
    expect(RESSHA_CATALOG).toHaveLength(10);
    expect(new Set(RESSHA_CATALOG.map((r) => r.id)).size).toBe(10);

    const categories = RESSHA_CATALOG.reduce<Record<string, number>>((acc, entry) => {
      acc[entry.category] = (acc[entry.category] ?? 0) + 1;
      return acc;
    }, {});

    expect(categories).toEqual({
      steam: 2,
      electric: 4,
      support: 4,
    });

    for (const entry of RESSHA_CATALOG) {
      expect(entry.thumbnailUrl).toBe(`./assets/toqger/ressha/${entry.id}.webp`);
      expect(getResshaById(entry.id)).toEqual(entry);
    }
    expect(getResshaById('shadow-line')).toBeUndefined();
  });

  it('defines pastel line metadata for all 9 line colors and cycles LINE 01..08 across the 7 pastel colors (red -> blue -> yellow -> green -> pink -> orange -> purple)', () => {
    expect(RESSHA_LINE_COLORS).toHaveLength(9);
    for (const color of RESSHA_LINE_COLORS) {
      expect(RESSHA_LINE_META[color]).toBeDefined();
      expect(RESSHA_LINE_META[color].label.length).toBeGreaterThan(0);
    }

    expect(STATION_LINE_CYCLE).toEqual([
      'red',
      'blue',
      'yellow',
      'green',
      'pink',
      'orange',
      'purple',
    ]);
    expect(getStationLineColorForIndex(0)).toBe('red');
    expect(getStationLineColorForIndex(1)).toBe('blue');
    expect(getStationLineColorForIndex(2)).toBe('yellow');
    expect(getStationLineColorForIndex(3)).toBe('green');
    expect(getStationLineColorForIndex(4)).toBe('pink');
    expect(getStationLineColorForIndex(5)).toBe('orange');
    expect(getStationLineColorForIndex(6)).toBe('purple');
    expect(getStationLineColorForIndex(7)).toBe('red');
    expect(getStationLineColorForIndex(1, 'purple')).toBe('purple');
  });

  it('gives priority to custom photo thumbnailUrl even when resshaId is set (Direction 1)', () => {
    const item = makeBaseItem({
      thumbnailUrl: './assets/media/instagram-featured.jpeg',
      fallbackThumbnailUrl: './assets/media/facebook.jpeg',
      resshaId: 'blue-shinkansen',
    });

    expect(resolveItemThumbnail(item)).toEqual({
      kind: 'photo',
      imageUrl: './assets/media/instagram-featured.jpeg',
      fallbackUrl: './assets/media/facebook.jpeg',
      iconName: undefined,
    });
  });

  it('resolves explicit resshaId illustration when thumbnailUrl is absent', () => {
    const item = makeBaseItem({
      icon: 'award',
      resshaId: 'hyper-gold',
    });

    const visual = resolveItemThumbnail(item);
    expect(visual.kind).toBe('ressha');
    expect(visual.imageUrl).toBe('./assets/toqger/ressha/hyper-gold.webp');
    expect(visual.ressha?.id).toBe('hyper-gold');
    expect(visual.iconName).toBe('award');
  });

  it('returns monochrome icon mode when resshaId is explicitly set to none', () => {
    const item = makeBaseItem({
      icon: 'github',
      resshaId: 'none',
    });

    expect(resolveItemThumbnail(item)).toEqual({
      kind: 'icon',
      iconName: 'github',
    });
  });

  it('assigns deterministic default Ressha trains when both thumbnailUrl and resshaId are omitted', () => {
    expect(getDefaultResshaIdForItem({ contentType: 'link', icon: 'github' })).toBe(
      'diesel-utility',
    );
    expect(getDefaultResshaIdForItem({ contentType: 'link', icon: 'award' })).toBe('hyper-gold');
    expect(getDefaultResshaIdForItem({ contentType: 'media' })).toBe('yellow-commuter');
    expect(getDefaultResshaIdForItem({ contentType: 'commerce' })).toBe('build-orange');
    expect(getDefaultResshaIdForItem({ contentType: 'event' })).toBe('blue-shinkansen');
    expect(getDefaultResshaIdForItem({ contentType: 'contact' })).toBe('pink-local');
    expect(getDefaultResshaIdForItem({ contentType: 'link' })).toBe('red-steam');

    const visual = resolveItemThumbnail(makeBaseItem({ icon: 'github' }));
    expect(visual.kind).toBe('ressha');
    expect(visual.ressha?.id).toBe('diesel-utility');
  });

  it('rejects unsafe thumbnailUrl schemes safely without bypassing sanitization', () => {
    const item = makeBaseItem({
      thumbnailUrl: 'javascript:alert(1)',
      icon: 'globe',
      resshaId: 'red-steam',
    });

    const visual = resolveItemThumbnail(item);
    expect(visual.kind).toBe('icon');
    expect(visual.imageUrl).toBeUndefined();
    expect(visual.iconName).toBe('globe');
  });
});
