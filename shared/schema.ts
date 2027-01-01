import { z } from 'zod';
import { SUPPORTED_LOCALES } from './i18n';
import { BIOME_IDS, CHALK_MOTIF_IDS } from './motifs';
import { sanitizeExternalUrl, sanitizeImageUrl, sanitizeSlug } from './sanitize';

export const LocaleSchema = z.enum(SUPPORTED_LOCALES);
export const HeaderStyleSchema = z.enum(['classic', 'hero', 'banner', 'cutout', 'shape']);
export const HeaderShapeSchema = z.enum([
  'voxel-oct',
  'portal-arch',
  'shield',
  'diamond',
  'squircle',
  'lobe',
]);
export const CollectionLayoutSchema = z.enum(['list', 'grid', 'carousel', 'showcase']);
export const DisplayModeSchema = z.enum([
  'classic',
  'featured',
  'cards',
  'grid',
  'carousel',
  'profile',
  'single',
]);
export const ContentTypeSchema = z.enum([
  'social',
  'link',
  'media',
  'file',
  'commerce',
  'contact',
  'event',
  'text',
  'divider',
]);
export const ActionTypeSchema = z.enum([
  'link',
  'embed',
  'download',
  'vault',
  'vcard',
  'event',
  'none',
]);
export const AudienceScopeSchema = z.enum(['both', 'personal', 'work']);
export const HighlightStyleSchema = z.enum([
  'none',
  'torch-glow',
  'enchant-border',
  'redstone-dot',
]);
export const BiomeIdSchema = z.enum(BIOME_IDS);
export const ChalkMotifIdSchema = z.enum(CHALK_MOTIF_IDS);
export const VisualModeSchema = z.enum(['auto', 'image', 'motif', 'icon']);
export const MinecraftIntensitySchema = z.enum(['off', 'subtle', 'full']);

export const TranslationsSchema = z.object({
  vi: z.string().optional(),
  de: z.string().optional(),
});

const SafeExternalUrlSchema = z
  .string()
  .min(1)
  .max(2048)
  .refine((val) => sanitizeExternalUrl(val) !== null, {
    message: 'Must be a valid http, https, mailto, or tel URL',
  });

const SafeImageUrlSchema = z
  .string()
  .min(1)
  .max(2048)
  .refine((val) => sanitizeImageUrl(val) !== null, {
    message: 'Must be a safe relative asset, https/http URL, or raster base64 data URI',
  });

export const CssTokenVarSchema = z
  .string()
  .regex(/^--[a-z0-9-]+$/, 'Must be a CSS custom property name starting with --');

export const ConnectedAccountSchema = z.object({
  platform: z.string().trim().min(1).max(40),
  handle: z.string().trim().min(1).max(120),
  confirmed: z.boolean().default(false),
  autoSyncAvatar: z.boolean().default(false),
  lastSyncedAt: z.string().optional(),
  verifiedLabel: z.string().max(64).optional(),
});

export const MediaItemSchema = z.object({
  id: z.string().min(1).max(80),
  imageUrl: SafeImageUrlSchema,
  alt: z.string().max(160).optional(),
  caption: z.string().max(160).optional(),
});

export const FileMetaSchema = z.object({
  mode: z.enum(['download', 'vault']),
  fileName: z.string().trim().min(1).max(160),
  mimeType: z.string().max(120).optional(),
  sizeLabel: z.string().max(40).optional(),
  downloadUrl: SafeExternalUrlSchema.optional(),
  vaultDocId: z.string().trim().min(1).max(100).optional(),
  watermarkText: z.string().max(120).optional(),
  pageCount: z.number().int().min(1).max(50).optional(),
});

export const CommerceMetaSchema = z.object({
  price: z.string().trim().min(1).max(40),
  originalPrice: z.string().max(40).optional(),
  currency: z.string().trim().min(1).max(12).default('USD'),
  badge: z.string().max(40).optional(),
  ctaLabel: z.string().max(60).optional(),
  checkoutUrl: SafeExternalUrlSchema.optional(),
});

export const ContactMetaSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  email: z.string().email().max(160).optional(),
  phone: z.string().max(40).optional(),
  organization: z.string().max(120).optional(),
  role: z.string().max(120).optional(),
  location: z.string().max(120).optional(),
  website: SafeExternalUrlSchema.optional(),
  note: z.string().max(280).optional(),
});

export const EventMetaSchema = z.object({
  startsAt: z.string().min(1).max(64),
  endsAt: z.string().max(64).optional(),
  venue: z.string().max(160).optional(),
  locationUrl: SafeExternalUrlSchema.optional(),
  rsvpUrl: SafeExternalUrlSchema.optional(),
  ctaLabel: z.string().max(60).optional(),
});

export const SocialLinkSchema = z.object({
  id: z.string().min(1).max(80),
  platform: z.string().trim().min(1).max(40),
  url: SafeExternalUrlSchema,
  label: z.string().trim().min(1).max(60),
  audience: AudienceScopeSchema.default('both'),
});

