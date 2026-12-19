import type {
  CollectionLayout,
  ContentType,
  DisplayMode,
  HeaderShape,
  HeaderStyle,
  LinkActionType,
  ProfileConfig,
  ResshaId,
  ResshaLineColor,
  ThemeSettings,
} from '../types/config';

export const RESSHA_IDS_VALID: readonly ResshaId[] = [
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

export const RESSHA_LINE_COLORS_VALID: readonly ResshaLineColor[] = [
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

export const ATMOSPHERE_INTENSITIES = ['subtle', 'gentle', 'off'] as const;

/**
 * Resolves canonical ToQGer atmosphere settings while maintaining full backward
 * compatibility with legacy `snowEnabled` / `snowIntensity` configs.
 */
export function resolveAtmosphereSettings(theme?: ThemeSettings): {
  enabled: boolean;
  intensity: 'subtle' | 'gentle' | 'off';
} {
  const enabled =
    typeof theme?.atmosphereEnabled === 'boolean'
      ? theme.atmosphereEnabled
      : typeof theme?.snowEnabled === 'boolean'
        ? theme.snowEnabled
        : true;
  const rawIntensity = theme?.atmosphereIntensity ?? theme?.snowIntensity ?? 'subtle';
  const intensity: 'subtle' | 'gentle' | 'off' =
    rawIntensity === 'gentle' || rawIntensity === 'off' ? rawIntensity : 'subtle';
  return { enabled, intensity };
}

export const COLLECTION_LAYOUTS: readonly CollectionLayout[] = [
  'list',
  'grid',
  'carousel',
  'showcase',
];

export const HEADER_STYLES: readonly HeaderStyle[] = [
  'classic',
  'hero',
  'banner',
  'cutout',
  'shape',
];

export const HEADER_SHAPES: readonly HeaderShape[] = [
  'lobe',
  'squircle',
  'arch',
  'flower',
  'hexagon',
  'star',
];

export const DISPLAY_MODES: readonly DisplayMode[] = [
  'classic',
  'featured',
  'cards',
  'grid',
  'carousel',
  'profile',
  'single',
];

export const CONTENT_TYPES: readonly ContentType[] = [
  'social',
  'link',
  'media',
  'file',
  'commerce',
  'contact',
  'event',
  'text',
  'divider',
];

export const ACTION_TYPES: readonly LinkActionType[] = [
  'link',
  'embed',
  'file',
  'vcard',
  'ics',
  'copy',
  'none',
];

const SAFE_RASTER_DATA_URL_RE =
  /^data:image\/(png|jpe?g|webp|gif)(?:;[a-z0-9_-]+)*;base64,[A-Za-z0-9+/=]+$/i;
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;
const HEX_RE = /^[0-9a-f]+$/i;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Validates and normalizes an external URL, relative asset path, or safe raster preview URL.
 * Rejects `javascript:`, `vbscript:`, `data:text/html`, `data:image/svg+xml`, protocol-relative
 * `//`, `/\`, `\/`, `\\`, and control-character obfuscated schemes.
 */
export function sanitizeExternalUrl(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || CONTROL_CHARS_RE.test(trimmed)) return null;
  if (/^[\\/]{2}/.test(trimmed)) return null;

  if (
    trimmed.startsWith('./') ||
    trimmed.startsWith('../') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }

  if (/^data:/i.test(trimmed)) {
    return SAFE_RASTER_DATA_URL_RE.test(trimmed) ? trimmed : null;
  }

  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();

    if (protocol === 'http:' || protocol === 'https:') {
      return parsed.hostname.length > 0 ? trimmed : null;
    }

    if (protocol === 'mailto:' || protocol === 'tel:' || protocol === 'sms:') {
      return parsed.pathname.length > 0 ? trimmed : null;
    }

    if (protocol === 'blob:') {
      return trimmed.length > 5 ? trimmed : null;
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Validates a fetchable sync endpoint or static JSON path (`http://`, `https://`, or relative
 * `./` / `../` / `/` path), rejecting unsafe schemes (`javascript:`, `data:`, `mailto:`, etc.).
 */
export function sanitizeSyncEndpointUrl(raw: string): string | null {
  const safe = sanitizeExternalUrl(raw);
  if (!safe) return null;

  if (safe.startsWith('./') || safe.startsWith('../') || safe.startsWith('/')) {
    return safe;
  }

  try {
    const parsed = new URL(safe);
    const protocol = parsed.protocol.toLowerCase();
    return protocol === 'http:' || protocol === 'https:' ? safe : null;
  } catch {
    return null;
  }
}

/**
 * Validates an image/avatar URL (`http://`, `https://`, relative path, or safe raster data URL),
 * rejecting contact schemes (`mailto:`, `tel:`, `sms:`) and active scripts.
 */
export function sanitizeImageUrl(raw: string): string | null {
  const safe = sanitizeExternalUrl(raw);
  if (!safe) return null;
  if (/^(?:mailto|tel|sms|blob):/i.test(safe)) {
    return null;
  }
  return safe;
}

/**
 * Resolves a relative `./assets/...` path against Vite's `BASE_URL` (supporting both `./`
 * and GitHub Pages repository subpaths like `/AlolanNinetales/`). External and absolute URLs
 * pass through unchanged.
 */
export function resolveAssetUrl(assetPath: string, baseUrl?: string): string {
  if (typeof assetPath !== 'string') return '';
  const trimmed = assetPath.trim();
  if (!trimmed) return '';

  if (
    trimmed.startsWith('/') ||
    /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(trimmed)
  ) {
    return trimmed;
  }

  const cleanPath = trimmed.replace(/^\.\//, '');
  const envBase =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.BASE_URL
      : undefined;
  const effectiveBase = (baseUrl ?? envBase ?? './').trim() || './';

  if (effectiveBase === './' || effectiveBase === '.') {
    return `./${cleanPath}`;
  }

  const normalizedBase = effectiveBase.endsWith('/')
    ? effectiveBase
    : `${effectiveBase}/`;
  return `${normalizedBase}${cleanPath}`;
}

/**
 * Computes total followers from `config.followers`, honoring `profile.followerCountOverride`
 * when set to a finite non-negative number.
 */
export function computeTotalFollowers(config: ProfileConfig): number {
  const override = config.profile?.followerCountOverride;
  if (typeof override === 'number' && Number.isFinite(override) && override >= 0) {
    return Math.round(override);
  }

  if (!Array.isArray(config.followers)) return 0;
  return config.followers.reduce((sum, account) => {
    const count =
      typeof account?.count === 'number' && Number.isFinite(account.count) && account.count >= 0
        ? account.count
        : 0;
    return sum + count;
  }, 0);
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }
  if (isPlainObject(value)) {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      const prop = value[key];
      if (prop !== undefined) {
        sorted[key] = canonicalize(prop);
      }
    }
    return sorted;
  }
  return value;
}

