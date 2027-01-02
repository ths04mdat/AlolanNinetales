import {
  DEFAULT_AMBIENT_PRESET,
  DEFAULT_AUDIO_MIX,
  sanitizeSameOriginAudioPath,
  type AmbientPresetId,
} from '../../../shared/audioPresets';
import type { ThemeConfig } from '../../../shared/schema';
import type { ChalkTapKind } from '../chalkAudio';
import { GenerativePianoLayer } from './ambientGenerator';
import { readStoredAudioPrefs, saveStoredAudioPrefs } from './audioPreferences';
import { PaleGardenNatureLayer } from './natureSynth';
import { createPinkNoiseBuffer, createWarmReverbImpulse } from './reverbImpulse';
import { resetSfxThrottleForTest, triggerProceduralSfx } from './sfxSynthesizer';

export { readStoredAudioPrefs, saveStoredAudioPrefs };

export interface SoundscapeVolumes {
  music: number;
  nature: number;
  sfx: number;
}

export interface SoundscapeStartOptions {
  preset?: AmbientPresetId;
  customTrackUrl?: string;
  volumes?: Partial<SoundscapeVolumes>;
}

export interface DuckReasons {
  modalOpen: boolean;
  workSurface: boolean;
}

export type AutoStartOutcome = 'playing' | 'blocked' | 'unavailable';

export interface AudioEngineSnapshot {
  playing: boolean;
  preset: AmbientPresetId;
  volumes: SoundscapeVolumes;
  duckLevel: number;
}

type AudioContextCtor = typeof AudioContext;

interface MasterGraph {
  ctx: AudioContext;
  sfxGain: GainNode;
  musicGain: GainNode;
  ambienceGain: GainNode;
  duckGain: GainNode;
  reverbNode: ConvolverNode | null;
  noiseBuffer: AudioBuffer | null;
  pianoLayer: GenerativePianoLayer;
  natureLayer: PaleGardenNatureLayer;
}

let graph: MasterGraph | null = null;
let fileAudio: HTMLAudioElement | null = null;
let fileAudioSrc = '';
let fileSourceWired = false;
let wantedPlaying = false;
let activePreset: AmbientPresetId = DEFAULT_AMBIENT_PRESET;
let activeTrackUrl = sanitizeSameOriginAudioPath();
let volumes: SoundscapeVolumes = { ...DEFAULT_AUDIO_MIX };
let duckReasons: DuckReasons = { modalOpen: false, workSurface: false };
let visibilityBound = false;
let stopTimerId: number | null = null;

function clampUnit(value: number): number {
  return Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
}

function rampGain(param: AudioParam, target: number, ctx: AudioContext, durationSec: number): void {
  const safeTarget = Math.max(0.0001, target);
  const now = ctx.currentTime;
  if (typeof param.cancelScheduledValues === 'function') {
    param.cancelScheduledValues(now);
  }
  if (typeof param.setValueAtTime === 'function') {
    param.setValueAtTime(Math.max(0.0001, param.value || 0.0001), now);
  }
  if (typeof param.linearRampToValueAtTime === 'function') {
    param.linearRampToValueAtTime(safeTarget, now + Math.max(0.015, durationSec));
  } else {
    param.value = safeTarget;
  }
}

function computeDuckTarget(): number {
  if (duckReasons.modalOpen) return 0;
  if (duckReasons.workSurface) return 0.35;
  return 1;
}

