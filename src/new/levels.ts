// Turns a clip into heights for the sound wave: for every moment, how loud each slice
// of the sound is, from bass on the left to treble on the right.

export const BARS = 16;
const FPS = 40;
const RATE = 44100;
const SIZE = 2048;
const LOWEST = 50;
const HIGHEST = 11000;

export interface Levels {
  seconds: number;
  /** Height of one bar at one moment, from 0 to 1. */
  at: (seconds: number, bar: number) => number;
}

/** Fast Fourier transform, in place. */
function fft(re: Float32Array, im: Float32Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) [re[i], re[j]] = [re[j], re[i]];
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len / 2;
    for (let k = 0; k < half; k++) {
      const c = Math.cos((-2 * Math.PI * k) / len);
      const s = Math.sin((-2 * Math.PI * k) / len);
      for (let a = k; a < n; a += len) {
        const b = a + half;
        const x = re[b] * c - im[b] * s;
        const y = re[b] * s + im[b] * c;
        re[b] = re[a] - x;
        im[b] = im[a] - y;
        re[a] += x;
        im[a] += y;
      }
    }
  }
}

export async function readLevels(url: string): Promise<Levels> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Clip failed to load (${res.status})`);
  const clip = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await res.arrayBuffer());
  const sound = clip.getChannelData(0);
  const frames = Math.floor(clip.duration * FPS);
  const loud = new Float32Array(frames * BARS);
  const re = new Float32Array(SIZE);
  const im = new Float32Array(SIZE);
  const edges = Array.from({ length: BARS + 1 }, (_, i) => Math.round((LOWEST * (HIGHEST / LOWEST) ** (i / BARS) * SIZE) / RATE));

  for (let f = 0; f < frames; f++) {
    // Let the page breathe, so nothing stutters while this runs.
    if (f % 100 === 99) await new Promise((r) => setTimeout(r));
    const from = Math.round((f / FPS) * RATE) - SIZE / 2;
    for (let i = 0; i < SIZE; i++) {
      re[i] = (sound[from + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE));
      im[i] = 0;
    }
    fft(re, im);
    for (let b = 0; b < BARS; b++) {
      const end = Math.max(edges[b] + 1, edges[b + 1]);
      let sum = 0;
      for (let k = edges[b]; k < end; k++) sum += re[k] * re[k] + im[k] * im[k];
      loud[f * BARS + b] = Math.log10(sum / (end - edges[b]) + 1e-3);
    }
  }

  // Stretch each bar over its own quiet-to-loud range, then let it jump up fast and fall slowly.
  for (let b = 0; b < BARS; b++) {
    const sorted = Float32Array.from({ length: frames }, (_, f) => loud[f * BARS + b]).sort();
    const quiet = sorted[Math.floor(frames * 0.15)];
    const range = Math.max(0.6, sorted[Math.floor(frames * 0.97)] - quiet);
    let height = 0;
    for (let f = 0; f < frames; f++) {
      const level = Math.min(1, Math.max(0, (loud[f * BARS + b] - quiet) / range)) ** 1.4;
      height = level > height ? height + (level - height) * 0.75 : Math.max(level, height - 0.07);
      loud[f * BARS + b] = height;
    }
  }

  return {
    seconds: frames / FPS,
    at: (seconds, bar) => loud[Math.min(frames - 1, Math.max(0, Math.floor(seconds * FPS))) * BARS + bar],
  };
}
