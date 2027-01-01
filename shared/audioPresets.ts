export type AmbientPresetId =
  | 'pale-garden-dusk'
  | 'soul-lantern-night'
  | 'pale-rain-study'
  | 'cc0-piano-track';

export interface AmbientPresetMeta {
  id: AmbientPresetId;
  defaultTitle: string;
  hasGenerativePiano: boolean;
  hasNatureLayer: boolean;
  usesAudioFile: boolean;
}

export const AMBIENT_PRESET_IDS: readonly AmbientPresetId[] = [
  'pale-garden-dusk',
  'soul-lantern-night',
  'pale-rain-study',
  'cc0-piano-track',
] as const;

export const AMBIENT_PRESETS: readonly AmbientPresetMeta[] = [
  {
    id: 'pale-garden-dusk',
    defaultTitle: 'Pale Garden Dusk',
    hasGenerativePiano: true,
    hasNatureLayer: true,
    usesAudioFile: false,
  },
  {
    id: 'soul-lantern-night',
    defaultTitle: 'Soul Lantern Night',
    hasGenerativePiano: true,
    hasNatureLayer: true,
    usesAudioFile: false,
  },
  {
    id: 'pale-rain-study',
    defaultTitle: 'Pale Rain Study',
    hasGenerativePiano: true,
    hasNatureLayer: true,
    usesAudioFile: false,
  },
  {
    id: 'cc0-piano-track',
    defaultTitle: 'Pale Garden Dusk (CC0 Piano)',
    hasGenerativePiano: false,
    hasNatureLayer: true,
    usesAudioFile: true,
  },
] as const;

export const DEFAULT_AMBIENT_PRESET: AmbientPresetId = 'pale-garden-dusk';
export const DEFAULT_AMBIENT_TRACK_URL = '/assets/audio/ambient-pale-garden.mp3';
export const DEFAULT_AMBIENT_TRACK_TITLE = 'Pale Garden Dusk (CC0 Piano)';
export const OFFICIAL_MINECRAFT_OST_URL = 'https://open.spotify.com/album/3Gt7rOjcZQoHCfnKl5AkK7';
export const OFFICIAL_MINECRAFT_OST_TITLE = 'Minecraft — Volume Alpha (Official Spotify)';

export const DEFAULT_AUDIO_MIX = {
  music: 0.45,
  nature: 0.35,
  sfx: 0.55,
} as const;

const CONTROL_CHAR_RE = /[\u0000-\u001F\u007F]/;
const ALLOWED_AUDIO_PREFIX_RE = /^\/(?:assets\/audio|media\/uploads)\/[a-z0-9._/-]+$/i;

export function isAmbientPresetId(value: unknown): value is AmbientPresetId {
  return typeof value === 'string' && (AMBIENT_PRESET_IDS as readonly string[]).includes(value);
}

/**
 * Restricts ambient audio file paths strictly to same-origin `/assets/audio/` or
 * `/media/uploads/` paths, rejecting traversal, backslashes, vault paths, or external URLs.
 */
export function sanitizeSameOriginAudioPath(raw?: string): string {
  const candidate = raw?.trim();
  if (!candidate || CONTROL_CHAR_RE.test(candidate) || candidate.includes('\\')) {
    return DEFAULT_AMBIENT_TRACK_URL;
  }
  const cleanPath = candidate.split('?')[0]?.split('#')[0] ?? candidate;
  let decoded = cleanPath;
  try {
    decoded = decodeURIComponent(cleanPath);
  } catch {
    return DEFAULT_AMBIENT_TRACK_URL;
  }
  if (
    CONTROL_CHAR_RE.test(decoded) ||
    decoded.includes('\\') ||
    decoded.split('/').some((seg) => seg === '..') ||
    !ALLOWED_AUDIO_PREFIX_RE.test(decoded)
  ) {
    return DEFAULT_AMBIENT_TRACK_URL;
  }
  return cleanPath;
}
