import { sanitizeImageUrl } from '../lib/configValidation';
import type {
  LinkItem,
  ResshaCategory,
  ResshaId,
  ResshaLineColor,
} from '../types/config';

export interface ResshaSpec {
  id: ResshaId;
  name: string;
  shortName: string;
  lineCode: string;
  category: ResshaCategory;
  lineColor: ResshaLineColor;
  thumbnailUrl: string;
  description: string;
}

export interface ResshaLineStyle {
  label: string;
  softBg: string;
  border: string;
  ink: string;
}

export interface ResolvedItemVisual {
  kind: 'photo' | 'ressha' | 'icon';
  imageUrl?: string;
  fallbackUrl?: string;
  ressha?: ResshaSpec;
  iconName?: string;
}

export const RESSHA_IDS: readonly ResshaId[] = [
  'red-steam',
  'blue-shinkansen',
  'yellow-commuter',
  'green-express',
  'pink-local',
  'build-orange',
  'hyper-gold',
  'diesel-utility',
  'fire-rescue',
  'shield-police',
];

export const STATION_LINE_CYCLE: readonly ResshaLineColor[] = [
  'red',
  'blue',
  'yellow',
  'green',
  'pink',
  'orange',
  'purple',
];

export const RESSHA_LINE_COLORS: readonly ResshaLineColor[] = [
  'red',
  'blue',
  'yellow',
  'green',
  'pink',
  'orange',
  'purple',
  'gold',
  'diesel',
];

export const RESSHA_LINE_META: Record<ResshaLineColor, ResshaLineStyle> = {
  red: {
    label: 'Coral Red (Line 01)',
    softBg: 'var(--color-accent-coral)',
    border: 'var(--primitive-color-ressha-red-mid)',
    ink: 'var(--primitive-color-ressha-red-deep)',
  },
  blue: {
    label: 'Sky Blue (Line 02)',
    softBg: 'var(--color-accent-sky)',
    border: 'var(--primitive-color-ressha-blue-mid)',
    ink: 'var(--primitive-color-ressha-blue-deep)',
  },
  yellow: {
    label: 'Butter Yellow (Line 03)',
    softBg: 'var(--primitive-color-ressha-yellow-soft)',
    border: 'var(--primitive-color-ressha-yellow-mid)',
    ink: 'var(--primitive-color-ressha-yellow-deep)',
  },
  green: {
    label: 'Mint Green (Line 04)',
    softBg: 'var(--color-accent-mint)',
    border: 'var(--primitive-color-ressha-green-mid)',
    ink: 'var(--primitive-color-ressha-green-deep)',
  },
  pink: {
    label: 'Sakura Pink (Line 05)',
    softBg: 'var(--color-accent-sakura)',
    border: 'var(--primitive-color-ressha-pink-mid)',
    ink: 'var(--primitive-color-ressha-pink-deep)',
  },
  orange: {
    label: 'Apricot Orange (Line 06)',
    softBg: 'var(--color-accent-apricot)',
    border: 'var(--primitive-color-ressha-orange-mid)',
    ink: 'var(--primitive-color-ressha-orange-deep)',
  },
  purple: {
    label: 'Lavender Purple (Line 07)',
    softBg: 'var(--color-accent-lavender)',
    border: 'var(--primitive-color-ressha-purple-mid)',
    ink: 'var(--primitive-color-ressha-purple-deep)',
  },
  gold: {
    label: 'Hyper Gold (Flagship)',
    softBg: 'var(--primitive-color-ressha-gold-soft)',
    border: 'var(--primitive-color-ressha-gold-mid)',
    ink: 'var(--primitive-color-ressha-gold-deep)',
  },
  diesel: {
    label: 'Warm Diesel (Depot)',
    softBg: 'var(--primitive-color-ressha-diesel-soft)',
    border: 'var(--primitive-color-ressha-diesel-mid)',
    ink: 'var(--primitive-color-ressha-diesel-deep)',
  },
};

