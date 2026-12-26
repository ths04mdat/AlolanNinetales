import type { Locale } from '../../shared/i18n';
import type { ChalkMotifId } from '../../shared/motifs';
import type { AudienceScope, LinkItem } from '../../shared/schema';
import type en from '../i18n/en.json';
import type { PublicSurface } from './apiClient';
import type { AdvancementPayload } from '../components/minecraft/AdvancementToast';

export type I18nDict = typeof en;
export type AdvancementId = 'music' | 'portal' | 'hotbar' | 'qr';
export type EmbedMediaKind = 'embed' | 'image' | 'audio' | 'video' | 'text';

export const LOCALE_STORAGE_KEY = 'hwgh_locale';
export const ADVANCEMENTS_STORAGE_KEY = 'hwgh_advancements_seen';

const CONTROL_CHAR_RE = /[\u0000-\u001F\u007F]/;
const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|avif)$/i;
const AUDIO_EXT_RE = /\.(mp3|wav|ogg|flac|m4a)$/i;
const VIDEO_EXT_RE = /\.(mp4|webm|mov)$/i;

export interface ShareDialogState {
  isOpen: boolean;
  mode: 'profile' | 'link';
  url: string;
  title: string;
  subtitle?: string;
  initialTab: 'share' | 'qr';
}

export interface EmbedDialogState {
  isOpen: boolean;
  title: string;
  url: string;
  fallbackUrl?: string;
  mediaKind: EmbedMediaKind;
  textContent?: string;
}

export function getPathSurface(): PublicSurface {
  if (typeof window === 'undefined') return 'overworld';
  const path = window.location.pathname;
  return path === '/work' || path.startsWith('/work/') ? 'work' : 'overworld';
}

export function matchesSurface(audience: AudienceScope, surface: PublicSurface): boolean {
  return audience === 'both' || (surface === 'overworld' ? audience === 'personal' : audience === 'work');
}

export function readStoredLocale(available: readonly Locale[]): Locale | null {
  try {
    const raw = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    return raw && available.includes(raw as Locale) ? (raw as Locale) : null;
  } catch {
    return null;
  }
}

export function saveStoredLocale(locale: Locale): void {
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore storage failures in restricted browsing modes.
  }
}

export function readSeenAdvancements(): Set<string> {
  try {
    const raw = window.sessionStorage.getItem(ADVANCEMENTS_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return new Set(
      Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [],
    );
  } catch {
    return new Set();
  }
}

export function saveSeenAdvancements(seen: Set<string>): void {
  try {
    window.sessionStorage.setItem(ADVANCEMENTS_STORAGE_KEY, JSON.stringify([...seen]));
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
}

export function getReferrerHost(): string | null {
  if (typeof document === 'undefined' || !document.referrer) return null;
  try {
    const parsed = new URL(document.referrer);
    if (typeof window !== 'undefined' && parsed.origin === window.location.origin) return null;
    return parsed.hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function buildAdvancement(id: AdvancementId, dict: I18nDict): AdvancementPayload {
  const map: Record<AdvancementId, { title: string; description: string; motifId: ChalkMotifId }> = {
    music: {
      title: dict.advancement.musicUnlockedTitle,
      description: dict.advancement.musicUnlockedDesc,
      motifId: 'jukebox-disc',
    },
    portal: {
      title: dict.advancement.portalUnlockedTitle,
      description: dict.advancement.portalUnlockedDesc,
      motifId: 'compass',
    },
    hotbar: {
      title: dict.advancement.hotbarUnlockedTitle,
      description: dict.advancement.hotbarUnlockedDesc,
      motifId: 'torch-lantern',
    },
    qr: {
      title: dict.advancement.qrUnlockedTitle,
      description: dict.advancement.qrUnlockedDesc,
      motifId: 'crafting-bench',
    },
  };
  return { id, tag: dict.advancement.eyebrow, ...map[id] };
}

export function inferEmbedPayload(item: LinkItem): {
  url: string;
  mediaKind: EmbedMediaKind;
  textContent?: string;
} {
  const rawUrl = (item.embedUrl ?? item.url ?? '').trim();
  if (!rawUrl && item.body?.trim()) {
    return { url: '', mediaKind: 'text', textContent: item.body };
  }
  const cleanPath = rawUrl.split('?')[0]?.split('#')[0] ?? rawUrl;
  if (IMAGE_EXT_RE.test(cleanPath)) return { url: rawUrl, mediaKind: 'image' };
  if (AUDIO_EXT_RE.test(cleanPath)) return { url: rawUrl, mediaKind: 'audio' };
  if (VIDEO_EXT_RE.test(cleanPath)) return { url: rawUrl, mediaKind: 'video' };
  return { url: rawUrl, mediaKind: 'embed', textContent: item.body };
}

function hasUnsafePath(candidate: string): boolean {
  const cleanPath = candidate.split('?')[0]?.split('#')[0] ?? candidate;
  return (
    candidate.includes('\\') ||
    CONTROL_CHAR_RE.test(candidate) ||
    cleanPath.split('/').some((seg) => seg === '..')
  );
}

/**
 * Validates same-origin or relative `/api/vault/...` signed page URLs, rejecting
 * raw and percent-encoded path traversal, backslashes, and control characters.
 */
export function validateVaultPageUrl(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('/\\')) return null;

  let decoded: string;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    return null;
  }
  if (hasUnsafePath(trimmed) || hasUnsafePath(decoded)) return null;

  let twiceDecoded = decoded;
  try {
    twiceDecoded = decodeURIComponent(decoded);
  } catch {
    // Keep once-decoded value when not double-encoded.
  }
  if (hasUnsafePath(twiceDecoded)) return null;

  if (trimmed.startsWith('/api/vault/')) {
    return decoded.startsWith('/api/vault/') ? trimmed : null;
  }
  try {
    const parsed = new URL(trimmed);
    const sameOrigin = typeof window !== 'undefined' ? parsed.origin === window.location.origin : false;
    if (
      sameOrigin &&
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      parsed.pathname.startsWith('/api/vault/')
    ) {
      return trimmed;
    }
  } catch {
    return null;
  }
  return null;
}
