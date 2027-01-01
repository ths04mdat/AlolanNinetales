import type { AmbientPresetId } from '../../../shared/audioPresets';

interface HarmonicWorld {
  chords: ReadonlyArray<readonly number[]>;
  melodyPool: readonly number[];
  noteSpacingMs: readonly [number, number];
  restAfterPhraseMs: readonly [number, number];
  phraseLength: readonly [number, number];
  baseVelocity: number;
  celestaChance: number;
}

// 100% original generative harmonic worlds inspired by tranquil minimalist game soundscapes.
const WORLDS: Record<Exclude<AmbientPresetId, 'cc0-piano-track'>, HarmonicWorld> = {
  // F Lydian: warm golden Pale Garden sunset
  'pale-garden-dusk': {
    chords: [
      [174.61, 261.63, 329.63], // Fmaj7 (F3 C4 E4)
      [130.81, 246.94, 293.66], // Cmaj9 (C3 B3 D4)
      [146.83, 261.63, 329.63], // Dm9   (D3 C4 E4)
      [196.0, 293.66, 329.63],  // G6    (G3 D4 E4)
      [220.0, 261.63, 329.63],  // Am7   (A3 C4 E4)
    ],
    melodyPool: [329.63, 349.23, 392.0, 440.0, 493.88, 523.25, 587.33, 659.25],
    noteSpacingMs: [640, 1280],
    restAfterPhraseMs: [3400, 6800],
    phraseLength: [3, 5],
    baseVelocity: 0.145,
    celestaChance: 0.12,
  },
  // A Dorian / Am9: misty cyan Soul Lantern twilight
  'soul-lantern-night': {
    chords: [
      [110.0, 220.0, 261.63, 329.63], // Am
      [174.61, 246.94, 329.63],       // Fmaj7#11
      [164.81, 246.94, 293.66],       // Em7
      [196.0, 246.94, 329.63],        // G6
    ],
    melodyPool: [293.66, 329.63, 392.0, 440.0, 493.88, 523.25, 659.25],
    noteSpacingMs: [780, 1480],
    restAfterPhraseMs: [4200, 8200],
    phraseLength: [3, 4],
    baseVelocity: 0.125,
    celestaChance: 0.34,
  },
  // Dmaj9 / Bm7: serene pale rain study chords
  'pale-rain-study': {
    chords: [
      [146.83, 220.0, 277.18, 329.63], // Dmaj9
      [123.47, 220.0, 293.66],         // Bm7
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
      [110.0, 220.0, 246.94, 329.63],  // Asus2
    ],
    melodyPool: [293.66, 329.63, 369.99, 440.0, 493.88, 554.37],
    noteSpacingMs: [920, 1650],
    restAfterPhraseMs: [5200, 9400],
    phraseLength: [2, 4],
    baseVelocity: 0.11,
    celestaChance: 0.18,
  },
};

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function randInt(min: number, max: number): number {
  return Math.floor(randRange(min, max + 0.999));
}

/**
 * Synthesizes a single warm felt-piano note (muted harmonics + gentle low-pass hammer envelope).
 */
function playFeltPianoNote(
  ctx: AudioContext,
  dryDest: AudioNode,
  reverbDest: AudioNode | null,
  freq: number,
  startTime: number,
  velocity: number,
  durationSec: number,
  celesta = false,
): void {
  const voiceGain = ctx.createGain();
  voiceGain.gain.setValueAtTime(0.0001, startTime);
  voiceGain.gain.linearRampToValueAtTime(velocity, startTime + (celesta ? 0.012 : 0.022));
  voiceGain.gain.exponentialRampToValueAtTime(velocity * 0.42, startTime + durationSec * 0.35);
  voiceGain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(celesta ? Math.min(4200, freq * 5) : Math.min(2200, freq * 3.8 + velocity * 1600), startTime);
  filter.frequency.exponentialRampToValueAtTime(Math.max(260, freq * 1.4), startTime + durationSec);

  const osc1 = ctx.createOscillator();
  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(freq, startTime);

  const osc2 = ctx.createOscillator();
  osc2.type = celesta ? 'sine' : 'triangle';
  osc2.frequency.setValueAtTime(freq * 2, startTime);
  osc2.detune.setValueAtTime((Math.random() * 2 - 1) * 3, startTime);

  const harmGain = ctx.createGain();
  harmGain.gain.setValueAtTime(celesta ? 0.28 : 0.16, startTime);

  osc1.connect(filter);
  osc2.connect(harmGain);
  harmGain.connect(filter);
  filter.connect(voiceGain);

  voiceGain.connect(dryDest);
  if (reverbDest) {
    const wet = ctx.createGain();
    wet.gain.setValueAtTime(celesta ? 0.48 : 0.32, startTime);
    voiceGain.connect(wet);
    wet.connect(reverbDest);
  }

  osc1.start(startTime);
  osc2.start(startTime);
  osc1.stop(startTime + durationSec + 0.05);
  osc2.stop(startTime + durationSec + 0.05);
}