export const RESSHA_CATALOG: readonly ResshaSpec[] = [
  {
    id: 'red-steam',
    name: 'Red Ressha · Steam',
    shortName: 'Red Steam',
    lineCode: '01',
    category: 'steam',
    lineColor: 'red',
    thumbnailUrl: './assets/toqger/ressha/red-steam.webp',
    description: 'ToQ 1gou classic coral-red steam locomotive',
  },
  {
    id: 'blue-shinkansen',
    name: 'Blue Ressha · Shinkansen',
    shortName: 'Blue Bullet',
    lineCode: '02',
    category: 'electric',
    lineColor: 'blue',
    thumbnailUrl: './assets/toqger/ressha/blue-shinkansen.webp',
    description: 'ToQ 2gou streamlined sky-blue high-speed bullet train',
  },
  {
    id: 'yellow-commuter',
    name: 'Yellow Ressha · Commuter',
    shortName: 'Yellow Local',
    lineCode: '03',
    category: 'electric',
    lineColor: 'yellow',
    thumbnailUrl: './assets/toqger/ressha/yellow-commuter.webp',
    description: 'ToQ 3gou butter-yellow urban commuter electric train',
  },
  {
    id: 'green-express',
    name: 'Green Ressha · Express',
    shortName: 'Green Bullet',
    lineCode: '04',
    category: 'electric',
    lineColor: 'green',
    thumbnailUrl: './assets/toqger/ressha/green-express.webp',
    description: 'ToQ 4gou mint-green rapid Shinkansen express',
  },
  {
    id: 'pink-local',
    name: 'Pink Ressha · Scenic',
    shortName: 'Pink Scenic',
    lineCode: '05',
    category: 'electric',
    lineColor: 'pink',
    thumbnailUrl: './assets/toqger/ressha/pink-local.webp',
    description: 'ToQ 5gou sakura-pink gentle scenic electric railcar',
  },
  {
    id: 'build-orange',
    name: 'Build Ressha · Crane',
    shortName: 'Build Crane',
    lineCode: '06',
    category: 'support',
    lineColor: 'orange',
    thumbnailUrl: './assets/toqger/ressha/build-orange.webp',
    description: 'ToQ 6gou apricot construction & builder crane train',
  },
  {
    id: 'hyper-gold',
    name: 'Hyper Ressha · Grand Steam',
    shortName: 'Hyper Gold',
    lineCode: '★',
    category: 'steam',
    lineColor: 'gold',
    thumbnailUrl: './assets/toqger/ressha/hyper-gold.webp',
    description: 'Golden flagship grand steam locomotive for milestones',
  },
  {
    id: 'diesel-utility',
    name: 'Diesel Ressha · Workshop',
    shortName: 'Diesel Depot',
    lineCode: 'D',
    category: 'support',
    lineColor: 'diesel',
    thumbnailUrl: './assets/toqger/ressha/diesel-utility.webp',
    description: 'Vintage caramel diesel utility locomotive for projects & code',
  },
  {
    id: 'fire-rescue',
    name: 'Fire Ressha · Rescue',
    shortName: 'Fire Rescue',
    lineCode: 'F',
    category: 'support',
    lineColor: 'red',
    thumbnailUrl: './assets/toqger/ressha/fire-rescue.webp',
    description: 'Super Sentai rescue ladder fire support train',
  },
  {
    id: 'shield-police',
    name: 'Police & Shield Ressha',
    shortName: 'Shield Patrol',
    lineCode: 'P',
    category: 'support',
    lineColor: 'blue',
    thumbnailUrl: './assets/toqger/ressha/shield-police.webp',
    description: 'Patrol & protective shield support train',
  },
];

const RESSHA_MAP = new Map<string, ResshaSpec>(
  RESSHA_CATALOG.map((entry) => [entry.id, entry]),
);