function ensureGraph(): MasterGraph | null {
  if (typeof window === 'undefined') return null;
  if (graph && graph.ctx.state !== 'closed') return graph;

  const win = window as Window & {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  const Ctor = win.AudioContext ?? win.webkitAudioContext;
  if (typeof Ctor !== 'function') return null;

  try {
    const ctx = new Ctor();
    const sfxGain = ctx.createGain();
    const musicGain = ctx.createGain();
    const ambienceGain = ctx.createGain();
    const warmTone =
      typeof ctx.createBiquadFilter === 'function' ? ctx.createBiquadFilter() : null;
    const duckGain = ctx.createGain();
    const compressor =
      typeof ctx.createDynamicsCompressor === 'function' ? ctx.createDynamicsCompressor() : null;

    sfxGain.gain.setValueAtTime(Math.max(0.0001, volumes.sfx), ctx.currentTime);
    musicGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    ambienceGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    duckGain.gain.setValueAtTime(Math.max(0.0001, computeDuckTarget()), ctx.currentTime);

    let reverbNode: ConvolverNode | null = null;
    if (typeof ctx.createConvolver === 'function') {
      const impulse = createWarmReverbImpulse(ctx);
      if (impulse) {
        reverbNode = ctx.createConvolver();
        reverbNode.buffer = impulse;
      }
    }

    const noiseBuffer = createPinkNoiseBuffer(ctx);

    const mixInput: AudioNode = warmTone ?? compressor ?? ctx.destination;
    if (warmTone) {
      warmTone.type = 'lowpass';
      warmTone.frequency.setValueAtTime(9200, ctx.currentTime);
      if (compressor) {
        warmTone.connect(compressor);
      } else {
        warmTone.connect(ctx.destination);
      }
    }

    // SFX bypasses duckGain so UI/modal close cues stay crisp while music ducks.
    sfxGain.connect(mixInput);
    musicGain.connect(duckGain);
    ambienceGain.connect(duckGain);
    duckGain.connect(mixInput);
    if (reverbNode) {
      reverbNode.connect(mixInput);
    }

    if (compressor) {
      compressor.threshold.setValueAtTime(-16, ctx.currentTime);
      compressor.knee.setValueAtTime(18, ctx.currentTime);
      compressor.ratio.setValueAtTime(4, ctx.currentTime);
      compressor.connect(ctx.destination);
    }

    const pianoLayer = new GenerativePianoLayer(ctx, musicGain, reverbNode);
    const natureLayer = new PaleGardenNatureLayer(ctx, ambienceGain, reverbNode, noiseBuffer);

    graph = {
      ctx,
      sfxGain,
      musicGain,
      ambienceGain,
      duckGain,
      reverbNode,
      noiseBuffer,
      pianoLayer,
      natureLayer,
    };
    return graph;
  } catch {
    return null;
  }
}

function resumeContext(ctx: AudioContext): void {
  if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
    void ctx.resume().catch(() => {});
  }
}

function bindVisibilityGuard(): void {
  if (visibilityBound || typeof document === 'undefined') return;
  visibilityBound = true;
  document.addEventListener('visibilitychange', () => {
    if (!wantedPlaying) return;
    if (document.hidden) {
      pauseActiveLayers(0.35);
    } else if (!duckReasons.modalOpen) {
      void resumeActiveLayers(0.8);
    }
  });
}

function clearPendingStopTimer(): void {
  if (stopTimerId !== null && typeof window !== 'undefined') {
    window.clearTimeout(stopTimerId);
    stopTimerId = null;
  }
}

function ensureFileAudio(url: string, g: MasterGraph | null): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  const safePath = sanitizeSameOriginAudioPath(url);
  if (!fileAudio || fileAudioSrc !== safePath) {
    if (fileAudio) {
      fileAudio.pause();
    }
    fileAudio = new Audio(safePath);
    fileAudio.loop = true;
    fileAudio.preload = 'none';
    fileAudioSrc = safePath;
    fileSourceWired = false;
  }

  if (g && !fileSourceWired && typeof g.ctx.createMediaElementSource === 'function') {
    try {
      const mediaSource = g.ctx.createMediaElementSource(fileAudio);
      mediaSource.connect(g.musicGain);
      fileAudio.volume = 1;
      fileSourceWired = true;
    } catch {
      fileAudio.volume = volumes.music * computeDuckTarget();
    }
  } else if (!fileSourceWired) {
    fileAudio.volume = volumes.music * computeDuckTarget();
  }

  return fileAudio;
}

function pauseActiveLayers(fadeSeconds: number): void {
  clearPendingStopTimer();
  const g = graph;
  if (g) {
    rampGain(g.musicGain.gain, 0.0001, g.ctx, fadeSeconds);
    rampGain(g.ambienceGain.gain, 0.0001, g.ctx, fadeSeconds);
  }
  const waitMs = Math.max(0, Math.round(fadeSeconds * 1000));
  if (typeof window !== 'undefined' && waitMs > 0) {
    stopTimerId = window.setTimeout(() => {
      stopTimerId = null;
      g?.pianoLayer.stop();
      g?.natureLayer.stop();
      fileAudio?.pause();
    }, waitMs);
  } else {
    g?.pianoLayer.stop();
    g?.natureLayer.stop();
    fileAudio?.pause();
  }
}

async function resumeActiveLayers(fadeSeconds: number): Promise<boolean> {
  clearPendingStopTimer();
  const g = ensureGraph();
  if (g) {
    resumeContext(g.ctx);
  }

  const duck = computeDuckTarget();
  if (g) {
    rampGain(g.duckGain.gain, duck, g.ctx, 0.45);
  }

  if (activePreset === 'cc0-piano-track') {
    g?.pianoLayer.stop();
    const audio = ensureFileAudio(activeTrackUrl, g);
    if (g && volumes.nature > 0.001) {
      g.natureLayer.start(activePreset);
      rampGain(g.ambienceGain.gain, volumes.nature, g.ctx, fadeSeconds);
    }
    if (g) {
      rampGain(g.musicGain.gain, volumes.music, g.ctx, fadeSeconds);
    }
    if (!audio) return Boolean(g);
    try {
      await audio.play();
      return true;
    } catch {
      // Fallback: if HTMLAudio play fails in test/locked environment, keep nature layer if active.
      return false;
    }
  }

  fileAudio?.pause();
  if (!g) return false;

  g.pianoLayer.start(activePreset);
  g.natureLayer.start(activePreset);
  rampGain(g.musicGain.gain, volumes.music, g.ctx, fadeSeconds);
  rampGain(g.ambienceGain.gain, volumes.nature, g.ctx, fadeSeconds + 0.2);
  return true;
}