/**
 * Computes a deterministic synchronous fingerprint for `ProfileConfig` so Studio drafts can
 * detect when the underlying deployed `profile.config.json` has changed.
 */
export function computeConfigFingerprint(config: ProfileConfig): string {
  const canonicalJson = JSON.stringify(canonicalize(config));
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;

  for (let i = 0; i < canonicalJson.length; i++) {
    const code = canonicalJson.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }

  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `cfg-${part1}${part2}`;
}

function validateOptionalUrlField(
  obj: Record<string, unknown>,
  field: string,
  pathPrefix: string,
  errors: string[],
): void {
  const value = obj[field];
  if (value === undefined || value === '') return;
  if (typeof value !== 'string' || sanitizeExternalUrl(value) === null) {
    errors.push(`${pathPrefix}.${field} must be a valid safe URL or relative asset path`);
  }
}

function validateConnectedProfileRef(
  raw: unknown,
  pathPrefix: string,
  errors: string[],
): void {
  if (!isPlainObject(raw)) {
    errors.push(`${pathPrefix} must be an object`);
    return;
  }

  if (!isNonEmptyString(raw.platform)) {
    errors.push(`${pathPrefix}.platform must be a non-empty string`);
  }
  if (typeof raw.handle !== 'string' || (raw.confirmed === true && !raw.handle.trim())) {
    errors.push(`${pathPrefix}.handle must be a valid handle string`);
  }
  if (typeof raw.confirmed !== 'boolean') {
    errors.push(`${pathPrefix}.confirmed must be a boolean`);
  }
  if (raw.autoSyncAvatar !== undefined && typeof raw.autoSyncAvatar !== 'boolean') {
    errors.push(`${pathPrefix}.autoSyncAvatar must be a boolean`);
  }
  if (raw.autoSyncFollowers !== undefined && typeof raw.autoSyncFollowers !== 'boolean') {
    errors.push(`${pathPrefix}.autoSyncFollowers must be a boolean`);
  }
  if (raw.lastSyncedAt !== undefined && typeof raw.lastSyncedAt !== 'string') {
    errors.push(`${pathPrefix}.lastSyncedAt must be a string`);
  }
  if (raw.verifiedLabel !== undefined && typeof raw.verifiedLabel !== 'string') {
    errors.push(`${pathPrefix}.verifiedLabel must be a string`);
  }
}