/**
 * Self-contained generative Felt Piano soundscape layer with natural breathing rests.
 */
export class GenerativePianoLayer {
  private timerId: number | null = null;
  private running = false;
  private preset: Exclude<AmbientPresetId, 'cc0-piano-track'> = 'pale-garden-dusk';
  private chordCursor = 0;
  private lastMelodyIdx = 2;

  constructor(
    private readonly ctx: AudioContext,
    private readonly musicBus: AudioNode,
    private readonly reverbBus: AudioNode | null,
  ) {}

  start(preset: Exclude<AmbientPresetId, 'cc0-piano-track'>): void {
    this.preset = preset;
    if (this.running) return;
    this.running = true;
    this.schedulePhrase(220);
  }

  setPreset(preset: Exclude<AmbientPresetId, 'cc0-piano-track'>): void {
    this.preset = preset;
    if (this.running) {
      this.clearTimer();
      this.schedulePhrase(420);
    }
  }

  stop(): void {
    this.running = false;
    this.clearTimer();
  }

  private clearTimer(): void {
    if (this.timerId !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  private schedulePhrase(delayMs: number): void {
    this.clearTimer();
    if (!this.running || typeof window === 'undefined') return;
    this.timerId = window.setTimeout(() => {
      this.timerId = null;
      if (!this.running) return;
      this.playNextPhrase();
    }, delayMs);
  }

  private playNextPhrase(): void {
    const world = WORLDS[this.preset];
    const chord = world.chords[this.chordCursor % world.chords.length];
    this.chordCursor = (this.chordCursor + (Math.random() < 0.72 ? 1 : 2)) % world.chords.length;

    const now = this.ctx.currentTime + 0.04;

    // Gentle left-hand warm chord foundation (slightly rolled)
    chord.forEach((freq, idx) => {
      playFeltPianoNote(
        this.ctx,
        this.musicBus,
        this.reverbBus,
        freq,
        now + idx * 0.085,
        world.baseVelocity * (idx === 0 ? 0.85 : 0.56),
        randRange(3.6, 5.2),
      );
    });

    // Sparse, stepwise lyrical right-hand motif
    const noteCount = randInt(world.phraseLength[0], world.phraseLength[1]);
    let offsetSec = randRange(0.45, 0.85);
    for (let i = 0; i < noteCount; i++) {
      const step = randInt(-2, 2);
      this.lastMelodyIdx = Math.max(
        0,
        Math.min(world.melodyPool.length - 1, this.lastMelodyIdx + (step === 0 ? 1 : step)),
      );
      const baseFreq = world.melodyPool[this.lastMelodyIdx];
      const useCelesta = Math.random() < world.celestaChance;
      const freq = useCelesta ? baseFreq * 2 : baseFreq;
      playFeltPianoNote(
        this.ctx,
        this.musicBus,
        this.reverbBus,
        freq,
        now + offsetSec,
        world.baseVelocity * randRange(0.68, 1.05) * (useCelesta ? 0.52 : 1),
        randRange(2.4, 3.8),
        useCelesta,
      );
      offsetSec += randRange(world.noteSpacingMs[0], world.noteSpacingMs[1]) / 1000;
    }

    const totalWaitMs = Math.round(
      offsetSec * 1000 + randRange(world.restAfterPhraseMs[0], world.restAfterPhraseMs[1]),
    );
    this.schedulePhrase(totalWaitMs);
  }
}
