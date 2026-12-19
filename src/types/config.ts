/** All 5 header layouts supported by the ToQGer Rainbow Line profile card. */
export type HeaderStyle = 'classic' | 'hero' | 'banner' | 'cutout' | 'shape';

/** All 10 selectable Super Sentai ToQGer / support Ressha train identifiers. */
export type ResshaId =
  | 'red-steam'
  | 'blue-shinkansen'
  | 'yellow-commuter'
  | 'green-express'
  | 'pink-local'
  | 'build-orange'
  | 'hyper-gold'
  | 'diesel-utility'
  | 'fire-rescue'
  | 'shield-police';

/** Explicit Ressha selection on a link (`'none'` opts out to monochrome icon / monogram). */
export type ResshaSelection = ResshaId | 'none';

/** Functional fleet category for filtering Ressha trains in Studio. */
export type ResshaCategory = 'steam' | 'electric' | 'support';

/** Pastel Rainbow Line station badge accent color keys. */
export type ResshaLineColor =
  | 'red'
  | 'blue'
  | 'yellow'
  | 'green'
  | 'pink'
  | 'orange'
  | 'purple'
  | 'gold'
  | 'diesel';

/** Preset organic clip shapes available when `headerStyle` is `'shape'`. */
export type HeaderShape = 'lobe' | 'squircle' | 'arch' | 'flower' | 'hexagon' | 'star';

/** All 4 unlocked collection/section layouts. */
export type CollectionLayout = 'list' | 'grid' | 'carousel' | 'showcase';

/** All 7 unlocked link/content display modes. */
export type DisplayMode =
  | 'classic'
  | 'featured'
  | 'cards'
  | 'grid'
  | 'carousel'
  | 'profile'
  | 'single';

/** Unrestricted content categories from the Linktree-parity Add Content catalog. */
export type ContentType =
  | 'social'
  | 'link'
  | 'media'
  | 'file'
  | 'commerce'
  | 'contact'
  | 'event'
  | 'text'
  | 'divider';

/** Click/primary-action behavior for a link or content block. */
export type LinkActionType = 'link' | 'embed' | 'file' | 'vcard' | 'ics' | 'copy' | 'none';

/** Individual media slide, tile, or fanned card entry attached to a `LinkItem`. */
export interface MediaItem {
  id?: string;
  imageUrl: string;
  caption?: string;
  url?: string;
}

/** Structured metadata for `'commerce'` product, tip jar, or payment blocks. */
export interface CommerceMeta {
  price?: string;
  originalPrice?: string;
  currency?: string;
  tag?: string;
  description?: string;
  ctaLabel?: string;
  qrImageUrl?: string;
}

/** Structured metadata for `'contact'` blocks supporting copy and `.vcf` export. */
export interface ContactMeta {
  name?: string;
  role?: string;
  org?: string;
  email?: string;
  phone?: string;
  website?: string;
  note?: string;
  copyValue?: string;
  copyLabel?: string;
}

/** Structured metadata for `'event'` blocks supporting countdown and `.ics` export. */
export interface EventMeta {
  startIso: string;
  endIso?: string;
  location?: string;
  description?: string;
  ctaLabel?: string;
}

/** Metadata for `'file'` attachments and in-page previews. */
export interface FileMeta {
  fileName?: string;
  extension?: string;
  sizeLabel?: string;
  previewKind?: 'pdf' | 'audio' | 'video' | 'image' | 'text' | 'download';
}

/** Metadata used by `'profile'` display mode spotlight cards. */
export interface ProfileCardMeta {
  handle?: string;
  bio?: string;
  stats?: string;
  avatarUrl?: string;
  ctaLabel?: string;
}

/** Verified / Confirmed-Connected social profile linkage for avatars and live stats sync. */
export interface ConnectedProfileRef {
  platform: string;
  handle: string;
  confirmed: boolean;
  autoSyncAvatar?: boolean;
  autoSyncFollowers?: boolean;
  lastSyncedAt?: string;
  verifiedLabel?: string;
}

