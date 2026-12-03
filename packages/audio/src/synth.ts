/**
 * Built-in sound effects, synthesized from scratch (no samples, no licensing questions) and
 * deterministic (seeded noise). They're tuned to be subtle: UI sounds sit under the music.
 */
import type { Pcm } from "./pcm.js";

export const SR = 48000;

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) / 4294967296) * 2 - 1;
  };
}

function buffer(seconds: number): Float32Array {
  return new Float32Array(Math.ceil(seconds * SR));
}

/** Biquad band-pass, processed sample by sample so the center can sweep. */
function bandpass() {
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  return (x: number, freq: number, q: number) => {
    const w = (2 * Math.PI * freq) / SR;
    const alpha = Math.sin(w) / (2 * q);
    const a0 = 1 + alpha;
    const b0 = alpha / a0;
    const b2 = -alpha / a0;
    const a1 = (-2 * Math.cos(w)) / a0;
    const a2 = (1 - alpha) / a0;
    const y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
}

function normalizePeak(x: Float32Array, peak: number): Float32Array {
  let m = 0;
  for (const v of x) m = Math.max(m, Math.abs(v));
  if (m > 0) for (let i = 0; i < x.length; i++) x[i] = (x[i]! / m) * peak;
  return x;
}

/** Soft mouse click: a short noise transient plus a tiny tonal tick and a low body. */
function click(seed = 1, pitch = 1): Float32Array {
  const out = buffer(0.06);
  const r = rng(seed);
  const bp = bandpass();
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const noise = bp(r(), 4200 * pitch, 1.2) * Math.exp(-t / 0.0025);
    const tick = Math.sin(2 * Math.PI * 2600 * pitch * t) * Math.exp(-t / 0.006) * 0.35;
    const body = Math.sin(2 * Math.PI * 170 * t) * Math.exp(-t / 0.012) * 0.5;
    out[i] = noise * 2.2 + tick + body;
  }
  return normalizePeak(out, 0.55);
}

/** Keyboard key: like a click but shorter and drier; pitch varies per variant. */
function key(seed = 1): Float32Array {
  const r = rng(seed * 7919);
  const pitch = 0.85 + 0.3 * ((r() + 1) / 2);
  const out = buffer(0.045);
  const bp = bandpass();
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const noise = bp(r(), 3000 * pitch, 2) * Math.exp(-t / 0.002);
    const thock = Math.sin(2 * Math.PI * 320 * pitch * t) * Math.exp(-t / 0.008) * 0.4;
    out[i] = noise * 2 + thock;
  }
  return normalizePeak(out, 0.32);
}

/** Air whoosh: noise through a band-pass sweeping upward, swelling then falling away. */
function whoosh(seconds = 0.42, from = 250, to = 3200, seed = 3): Float32Array {
  const out = buffer(seconds);
  const r = rng(seed);
  const bp1 = bandpass();
  const bp2 = bandpass();
  for (let i = 0; i < out.length; i++) {
    const p = i / out.length;
    const f = from * Math.pow(to / from, p);
    const env = Math.sin(Math.PI * Math.pow(p, 0.7)) ** 2;
    out[i] = (bp1(r(), f, 0.9) + 0.5 * bp2(r(), f * 1.9, 1.4)) * env;
  }
  return normalizePeak(out, 0.4);
}

/** Bubble pop: a sine dropping in pitch, very short. */
function pop(seed = 5, pitch = 1): Float32Array {
  const out = buffer(0.09);
  const r = rng(seed);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const f = (420 + 900 * Math.exp(-t / 0.012)) * pitch;
    phase += (2 * Math.PI * f) / SR;
    out[i] = Math.sin(phase) * Math.exp(-t / 0.022) + r() * 0.05 * Math.exp(-t / 0.003);
  }
  return normalizePeak(out, 0.45);
}

/** Small bright tick for check marks. */
function tick(): Float32Array {
  const out = buffer(0.12);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    out[i] = (Math.sin(2 * Math.PI * 1760 * t) + 0.4 * Math.sin(2 * Math.PI * 3520 * t)) * Math.exp(-t / 0.03) * Math.min(1, t / 0.001);
  }
  return normalizePeak(out, 0.3);
}