export function getResshaById(id?: string): ResshaSpec | undefined {
  if (!id) return undefined;
  return RESSHA_MAP.get(id);
}

/**
 * Resolves the station badge color for a collection index: uses an explicit valid
 * `lineColor` override when provided, otherwise cycles deterministically through the
 * 7 ToQGer pastel colors (red -> blue -> yellow -> green -> pink -> orange -> purple).
 */
export function getStationLineColorForIndex(
  sectionIndex: number,
  explicitColor?: ResshaLineColor,
): ResshaLineColor {
  if (explicitColor && explicitColor in RESSHA_LINE_META) {
    return explicitColor;
  }
  const normalized = ((Math.trunc(sectionIndex) % STATION_LINE_CYCLE.length) + STATION_LINE_CYCLE.length) % STATION_LINE_CYCLE.length;
  return STATION_LINE_CYCLE[normalized];
}

/**
 * Deterministically selects a fitting default pastel Sentai train for links that have
 * neither a custom photo thumbnail nor an explicit `resshaId`.
 */
export function getDefaultResshaIdForItem(
  item: Pick<LinkItem, 'contentType' | 'icon' | 'platformBadge'>,
): ResshaId {
  const iconKey = (item.icon || item.platformBadge || '').trim().toLowerCase();
  if (iconKey === 'github' || iconKey === 'figma' || iconKey === 'notion') {
    return 'diesel-utility';
  }
  if (iconKey === 'award' || iconKey === 'trophy' || item.contentType === 'file') {
    return 'hyper-gold';
  }
  if (item.contentType === 'media' || iconKey === 'spotify' || iconKey === 'music') {
    return 'yellow-commuter';
  }
  if (item.contentType === 'commerce') {
    return 'build-orange';
  }
  if (item.contentType === 'event') {
    return 'blue-shinkansen';
  }
  if (item.contentType === 'contact') {
    return 'pink-local';
  }
  return 'red-steam';
}

/**
 * Resolves the active visual for a bio-link item under Direction 1 + Hybrid Ressha rules:
 * 1. Valid custom `thumbnailUrl` always takes priority.
 * 2. Unsafe non-empty `thumbnailUrl` fails closed to monochrome icon/monogram.
 * 3. `resshaId === 'none'` explicitly opts out of train art (monochrome icon/monogram).
 * 4. Explicit valid `resshaId` renders that pastel train illustration.
 * 5. Otherwise, non-text/divider links receive a deterministic default pastel train.
 */
export function resolveItemThumbnail(item: LinkItem): ResolvedItemVisual {
  const rawThumb = typeof item.thumbnailUrl === 'string' ? item.thumbnailUrl.trim() : '';
  if (rawThumb.length > 0) {
    const safeThumb = sanitizeImageUrl(rawThumb);
    if (safeThumb) {
      return {
        kind: 'photo',
        imageUrl: safeThumb,
        fallbackUrl: item.fallbackThumbnailUrl,
        iconName: item.icon,
      };
    }
    return {
      kind: 'icon',
      iconName: item.icon,
    };
  }

  if (item.contentType === 'text' || item.contentType === 'divider') {
    return {
      kind: 'icon',
      iconName: item.icon,
    };
  }

  if (item.resshaId === 'none') {
    return {
      kind: 'icon',
      iconName: item.icon,
    };
  }

  const explicitRessha = getResshaById(item.resshaId);
  if (explicitRessha) {
    return {
      kind: 'ressha',
      imageUrl: explicitRessha.thumbnailUrl,
      ressha: explicitRessha,
      iconName: item.icon,
    };
  }

  const fallbackRessha = getResshaById(getDefaultResshaIdForItem(item)) ?? RESSHA_CATALOG[0];
  return {
    kind: 'ressha',
    imageUrl: fallbackRessha.thumbnailUrl,
    ressha: fallbackRessha,
    iconName: item.icon,
  };
}