/** Root live-sync configuration governing refresh-time browser sync and static/custom feeds. */
export interface SyncSettings {
  autoSyncOnLoad: boolean;
  customSyncEndpoint?: string;
  staticSyncPath?: string;
}

/** Single normalized account snapshot entry stored in `live-sync.json` or fetched live. */
export interface LiveSyncEntry {
  key: string;
  platform: string;
  handle: string;
  avatarUrl?: string;
  followersCount?: number;
  displayBio?: string;
  updatedAt: string;
  source: string;
}

/** Payload schema for `public/assets/live-sync.json` and custom live-sync JSON endpoints. */
export interface LiveSyncPayload {
  updatedAt: string;
  accounts: Record<string, LiveSyncEntry>;
}

/** Single bio-link card or universal content block rendered inside a `Section`. */
export interface LinkItem {
  id: string;
  title: string;
  subtitle?: string;
  url?: string;
  displayMode: DisplayMode;
  contentType: ContentType;
  actionType?: LinkActionType;
  embedUrl?: string;
  embedProvider?: string;
  thumbnailUrl?: string;
  fallbackThumbnailUrl?: string;
  resshaId?: ResshaSelection;
  icon?: string;
  platformBadge?: string;
  mediaItems?: MediaItem[];
  textBody?: string;
  textAlign?: 'left' | 'center';
  textTint?: 'none' | 'butter' | 'aurora';
  commerceMeta?: CommerceMeta;
  contactMeta?: ContactMeta;
  eventMeta?: EventMeta;
  fileMeta?: FileMeta;
  profileMeta?: ProfileCardMeta;
  connectedAccount?: ConnectedProfileRef;
  enabled?: boolean;
}

/** Section grouping an ordered list of bio-link items under a centered station heading. */
export interface Section {
  id: string;
  title: string;
  lineCode?: string;
  lineColor?: ResshaLineColor;
  layout?: CollectionLayout;
  items: LinkItem[];
}

/** Social icon button rendered in the profile header's horizontal icon row. */
export interface SocialLink {
  id: string;
  platform: string;
  url: string;
  label?: string;
}

/** Follower/subscriber account entry displayed in the Followers Breakdown modal. */
export interface FollowerAccount {
  id: string;
  platform: string;
  displayName: string;
  count: number;
  unit: 'followers' | 'subscribers';
  ctaLabel?: string;
  url: string;
  avatarUrl?: string;
  fallbackAvatarUrl?: string;
  connectedAccount?: ConnectedProfileRef;
}

/** Salted PBKDF2-SHA256 credential verifier for the hidden Studio. */
export interface StudioAuth {
  algorithm: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  hash: string;
}

/** Visual atmosphere preferences persisted in config (supports legacy snowEnabled/snowIntensity). */
export interface ThemeSettings {
  atmosphereEnabled?: boolean;
  atmosphereIntensity?: 'subtle' | 'gentle' | 'off';
  snowEnabled?: boolean;
  snowIntensity?: 'subtle' | 'gentle' | 'off';
  showQrWidget?: boolean;
}

/** Owner identity and header configuration. */
export interface ProfileIdentity {
  displayName: string;
  handle: string;
  bio: string;
  avatarUrl: string;
  fallbackAvatarUrl?: string;
  pageTitle: string;
  headerStyle: HeaderStyle;
  headerShape?: HeaderShape;
  bannerUrl?: string;
  heroUrl?: string;
  followerCountOverride?: number;
  connectedAvatar?: ConnectedProfileRef;
}

/** Root configuration schema stored in `src/data/profile.config.json`. */
export interface ProfileConfig {
  version?: number;
  profile: ProfileIdentity;
  socials: SocialLink[];
  followers: FollowerAccount[];
  sections: Section[];
  theme: ThemeSettings;
  syncSettings?: SyncSettings;
  studioAuth: StudioAuth;
}
