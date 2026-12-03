import type { ComponentType } from "react";
import type { AudioSettings } from "./audio.js";

export interface FormatSpec {
  width: number;
  height: number;
}

/** Built-in sizes: landscape 1920×1080, vertical 1080×1920, square 1080×1080, portrait 1080×1350. */
export const Formats = {
  landscape: { width: 1920, height: 1080 },
  vertical: { width: 1080, height: 1920 },
  square: { width: 1080, height: 1080 },
  portrait: { width: 1080, height: 1350 },
} as const satisfies Record<string, FormatSpec>;

export type BuiltinFormat = keyof typeof Formats;

export interface CompositionInput {
  id: string;
  fps?: number;
  /** Length in seconds. Use this or `durationInFrames`. */
  duration?: number;
  durationInFrames?: number;
  /** Built-in format names or custom sizes. Defaults to ["landscape", "vertical"]. */
  formats?: Array<BuiltinFormat> | Record<string, FormatSpec>;
  component: ComponentType;
  /** Music, beat grid and sound effects. */
  audio?: AudioSettings;
}

export interface Composition {
  id: string;
  fps: number;
  durationInFrames: number;
  formats: Record<string, FormatSpec>;
  component: ComponentType;
  audio?: AudioSettings;
}

/** Define a video. Default-export the result from your composition file. Give `duration` (seconds) or `durationInFrames`; `formats` defaults to ["landscape", "vertical"]. */
export function defineComposition(input: CompositionInput): Composition {
  const fps = input.fps ?? 30;
  const durationInFrames =
    input.durationInFrames ?? (input.duration !== undefined ? Math.round(input.duration * fps) : undefined);
  if (!durationInFrames || durationInFrames <= 0) {
    throw new Error(`Composition "${input.id}" needs a positive duration or durationInFrames`);
  }

  const rawFormats = input.formats ?? ["landscape", "vertical"];
  const formats: Record<string, FormatSpec> = Array.isArray(rawFormats)
    ? Object.fromEntries(rawFormats.map((name) => [name, Formats[name]]))
    : rawFormats;

  for (const [name, f] of Object.entries(formats)) {
    if (!f) throw new Error(`Composition "${input.id}": unknown format "${name}"`);
    if (f.width % 2 || f.height % 2) {
      throw new Error(`Composition "${input.id}": format "${name}" must have even dimensions for H.264`);
    }
  }

  return { id: input.id, fps, durationInFrames, formats, component: input.component, audio: input.audio };
}

/**
 * Turn a time into frames. Accepts frames (number) or seconds as a string ("1.5s"), which is
 * easier for agents and people to read in a storyboard.
 */
export type Time = number | `${number}s`;

/** Convert a Time (frames, or seconds like "0.4s") to frames. */
export function toFrames(t: Time, fps: number): number {
  if (typeof t === "number") return t;
  const m = /^(-?\d+(?:\.\d+)?)s$/.exec(t);
  if (!m) throw new Error(`Invalid time "${t}". Use frames (e.g. 12) or seconds (e.g. "0.4s")`);
  return Math.round(Number(m[1]) * fps);
}