/** Two-note bell chime for success moments (a rising fifth). */
function success(): Float32Array {
  const out = buffer(0.9);
  const note = (f: number, start: number, gain: number) => {
    for (let i = Math.floor(start * SR); i < out.length; i++) {
      const t = i / SR - start;
      const env = Math.min(1, t / 0.003) * Math.exp(-t / 0.28);
      // Bell partials: inharmonic overtones give it a glassy shimmer.
      const v = Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(2 * Math.PI * f * 2.76 * t) * Math.exp(-t / 0.08) + 0.15 * Math.sin(2 * Math.PI * f * 5.4 * t) * Math.exp(-t / 0.04);
      out[i] = out[i]! + v * env * gain;
    }
  };
  note(1318.5, 0, 0.8); // E6
  note(1975.5, 0.085, 0.7); // B6
  return normalizePeak(out, 0.35);
}

export type BuiltinSfx = "click" | "key" | "whoosh" | "swish" | "pop" | "tick" | "success";

/** Number of variants per sound; cues pick one by frame, so repeats don't sound robotic. */
const VARIANTS: Record<BuiltinSfx, number> = { click: 3, key: 8, whoosh: 2, swish: 2, pop: 4, tick: 1, success: 1 };

export function builtinSfx(name: BuiltinSfx, variant = 0): Float32Array {
  const v = variant % VARIANTS[name];
  switch (name) {
    case "click":
      return click(11 + v, 1 + v * 0.06);
    case "key":
      return key(1 + v);
    case "whoosh":
      return whoosh(0.42, 250, 3200, 3 + v);
    case "swish":
      return whoosh(0.22, 600, 4500, 9 + v);
    case "pop":
      return pop(5 + v, 1 + v * 0.08);
    case "tick":
      return tick();
    case "success":
      return success();
  }
}

export const builtinNames = Object.keys(VARIANTS) as BuiltinSfx[];
export const variantCount = (name: BuiltinSfx) => VARIANTS[name];

/**
 * A simple synthesized beat (kick, hats, clap, bass) for tests and examples. It's clearly a
 * placeholder: bring a real track for real videos.
 */
export function demoTrack({ bpm = 120, bars = 8, startDelay = 0 }: { bpm?: number; bars?: number; startDelay?: number } = {}): Pcm {
  const beat = 60 / bpm;
  const len = startDelay + bars * 4 * beat + 1;
  const n = Math.ceil(len * SR);
  const l = new Float32Array(n);
  const r = new Float32Array(n);
  const noise = rng(42);
  const add = (buf: Float32Array, at: number, fn: (t: number) => number, dur: number) => {
    const s = Math.floor(at * SR);
    for (let i = 0; i < dur * SR && s + i < n; i++) buf[s + i] = buf[s + i]! + fn(i / SR);
  };
  const bassNotes = [55, 55, 65.41, 49];
  for (let b = 0; b < bars * 4; b++) {
    const t0 = startDelay + b * beat;
    const down = b % 4 === 0;
    // Kick: pitch-swept sine, louder on the downbeat.
    const kick = (t: number) => Math.sin(2 * Math.PI * (50 + 110 * Math.exp(-t / 0.03)) * t) * Math.exp(-t / 0.18) * (down ? 0.95 : 0.7);
    add(l, t0, kick, 0.4);
    add(r, t0, kick, 0.4);
    // Hats on the off-beats.
    const hat = (t: number) => noise() * Math.exp(-t / 0.02) * 0.12;
    add(l, t0 + beat / 2, hat, 0.08);
    add(r, t0 + beat / 2 + 0.004, hat, 0.08);
    // Clap on 2 and 4.
    if (b % 2 === 1) {
      const clap = (t: number) => noise() * Math.exp(-t / 0.06) * 0.22;
      add(l, t0, clap, 0.2);
      add(r, t0 + 0.003, clap, 0.2);
    }
    // Bass on every beat, following a 4-bar progression.
    const f = bassNotes[Math.floor(b / 4) % 4]!;
    const bass = (t: number) => (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * f * 2 * t)) * Math.exp(-t / 0.35) * 0.3;
    add(l, t0 + 0.01, bass, beat);
    add(r, t0 + 0.01, bass, beat);
  }
  const data = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    data[i * 2] = Math.tanh(l[i]!);
    data[i * 2 + 1] = Math.tanh(r[i]!);
  }
  return { sampleRate: SR, channels: 2, data };
}
