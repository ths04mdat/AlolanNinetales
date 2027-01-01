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

const RAW_MOTIFS: ReadonlyArray<readonly [ChalkMotifId, string, string, BiomeId]> = [
  ['torch-lantern', 'Torch Lantern', '--mc-torch', 'overworld'],
  ['crafting-bench', 'Crafting Bench', '--mc-torch', 'crafting-bench'],
  ['nether-portal', 'Nether Portal', '--mc-portal', 'nether-portal'],
  ['diamond-ore', 'Diamond Ore', '--mc-diamond', 'jukebox'],
  ['emerald-gem', 'Emerald Gem', '--mc-emerald', 'crafting-bench'],
  ['jukebox-disc', 'Jukebox Disc', '--mc-diamond', 'jukebox'],
  ['enchanted-book', 'Enchanted Book', '--mc-portal', 'end-archive'],
  ['redstone-spark', 'Redstone Spark', '--mc-redstone', 'redstone-lab'],
  ['compass', 'Compass', '--mc-grass', 'overworld'],
  ['brewing-vial', 'Brewing Vial', '--mc-emerald', 'end-archive'],
  ['treasure-chest', 'Treasure Chest', '--mc-torch', 'crafting-bench'],
  ['wolf-companion', 'Wolf Companion', '--chalk-white', 'overworld'],
  ['ender-chest', 'Ender Chest', '--mc-portal', 'overworld'],
  ['creaking-heart', 'Creaking Heart', '--mc-torch', 'overworld'],
  ['name-tag', 'Name Tag', '--mc-torch', 'crafting-bench'],
  ['feather-wind', 'Wind Feather', '--mc-diamond', 'overworld'],
];

export const CHALK_MOTIFS: readonly ChalkMotifSpec[] = RAW_MOTIFS.map(([id, label, tokenVar, defaultBiome]) => ({
  id,
  label,
  assetPath: `/assets/chalk/motifs/${id}.webp`,
  tokenVar,
  defaultBiome,
}));

const MOTIF_MAP: ReadonlyMap<ChalkMotifId, ChalkMotifSpec> = new Map(
  CHALK_MOTIFS.map((spec) => [spec.id, spec]),
);

const RAW_BIOMES: ReadonlyArray<readonly [BiomeId, string, string, string, ChalkMotifId]> = [
  ['overworld', 'Pale Garden', '--mc-portal', '--chalk-card', 'ender-chest'],
  ['jukebox', 'Jukebox', '--mc-diamond', '--chalk-card', 'jukebox-disc'],
  ['crafting-bench', 'Crafting Bench', '--mc-torch', '--chalk-card', 'crafting-bench'],
  ['nether-portal', 'Nether Portal', '--mc-portal', '--chalk-card-elev', 'nether-portal'],
  ['redstone-lab', 'Redstone Lab', '--mc-redstone', '--chalk-card', 'redstone-spark'],
  ['end-archive', 'End Archive', '--mc-emerald', '--chalk-card-elev', 'enchanted-book'],
];

export const BIOME_META: Record<BiomeId, BiomeStyle> = Object.fromEntries(
  RAW_BIOMES.map(([id, label, tokenVar, surfaceVar, defaultMotif]) => [
    id,
    { id, label, tokenVar, accentBorderVar: tokenVar, surfaceVar, defaultMotif },
  ]),
) as Record<BiomeId, BiomeStyle>;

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
