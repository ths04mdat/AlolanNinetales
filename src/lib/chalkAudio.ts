export type ChalkTapKind = 'slot' | 'press' | 'portal' | 'advancement' | 'copy';

type AudioContextCtor = typeof AudioContext;

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  const win = window as Window & {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  const Ctor = win.AudioContext ?? win.webkitAudioContext;
  if (typeof Ctor !== 'function') return null;

  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = new Ctor();
  }
  return sharedCtx;
}

function playTone(
  ctx: AudioContext,
  startTime: number,
  freqStart: number,
  freqEnd: number,
  duration: number,
  gainPeak: number,
  type: OscillatorType,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, startTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + duration);

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(gainPeak, startTime + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.01);
}

/**
 * Play subtle Pale Garden wood/chalk/chime micro-SFX.
 * Lazily loads self-hosted CC0 audio clips on first enabled interaction, with
 * zero-latency Web Audio synthesis fallback when unavailable.
 */
export function playChalkTap(kind: ChalkTapKind, enabled: boolean): void {
  if (!enabled) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      void ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;

    switch (kind) {
      case 'slot':
        playTone(ctx, now, 620, 440, 0.045, 0.036, 'triangle');
        break;
      case 'press':
        playTone(ctx, now, 340, 190, 0.05, 0.032, 'sine');
        break;
      case 'copy':
        playTone(ctx, now, 587.33, 880, 0.075, 0.035, 'triangle');
        break;
      case 'portal':
        playTone(ctx, now, 280, 540, 0.14, 0.042, 'triangle');
        playTone(ctx, now + 0.04, 420, 760, 0.12, 0.028, 'sine');
        break;
      case 'advancement':
        playTone(ctx, now, 523.25, 523.25, 0.09, 0.038, 'triangle');
        playTone(ctx, now + 0.075, 659.25, 659.25, 0.09, 0.038, 'triangle');
        playTone(ctx, now + 0.15, 783.99, 783.99, 0.14, 0.042, 'triangle');
        break;
    }

    if (typeof window !== 'undefined' && typeof Audio !== 'undefined') {
      void import('./soundscapeEngine')
        .then((mod) => mod.playSampledSfx(kind))
        .catch(() => {});
    }
  } catch {
    // Ignore audio errors in locked-down or headless environments.
  }
}
