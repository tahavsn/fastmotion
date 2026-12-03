/**
 * Beat tracking:
 *  1. Onset strength from log-magnitude spectral flux (full band, plus a low band for kicks).
 *  2. Tempo from the autocorrelation of the onset envelope, weighted toward 120 BPM.
 *  3. Beats by dynamic programming (Ellis, "Beat Tracking by Dynamic Programming", 2007).
 *  4. Each beat refined to the onset peak with parabolic interpolation (sub-frame precision).
 *  5. Downbeats: the 4/4 phase with the most low-frequency (kick) energy.
 */
import type { BeatsData } from "@fastmotion/core";
import { stft } from "./fft.js";
import { decode, toMono, type Pcm } from "./pcm.js";

const SR = 22050;
const N = 1024;
const HOP = 256;
const FPS = SR / HOP; // onset frames per second (~86)

export interface BeatOptions {
  /** Tempo search range in BPM. */
  minBpm?: number;
  maxBpm?: number;
  /** Center of the tempo prior. */
  preferBpm?: number;
  /** How strictly beats follow the tempo (higher = steadier). */
  tightness?: number;
  /** Beats per bar, for downbeats. */
  meter?: number;
}

function normalize(x: Float64Array): Float64Array {
  let mean = 0;
  for (const v of x) mean += v;
  mean /= x.length || 1;
  let sd = 0;
  for (const v of x) sd += (v - mean) ** 2;
  sd = Math.sqrt(sd / (x.length || 1)) || 1;
  return x.map((v) => v / sd);
}

/** Onset strength envelopes (full band and < 150 Hz). */
export interface Onsets {
  full: Float64Array;
  low: Float64Array;
  /** Bass spectrum per frame (bins below ~350 Hz), for harmonic-change detection. */
  bass: Float32Array[];
}

export function onsetEnvelope(mono: Float32Array, sampleRate: number): Onsets {
  if (sampleRate !== SR) throw new Error(`onsetEnvelope expects ${SR} Hz audio`);
  const frames = stft(mono, N, HOP);
  const maxBin = Math.floor((8000 / SR) * N);
  const lowBin = Math.max(2, Math.floor((150 / SR) * N));
  const full = new Float64Array(frames.length);
  const low = new Float64Array(frames.length);
  let prev: Float64Array | null = null;
  for (let t = 0; t < frames.length; t++) {
    const mag = frames[t]!;
    const cur = new Float64Array(maxBin);
    for (let k = 0; k < maxBin; k++) cur[k] = Math.log1p(100 * mag[k]!);
    if (prev) {
      let f = 0;
      let l = 0;
      for (let k = 1; k < maxBin; k++) {
        const d = cur[k]! - prev[k]!;
        if (d > 0) {
          f += d;
          if (k <= lowBin) l += d;
        }
      }
      full[t] = f;
      low[t] = l;
    }
    prev = cur;
  }
  // Remove the slowly varying part (a ~0.5s moving average), then half-wave rectify.
  const detrend = (x: Float64Array) => {
    const w = Math.round(FPS * 0.25);
    const out = new Float64Array(x.length);
    let acc = 0;
    const q: number[] = [];
    for (let i = 0; i < x.length + w; i++) {
      if (i < x.length) {
        acc += x[i]!;
        q.push(x[i]!);
      }
      if (q.length > 2 * w + 1) acc -= q.shift()!;
      const c = i - w;
      if (c >= 0 && c < x.length) out[c] = Math.max(0, x[c]! - acc / q.length);
    }
    return normalize(out);
  };
  const bassBins = Math.max(4, Math.floor((350 / SR) * N));
  const bass = frames.map((m) => m.slice(1, bassBins));
  return { full: detrend(full), low: detrend(low), bass };
}

