import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_AMBIENT_TRACK_URL,
  DEFAULT_AUDIO_MIX,
  sanitizeSameOriginAudioPath,
} from '../../../../shared/audioPresets';
import {
  disposeSoundscapeForTest,
  getEngineSnapshot,
  playProceduralSfx,
  runToggleMusic,
  setDuckState,
  setVolumes,
  startSoundscape,
  stopSoundscape,
  switchPreset,
  syncFromThemeAndPrefs,
  tryAutoStartSoundscape,
} from '../audioEngine';
import {
  AUDIO_PREFS_STORAGE_KEY,
  readStoredAudioPrefs,
  saveStoredAudioPrefs,
} from '../audioPreferences';

interface MockGain {
  gain: {
    value: number;
    setValueAtTime: ReturnType<typeof vi.fn>;
    linearRampToValueAtTime: ReturnType<typeof vi.fn>;
    exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
    cancelScheduledValues: ReturnType<typeof vi.fn>;
  };
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
}

function createMockAudioContext() {
  const gains: MockGain[] = [];
  const oscillators: Array<{ start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }> = [];
  const bufferSources: Array<{ start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; loop: boolean }> = [];

  const makeParam = (initial = 0) => ({
    value: initial,
    setValueAtTime: vi.fn((v: number) => {
      param.value = v;
    }),
    linearRampToValueAtTime: vi.fn((v: number) => {
      param.value = v;
    }),
    exponentialRampToValueAtTime: vi.fn((v: number) => {
      param.value = v;
    }),
    cancelScheduledValues: vi.fn(),
  });
  let param = makeParam(1);

  class MockAudioContext {
    state: AudioContextState = 'running';
    currentTime = 1;
    sampleRate = 22050;
    destination = {};
    resume = vi.fn().mockResolvedValue(undefined);
    close = vi.fn().mockResolvedValue(undefined);

    createGain() {
      const p = {
        value: 1,
        setValueAtTime: vi.fn((v: number) => {
          p.value = v;
        }),
        linearRampToValueAtTime: vi.fn((v: number) => {
          p.value = v;
        }),
        exponentialRampToValueAtTime: vi.fn((v: number) => {
          p.value = v;
        }),
        cancelScheduledValues: vi.fn(),
      };
      const node: MockGain = { gain: p, connect: vi.fn(), disconnect: vi.fn() };
      gains.push(node);
      return node;
    }

    createOscillator() {
      const freq = {
        value: 440,
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      };
      const detune = { value: 0, setValueAtTime: vi.fn() };
      const osc = {
        type: 'sine' as OscillatorType,
        frequency: freq,
        detune,
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      oscillators.push(osc);
      return osc;
    }

    createBiquadFilter() {
      return {
        type: 'lowpass' as BiquadFilterType,
        frequency: { value: 1000, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        Q: { value: 1, setValueAtTime: vi.fn() },
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
    }

    createConvolver() {
      return {
        buffer: null as AudioBuffer | null,
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
    }

    createDynamicsCompressor() {
      return {
        threshold: { setValueAtTime: vi.fn() },
        knee: { setValueAtTime: vi.fn() },
        ratio: { setValueAtTime: vi.fn() },
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
    }

    createBuffer(channels: number, length: number, sampleRate: number) {
      const channelArrays = Array.from({ length: channels }, () => new Float32Array(length));
      return {
        numberOfChannels: channels,
        length,
        sampleRate,
        duration: length / sampleRate,
        getChannelData: (idx: number) => channelArrays[idx],
      };
    }

    createBufferSource() {
      const src = {
        buffer: null as AudioBuffer | null,
        loop: false,
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      bufferSources.push(src);
      return src;
    }

    createMediaElementSource() {
      return { connect: vi.fn(), disconnect: vi.fn() };
    }
  }

  return { MockAudioContext, gains, oscillators, bufferSources };
}

describe('Web Audio Soundscape Engine & Preferences', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    disposeSoundscapeForTest();
  });

  afterEach(() => {
    disposeSoundscapeForTest();
    vi.unstubAllGlobals();
  });

  it('sanitizes same-origin audio paths strictly and blocks traversal, vault, or external URLs', () => {
    expect(sanitizeSameOriginAudioPath('/assets/audio/ambient-pale-garden.mp3')).toBe(
      '/assets/audio/ambient-pale-garden.mp3',
    );
    expect(sanitizeSameOriginAudioPath('/media/uploads/audio-123.mp3')).toBe(
      '/media/uploads/audio-123.mp3',
    );
    expect(sanitizeSameOriginAudioPath('/media/vault/secret.webp')).toBe(DEFAULT_AMBIENT_TRACK_URL);
    expect(sanitizeSameOriginAudioPath('/assets/audio/../secret.mp3')).toBe(
      DEFAULT_AMBIENT_TRACK_URL,
    );
    expect(sanitizeSameOriginAudioPath('https://evil.example/track.mp3')).toBe(
      DEFAULT_AMBIENT_TRACK_URL,
    );
    expect(sanitizeSameOriginAudioPath('javascript:alert(1)')).toBe(DEFAULT_AMBIENT_TRACK_URL);
  });

  it('persists and clamps audio preferences safely in localStorage', () => {
    saveStoredAudioPrefs({
      sfxEnabled: true,
      preset: 'soul-lantern-night',
      musicVolume: 1.5,
      natureVolume: -0.2,
      sfxVolume: 0.72,
      hasSeenMusicHint: true,
    });

    const prefs = readStoredAudioPrefs();
    expect(prefs).toEqual({
      sfxEnabled: true,
      preset: 'soul-lantern-night',
      musicVolume: 1,
      natureVolume: 0,
      sfxVolume: 0.72,
      hasSeenMusicHint: true,
    });

    window.localStorage.setItem(AUDIO_PREFS_STORAGE_KEY, '{broken json');
    expect(readStoredAudioPrefs()).toEqual({});
  });

  it('is a safe no-op when AudioContext is unavailable', async () => {
    vi.stubGlobal('AudioContext', undefined);
    vi.stubGlobal('webkitAudioContext', undefined);
    expect(() => playProceduralSfx('press')).not.toThrow();
    await expect(startSoundscape({ preset: 'pale-garden-dusk' })).resolves.toBe(false);
  });

  it('synthesizes procedural SFX with anti-spam throttling and skips when sfx volume is zero', () => {
    const { MockAudioContext, oscillators } = createMockAudioContext();
    vi.stubGlobal('AudioContext', MockAudioContext);

    playProceduralSfx('slot');
    const afterFirst = oscillators.length;
    expect(afterFirst).toBeGreaterThan(0);

    // Immediate duplicate call within 35ms throttle window is ignored.
    playProceduralSfx('slot');
    expect(oscillators.length).toBe(afterFirst);

    // Different cues fire cleanly (portal, totem, grandAdvancement).
    playProceduralSfx('portal');
    playProceduralSfx('grandAdvancement');
    expect(oscillators.length).toBeGreaterThan(afterFirst + 5);

    // Muting SFX channel silences procedural synth.
    const countBeforeMute = oscillators.length;
    setVolumes({ sfx: 0 });
    playProceduralSfx('copy');
    expect(oscillators.length).toBe(countBeforeMute);
  });

  it('starts generative presets, switches presets, applies auto-ducking for modal and /work, and stops cleanly', async () => {
    const { MockAudioContext, bufferSources } = createMockAudioContext();
    vi.stubGlobal('AudioContext', MockAudioContext);

    const playMock = vi.fn().mockResolvedValue(undefined);
    const pauseMock = vi.fn();
    class MockAudio {
      loop = false;
      preload = '';
      volume = 1;
      src: string;
      play = playMock;
      pause = pauseMock;
      constructor(src: string) {
        this.src = src;
      }
    }
    vi.stubGlobal('Audio', MockAudio);

    const started = await startSoundscape({
      preset: 'pale-garden-dusk',
      volumes: { music: 0.6, nature: 0.4, sfx: 0.5 },
    });
    expect(started).toBe(true);
    expect(getEngineSnapshot()).toMatchObject({
      playing: true,
      preset: 'pale-garden-dusk',
      duckLevel: 1,
    });
    expect(bufferSources.some((s) => s.loop)).toBe(true);

    // Duck to 0.35 on /work surface, then 0 when media embed modal opens.
    setDuckState({ workSurface: true, modalOpen: false });
    expect(getEngineSnapshot().duckLevel).toBe(0.35);

    setDuckState({ modalOpen: true });
    expect(getEngineSnapshot().duckLevel).toBe(0);

    setDuckState({ modalOpen: false, workSurface: false });
    expect(getEngineSnapshot().duckLevel).toBe(1);

    // Switching to CC0/custom audio track starts HTMLAudio playback.
    await switchPreset('cc0-piano-track', '/media/uploads/audio-custom.mp3');
    expect(getEngineSnapshot().preset).toBe('cc0-piano-track');
    expect(playMock).toHaveBeenCalled();

    stopSoundscape(0);
    expect(getEngineSnapshot().playing).toBe(false);
    expect(pauseMock).toHaveBeenCalled();
  });

  it('defaults music volume to 50%, upgrades legacy 0.45 theme default, handles autoplay running vs blocked, and persists musicMuted on toggle', async () => {
    expect(DEFAULT_AUDIO_MIX.music).toBe(0.5);

    const legacySnap = syncFromThemeAndPrefs({
      chalkDustOpacity: 0.04,
      torchWarmthEnabled: true,
      showPortalSwitch: true,
      soundDefaultOn: false,
      showQrWidget: false,
      ambientPreset: 'pale-garden-dusk',
      ambientMusicVolume: 0.45,
      ambientNatureVolume: 0.35,
      sfxVolume: 0.55,
    });
    expect(legacySnap.volumes.music).toBe(0.5);

    const customSnap = syncFromThemeAndPrefs({
      chalkDustOpacity: 0.04,
      torchWarmthEnabled: true,
      showPortalSwitch: true,
      soundDefaultOn: false,
      showQrWidget: false,
      ambientPreset: 'pale-garden-dusk',
      ambientMusicVolume: 0.75,
      ambientNatureVolume: 0.35,
      sfxVolume: 0.55,
    });
    expect(customSnap.volumes.music).toBe(0.75);

    // 1) Unavailable when AudioContext is missing
    vi.stubGlobal('AudioContext', undefined);
    vi.stubGlobal('webkitAudioContext', undefined);
    await expect(tryAutoStartSoundscape()).resolves.toBe('unavailable');

    // 2) Blocked when AudioContext stays suspended without user gesture
    const { MockAudioContext } = createMockAudioContext();
    class SuspendedAudioContext extends MockAudioContext {
      override state: AudioContextState = 'suspended';
      override resume = vi.fn(() => new Promise<void>(() => {}));
    }
    vi.stubGlobal('AudioContext', SuspendedAudioContext);
    await expect(tryAutoStartSoundscape({ preset: 'pale-garden-dusk' })).resolves.toBe('blocked');
    expect(getEngineSnapshot().playing).toBe(false);

    // 3) Plays immediately when AudioContext is running
    disposeSoundscapeForTest();
    vi.stubGlobal('AudioContext', MockAudioContext);
    await expect(
      tryAutoStartSoundscape({ preset: 'pale-garden-dusk', volumes: { music: 0.5 } }),
    ).resolves.toBe('playing');
    expect(getEngineSnapshot().playing).toBe(true);
    expect(getEngineSnapshot().volumes.music).toBe(0.5);

    // 4) Toggling music off persists musicMuted: true; toggling on sets musicMuted: false
    await runToggleMusic({
      currentlyPlaying: true,
      soundEnabled: true,
      workSurface: false,
      modalOpen: false,
    });
    expect(readStoredAudioPrefs().musicMuted).toBe(true);

    await runToggleMusic({
      currentlyPlaying: false,
      soundEnabled: true,
      workSurface: false,
      modalOpen: false,
    });
    expect(readStoredAudioPrefs().musicMuted).toBe(false);
  });
});
