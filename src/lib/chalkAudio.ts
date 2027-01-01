export type ChalkTapKind =
  | 'slot'
  | 'hover'
  | 'press'
  | 'glass'
  | 'potion'
  | 'potionOff'
  | 'copy'
  | 'portal'
  | 'totem'
  | 'advancement'
  | 'grandAdvancement'
  | 'modalOpen'
  | 'modalClose'
  | 'pageFlip'
  | 'craft'
  | 'toggleOn'
  | 'toggleOff';

type AudioEngineModule = typeof import('./audio/audioEngine');

let loadedMod: AudioEngineModule | null = null;
let loadingMod: Promise<AudioEngineModule | null> | null = null;

export function loadAudioEngine(): Promise<AudioEngineModule | null> {
  if (loadedMod) return Promise.resolve(loadedMod);
  if (loadingMod || typeof window === 'undefined') return loadingMod ?? Promise.resolve(null);
  loadingMod = import('./audio/audioEngine')
    .then((mod) => {
      loadedMod = mod;
      return mod;
    })
    .catch(() => {
      loadingMod = null;
      return null;
    });
  return loadingMod;
}

export function preloadChalkAudio(): void {
  void loadAudioEngine();
}

/**
 * Ultra-lean lazy dispatcher for Pale Garden × Stained Glass micro-SFX.
 * Ships 0 bytes of Web Audio DSP in the initial public JS bundle.
 */
export function playChalkTap(kind: ChalkTapKind, enabled: boolean): void {
  if (!enabled || typeof window === 'undefined') return;
  if (loadedMod) {
    loadedMod.playProceduralSfx(kind);
    return;
  }
  void loadAudioEngine().then((mod) => {
    mod?.playProceduralSfx(kind);
  });
}