/** Tempo period in onset frames (fractional). */
export function estimatePeriod(onset: Float64Array, { minBpm = 70, maxBpm = 190, preferBpm = 120 }: BeatOptions = {}): number {
  const minLag = Math.floor((60 / maxBpm) * FPS);
  const maxLag = Math.ceil((60 / minBpm) * FPS);
  const ac = new Float64Array(maxLag + 2);
  for (let lag = minLag - 1; lag <= maxLag + 1; lag++) {
    let s = 0;
    for (let i = lag; i < onset.length; i++) s += onset[i]! * onset[i - lag]!;
    ac[lag] = s / (onset.length - lag);
  }
  let best = minLag;
  let bestScore = -Infinity;
  for (let lag = minLag; lag <= maxLag; lag++) {
    const bpm = (60 * FPS) / lag;
    const prior = Math.exp(-0.5 * (Math.log2(bpm / preferBpm) / 0.9) ** 2);
    // Reward lags whose double is also periodic: real beats repeat at 2× too.
    const harmonic = 2 * lag <= maxLag + 1 ? 0.5 * ac[2 * lag]! : 0;
    const score = (ac[lag]! + harmonic) * prior;
    if (ac[lag]! >= ac[lag - 1]! && ac[lag]! >= ac[lag + 1]! && score > bestScore) {
      bestScore = score;
      best = lag;
    }
  }
  const a = ac[best - 1]!;
  const b = ac[best]!;
  const c = ac[best + 1]!;
  const denom = a - 2 * b + c;
  return denom < 0 ? best + (0.5 * (a - c)) / denom : best;
}

/** Ellis DP beat tracker. Returns beat positions in (fractional) onset frames. */
export function trackBeats(onset: Float64Array, period: number, tightness = 100): number[] {
  const n = onset.length;
  // Smooth the onset envelope with a Gaussian ~period/32 wide, like the paper.
  const half = Math.round(period);
  const g: number[] = [];
  for (let i = -half; i <= half; i++) g.push(Math.exp(-0.5 * ((i * 32) / period) ** 2));
  const local = new Float64Array(n);
  for (let t = 0; t < n; t++) {
    let s = 0;
    for (let i = -half; i <= half; i++) {
      const k = t + i;
      if (k >= 0 && k < n) s += onset[k]! * g[i + half]!;
    }
    local[t] = s;
  }

  const cum = new Float64Array(n);
  const back = new Int32Array(n).fill(-1);
  const lo = Math.round(period / 2);
  const hi = Math.round(period * 2);
  for (let t = 0; t < n; t++) {
    let best = -Infinity;
    let arg = -1;
    for (let tau = t - hi; tau <= t - lo; tau++) {
      if (tau < 0) continue;
      const score = cum[tau]! - tightness * Math.log((t - tau) / period) ** 2;
      if (score > best) {
        best = score;
        arg = tau;
      }
    }
    cum[t] = local[t]! + (arg >= 0 ? Math.max(0, best) : 0);
    back[t] = arg >= 0 && best > 0 ? arg : -1;
  }

  // Start from the best-scoring position within the last two periods, then follow backlinks.
  let end = Math.max(0, n - hi);
  for (let t = end; t < n; t++) if (cum[t]! > cum[end]!) end = t;
  const beats: number[] = [];
  for (let t = end; t >= 0; t = back[t]!) beats.push(t);
  beats.reverse();

  // Snap each beat to the nearest onset peak, with sub-frame parabolic interpolation.
  const r = Math.max(1, Math.round(period / 10));
  return beats.map((b) => {
    let p = b;
    for (let k = Math.max(1, b - r); k <= Math.min(n - 2, b + r); k++) if (onset[k]! > onset[p]!) p = k;
    if (p <= 0 || p >= n - 1) return p;
    const a = onset[p - 1]!;
    const m = onset[p]!;
    const c = onset[p + 1]!;
    const d = a - 2 * m + c;
    return d < 0 ? p + (0.5 * (a - c)) / d : p;
  });
}

/**
 * Pick which beat of the bar is the downbeat. Two cues, each normalized:
 *  - kick energy (low-band onset) at the beat, since bar starts are often hit hardest;
 *  - harmonic change: how different the bass spectrum is in the beat starting here versus
 *    the beat before it (chords and bass notes tend to change on the downbeat).
 * Snares and claps (beats 2 and 4) are broadband, so the low band alone keeps them out.
 */
