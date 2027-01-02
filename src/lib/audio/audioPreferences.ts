import { isAmbientPresetId, type AmbientPresetId } from '../../../shared/audioPresets';

export const AUDIO_PREFS_STORAGE_KEY = 'hwgh_audio_prefs';

export interface StoredAudioPrefs {
  sfxEnabled?: boolean;
  musicMuted?: boolean;
  preset?: AmbientPresetId;
  musicVolume?: number;
  natureVolume?: number;
  sfxVolume?: number;
  hasSeenMusicHint?: boolean;
}

function clampUnit(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  return Math.min(1, Math.max(0, Math.round(value * 100) / 100));
}

export function readStoredAudioPrefs(): StoredAudioPrefs {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(AUDIO_PREFS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const obj = parsed as Record<string, unknown>;
    return {
      sfxEnabled: typeof obj.sfxEnabled === 'boolean' ? obj.sfxEnabled : undefined,
      musicMuted: typeof obj.musicMuted === 'boolean' ? obj.musicMuted : undefined,
      preset: isAmbientPresetId(obj.preset) ? obj.preset : undefined,
      musicVolume: clampUnit(obj.musicVolume),
      natureVolume: clampUnit(obj.natureVolume),
      sfxVolume: clampUnit(obj.sfxVolume),
      hasSeenMusicHint: typeof obj.hasSeenMusicHint === 'boolean' ? obj.hasSeenMusicHint : undefined,
    };
  } catch {
    return {};
  }
}

export function saveStoredAudioPrefs(patch: StoredAudioPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    const merged: StoredAudioPrefs = { ...readStoredAudioPrefs(), ...patch };
    window.localStorage.setItem(AUDIO_PREFS_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
}