/**
 * Play one of the 16 procedural Pale Garden × Stained Glass SFX cues.
 */
export function playProceduralSfx(kind: ChalkTapKind): void {
  const g = ensureGraph();
  if (!g || volumes.sfx <= 0.001) return;
  try {
    resumeContext(g.ctx);
    triggerProceduralSfx(g.ctx, kind, {
      dry: g.sfxGain,
      reverb: g.reverbNode,
      noiseBuffer: g.noiseBuffer,
    });
  } catch {
    // Never break UI interactions on locked audio hardware.
  }
}

const LEGACY_DEFAULT_MUSIC_VOLUME = 0.45;

function resolveDefaultMusicVolume(theme?: ThemeConfig): number {
  const configured = theme?.ambientMusicVolume;
  if (configured === undefined || configured === LEGACY_DEFAULT_MUSIC_VOLUME) {
    return DEFAULT_AUDIO_MIX.music;
  }
  return configured;
}

export async function tryAutoStartSoundscape(
  options: SoundscapeStartOptions = {},
): Promise<AutoStartOutcome> {
  bindVisibilityGuard();
  if (options.preset) activePreset = options.preset;
  if (options.customTrackUrl !== undefined) {
    activeTrackUrl = sanitizeSameOriginAudioPath(options.customTrackUrl);
  }
  if (options.volumes) {
    setVolumes(options.volumes);
  }

  const g = ensureGraph();
  if (!g) {
    return 'unavailable';
  }

  if (g.ctx.state === 'suspended' && typeof g.ctx.resume === 'function') {
    await Promise.race([
      g.ctx.resume().catch(() => {}),
      new Promise<void>((resolve) => {
        if (typeof window !== 'undefined') window.setTimeout(resolve, 120);
        else resolve();
      }),
    ]);
  }

  if (g.ctx.state !== 'running') {
    wantedPlaying = false;
    return 'blocked';
  }

  wantedPlaying = true;
  if (duckReasons.modalOpen) {
    return 'playing';
  }

  const ok = await resumeActiveLayers(1.1);
  if (!ok) {
    wantedPlaying = false;
    return 'blocked';
  }
  return 'playing';
}

export async function startSoundscape(options: SoundscapeStartOptions = {}): Promise<boolean> {
  bindVisibilityGuard();
  if (options.preset) activePreset = options.preset;
  if (options.customTrackUrl !== undefined) {
    activeTrackUrl = sanitizeSameOriginAudioPath(options.customTrackUrl);
  }
  if (options.volumes) {
    setVolumes(options.volumes);
  }

  wantedPlaying = true;
  if (duckReasons.modalOpen) {
    return true;
  }

  const ok = await resumeActiveLayers(1.1);
  if (!ok) {
    wantedPlaying = false;
  }
  return ok;
}

export function stopSoundscape(fadeSeconds = 0.45): void {
  wantedPlaying = false;
  pauseActiveLayers(fadeSeconds);
}

export async function toggleSoundscape(options: SoundscapeStartOptions = {}): Promise<boolean> {
  if (wantedPlaying) {
    stopSoundscape(0.45);
    return false;
  }
  return startSoundscape(options);
}

export async function switchPreset(
  preset: AmbientPresetId,
  customTrackUrl?: string,
): Promise<boolean> {
  activePreset = preset;
  if (customTrackUrl !== undefined) {
    activeTrackUrl = sanitizeSameOriginAudioPath(customTrackUrl);
  }
  if (!wantedPlaying || duckReasons.modalOpen) {
    return wantedPlaying;
  }
  return resumeActiveLayers(0.65);
}

export function setVolumes(next: Partial<SoundscapeVolumes>): void {
  if (next.music !== undefined) volumes.music = clampUnit(next.music);
  if (next.nature !== undefined) volumes.nature = clampUnit(next.nature);
  if (next.sfx !== undefined) volumes.sfx = clampUnit(next.sfx);

  const g = graph;
  if (g) {
    rampGain(g.sfxGain.gain, volumes.sfx, g.ctx, 0.05);
    if (wantedPlaying && !duckReasons.modalOpen) {
      rampGain(g.musicGain.gain, volumes.music, g.ctx, 0.08);
      rampGain(g.ambienceGain.gain, volumes.nature, g.ctx, 0.08);
    }
  }
  if (fileAudio && !fileSourceWired) {
    fileAudio.volume = volumes.music * computeDuckTarget();
  }
}