function downbeatPhase(beats: number[], low: Float64Array, bass: Float32Array[], meter: number): number {
  if (beats.length < meter * 2) return 0;
  const kick = beats.map((b) => {
    const f = Math.round(b);
    return Math.max(low[f] ?? 0, low[f + 1] ?? 0, low[f - 1] ?? 0);
  });
  // Mean bass spectrum over each beat interval (skip the attack so drums don't dominate).
  const spectra = beats.map((b, i) => {
    const a = Math.round(b + (beats[i + 1] !== undefined ? (beats[i + 1]! - b) * 0.25 : 2));
    const e = Math.round(beats[i + 1] ?? b + 20);
    const acc = new Float64Array(bass[0]?.length ?? 0);
    let n = 0;
    for (let f = a; f < e && f < bass.length; f++, n++) bass[f]!.forEach((v, k) => (acc[k] = acc[k]! + Math.log1p(10 * v)));
    return acc.map((v) => v / Math.max(1, n));
  });
  const change = spectra.map((s, i) => (i === 0 ? 0 : s.reduce((sum, v, k) => sum + Math.abs(v - spectra[i - 1]![k]!), 0)));
  const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / Math.max(1, x.length);
  const kickMean = mean(kick) || 1;
  const changeMean = mean(change.slice(1)) || 1;

  let best = 0;
  let bestScore = -Infinity;
  for (let ph = 0; ph < meter; ph++) {
    const idx = beats.map((_, i) => i).filter((i) => i % meter === ph && i > 0);
    const score = mean(idx.map((i) => kick[i]!)) / kickMean + mean(idx.map((i) => change[i]!)) / changeMean;
    if (score > bestScore) {
      bestScore = score;
      best = ph;
    }
  }
  return best;
}

/** Detect tempo, beats and downbeats from mono samples. */
export function detectBeatsFromSamples(mono: Float32Array, sampleRate: number, opts: BeatOptions = {}): BeatsData {
  const { full, low, bass } = onsetEnvelope(mono, sampleRate);
  // Broadband flux alone lets hi-hats (wide-band noise on off-beats) outweigh the kick, which
  // flips the phase or doubles the tempo. Adding the low band anchors tracking to the kick.
  const onset = full.map((v, i) => v + 1.5 * low[i]!);
  const period = estimatePeriod(onset, opts);
  const beatFrames = trackBeats(onset, period, opts.tightness ?? 100);

  // Drop beats before the music starts and after it ends (silence at either end).
  const strength = (f: number) => Math.max(onset[Math.round(f)] ?? 0, onset[Math.round(f) - 1] ?? 0, onset[Math.round(f) + 1] ?? 0);
  const thresh = 0.15 * Math.max(...beatFrames.map(strength), 0);
  let a = 0;
  let b = beatFrames.length - 1;
  while (a < b && strength(beatFrames[a]!) < thresh) a++;
  while (b > a && strength(beatFrames[b]!) < thresh) b--;
  const kept = beatFrames.slice(a, b + 1);

  const meter = opts.meter ?? 4;
  const bestPhase = downbeatPhase(kept, low, bass, meter);

  // The analysis window sees an attack slightly before it happens; measured bias ≈ 6.5 ms.
  const LATENCY = 0.0065;
  const toSec = (f: number) => Math.round((f / FPS + LATENCY) * 1e4) / 1e4;
  const beats = kept.map(toSec);
  return {
    bpm: Math.round(((60 * FPS) / period) * 100) / 100,
    beats,
    downbeats: beats.filter((_, i) => i % meter === bestPhase),
    duration: Math.round((mono.length / sampleRate) * 1e4) / 1e4,
  };
}

/** Detect beats in an audio file. */
export async function detectBeats(file: string, opts: BeatOptions = {}): Promise<BeatsData> {
  const pcm: Pcm = await decode(file, { sampleRate: SR, channels: 1 });
  return detectBeatsFromSamples(toMono(pcm), SR, opts);
}
