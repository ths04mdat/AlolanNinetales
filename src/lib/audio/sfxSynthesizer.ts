import type { ChalkTapKind } from '../chalkAudio';

export interface SfxRouteTargets {
  dry: AudioNode;
  reverb: AudioNode | null;
  noiseBuffer: AudioBuffer | null;
}

const THROTTLE_MS: Partial<Record<ChalkTapKind, number>> = {
  hover: 75,
  slot: 35,
  pageFlip: 45,
};
const DEFAULT_THROTTLE_MS = 22;

const lastPlayedMap = new Map<ChalkTapKind, number>();

export function resetSfxThrottleForTest(): void {
  lastPlayedMap.clear();
}

function jitter(base: number, spread = 0.05): number {
  return base * (1 + (Math.random() * 2 - 1) * spread);
}

function connectOutput(
  ctx: AudioContext,
  node: AudioNode,
  targets: SfxRouteTargets,
  reverbMix = 0,
): void {
  node.connect(targets.dry);
  if (reverbMix > 0 && targets.reverb && typeof ctx.createGain === 'function') {
    const send = ctx.createGain();
    send.gain.setValueAtTime(reverbMix, ctx.currentTime);
    node.connect(send);
    send.connect(targets.reverb);
  }
}

function playOscEnvelope(
  ctx: AudioContext,
  targets: SfxRouteTargets,
  opts: {
    start: number;
    freqStart: number;
    freqEnd?: number;
    duration: number;
    peak: number;
    attack?: number;
    type?: OscillatorType;
    reverbMix?: number;
    filterHz?: number;
  },
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const attack = opts.attack ?? 0.006;
  const endFreq = Math.max(40, opts.freqEnd ?? opts.freqStart);

  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(Math.max(40, opts.freqStart), opts.start);
  if (endFreq !== opts.freqStart) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, opts.start + opts.duration);
  }

  gain.gain.setValueAtTime(0.0001, opts.start);
  gain.gain.linearRampToValueAtTime(opts.peak, opts.start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, opts.start + opts.duration);

  if (opts.filterHz && typeof ctx.createBiquadFilter === 'function') {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(opts.filterHz, opts.start);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }

  connectOutput(ctx, gain, targets, opts.reverbMix ?? 0);
  osc.start(opts.start);
  osc.stop(opts.start + opts.duration + 0.02);
}

function playNoiseBurst(
  ctx: AudioContext,
  targets: SfxRouteTargets,
  opts: {
    start: number;
    duration: number;
    peak: number;
    freqStart: number;
    freqEnd?: number;
    q?: number;
    filterType?: BiquadFilterType;
    reverbMix?: number;
  },
): void {
  if (!targets.noiseBuffer || typeof ctx.createBufferSource !== 'function') return;

  const src = ctx.createBufferSource();
  src.buffer = targets.noiseBuffer;
  const offset = Math.random() * Math.max(0.1, targets.noiseBuffer.duration - opts.duration - 0.1);

  const filter = ctx.createBiquadFilter();
  filter.type = opts.filterType ?? 'bandpass';
  filter.frequency.setValueAtTime(opts.freqStart, opts.start);
  if (opts.freqEnd && opts.freqEnd !== opts.freqStart) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, opts.freqEnd), opts.start + opts.duration);
  }
  filter.Q.setValueAtTime(opts.q ?? 1.8, opts.start);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, opts.start);
  gain.gain.linearRampToValueAtTime(opts.peak, opts.start + Math.min(0.012, opts.duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, opts.start + opts.duration);

  src.connect(filter);
  filter.connect(gain);
  connectOutput(ctx, gain, targets, opts.reverbMix ?? 0);
  src.start(opts.start, offset, opts.duration + 0.02);
}

function playHarpNote(
  ctx: AudioContext,
  targets: SfxRouteTargets,
  start: number,
  freq: number,
  duration: number,
  peak: number,
  reverbMix = 0.34,
): void {
  playOscEnvelope(ctx, targets, {
    start,
    freqStart: freq,
    duration,
    peak,
    attack: 0.009,
    type: 'triangle',
    filterHz: freq * 3.4,
    reverbMix,
  });
  playOscEnvelope(ctx, targets, {
    start,
    freqStart: freq * 2,
    duration: duration * 0.52,
    peak: peak * 0.32,
    attack: 0.005,
    type: 'sine',
    reverbMix: reverbMix * 0.8,
  });
}

