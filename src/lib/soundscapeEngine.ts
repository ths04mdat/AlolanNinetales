export {
  AMBIENT_PRESETS,
  DEFAULT_AMBIENT_PRESET,
  DEFAULT_AMBIENT_TRACK_TITLE,
  DEFAULT_AMBIENT_TRACK_URL,
  OFFICIAL_MINECRAFT_OST_TITLE,
  OFFICIAL_MINECRAFT_OST_URL,
  sanitizeSameOriginAudioPath,
  type AmbientPresetId,
  type AmbientPresetMeta,
} from '../../shared/audioPresets';

export type SfxCueName = 'slot' | 'press' | 'portal' | 'advancement' | 'copy';

import {
  playProceduralSfx,
  stopSoundscape,
  toggleSoundscape,
} from './audio/audioEngine';

/**
 * Legacy compatibility facade delegating directly to the unified Web Audio engine.
 */
export function playSampledSfx(cue: SfxCueName): boolean {
  playProceduralSfx(cue);
  return true;
}

export async function toggleAmbientSoundscape(customUrl?: string): Promise<boolean> {
  return toggleSoundscape({
    preset: customUrl ? 'cc0-piano-track' : undefined,
    customTrackUrl: customUrl,
  });
}

export function stopAmbientSoundscape(): void {
  stopSoundscape();
}
