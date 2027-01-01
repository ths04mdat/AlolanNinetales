import type { AmbientPresetId } from '../../../shared/audioPresets';

/**
 * Low-CPU procedural Pale Garden nature ambience layer:
 * - pale-garden-dusk / cc0-piano-track: dual-band Pale Oak breeze + sparse twilight crickets
 * - soul-lantern-night: velvet night wind + subtle luminous soul-chime shimmer
 * - pale-rain-study: soft rain on Stained Glass panes + gentle random droplets
 */
export class PaleGardenNatureLayer {
  private running = false;
  private preset: AmbientPresetId = 'pale-garden-dusk';
  private activeNodes: AudioNode[] = [];
  private activeSources: AudioScheduledSourceNode[] = [];
  private detailTimerId: number | null = null;

  constructor(
    private readonly ctx: AudioContext,
    private readonly ambienceBus: AudioNode,
    private readonly reverbBus: AudioNode | null,
    private readonly noiseBuffer: AudioBuffer | null,
  ) {}

  start(preset: AmbientPresetId): void {
    if (this.running && this.preset === preset) return;
    this.stop();
    this.preset = preset;
    this.running = true;

    if (!this.noiseBuffer || typeof this.ctx.createBufferSource !== 'function') {
      return;
    }

    if (preset === 'pale-rain-study') {
      this.buildRainBed();
    } else if (preset === 'soul-lantern-night') {
      this.buildWindBed(310, 0.055, 0.14);
    } else {
      this.buildWindBed(520, 0.075, 0.15);
      this.buildWindBed(1180, 0.115, 0.055);
    }

    this.scheduleAmbientDetail(1800);
  }

  setPreset(preset: AmbientPresetId): void {
    if (!this.running) {
      this.preset = preset;
      return;
    }
    this.start(preset);
  }

  stop(): void {
    this.running = false;
    if (this.detailTimerId !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.detailTimerId);
      this.detailTimerId = null;
    }
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // Ignore already-stopped nodes.
      }
      try {
        src.disconnect();
      } catch {
        // Ignore disconnect errors.
      }
    }
    for (const node of this.activeNodes) {
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect errors.
      }
    }
    this.activeSources = [];
    this.activeNodes = [];
  }

  private buildWindBed(centerHz: number, lfoHz: number, level: number): void {
    if (!this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerHz, this.ctx.currentTime);
    filter.Q.setValueAtTime(1.15, this.ctx.currentTime);

    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(lfoHz, this.ctx.currentTime);

    const lfoDepth = this.ctx.createGain();
    lfoDepth.gain.setValueAtTime(centerHz * 0.28, this.ctx.currentTime);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(level, this.ctx.currentTime);

    lfo.connect(lfoDepth);
    lfoDepth.connect(filter.frequency);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ambienceBus);

    src.start(this.ctx.currentTime);
    lfo.start(this.ctx.currentTime);

    this.activeSources.push(src, lfo);
    this.activeNodes.push(filter, lfoDepth, gain);
  }

  private buildRainBed(): void {
    if (!this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(360, this.ctx.currentTime);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2400, this.ctx.currentTime);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, this.ctx.currentTime);

    src.connect(hp);
    hp.connect(lp);
    lp.connect(gain);
    gain.connect(this.ambienceBus);

    src.start(this.ctx.currentTime);
    this.activeSources.push(src);
    this.activeNodes.push(hp, lp, gain);
  }

  private scheduleAmbientDetail(delayMs: number): void {
    if (!this.running || typeof window === 'undefined') return;
    this.detailTimerId = window.setTimeout(() => {
      this.detailTimerId = null;
      if (!this.running) return;
      this.playOrganicDetail();
      const nextDelay =
        this.preset === 'pale-rain-study'
          ? 550 + Math.random() * 1450
          : 4200 + Math.random() * 6800;
      this.scheduleAmbientDetail(nextDelay);
    }, delayMs);
  }

  private playOrganicDetail(): void {
    const t = this.ctx.currentTime + 0.02;

    if (this.preset === 'pale-rain-study') {
      // Soft raindrop bead tapping stained glass
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const freq = 1350 + Math.random() * 1450;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.18, t + 0.048);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.022, t + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);

      osc.connect(gain);
      gain.connect(this.ambienceBus);
      if (this.reverbBus) gain.connect(this.reverbBus);
      osc.start(t);
      osc.stop(t + 0.075);
      return;
    }

    if (this.preset === 'soul-lantern-night') {
      // Distant glowing soul-lantern shimmer chime
      const pool = [880, 1046.5, 1318.51, 1567.98];
      const freq = pool[Math.floor(Math.random() * pool.length)];
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.018, t + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);

      osc.connect(gain);
      gain.connect(this.ambienceBus);
      if (this.reverbBus) gain.connect(this.reverbBus);
      osc.start(t);
      osc.stop(t + 0.78);
      return;
    }

    // Pale Garden twilight cricket pair (soft, distant, warm)
    const baseFreq = 3750 + Math.random() * 420;
    for (let p = 0; p < 2; p++) {
      const start = t + p * 0.085;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.012, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.058);

      osc.connect(gain);
      gain.connect(this.ambienceBus);
      osc.start(start);
      osc.stop(start + 0.07);
    }
  }
}
