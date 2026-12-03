/**
 * Deterministic mix in JS: music (trimmed, faded, ducked under SFX) + cued sound effects,
 * with a soft limiter. Output is 48 kHz stereo PCM.
 */
import type { Cue } from "@fastmotion/core";
import { builtinSfx, builtinNames, variantCount, SR, type BuiltinSfx } from "./synth.js";
import type { Pcm } from "./pcm.js";

export interface MixOptions {
  /** Video length in seconds. */
  duration: number;
  fps: number;
  /** Music already decoded at 48 kHz stereo, starting at the video's first frame. */
  music?: Pcm;
  musicVolume?: number;
  /** Music fade-out length in seconds. */
  fadeOut?: number;
  cues?: Cue[];
  sfxVolume?: number;
  /** Custom sounds by name (48 kHz stereo); they override built-ins with the same name. */
  sounds?: Record<string, Pcm>;
  /** How far the music dips under sound effects (0 = no ducking). Default 0.3 (about −3 dB). */
  duck?: number;
}

export interface MixReport {
  pcm: Pcm;
  /** Cue names without a sound (neither built-in nor custom). */
  missing: string[];
  peak: number;
}

/** Place a (possibly pitched) sound into an interleaved stereo bus. */
function place(bus: Float32Array, src: Float32Array, srcChannels: number, startSample: number, gain: number, rate: number) {
  const frames = bus.length / 2;
  const srcFrames = src.length / srcChannels;
  const outLen = Math.floor(srcFrames / rate);
  for (let i = 0; i < outLen; i++) {
    const o = startSample + i;
    if (o < 0) continue;
    if (o >= frames) break;
    const pos = i * rate;
    const k = Math.floor(pos);
    const f = pos - k;
    for (let c = 0; c < 2; c++) {
      const ch = srcChannels === 1 ? 0 : c;
      const a = src[k * srcChannels + ch] ?? 0;
      const b = src[(k + 1) * srcChannels + ch] ?? 0;
      bus[o * 2 + c] = bus[o * 2 + c]! + (a + (b - a) * f) * gain;
    }
  }
}

/** Gentle soft clip above 0.8 that never exceeds 1. */
function softLimit(x: number): number {
  const a = Math.abs(x);
  if (a <= 0.8) return x;
  return Math.sign(x) * (0.8 + 0.2 * Math.tanh((a - 0.8) / 0.2));
}

export function mix({ duration, fps, music, musicVolume = 0.8, fadeOut = 1.2, cues = [], sfxVolume = 0.7, sounds = {}, duck = 0.3 }: MixOptions): MixReport {
  const frames = Math.ceil(duration * SR);
  const sfx = new Float32Array(frames * 2);
  const missing = new Set<string>();
  const cache = new Map<string, Float32Array>();

  const ordered = [...cues].sort((a, b) => a.frame - b.frame || a.name.localeCompare(b.name));
  for (const cue of ordered) {
    const start = Math.round((cue.frame / fps) * SR);
    const gain = cue.volume * sfxVolume;
    const custom = sounds[cue.name];
    if (custom) {
      place(sfx, custom.data, custom.channels, start, gain, cue.rate);
    } else if ((builtinNames as string[]).includes(cue.name)) {
      const name = cue.name as BuiltinSfx;
      const v = cue.frame % variantCount(name);
      const id = `${name}:${v}`;
      if (!cache.has(id)) cache.set(id, builtinSfx(name, v));
      place(sfx, cache.get(id)!, 1, start, gain, cue.rate);
    } else {
      missing.add(cue.name);
    }
  }

  const out = new Float32Array(frames * 2);
  if (music) {
    if (music.sampleRate !== SR || music.channels !== 2) throw new Error("mix: music must be 48 kHz stereo");
    const fadeIn = Math.round(0.03 * SR);
    const fadeStart = frames - Math.round(fadeOut * SR);
    // Envelope follower on the SFX bus drives the ducking.
    const att = 1 - Math.exp(-1 / (0.005 * SR));
    const rel = 1 - Math.exp(-1 / (0.25 * SR));
    let env = 0;
    for (let i = 0; i < frames; i++) {
      const level = Math.max(Math.abs(sfx[i * 2]!), Math.abs(sfx[i * 2 + 1]!));
      env += (level - env) * (level > env ? att : rel);
      let g = musicVolume * (1 - duck * Math.min(1, env / 0.25));
      if (i < fadeIn) g *= i / fadeIn;
      if (fadeOut > 0 && i >= fadeStart) g *= Math.cos(((i - fadeStart) / (frames - fadeStart)) * (Math.PI / 2));
      out[i * 2] = (music.data[i * 2] ?? 0) * g;
      out[i * 2 + 1] = (music.data[i * 2 + 1] ?? 0) * g;
    }
  }

  let peak = 0;
  for (let i = 0; i < out.length; i++) {
    const v = softLimit(out[i]! + sfx[i]!);
    out[i] = v;
    peak = Math.max(peak, Math.abs(v));
  }
  return { pcm: { sampleRate: SR, channels: 2, data: out }, missing: [...missing], peak };
}
