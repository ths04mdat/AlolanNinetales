export const DEFAULT_AMBIENT_TRACK_URL = '/assets/audio/ambient-pale-garden.mp3';
export const DEFAULT_AMBIENT_TRACK_TITLE = 'Pale Garden Dusk (CC0 Piano)';
export const OFFICIAL_MINECRAFT_OST_URL = 'https://open.spotify.com/album/3Gt7rOjcZQoHCfnKl5AkK7';
export const OFFICIAL_MINECRAFT_OST_TITLE = 'Minecraft — Volume Alpha (Official Spotify)';

export type SfxCueName = 'slot' | 'press' | 'portal' | 'advancement' | 'copy';

const SFX_PATHS: Record<SfxCueName, string> = {
  slot: '/assets/audio/sfx-slot.wav',
  press: '/assets/audio/sfx-press.wav',
  portal: '/assets/audio/sfx-portal.wav',
  advancement: '/assets/audio/sfx-advancement.wav',
  copy: '/assets/audio/sfx-copy.wav',
};

const sfxTemplateCache = new Map<SfxCueName, HTMLAudioElement>();

let ambientAudio: HTMLAudioElement | null = null;
let ambientSrc = '';
let ambientWantedPlaying = false;
let visibilityBound = false;

function bindVisibilityGuard(): void {
  if (visibilityBound || typeof document === 'undefined') return;
  visibilityBound = true;
  document.addEventListener('visibilitychange', () => {
    if (!ambientAudio) return;
    if (document.hidden) {
      ambientAudio.pause();
    } else if (ambientWantedPlaying) {
      void ambientAudio.play().catch(() => {});
    }
  });
}

function getSafeAudioPath(url?: string): string {
  const candidate = url?.trim();
  if (!candidate) return DEFAULT_AMBIENT_TRACK_URL;
  if (candidate.startsWith('/assets/audio/')) return candidate;
  return DEFAULT_AMBIENT_TRACK_URL;
}

/**
 * Play a self-hosted CC0 SFX cue lazily from /assets/audio/.
 * Returns true if native HTMLAudio playback was initiated, false to trigger fallback synth.
 */
export function playSampledSfx(cue: SfxCueName): boolean {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return false;
  try {
    let base = sfxTemplateCache.get(cue);
    if (!base) {
      base = new Audio(SFX_PATHS[cue]);
      base.preload = 'auto';
      sfxTemplateCache.set(cue, base);
    }
    const instance = base.cloneNode(true) as HTMLAudioElement;
    instance.volume = cue === 'advancement' ? 0.34 : 0.24;
    const result = instance.play();
    if (result && typeof result.catch === 'function') {
      void result.catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Toggle ambient Pale Garden CC0 soundtrack respecting browser autoplay rules.
 * Audio is fetched strictly on user gesture (`preload="none"`).
 */
export async function toggleAmbientSoundscape(customUrl?: string): Promise<boolean> {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return false;
  bindVisibilityGuard();

  const targetSrc = getSafeAudioPath(customUrl);
  if (!ambientAudio || ambientSrc !== targetSrc) {
    if (ambientAudio) {
      ambientAudio.pause();
    }
    ambientAudio = new Audio(targetSrc);
    ambientAudio.loop = true;
    ambientAudio.preload = 'none';
    ambientAudio.volume = 0.26;
    ambientSrc = targetSrc;
  }

  if (ambientWantedPlaying && !ambientAudio.paused) {
    ambientWantedPlaying = false;
    ambientAudio.pause();
    return false;
  }

  ambientWantedPlaying = true;
  try {
    await ambientAudio.play();
    return true;
  } catch {
    ambientWantedPlaying = false;
    return false;
  }
}

export function stopAmbientSoundscape(): void {
  ambientWantedPlaying = false;
  if (ambientAudio) {
    ambientAudio.pause();
  }
}
