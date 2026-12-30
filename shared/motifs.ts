import { sanitizeImageUrl } from './sanitize';
import type { ContentType, LinkItem } from './schema';

export const CHALK_MOTIF_IDS = [
  'torch-lantern',
  'crafting-bench',
  'nether-portal',
  'diamond-ore',
  'emerald-gem',
  'jukebox-disc',
  'enchanted-book',
  'redstone-spark',
  'compass',
  'brewing-vial',
  'treasure-chest',
  'wolf-companion',
  'ender-chest',
  'creaking-heart',
  'name-tag',
  'feather-wind',
] as const;

export type ChalkMotifId = (typeof CHALK_MOTIF_IDS)[number];

export const BIOME_IDS = [
  'overworld',
  'jukebox',
  'crafting-bench',
  'nether-portal',
  'redstone-lab',
  'end-archive',
] as const;

export type BiomeId = (typeof BIOME_IDS)[number];

export interface ChalkMotifSpec {
  id: ChalkMotifId;
  label: string;
  assetPath: string;
  tokenVar: string;
  defaultBiome: BiomeId;
}

export interface BiomeStyle {
  id: BiomeId;
  label: string;
  tokenVar: string;
  accentBorderVar: string;
  surfaceVar: string;
  defaultMotif: ChalkMotifId;
}

export const CHALK_MOTIFS: readonly ChalkMotifSpec[] = [
  {
    id: 'torch-lantern',
    label: 'Torch Lantern',
    assetPath: '/assets/chalk/motifs/torch-lantern.webp',
    tokenVar: '--mc-torch',
    defaultBiome: 'overworld',
  },
  {
    id: 'crafting-bench',
    label: 'Crafting Bench',
    assetPath: '/assets/chalk/motifs/crafting-bench.webp',
    tokenVar: '--mc-torch',
    defaultBiome: 'crafting-bench',
  },
  {
    id: 'nether-portal',
    label: 'Nether Portal',
    assetPath: '/assets/chalk/motifs/nether-portal.webp',
    tokenVar: '--mc-portal',
    defaultBiome: 'nether-portal',
  },
  {
    id: 'diamond-ore',
    label: 'Diamond Ore',
    assetPath: '/assets/chalk/motifs/diamond-ore.webp',
    tokenVar: '--mc-diamond',
    defaultBiome: 'jukebox',
  },
  {
    id: 'emerald-gem',
    label: 'Emerald Gem',
    assetPath: '/assets/chalk/motifs/emerald-gem.webp',
    tokenVar: '--mc-emerald',
    defaultBiome: 'crafting-bench',
  },
  {
    id: 'jukebox-disc',
    label: 'Jukebox Disc',
    assetPath: '/assets/chalk/motifs/jukebox-disc.webp',
    tokenVar: '--mc-diamond',
    defaultBiome: 'jukebox',
  },
  {
    id: 'enchanted-book',
    label: 'Enchanted Book',
    assetPath: '/assets/chalk/motifs/enchanted-book.webp',
    tokenVar: '--mc-portal',
    defaultBiome: 'end-archive',
  },
  {
    id: 'redstone-spark',
    label: 'Redstone Spark',
    assetPath: '/assets/chalk/motifs/redstone-spark.webp',
    tokenVar: '--mc-redstone',
    defaultBiome: 'redstone-lab',
  },
  {
    id: 'compass',
    label: 'Compass',
    assetPath: '/assets/chalk/motifs/compass.webp',
    tokenVar: '--mc-grass',
    defaultBiome: 'overworld',
  },
  {
    id: 'brewing-vial',
    label: 'Brewing Vial',
    assetPath: '/assets/chalk/motifs/brewing-vial.webp',
    tokenVar: '--mc-emerald',
    defaultBiome: 'end-archive',
  },
  {
    id: 'treasure-chest',
    label: 'Treasure Chest',
    assetPath: '/assets/chalk/motifs/treasure-chest.webp',
    tokenVar: '--mc-torch',
    defaultBiome: 'crafting-bench',
  },
  {
    id: 'wolf-companion',
    label: 'Wolf Companion',
    assetPath: '/assets/chalk/motifs/wolf-companion.webp',
    tokenVar: '--chalk-white',
    defaultBiome: 'overworld',
  },
  {
    id: 'ender-chest',
    label: 'Ender Chest',
    assetPath: '/assets/chalk/motifs/ender-chest.webp',
    tokenVar: '--mc-portal',
    defaultBiome: 'overworld',
  },
  {
    id: 'creaking-heart',
    label: 'Creaking Heart',
    assetPath: '/assets/chalk/motifs/creaking-heart.webp',
    tokenVar: '--mc-torch',
    defaultBiome: 'overworld',
  },
  {
    id: 'name-tag',
    label: 'Name Tag',
    assetPath: '/assets/chalk/motifs/name-tag.webp',
    tokenVar: '--mc-torch',
    defaultBiome: 'crafting-bench',
  },
  {
    id: 'feather-wind',
    label: 'Wind Feather',
    assetPath: '/assets/chalk/motifs/feather-wind.webp',
    tokenVar: '--mc-diamond',
    defaultBiome: 'overworld',
  },
] as const;

