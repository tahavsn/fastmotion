/**
 * Audio for compositions: a music track with a beat grid, and sound-effect cues.
 *
 *   import beats from "./track.beats.json";            // from `fastmotion beats track.mp3`
 *   const grid = beatGrid(beats, 30);
 *   defineComposition({
 *     audio: { src: new URL("./track.mp3", import.meta.url).href, beats },
 *     duration: grid.seconds(0, 32),                     // 32 beats long
 *     …
 *   });
 *   <Series.Scene duration={grid.span(0, 4)}> … </Series.Scene>   // exactly 4 beats
 */
import { useContext } from "react";
import { TimelineContext, useVideoConfig, useAbsoluteFrame } from "./context.js";
import { AudioContext as CompAudioContext } from "./audio-context.js";
import type { SfxId } from "./sfx-ids.js";

export interface BeatsData {
  /** Estimated tempo. */
  bpm: number;
  /** Beat times in seconds from the start of the track. */
  beats: number[];
  /** Bar starts (beat 1 of each bar) in seconds. */
  downbeats: number[];
  /** Track length in seconds. */
  duration: number;
}

export interface SfxSettings {
  /** Master SFX volume (0–1). Default 0.7. */
  volume?: number;
  /**
   * Override or add sounds: { click: new URL("./click.wav", import.meta.url).href }. A plain URL
   * plays from its first sample. Give `{ src, sync }` to start it early by `sync` seconds, so the
   * cue frame lands on that moment of the file (its hit or peak): `fastmotion make-sound` prints
   * this for the sounds it makes.
   */
  sounds?: Record<string, string | CustomSound>;
}

/** A custom sound with its sync point. */
export interface CustomSound {
  /** File URL: new URL("./assets/sfx/thump.wav", import.meta.url).href. */
  src: string;
  /** Second in the file that should land on the cue's frame (its hit or peak). Default 0. */
  sync?: number;
}

export interface AudioSettings {
  /** Music track URL. Use new URL("./track.mp3", import.meta.url).href. */
  src?: string;
  beats?: BeatsData;
  /** Music gain 0–1. Default 0.8. */
  volume?: number;
  /** Seconds into the track where the video starts. Beat times are shifted to match. */
  offset?: number;
  /** Fade the music out over the last N seconds. Default 1.2. */
  fadeOut?: number;
  /**
   * Master loudness in LUFS (integrated), with a −1.5 dBTP ceiling. Default −14, the usual
   * target for web and social video. `false` leaves the mix as is.
   */
  loudness?: number | false;
  /** Sound effects. `false` mutes every cue (voice clips still play). Default on. */
  sfx?: boolean | SfxSettings;
  /** Spoken lines: narration, a user talking to the product, an assistant's reply. */
  voice?: VoiceSettings;
}

export interface VoiceSettings {
  /**
   * Voice clips by name: { lena: new URL("./assets/lena.wav", import.meta.url).href }. Play one
   * with `useCue()("lena", frame)`; it starts on that frame. Level clips to about −18 LUFS.
   */
  sounds: Record<string, string>;
  /** Voice gain (0–1, not affected by the SFX volume). Default 1. */
  volume?: number;
  /** How far the music dips while a clip plays (0–1). Default 0.75, about −12 dB. */
  duck?: number;
}

/**
 * Short names for the most used library sounds:
 *
 * - `click` mouse click · `tap` touchscreen tap · `toggle` / `tick` switch on, checkbox
 * - `key` one short, dry keypress (synthesized; `Typewriter` plays one per character)
 * - `typing` / `typing-quick` a typing bed; give the cue a `length` and it picks and trims one to fit
 * - `pop` something appearing · `success` a task done · `swipe` finger across glass
 * - `swish` quick move · `whoosh` scene transition · `reverse` air pulled into a cut
 * - `riser` build into a reveal · `boom` a title or logo landing · `sub` deep drop after a build
 * - `shimmer` a highlight lighting up · `sting` logo ending
 */
export type SfxAlias =
  | "click"
  | "tap"
  | "key"
  | "typing"
  | "typing-quick"
  | "pop"
  | "toggle"
  | "tick"
  | "success"
  | "whoosh"
  | "swish"
  | "swipe"
  | "riser"
  | "reverse"
  | "boom"
  | "sub"
  | "shimmer"
  | "sting";

/**
 * A sound to cue: a short name (`SfxAlias`), any of the 320 library ids (`SfxId`, listed in the
 * skill's references/sounds.md), or a name you added in `audio.sfx.sounds`.
 */
export type SfxName = SfxAlias | SfxId | (string & {});

export interface BeatGrid {
  bpm: number;
  /** Frame of beat i (0-based; fractions like 1.5 work). Extends past the detected beats at the tempo. */
  beat(i: number): number;
  /** Frame of bar i (0-based), assuming 4/4. */
  bar(i: number): number;
  /** Frames from beat a to beat b. Use for Scene durations. */
  span(a: number, b: number): number;
  /** Seconds from beat a to beat b. Use for the composition duration. */
  seconds(a: number, b: number): number;
  /** Nearest beat frame to a frame. */
  snap(frame: number): number;
  /** Index of the beat at or before a frame. */
  indexAt(frame: number): number;
  /** Position of beat i within its bar (0 = downbeat), assuming 4/4. */
  inBar(i: number): number;
}

