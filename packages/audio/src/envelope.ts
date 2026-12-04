/**
 * A per-frame loudness curve of a clip, for driving visuals from a voice (an assistant's orb,
 * a waveform, a speaker highlight) without decoding audio in the browser.
 */
import { toMono, type Pcm } from "./pcm.js";

export interface Envelope {
  fps: number;
  /** Seconds. */
  duration: number;
  /** One value per frame, 0 (silence, −50 dB below the loudest frame) to 1 (the loudest frame). */
  levels: number[];
}

export function envelope(pcm: Pcm, fps: number): Envelope {
  const mono = toMono(pcm);
  const per = pcm.sampleRate / fps;
  const n = Math.ceil(mono.length / per);
  const db: number[] = [];
  for (let f = 0; f < n; f++) {
    let e = 0;
    const a = Math.floor(f * per);
    const b = Math.min(mono.length, Math.floor((f + 1) * per));
    for (let i = a; i < b; i++) e += mono[i]! ** 2;
    db.push(10 * Math.log10(e / Math.max(1, b - a) + 1e-12));
  }
  const top = Math.max(...db);
  const levels = db.map((d) => Math.round(Math.min(1, Math.max(0, (d - top + 50) / 50)) ** 2 * 1000) / 1000);
  return { fps, duration: mono.length / pcm.sampleRate, levels };
}
