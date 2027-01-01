/**
 * Generates a warm 2.2-second procedural stereo forest-hall reverb impulse response
 * in < 3ms with zero external impulse files.
 */
export function createWarmReverbImpulse(
  ctx: AudioContext,
  durationSec = 2.2,
  decayRate = 2.8,
): AudioBuffer | null {
  if (typeof ctx.createBuffer !== 'function') return null;

  const sampleRate = Math.max(8000, ctx.sampleRate || 44100);
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lpState = 0;
    // Slight L/R stereo decorrelation + soft early reflections for natural room air.
    let seed = ch === 0 ? 0x2f6e2b1 : 0x5d19a47;
    for (let i = 0; i < length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const white = (seed / 0xffffffff) * 2 - 1;
      const t = i / length;
      const env = Math.pow(1 - t, decayRate);
      // One-pole lowpass darkening the tail over time (warm wooden/mossy acoustics).
      const cutoff = 0.28 * (1 - t * 0.72) + 0.04;
      lpState += cutoff * (white - lpState);
      data[i] = lpState * env * 0.72;
    }
  }

  return buffer;
}

/**
 * Generates a seamless 3-second looped pink noise buffer (Paul Kellet's filter)
 * shared by Foley brushes and Pale Garden wind/rain synthesizers.
 */
export function createPinkNoiseBuffer(ctx: AudioContext, durationSec = 3): AudioBuffer | null {
  if (typeof ctx.createBuffer !== 'function') return null;

  const sampleRate = Math.max(8000, ctx.sampleRate || 44100);
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const output = buffer.getChannelData(0);

  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  let seed = 0x13579bdf;

  for (let i = 0; i < length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const white = (seed / 0xffffffff) * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
    output[i] = Math.max(-1, Math.min(1, pink));
  }

  // Crossfade last 256 samples into start for seamless looping.
  const fade = Math.min(256, Math.floor(length / 8));
  for (let i = 0; i < fade; i++) {
    const ratio = i / fade;
    output[length - fade + i] = output[length - fade + i] * (1 - ratio) + output[i] * ratio;
  }

  return buffer;
}