/** Build a beat grid in frames. `offset` is the audio offset in seconds (see AudioSettings.offset). */
export function beatGrid(data: BeatsData, fps: number, offset = 0): BeatGrid {
  const period = 60 / data.bpm;
  // A beat within half a frame of the offset still counts as beat 0 (offsets are usually
  // rounded, e.g. 2.5 for a beat detected at 2.497).
  const slack = 0.5 / fps;
  const times = data.beats.map((t) => t - offset).filter((t) => t >= -slack);
  if (times.length === 0) times.push(((data.beats[0] ?? 0) - offset) % period);
  const first = data.downbeats.map((t) => t - offset).find((t) => t >= -slack);
  // Index of the first downbeat in `times`, so bar(i) lines up with the music's real bars.
  const barStart = first === undefined ? 0 : Math.max(0, times.findIndex((t) => Math.abs(t - first) < period / 2));
  const whole = (i: number): number => {
    if (i < 0) return times[0]! + i * period;
    if (i < times.length) return times[i]!;
    return times.at(-1)! + (i - times.length + 1) * period;
  };
  // Fractional beats (1.5 = the "and" after beat 1) interpolate between their neighbours.
  const at = (i: number): number => {
    const f = Math.floor(i);
    return f === i ? whole(i) : whole(f) + (whole(f + 1) - whole(f)) * (i - f);
  };
  const toFrame = (s: number) => Math.round(s * fps) + 0; // + 0 turns -0 into 0
  return {
    bpm: data.bpm,
    beat: (i) => toFrame(at(i)),
    bar: (i) => toFrame(at(barStart + i * 4)),
    span: (a, b) => toFrame(at(b)) - toFrame(at(a)),
    seconds: (a, b) => (toFrame(at(b)) - toFrame(at(a))) / fps,
    snap(frame) {
      const s = frame / fps;
      let best = 0;
      let bestD = Infinity;
      for (let i = 0; i < times.length + 64; i++) {
        const d = Math.abs(at(i) - s);
        if (d < bestD) {
          bestD = d;
          best = i;
        } else if (at(i) > s) break;
      }
      return toFrame(at(best));
    },
    inBar: (i) => (((i - barStart) % 4) + 4) % 4,
    indexAt(frame) {
      const s = frame / fps + 1e-6;
      let i = 0;
      while (at(i + 1) <= s) i++;
      return i;
    },
  };
}

/** The composition's beat grid, or null when it has no beats. */
export function useBeats(): BeatGrid | null {
  const audio = useContext(CompAudioContext);
  const { fps } = useVideoConfig();
  return audio?.beats ? beatGrid(audio.beats, fps, audio.offset ?? 0) : null;
}

export interface BeatState {
  /** Index of the current beat (−1 before the first). */
  index: number;
  /** Index within the bar, 0–3 in 4/4. */
  inBar: number;
  /** Frames since the current beat started. */
  since: number;
  /** 0 → 1 across the current beat. */
  progress: number;
  /** 1 on the beat, decaying to 0: drive pulses with it. `decay` is in frames. */
  hit: (decay?: number) => number;
}

/** Where the playhead is on the beat grid. Returns null without beats. */
export function useBeat(): BeatState | null {
  const grid = useBeats();
  const frame = useAbsoluteFrame();
  if (!grid) return null;
  const index = frame < grid.beat(0) ? -1 : grid.indexAt(frame);
  const start = index < 0 ? 0 : grid.beat(index);
  const len = Math.max(1, grid.span(Math.max(0, index), Math.max(0, index) + 1));
  const since = index < 0 ? 0 : frame - start;
  return {
    index,
    inBar: index < 0 ? 0 : grid.inBar(index),
    since,
    progress: Math.min(1, since / len),
    hit: (decay = 8) => (index < 0 ? 0 : Math.exp(-since / Math.max(1, decay / 2.5))),
  };
}

/* ------------------------------------------------------------------ cues */

export interface Cue {
  name: SfxName;
  /** Absolute frame of the moment the sound meets (its sync point lands here). */
  frame: number;
  /** Cut the sound off (with a short fade) this many frames after `frame`. */
  length?: number;
  /** 0–1, multiplied with the master SFX volume. */
  volume: number;
  /** Playback rate (pitch); 1 = original. */
  rate: number;
}

const cues = new Map<string, Cue>();

/** All cues registered so far in this page (read by the renderer). */
export function collectCues(): Cue[] {
  return [...cues.values()];
}

/**
 * Returns a function that schedules a sound effect at a time relative to the current
 * sequence. `at` is the *moment* the sound meets: the click, the landing, the peak of a move.
 * Library sounds start early by their sync point, so a riser cued on the reveal frame builds
 * up to it. Cues outside the sequence are dropped (a clipped scene doesn't play its sounds).
 *
 *   const cue = useCue();
 *   cue("click", arriveFrame);
 *   cue("riser", revealFrame);
 *   cue("typing", typeStart, { length: typeEnd - typeStart, volume: 0.6 });
 */
export function useCue(): (name: SfxName, at: number, opts?: { volume?: number; rate?: number; length?: number }) => void {
  const t = useContext(TimelineContext);
  return (name, at, { volume = 1, rate = 1, length } = {}) => {
    if (!t) return;
    const local = Math.round(at);
    if (local < 0 || local >= t.duration) return;
    const frame = t.offset + local;
    // Same sound on the same frame plays once, however many components ask for it.
    cues.set(`${name}@${frame}`, { name, frame, volume, rate, ...(length !== undefined && { length: Math.max(1, Math.round(length)) }) });
  };
}