/**
 * Synthesizes 16 tactile Pale Garden × Stained Glass micro-SFX cues via Web Audio API.
 * Features natural pitch jitter (±4–6%) and anti-spam throttling.
 */
export function triggerProceduralSfx(
  ctx: AudioContext,
  kind: ChalkTapKind,
  targets: SfxRouteTargets,
): void {
  const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const minGap = THROTTLE_MS[kind] ?? DEFAULT_THROTTLE_MS;
  const prevMs = lastPlayedMap.get(kind) ?? -Infinity;
  if (nowMs - prevMs < minGap) return;
  lastPlayedMap.set(kind, nowMs);

  const t = ctx.currentTime;

  switch (kind) {
    case 'slot': {
      // Pale Oak hotbar tick: soft wood knock + micro click
      playNoiseBurst(ctx, targets, { start: t, duration: 0.024, peak: 0.09, freqStart: jitter(1150, 0.07), q: 2.2 });
      playOscEnvelope(ctx, targets, {
        start: t,
        freqStart: jitter(460, 0.05),
        freqEnd: jitter(285, 0.05),
        duration: 0.044,
        peak: 0.095,
        type: 'triangle',
        reverbMix: 0.1,
      });
      break;
    }

    case 'hover': {
      // Whisper-quiet chalk dust brush across hotbar slots
      playNoiseBurst(ctx, targets, {
        start: t,
        duration: 0.02,
        peak: 0.028,
        freqStart: jitter(2350, 0.08),
        q: 1.6,
      });
      break;
    }

    case 'press': {
      // Stained Glass pane tap with warm Pale Oak body
      playOscEnvelope(ctx, targets, {
        start: t,
        freqStart: jitter(255, 0.05),
        freqEnd: jitter(160, 0.05),
        duration: 0.052,
        peak: 0.1,
        type: 'triangle',
        reverbMix: 0.12,
      });
      playOscEnvelope(ctx, targets, {
        start: t,
        freqStart: jitter(1280, 0.045),
        freqEnd: jitter(1220, 0.04),
        duration: 0.068,
        peak: 0.046,
        attack: 0.004,
        type: 'sine',
        reverbMix: 0.24,
      });
      break;
    }

    case 'glass': {
      // Translucent stained-glass clink (Share, QR, utility chips)
      const root = jitter(1568, 0.04);
      playOscEnvelope(ctx, targets, {
        start: t,
        freqStart: root,
        duration: 0.12,
        peak: 0.055,
        attack: 0.003,
        type: 'sine',
        reverbMix: 0.3,
      });
      playOscEnvelope(ctx, targets, {
        start: t + 0.006,
        freqStart: root * 1.498,
        duration: 0.095,
        peak: 0.032,
        attack: 0.003,
        type: 'sine',
        reverbMix: 0.3,
      });
      break;
    }

    case 'potion': {
      // Status Effect chip activated: rising crystalline sparkle
      playNoiseBurst(ctx, targets, {
        start: t,
        duration: 0.085,
        peak: 0.045,
        freqStart: 2200,
        freqEnd: 3600,
        q: 2.6,
        reverbMix: 0.2,
      });
      playHarpNote(ctx, targets, t, jitter(587.33, 0.025), 0.16, 0.075, 0.28);
      playHarpNote(ctx, targets, t + 0.055, jitter(880, 0.025), 0.2, 0.08, 0.32);
      break;
    }

    case 'potionOff': {
      // Status Effect filter cleared: gentle descending sigh
      playHarpNote(ctx, targets, t, jitter(659.25, 0.025), 0.13, 0.06, 0.22);
      playHarpNote(ctx, targets, t + 0.05, jitter(440, 0.025), 0.16, 0.055, 0.22);
      break;
    }

    case 'copy': {
      // Crisp Name Tag / item-pickup chime (zero cartoon bubble sound)
      playOscEnvelope(ctx, targets, {
        start: t,
        freqStart: jitter(659.25, 0.03),
        freqEnd: jitter(783.99, 0.03),
        duration: 0.055,
        peak: 0.08,
        type: 'triangle',
        reverbMix: 0.18,
      });
      playHarpNote(ctx, targets, t + 0.045, jitter(987.77, 0.025), 0.14, 0.085, 0.28);
      break;
    }

    case 'portal': {
      // Serene Pale Garden dimension portal sweep (replaces harsh legacy monster growl!)
      const notes = [293.66, 440, 659.25, 739.99];
      notes.forEach((freq, i) => {
        playOscEnvelope(ctx, targets, {
          start: t + i * 0.024,
          freqStart: freq,
          freqEnd: freq * 1.018,
          duration: 0.38,
          peak: 0.042,
          attack: 0.045,
          type: i % 2 === 0 ? 'triangle' : 'sine',
          filterHz: 1800,
          reverbMix: 0.45,
        });
      });
      playNoiseBurst(ctx, targets, {
        start: t,
        duration: 0.32,
        peak: 0.04,
        freqStart: 420,
        freqEnd: 1650,
        q: 1.5,
        reverbMix: 0.4,
      });
      break;
    }

    case 'totem': {
      // Soft pastel Totem of Undying golden resonance
      const chord = [349.23, 523.25, 880, 1318.51];
      chord.forEach((freq, i) => {
        playHarpNote(ctx, targets, t + i * 0.034, freq, 0.44 - i * 0.04, 0.068 - i * 0.008, 0.42);
      });
      break;
    }

    case 'advancement': {
      // Warm 4-note Advancement harp chime
      const notes = [523.25, 659.25, 783.99, 987.77];
      notes.forEach((freq, i) => {
        playHarpNote(ctx, targets, t + i * 0.075, freq, i === 3 ? 0.42 : 0.22, 0.082, 0.38);
      });
      break;
    }

    case 'grandAdvancement': {
      // Secret "How Did We Get Here?" F-Lydian 6-note fanfare + warm pad shimmer
      const notes = [349.23, 440, 523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        playHarpNote(ctx, targets, t + i * 0.09, freq, 0.62, 0.085, 0.48);
      });
      [349.23, 523.25, 659.25, 783.99].forEach((freq) => {
        playOscEnvelope(ctx, targets, {
          start: t + 0.46,
          freqStart: freq,
          duration: 1.1,
          peak: 0.032,
          attack: 0.14,
          type: 'sine',
          reverbMix: 0.52,
        });
      });
      break;
    }

    case 'modalOpen': {
      // Opening oak chest / parchment sheet
      playOscEnvelope(ctx, targets, {
        start: t,
        freqStart: jitter(210, 0.05),
        freqEnd: jitter(290, 0.05),
        duration: 0.07,
        peak: 0.07,
        type: 'triangle',
        reverbMix: 0.14,
      });
      playNoiseBurst(ctx, targets, {
        start: t + 0.01,
        duration: 0.075,
        peak: 0.048,
        freqStart: 750,
        freqEnd: 1550,
        q: 1.4,
        reverbMix: 0.16,
      });
      break;
    }

    case 'modalClose': {
      // Closing parchment sheet gently
      playNoiseBurst(ctx, targets, {
        start: t,
        duration: 0.065,
        peak: 0.042,
        freqStart: 1350,
        freqEnd: 620,
        q: 1.5,
      });
      playOscEnvelope(ctx, targets, {
        start: t + 0.012,
        freqStart: jitter(240, 0.05),
        freqEnd: jitter(145, 0.05),
        duration: 0.055,
        peak: 0.065,
        type: 'triangle',
      });
      break;
    }

    case 'pageFlip': {
      // Turning a chalk-paper slide / Vault page / Share tab
      playNoiseBurst(ctx, targets, {
        start: t,
        duration: 0.08,
        peak: 0.06,
        freqStart: jitter(1750, 0.08),
        freqEnd: jitter(880, 0.08),
        q: 1.3,
        reverbMix: 0.14,
      });
      break;
    }

    case 'craft': {
      // Saving vCard / ICS / file: warm bell settle + oak tap
      playOscEnvelope(ctx, targets, {
        start: t,
        freqStart: jitter(310, 0.04),
        freqEnd: jitter(200, 0.04),
        duration: 0.05,
        peak: 0.075,
        type: 'triangle',
      });
      playHarpNote(ctx, targets, t + 0.02, jitter(739.99, 0.03), 0.22, 0.078, 0.3);
      break;
    }

    case 'toggleOn': {
      playHarpNote(ctx, targets, t, 440, 0.11, 0.075, 0.2);
      playHarpNote(ctx, targets, t + 0.048, 659.25, 0.16, 0.08, 0.24);
      break;
    }

    case 'toggleOff': {
      playHarpNote(ctx, targets, t, 587.33, 0.1, 0.065, 0.18);
      playHarpNote(ctx, targets, t + 0.048, 392, 0.14, 0.065, 0.18);
      break;
    }
  }
}
