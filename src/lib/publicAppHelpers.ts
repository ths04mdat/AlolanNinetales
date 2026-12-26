import type { Locale } from '../../shared/i18n';
import type { ChalkMotifId } from '../../shared/motifs';
import type { AudienceScope } from '../../shared/schema';
import type en from '../i18n/en.json';
import type { PublicSurface } from './apiClient';
import type { AdvancementPayload } from '../components/minecraft/AdvancementToast';

export type I18nDict = typeof en;
export type AdvancementId = 'music' | 'portal' | 'hotbar' | 'qr';

export const LOCALE_STORAGE_KEY = 'hwgh_locale';
export const ADVANCEMENTS_STORAGE_KEY = 'hwgh_advancements_seen';

export function getPathSurface(): PublicSurface {
  if (typeof window === 'undefined') {
    return 'overworld';
  }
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
  if (typeof document === 'undefined' || !document.referrer) {
    return null;
  }
  try {
    const parsed = new URL(document.referrer);
    if (typeof window !== 'undefined' && parsed.origin === window.location.origin) {
      return null;
    }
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
