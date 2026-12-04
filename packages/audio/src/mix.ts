/**
 * Deterministic mix in JS: music (trimmed, faded, ducked under SFX) + cued sound effects,
 * with a soft limiter. Output is 48 kHz stereo PCM.
 */
import type { Cue } from "@fastmotion/core";
import { SR, keySound } from "./synth.js";
import { librarySound, type Sound } from "./library.js";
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
  /** Custom sounds by cue name (48 kHz); they override library sounds with the same name. */
  sounds?: Record<string, Sound>;
  /** Library sounds by id, from `loadLibrary(cues, fps)`. */
  library?: Record<string, Sound>;
  /**
   * Voice clips by cue name (48 kHz). Cues with these names go on the voice bus: no SFX volume,
   * and the music dips by `voiceDuck` for as long as each clip plays.
   */
  voices?: Record<string, Sound>;
  voiceVolume?: number;
  /** How far the music dips under voice (0–1). Default 0.75 (about −12 dB). */
  voiceDuck?: number;
  /** How far the music dips under sound effects (0 = no ducking). Default 0.3 (about −3 dB). */
  duck?: number;
}

export interface MixReport {
  pcm: Pcm;
  /** Cue names without a sound (neither in the library nor custom). */
  missing: string[];
  peak: number;
}

/** Fade applied when a cue's `length` cuts a sound short. */
const CUT_FADE = Math.round(0.06 * SR);

/**
 * Place a (possibly pitched) sound into an interleaved stereo bus. `maxLen` (output samples)
 * cuts it short with a fade.
 */
function place(bus: Float32Array, src: Float32Array, srcChannels: number, startSample: number, gain: number, rate: number, maxLen = Infinity) {
  const frames = bus.length / 2;
  const srcFrames = src.length / srcChannels;
  const outLen = Math.min(Math.floor(srcFrames / rate), maxLen);
  const fadeFrom = Number.isFinite(maxLen) && outLen === maxLen ? outLen - CUT_FADE : Infinity;
  for (let i = 0; i < outLen; i++) {
    const o = startSample + i;
    if (o < 0) continue;
    if (o >= frames) break;
    const pos = i * rate;
    const k = Math.floor(pos);
    const f = pos - k;
    const g = i >= fadeFrom ? gain * ((outLen - i) / CUT_FADE) : gain;
    for (let c = 0; c < 2; c++) {
      const ch = srcChannels === 1 ? 0 : c;
      const a = src[k * srcChannels + ch] ?? 0;
      const b = src[(k + 1) * srcChannels + ch] ?? 0;
      bus[o * 2 + c] = bus[o * 2 + c]! + (a + (b - a) * f) * g;
    }
  }
}

/** Gentle soft clip above 0.8 that never exceeds 1. */
function softLimit(x: number): number {
  const a = Math.abs(x);
  if (a <= 0.8) return x;
  return Math.sign(x) * (0.8 + 0.2 * Math.tanh((a - 0.8) / 0.2));
}

export function mix({ duration, fps, music, musicVolume = 0.8, fadeOut = 1.2, cues = [], sfxVolume = 0.7, sounds = {}, library = {}, voices = {}, voiceVolume = 1, voiceDuck = 0.75, duck = 0.3 }: MixOptions): MixReport {
  const frames = Math.ceil(duration * SR);
  const sfx = new Float32Array(frames * 2);
  const voice = new Float32Array(frames * 2);
  // 1 while a voice clip plays (from a little before its start), 0 otherwise.
  const speaking = new Float32Array(frames);
  const missing = new Set<string>();

  const ordered = [...cues].sort((a, b) => a.frame - b.frame || a.name.localeCompare(b.name));
  for (const cue of ordered) {
    const clip = voices[cue.name];
    if (clip) {
      if (clip.sampleRate !== SR) throw new Error(`mix: voice "${cue.name}" must be 48 kHz`);
      const start = Math.round((cue.frame / fps) * SR);
      const len = cue.length === undefined ? Infinity : Math.round((cue.length / fps) * SR);
      place(voice, clip.data, clip.channels, start, cue.volume * voiceVolume, cue.rate, len);
      const end = Math.min(frames, start + Math.min(len, Math.floor(clip.data.length / clip.channels / cue.rate)));
      for (let i = Math.max(0, start - Math.round(0.12 * SR)); i < end; i++) speaking[i] = 1;
      continue;
    }
    const custom = sounds[cue.name];
    const sound: Sound | undefined = custom ?? (cue.name === "key" ? keySound(cue.frame) : library[librarySound(cue, fps)?.id ?? ""]);
    if (!sound) {
      missing.add(cue.name);
      continue;
    }
    if (sound.sampleRate !== SR) throw new Error(`mix: sound "${cue.name}" must be 48 kHz`);
    // The cue frame is the moment; the sound starts early by its sync point (scaled by rate).
    const start = Math.round((cue.frame / fps - (sound.sync ?? 0) / cue.rate) * SR);
    const gain = cue.volume * sfxVolume;
    const maxLen = cue.length === undefined ? Infinity : Math.round((cue.length / fps + (sound.sync ?? 0) / cue.rate) * SR);
    place(sfx, sound.data, sound.channels, start, gain, cue.rate, maxLen);
  }

  const out = new Float32Array(frames * 2);
  if (music) {
    if (music.sampleRate !== SR || music.channels !== 2) throw new Error("mix: music must be 48 kHz stereo");
    const fadeIn = Math.round(0.03 * SR);
    const fadeStart = frames - Math.round(fadeOut * SR);
    // Envelope follower on the SFX bus drives a light duck; voice spans drive a deep one,
    // smoothed so the music glides down before a line and back up after it.
    const att = 1 - Math.exp(-1 / (0.005 * SR));
    const rel = 1 - Math.exp(-1 / (0.25 * SR));
    const vAtt = 1 - Math.exp(-1 / (0.06 * SR));
    const vRel = 1 - Math.exp(-1 / (0.35 * SR));
    let env = 0;
    let talk = 0;
    for (let i = 0; i < frames; i++) {
      const level = Math.max(Math.abs(sfx[i * 2]!), Math.abs(sfx[i * 2 + 1]!));
      env += (level - env) * (level > env ? att : rel);
      talk += (speaking[i]! - talk) * (speaking[i]! > talk ? vAtt : vRel);
      let g = musicVolume * (1 - Math.max(duck * Math.min(1, env / 0.25), voiceDuck * talk));
      if (i < fadeIn) g *= i / fadeIn;
      if (fadeOut > 0 && i >= fadeStart) g *= Math.cos(((i - fadeStart) / (frames - fadeStart)) * (Math.PI / 2));
      out[i * 2] = (music.data[i * 2] ?? 0) * g;
      out[i * 2 + 1] = (music.data[i * 2 + 1] ?? 0) * g;
    }
  }

  let peak = 0;
  for (let i = 0; i < out.length; i++) {
    const v = softLimit(out[i]! + sfx[i]! + voice[i]!);
    out[i] = v;
    peak = Math.max(peak, Math.abs(v));
  }
  return { pcm: { sampleRate: SR, channels: 2, data: out }, missing: [...missing], peak };
}