const MOTIF_MAP: ReadonlyMap<ChalkMotifId, ChalkMotifSpec> = new Map(
  CHALK_MOTIFS.map((spec) => [spec.id, spec]),
);

export const BIOME_META: Record<BiomeId, BiomeStyle> = {
  overworld: {
    id: 'overworld',
    label: 'Pale Garden',
    tokenVar: '--mc-portal',
    accentBorderVar: '--mc-portal',
    surfaceVar: '--chalk-card',
    defaultMotif: 'ender-chest',
  },
  jukebox: {
    id: 'jukebox',
    label: 'Jukebox',
    tokenVar: '--mc-diamond',
    accentBorderVar: '--mc-diamond',
    surfaceVar: '--chalk-card',
    defaultMotif: 'jukebox-disc',
  },
  'crafting-bench': {
    id: 'crafting-bench',
    label: 'Crafting Bench',
    tokenVar: '--mc-torch',
    accentBorderVar: '--mc-torch',
    surfaceVar: '--chalk-card',
    defaultMotif: 'crafting-bench',
  },
  'nether-portal': {
    id: 'nether-portal',
    label: 'Nether Portal',
    tokenVar: '--mc-portal',
    accentBorderVar: '--mc-portal',
    surfaceVar: '--chalk-card-elev',
    defaultMotif: 'nether-portal',
  },
  'redstone-lab': {
    id: 'redstone-lab',
    label: 'Redstone Lab',
    tokenVar: '--mc-redstone',
    accentBorderVar: '--mc-redstone',
    surfaceVar: '--chalk-card',
    defaultMotif: 'redstone-spark',
  },
  'end-archive': {
    id: 'end-archive',
    label: 'End Archive',
    tokenVar: '--mc-emerald',
    accentBorderVar: '--mc-emerald',
    surfaceVar: '--chalk-card-elev',
    defaultMotif: 'enchanted-book',
  },
};

export function getChalkMotifSpec(id: ChalkMotifId): ChalkMotifSpec {
  return MOTIF_MAP.get(id) ?? CHALK_MOTIFS[0];
}

export type ResolvedVisual =
  | { kind: 'image'; src: string; fallbackSrc?: string }
  | { kind: 'motif'; motifId: ChalkMotifId; spec: ChalkMotifSpec }
  | { kind: 'icon'; iconName: string };

const CONTENT_TYPE_DEFAULT_MOTIF: Record<ContentType, ChalkMotifId> = {
  social: 'wolf-companion',
  link: 'compass',
  media: 'jukebox-disc',
  file: 'enchanted-book',
  commerce: 'treasure-chest',
  contact: 'torch-lantern',
  event: 'redstone-spark',
  text: 'crafting-bench',
  divider: 'nether-portal',
};

export function resolveItemVisual(
  item: Pick<
    LinkItem,
    'thumbnailUrl' | 'fallbackThumbnailUrl' | 'motifId' | 'visualMode' | 'icon' | 'contentType'
  >,
  sectionBiome?: BiomeId,
): ResolvedVisual {
  const defaultMotifId: ChalkMotifId =
    item.motifId ??
    (sectionBiome ? BIOME_META[sectionBiome].defaultMotif : CONTENT_TYPE_DEFAULT_MOTIF[item.contentType]);

  if (item.visualMode === 'icon') {
    return { kind: 'icon', iconName: item.icon ?? 'link' };
  }

  if (item.visualMode === 'motif') {
    return {
      kind: 'motif',
      motifId: defaultMotifId,
      spec: getChalkMotifSpec(defaultMotifId),
    };
  }

  const primaryImage = item.thumbnailUrl ? sanitizeImageUrl(item.thumbnailUrl) : null;
  const fallbackImage = item.fallbackThumbnailUrl
    ? sanitizeImageUrl(item.fallbackThumbnailUrl)
    : null;

  if (primaryImage) {
    return fallbackImage
      ? { kind: 'image', src: primaryImage, fallbackSrc: fallbackImage }
      : { kind: 'image', src: primaryImage };
  }

  if (fallbackImage) {
    return { kind: 'image', src: fallbackImage };
  }

  if (item.motifId || item.visualMode === 'auto') {
    return {
      kind: 'motif',
      motifId: defaultMotifId,
      spec: getChalkMotifSpec(defaultMotifId),
    };
  }

  return { kind: 'icon', iconName: item.icon ?? 'link' };
}