function validateSyncSettings(raw: unknown, errors: string[]): void {
  if (!isPlainObject(raw)) {
    errors.push('syncSettings must be an object');
    return;
  }

  if (typeof raw.autoSyncOnLoad !== 'boolean') {
    errors.push('syncSettings.autoSyncOnLoad must be a boolean');
  }

  if (raw.customSyncEndpoint !== undefined && raw.customSyncEndpoint !== '') {
    if (
      typeof raw.customSyncEndpoint !== 'string' ||
      sanitizeSyncEndpointUrl(raw.customSyncEndpoint) === null
    ) {
      errors.push('syncSettings.customSyncEndpoint must be a valid safe http(s) or relative URL');
    }
  }

  if (raw.staticSyncPath !== undefined && raw.staticSyncPath !== '') {
    if (
      typeof raw.staticSyncPath !== 'string' ||
      sanitizeSyncEndpointUrl(raw.staticSyncPath) === null
    ) {
      errors.push('syncSettings.staticSyncPath must be a valid safe http(s) or relative path');
    }
  }
}

function validateProfileSection(
  profileRaw: unknown,
  errors: string[],
): void {
  if (!isPlainObject(profileRaw)) {
    errors.push('profile must be an object');
    return;
  }

  if (!isNonEmptyString(profileRaw.displayName)) {
    errors.push('profile.displayName must be a non-empty string');
  }
  if (!isNonEmptyString(profileRaw.handle)) {
    errors.push('profile.handle must be a non-empty string');
  }
  if (typeof profileRaw.bio !== 'string') {
    errors.push('profile.bio must be a string');
  }
  if (!isNonEmptyString(profileRaw.avatarUrl) || sanitizeExternalUrl(profileRaw.avatarUrl) === null) {
    errors.push('profile.avatarUrl must be a valid safe URL or relative asset path');
  }
  if (!isNonEmptyString(profileRaw.pageTitle)) {
    errors.push('profile.pageTitle must be a non-empty string');
  }
  if (
    typeof profileRaw.headerStyle !== 'string' ||
    !HEADER_STYLES.includes(profileRaw.headerStyle as HeaderStyle)
  ) {
    errors.push(`profile.headerStyle must be one of: ${HEADER_STYLES.join(', ')}`);
  }
  if (
    profileRaw.headerShape !== undefined &&
    (typeof profileRaw.headerShape !== 'string' ||
      !HEADER_SHAPES.includes(profileRaw.headerShape as HeaderShape))
  ) {
    errors.push(`profile.headerShape must be one of: ${HEADER_SHAPES.join(', ')}`);
  }

  validateOptionalUrlField(profileRaw, 'fallbackAvatarUrl', 'profile', errors);
  validateOptionalUrlField(profileRaw, 'bannerUrl', 'profile', errors);
  validateOptionalUrlField(profileRaw, 'heroUrl', 'profile', errors);

  if (profileRaw.connectedAvatar !== undefined) {
    validateConnectedProfileRef(profileRaw.connectedAvatar, 'profile.connectedAvatar', errors);
  }

  if (
    profileRaw.followerCountOverride !== undefined &&
    (typeof profileRaw.followerCountOverride !== 'number' ||
      !Number.isFinite(profileRaw.followerCountOverride) ||
      profileRaw.followerCountOverride < 0)
  ) {
    errors.push('profile.followerCountOverride must be a non-negative finite number');
  }
}