export const StatusEffectSchema = z.object({
  id: z.string().trim().min(1).max(60),
  label: z.string().trim().min(1).max(48),
  shortLabel: z.string().trim().min(1).max(24).optional(),
  motifId: ChalkMotifIdSchema,
  tokenVar: CssTokenVarSchema,
  translations: TranslationsSchema.optional(),
});

export const LinkItemSchema = z.object({
  id: z.string().trim().min(1).max(100),
  title: z.string().trim().min(1).max(160),
  titleTranslations: TranslationsSchema.optional(),
  subtitle: z.string().max(220).optional(),
  subtitleTranslations: TranslationsSchema.optional(),
  body: z.string().max(1200).optional(),
  bodyTranslations: TranslationsSchema.optional(),
  url: SafeExternalUrlSchema.optional(),
  ctaLabel: z.string().max(60).optional(),
  badge: z.string().max(48).optional(),
  platformBadge: z.string().max(40).optional(),
  enabled: z.boolean().default(true),
  audience: AudienceScopeSchema.default('both'),
  displayMode: DisplayModeSchema.default('classic'),
  contentType: ContentTypeSchema.default('link'),
  actionType: ActionTypeSchema.default('link'),
  highlight: HighlightStyleSchema.default('none'),
  statusEffectIds: z.array(z.string().max(60)).max(6).default([]),
  publishAt: z.string().max(64).optional(),
  expireAt: z.string().max(64).optional(),
  visualMode: VisualModeSchema.default('auto'),
  motifId: ChalkMotifIdSchema.optional(),
  icon: z.string().max(48).optional(),
  thumbnailUrl: SafeImageUrlSchema.optional(),
  fallbackThumbnailUrl: SafeImageUrlSchema.optional(),
  embedUrl: SafeExternalUrlSchema.optional(),
  embedProvider: z.string().max(40).optional(),
  mediaItems: z.array(MediaItemSchema).max(12).optional(),
  fileMeta: FileMetaSchema.optional(),
  commerceMeta: CommerceMetaSchema.optional(),
  contactMeta: ContactMetaSchema.optional(),
  eventMeta: EventMetaSchema.optional(),
  connectedAccount: ConnectedAccountSchema.optional(),
});

export const SectionSchema = z.object({
  id: z.string().trim().min(1).max(100),
  biome: BiomeIdSchema.default('overworld'),
  title: z.string().trim().min(1).max(120),
  titleTranslations: TranslationsSchema.optional(),
  description: z.string().max(240).optional(),
  descriptionTranslations: TranslationsSchema.optional(),
  layout: CollectionLayoutSchema.default('list'),
  audience: AudienceScopeSchema.default('both'),
  enabled: z.boolean().default(true),
  items: z.array(LinkItemSchema).max(60),
});

export const WorkOverridesSchema = z.object({
  displayName: z.string().max(80).optional(),
  handle: z.string().max(60).optional(),
  roleLine: z.string().max(120).optional(),
  bio: z.string().max(320).optional(),
  bioTranslations: TranslationsSchema.optional(),
  pageTitle: z.string().max(140).optional(),
  ctaLabel: z.string().max(60).optional(),
  ctaUrl: SafeExternalUrlSchema.optional(),
  contactEmail: z.string().email().max(160).optional(),
  minecraftIntensity: MinecraftIntensitySchema.default('subtle'),
  showDiorama: z.boolean().default(false),
  showToasts: z.boolean().default(false),
});

export const LiveWidgetsConfigSchema = z.object({
  spotifyEnabled: z.boolean().default(false),
  spotifyMode: z.enum(['now_playing', 'recent', 'both']).default('recent'),
  githubEnabled: z.boolean().default(true),
  githubUsername: z.string().trim().min(1).max(60).default('ths04mdat'),
});

export const AmbientPresetIdSchema = z.enum([
  'pale-garden-dusk',
  'soul-lantern-night',
  'pale-rain-study',
  'cc0-piano-track',
]);

export const ThemeConfigSchema = z.object({
  chalkDustOpacity: z.number().min(0).max(0.08).default(0.04),
  torchWarmthEnabled: z.boolean().default(true),
  showPortalSwitch: z.boolean().default(true),
  soundDefaultOn: z.boolean().default(false),
  showQrWidget: z.boolean().default(false),
  ambientPreset: AmbientPresetIdSchema.default('pale-garden-dusk'),
  ambientMusicVolume: z.number().min(0).max(1).default(0.45),
  ambientNatureVolume: z.number().min(0).max(1).default(0.35),
  sfxVolume: z.number().min(0).max(1).default(0.55),
  ambientAudioUrl: z.string().max(512).optional(),
  ambientAudioTitle: z.string().max(80).optional(),
});