export function setDuckState(next: Partial<DuckReasons>): void {
  const prevModal = duckReasons.modalOpen;
  duckReasons = { ...duckReasons, ...next };
  const target = computeDuckTarget();
  const g = graph;

  if (g) {
    rampGain(g.duckGain.gain, target, g.ctx, 0.45);
  }
  if (fileAudio && !fileSourceWired) {
    fileAudio.volume = volumes.music * target;
  }

  if (!wantedPlaying) return;

  if (duckReasons.modalOpen && !prevModal) {
    pauseActiveLayers(0.35);
  } else if (!duckReasons.modalOpen && prevModal) {
    void resumeActiveLayers(0.75);
  }
}

export function getEngineSnapshot(): AudioEngineSnapshot {
  return {
    playing: wantedPlaying,
    preset: activePreset,
    volumes: { ...volumes },
    duckLevel: computeDuckTarget(),
  };
}

/**
 * Hydrates engine preset + mix volumes from stored localStorage overrides or Studio theme defaults.
 */
export function syncFromThemeAndPrefs(theme?: ThemeConfig, isPreview = false): AudioEngineSnapshot {
  const stored = isPreview ? {} : readStoredAudioPrefs();
  activePreset = stored.preset ?? theme?.ambientPreset ?? DEFAULT_AMBIENT_PRESET;
  activeTrackUrl = sanitizeSameOriginAudioPath(theme?.ambientAudioUrl);
  setVolumes({
    music: stored.musicVolume ?? resolveDefaultMusicVolume(theme),
    nature: stored.natureVolume ?? theme?.ambientNatureVolume ?? DEFAULT_AUDIO_MIX.nature,
    sfx: stored.sfxVolume ?? theme?.sfxVolume ?? DEFAULT_AUDIO_MIX.sfx,
  });
  return getEngineSnapshot();
}

export function resolvePresetLabel(
  preset: AmbientPresetId,
  jukeboxDict?: Record<string, string>,
  customTrackTitle?: string,
): string {
  if (preset === 'cc0-piano-track') {
    return customTrackTitle?.trim() || jukeboxDict?.presetCc0 || 'Pale Garden Dusk (CC0 Piano)';
  }
  if (preset === 'soul-lantern-night') return jukeboxDict?.presetSoul || 'Soul Lantern Night';
  if (preset === 'pale-rain-study') return jukeboxDict?.presetRain || 'Pale Rain Study';
  return jukeboxDict?.presetDusk || 'Pale Garden Dusk';
}

export async function runToggleMusic(params: {
  currentlyPlaying: boolean;
  soundEnabled: boolean;
  workSurface: boolean;
  modalOpen: boolean;
  theme?: ThemeConfig;
  jukeboxDict?: Record<string, string>;
}): Promise<{ playing: boolean; enableSfx: boolean; trackLabel?: string }> {
  saveStoredAudioPrefs({ hasSeenMusicHint: true, musicMuted: params.currentlyPlaying });
  if (params.currentlyPlaying) {
    stopSoundscape(0.45);
    if (params.soundEnabled) playProceduralSfx('toggleOff');
    return { playing: false, enableSfx: false };
  }
  const snap = syncFromThemeAndPrefs(params.theme, false);
  setDuckState({ modalOpen: params.modalOpen, workSurface: params.workSurface });
  const started = await startSoundscape({
    preset: snap.preset,
    customTrackUrl: params.theme?.ambientAudioUrl,
  });
  if (started) {
    saveStoredAudioPrefs({ musicMuted: false, ...(!params.soundEnabled ? { sfxEnabled: true } : {}) });
    playProceduralSfx('totem');
  }
  return {
    playing: started,
    enableSfx: started && !params.soundEnabled,
    trackLabel: resolvePresetLabel(snap.preset, params.jukeboxDict, params.theme?.ambientAudioTitle),
  };
}

export function disposeSoundscapeForTest(): void {
  clearPendingStopTimer();
  wantedPlaying = false;
  activePreset = DEFAULT_AMBIENT_PRESET;
  activeTrackUrl = sanitizeSameOriginAudioPath();
  volumes = { ...DEFAULT_AUDIO_MIX };
  duckReasons = { modalOpen: false, workSurface: false };
  resetSfxThrottleForTest();
  if (graph) {
    graph.pianoLayer.stop();
    graph.natureLayer.stop();
    try {
      void graph.ctx.close?.();
    } catch {
      // ignore
    }
    graph = null;
  }
  if (fileAudio) {
    fileAudio.pause();
    fileAudio = null;
  }
  fileAudioSrc = '';
  fileSourceWired = false;
}