function validateLinkItem(
  itemRaw: unknown,
  pathPrefix: string,
  errors: string[],
): void {
  if (!isPlainObject(itemRaw)) {
    errors.push(`${pathPrefix} must be an object`);
    return;
  }

  if (!isNonEmptyString(itemRaw.id)) {
    errors.push(`${pathPrefix}.id must be a non-empty string`);
  }
  if (typeof itemRaw.title !== 'string') {
    errors.push(`${pathPrefix}.title must be a string`);
  }
  if (
    typeof itemRaw.displayMode !== 'string' ||
    !DISPLAY_MODES.includes(itemRaw.displayMode as DisplayMode)
  ) {
    errors.push(`${pathPrefix}.displayMode must be one of: ${DISPLAY_MODES.join(', ')}`);
  }
  if (
    typeof itemRaw.contentType !== 'string' ||
    !CONTENT_TYPES.includes(itemRaw.contentType as ContentType)
  ) {
    errors.push(`${pathPrefix}.contentType must be one of: ${CONTENT_TYPES.join(', ')}`);
  }
  if (
    itemRaw.actionType !== undefined &&
    (typeof itemRaw.actionType !== 'string' ||
      !ACTION_TYPES.includes(itemRaw.actionType as LinkActionType))
  ) {
    errors.push(`${pathPrefix}.actionType must be one of: ${ACTION_TYPES.join(', ')}`);
  }

  validateOptionalUrlField(itemRaw, 'url', pathPrefix, errors);
  validateOptionalUrlField(itemRaw, 'embedUrl', pathPrefix, errors);
  validateOptionalUrlField(itemRaw, 'thumbnailUrl', pathPrefix, errors);
  validateOptionalUrlField(itemRaw, 'fallbackThumbnailUrl', pathPrefix, errors);

  if (itemRaw.resshaId !== undefined && itemRaw.resshaId !== '') {
    if (
      typeof itemRaw.resshaId !== 'string' ||
      (itemRaw.resshaId !== 'none' &&
        !RESSHA_IDS_VALID.includes(itemRaw.resshaId as ResshaId))
    ) {
      errors.push(
        `${pathPrefix}.resshaId must be 'none' or one of: ${RESSHA_IDS_VALID.join(', ')}`,
      );
    }
  }

  if (itemRaw.connectedAccount !== undefined) {
    validateConnectedProfileRef(itemRaw.connectedAccount, `${pathPrefix}.connectedAccount`, errors);
  }

  if (itemRaw.mediaItems !== undefined) {
    if (!Array.isArray(itemRaw.mediaItems)) {
      errors.push(`${pathPrefix}.mediaItems must be an array`);
    } else {
      itemRaw.mediaItems.forEach((media, idx) => {
        if (!isPlainObject(media)) {
          errors.push(`${pathPrefix}.mediaItems[${idx}] must be an object`);
          return;
        }
        if (!isNonEmptyString(media.imageUrl) || sanitizeExternalUrl(media.imageUrl) === null) {
          errors.push(
            `${pathPrefix}.mediaItems[${idx}].imageUrl must be a valid safe URL or relative asset path`,
          );
        }
        validateOptionalUrlField(media, 'url', `${pathPrefix}.mediaItems[${idx}]`, errors);
      });
    }
  }

  if (itemRaw.commerceMeta !== undefined) {
    if (!isPlainObject(itemRaw.commerceMeta)) {
      errors.push(`${pathPrefix}.commerceMeta must be an object`);
    } else {
      validateOptionalUrlField(itemRaw.commerceMeta, 'qrImageUrl', `${pathPrefix}.commerceMeta`, errors);
    }
  }

  if (itemRaw.contactMeta !== undefined) {
    if (!isPlainObject(itemRaw.contactMeta)) {
      errors.push(`${pathPrefix}.contactMeta must be an object`);
    } else {
      validateOptionalUrlField(itemRaw.contactMeta, 'website', `${pathPrefix}.contactMeta`, errors);
    }
  }

  if (itemRaw.eventMeta !== undefined) {
    if (!isPlainObject(itemRaw.eventMeta) || !isNonEmptyString(itemRaw.eventMeta.startIso)) {
      errors.push(`${pathPrefix}.eventMeta.startIso must be a non-empty string`);
    }
  }

  if (itemRaw.profileMeta !== undefined) {
    if (!isPlainObject(itemRaw.profileMeta)) {
      errors.push(`${pathPrefix}.profileMeta must be an object`);
    } else {
      validateOptionalUrlField(itemRaw.profileMeta, 'avatarUrl', `${pathPrefix}.profileMeta`, errors);
    }
  }
}

