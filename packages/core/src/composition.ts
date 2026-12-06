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
  /**
   * Thumbnail variants by name, e.g. `{ product: ThumbProduct }`: static layouts exported in every format by `fastmotion thumbnail` and `render` (see references/thumbnail.md).
   *
   * Each is a static layout rendered in every format (16:9 → the YouTube thumbnail, 9:16 → the Reels /
   * TikTok / Shorts cover) by `fastmotion thumbnail` and `fastmotion render`. Up to 3 variants
   * (YouTube's Test & Compare takes 3) that differ in idea, not in color.
   *
   * Each variant gets its own short timeline (THUMBNAIL_SECONDS) and is captured on its last
   * frame, so kit entrances with their default delays have settled. Use `<At frame="8s">` to
   * show a frozen moment of the video (the product UI you already built) behind the headline.
   */
  thumbnails?: Record<string, ComponentType>;
}

/** Length of a thumbnail's own timeline in seconds. It is captured on its last frame. */
export const THUMBNAIL_SECONDS = 2;

export interface Composition {
  id: string;
  fps: number;
  durationInFrames: number;
  formats: Record<string, FormatSpec>;
  component: ComponentType;
  audio?: AudioSettings;
  thumbnails: Record<string, ComponentType>;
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

  const thumbnails = input.thumbnails ?? {};
  for (const name of Object.keys(thumbnails)) {
    if (!/^[a-z0-9][a-z0-9-]*$/i.test(name)) {
      throw new Error(`Composition "${input.id}": thumbnail name "${name}" must be letters, digits and dashes (it becomes a file name)`);
    }
  }

  return { id: input.id, fps, durationInFrames, formats, component: input.component, audio: input.audio, thumbnails };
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