export const SeoMetaSchema = z.object({
  title: z.string().trim().min(1).max(140),
  description: z.string().trim().min(1).max(260),
  workTitle: z.string().max(140).optional(),
  workDescription: z.string().max(260).optional(),
  ogImageUrl: SafeImageUrlSchema.optional(),
  workOgImageUrl: SafeImageUrlSchema.optional(),
  canonicalUrl: SafeExternalUrlSchema.optional(),
});

export const ProfileConfigSchema = z.object({
  displayName: z.string().trim().min(1).max(80),
  handle: z.string().trim().min(1).max(60),
  bio: z.string().max(320),
  bioTranslations: TranslationsSchema.optional(),
  avatarUrl: SafeImageUrlSchema,
  pageTitle: z.string().trim().min(1).max(140),
  headerStyle: HeaderStyleSchema.default('classic'),
  headerShape: HeaderShapeSchema.default('voxel-oct'),
  dioramaEnabled: z.boolean().default(true),
  location: z.string().max(80).optional(),
});

export const SiteConfigSchema = z.object({
  schemaVersion: z.number().int().min(1).default(1),
  profile: ProfileConfigSchema,
  enabledLocales: z.array(LocaleSchema).min(1).default(['en']),
  defaultLocale: LocaleSchema.default('en'),
  socials: z.array(SocialLinkSchema).max(9),
  statusEffects: z.array(StatusEffectSchema).max(8).default([]),
  sections: z.array(SectionSchema).max(20),
  workOverrides: WorkOverridesSchema,
  theme: ThemeConfigSchema,
  seo: SeoMetaSchema,
  liveWidgets: LiveWidgetsConfigSchema,
});

export const ShortlinkInputSchema = z.object({
  slug: z
    .string()
    .transform((val, ctx) => {
      const result = sanitizeSlug(val);
      if (!result.ok) {
        ctx.addIssue({ code: 'custom', message: result.reason });
        return z.NEVER;
      }
      return result.slug;
    }),
  targetUrl: SafeExternalUrlSchema,
  linkItemId: z.string().max(128).nullable().optional(),
  label: z.string().trim().min(1).max(120),
  enabled: z.boolean().default(true),
});

export const VaultCreateSchema = z.object({
  title: z.string().trim().min(1).max(160),
  watermarkText: z.string().trim().min(1).max(120).default('Viewed on ths04.id.vn'),
  pageCount: z.number().int().min(1).max(50),
});

export const AnalyticsEventInputSchema = z.object({
  eventType: z.enum(['page_view', 'link_click', 'shortlink_hit', 'vault_view']),
  surface: z.enum(['overworld', 'work', 'shortlink']),
  targetId: z.string().max(160).nullable().optional(),
  referrerHost: z.string().max(255).nullable().optional(),
});

export type HeaderStyle = z.infer<typeof HeaderStyleSchema>;
export type HeaderShape = z.infer<typeof HeaderShapeSchema>;
export type CollectionLayout = z.infer<typeof CollectionLayoutSchema>;
export type DisplayMode = z.infer<typeof DisplayModeSchema>;
export type ContentType = z.infer<typeof ContentTypeSchema>;
export type ActionType = z.infer<typeof ActionTypeSchema>;
export type AudienceScope = z.infer<typeof AudienceScopeSchema>;
export type HighlightStyle = z.infer<typeof HighlightStyleSchema>;
export type BiomeId = z.infer<typeof BiomeIdSchema>;
export type ChalkMotifId = z.infer<typeof ChalkMotifIdSchema>;
export type VisualMode = z.infer<typeof VisualModeSchema>;
export type MinecraftIntensity = z.infer<typeof MinecraftIntensitySchema>;
export type ConnectedAccount = z.infer<typeof ConnectedAccountSchema>;
export type MediaItem = z.infer<typeof MediaItemSchema>;
export type FileMeta = z.infer<typeof FileMetaSchema>;
export type CommerceMeta = z.infer<typeof CommerceMetaSchema>;
export type ContactMeta = z.infer<typeof ContactMetaSchema>;
export type EventMeta = z.infer<typeof EventMetaSchema>;
export type SocialLink = z.infer<typeof SocialLinkSchema>;
export type StatusEffect = z.infer<typeof StatusEffectSchema>;
export type LinkItem = z.infer<typeof LinkItemSchema>;
export type Section = z.infer<typeof SectionSchema>;
export type WorkOverrides = z.infer<typeof WorkOverridesSchema>;
export type LiveWidgetsConfig = z.infer<typeof LiveWidgetsConfigSchema>;
export type ThemeConfig = z.infer<typeof ThemeConfigSchema>;
export type SeoMeta = z.infer<typeof SeoMetaSchema>;
export type ProfileConfig = z.infer<typeof ProfileConfigSchema>;
export type SiteConfig = z.infer<typeof SiteConfigSchema>;
export type ShortlinkInput = z.infer<typeof ShortlinkInputSchema>;
export type VaultCreateInput = z.infer<typeof VaultCreateSchema>;
export type AnalyticsEventInput = z.infer<typeof AnalyticsEventInputSchema>;