/**
 * Validates an untrusted JSON payload against the `ProfileConfig` schema, returning either
 * the typed config or a list of descriptive validation errors.
 */
export function validateProfileConfig(
  input: unknown,
): { ok: true; value: ProfileConfig } | { ok: false; errors: string[] } {
  const errors: string[] = [];

  if (!isPlainObject(input)) {
    return { ok: false, errors: ['Config root must be a JSON object'] };
  }

  if (
    input.version !== undefined &&
    (typeof input.version !== 'number' || !Number.isFinite(input.version) || input.version < 1)
  ) {
    errors.push('version must be a positive finite number');
  }

  validateProfileSection(input.profile, errors);

  if (!Array.isArray(input.socials)) {
    errors.push('socials must be an array');
  } else {
    input.socials.forEach((social, idx) => {
      if (!isPlainObject(social)) {
        errors.push(`socials[${idx}] must be an object`);
        return;
      }
      if (!isNonEmptyString(social.id)) {
        errors.push(`socials[${idx}].id must be a non-empty string`);
      }
      if (!isNonEmptyString(social.platform)) {
        errors.push(`socials[${idx}].platform must be a non-empty string`);
      }
      if (!isNonEmptyString(social.url) || sanitizeExternalUrl(social.url) === null) {
        errors.push(`socials[${idx}].url must be a valid safe URL`);
      }
    });
  }

  if (!Array.isArray(input.followers)) {
    errors.push('followers must be an array');
  } else {
    input.followers.forEach((account, idx) => {
      if (!isPlainObject(account)) {
        errors.push(`followers[${idx}] must be an object`);
        return;
      }
      if (!isNonEmptyString(account.id)) {
        errors.push(`followers[${idx}].id must be a non-empty string`);
      }
      if (!isNonEmptyString(account.platform)) {
        errors.push(`followers[${idx}].platform must be a non-empty string`);
      }
      if (!isNonEmptyString(account.displayName)) {
        errors.push(`followers[${idx}].displayName must be a non-empty string`);
      }
      if (typeof account.count !== 'number' || !Number.isFinite(account.count) || account.count < 0) {
        errors.push(`followers[${idx}].count must be a non-negative finite number`);
      }
      if (account.unit !== 'followers' && account.unit !== 'subscribers') {
        errors.push(`followers[${idx}].unit must be 'followers' or 'subscribers'`);
      }
      if (!isNonEmptyString(account.url) || sanitizeExternalUrl(account.url) === null) {
        errors.push(`followers[${idx}].url must be a valid safe URL`);
      }
      validateOptionalUrlField(account, 'avatarUrl', `followers[${idx}]`, errors);
      validateOptionalUrlField(account, 'fallbackAvatarUrl', `followers[${idx}]`, errors);
      if (account.connectedAccount !== undefined) {
        validateConnectedProfileRef(
          account.connectedAccount,
          `followers[${idx}].connectedAccount`,
          errors,
        );
      }
    });
  }

  if (!Array.isArray(input.sections)) {
    errors.push('sections must be an array');
  } else {
    input.sections.forEach((section, sIdx) => {
      if (!isPlainObject(section)) {
        errors.push(`sections[${sIdx}] must be an object`);
        return;
      }
      if (!isNonEmptyString(section.id)) {
        errors.push(`sections[${sIdx}].id must be a non-empty string`);
      }
      if (typeof section.title !== 'string') {
        errors.push(`sections[${sIdx}].title must be a string`);
      }
      if (section.lineCode !== undefined && typeof section.lineCode !== 'string') {
        errors.push(`sections[${sIdx}].lineCode must be a string`);
      }
      if (
        section.lineColor !== undefined &&
        section.lineColor !== '' &&
        (typeof section.lineColor !== 'string' ||
          !RESSHA_LINE_COLORS_VALID.includes(section.lineColor as ResshaLineColor))
      ) {
        errors.push(
          `sections[${sIdx}].lineColor must be one of: ${RESSHA_LINE_COLORS_VALID.join(', ')}`,
        );
      }
      if (
        section.layout !== undefined &&
        (typeof section.layout !== 'string' ||
          !COLLECTION_LAYOUTS.includes(section.layout as CollectionLayout))
      ) {
        errors.push(
          `sections[${sIdx}].layout must be one of: ${COLLECTION_LAYOUTS.join(', ')}`,
        );
      }
      if (!Array.isArray(section.items)) {
        errors.push(`sections[${sIdx}].items must be an array`);
      } else {
        section.items.forEach((item, iIdx) => {
          validateLinkItem(item, `sections[${sIdx}].items[${iIdx}]`, errors);
        });
      }
    });
  }

  if (!isPlainObject(input.theme)) {
    errors.push('theme must be an object');
  } else {
    const hasAtmosphereBool = typeof input.theme.atmosphereEnabled === 'boolean';
    const hasLegacySnowBool = typeof input.theme.snowEnabled === 'boolean';
    if (!hasAtmosphereBool && !hasLegacySnowBool) {
      errors.push('theme.atmosphereEnabled (or legacy theme.snowEnabled) must be a boolean');
    }
    if (
      input.theme.atmosphereEnabled !== undefined &&
      typeof input.theme.atmosphereEnabled !== 'boolean'
    ) {
      errors.push('theme.atmosphereEnabled must be a boolean');
    }
    if (
      input.theme.snowEnabled !== undefined &&
      typeof input.theme.snowEnabled !== 'boolean'
    ) {
      errors.push('theme.snowEnabled must be a boolean');
    }
    if (
      input.theme.atmosphereIntensity !== undefined &&
      (typeof input.theme.atmosphereIntensity !== 'string' ||
        !ATMOSPHERE_INTENSITIES.includes(
          input.theme.atmosphereIntensity as (typeof ATMOSPHERE_INTENSITIES)[number],
        ))
    ) {
      errors.push(
        `theme.atmosphereIntensity must be one of: ${ATMOSPHERE_INTENSITIES.join(', ')}`,
      );
    }
    if (
      input.theme.snowIntensity !== undefined &&
      (typeof input.theme.snowIntensity !== 'string' ||
        !ATMOSPHERE_INTENSITIES.includes(
          input.theme.snowIntensity as (typeof ATMOSPHERE_INTENSITIES)[number],
        ))
    ) {
      errors.push(
        `theme.snowIntensity must be one of: ${ATMOSPHERE_INTENSITIES.join(', ')}`,
      );
    }
  }

  if (input.syncSettings !== undefined) {
    validateSyncSettings(input.syncSettings, errors);
  }

  if (!isPlainObject(input.studioAuth)) {
    errors.push('studioAuth must be an object');
  } else {
    if (input.studioAuth.algorithm !== 'PBKDF2-SHA256') {
      errors.push("studioAuth.algorithm must be 'PBKDF2-SHA256'");
    }
    if (
      typeof input.studioAuth.iterations !== 'number' ||
      !Number.isInteger(input.studioAuth.iterations) ||
      input.studioAuth.iterations < 10000
    ) {
      errors.push('studioAuth.iterations must be an integer >= 10000');
    }
    if (!isNonEmptyString(input.studioAuth.salt) || !HEX_RE.test(input.studioAuth.salt)) {
      errors.push('studioAuth.salt must be a non-empty hex string');
    }
    if (!isNonEmptyString(input.studioAuth.hash) || !HEX_RE.test(input.studioAuth.hash)) {
      errors.push('studioAuth.hash must be a non-empty hex string');
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, value: input as unknown as ProfileConfig };
}
