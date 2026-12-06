import { createContext, useContext, useMemo, type CSSProperties, type ReactNode } from "react";
import { toFrames, type Time } from "./composition.js";

export interface VideoConfig {
  fps: number;
  width: number;
  height: number;
  durationInFrames: number;
  /** Name of the format being rendered, e.g. "landscape" or "vertical". */
  format: string;
}

export const VideoConfigContext = createContext<VideoConfig | null>(null);

interface TimelineState {
  /** Absolute frame of the whole composition. */
  absolute: number;
  /** Frame where the enclosing sequence starts, in absolute frames. */
  offset: number;
  /** Length of the enclosing sequence in frames. */
  duration: number;
}

export const TimelineContext = createContext<TimelineState | null>(null);

/** fps, width, height, durationInFrames and format name of the render. */
export function useVideoConfig(): VideoConfig {
  const c = useContext(VideoConfigContext);
  if (!c) throw new Error("useVideoConfig must be used inside a fastmotion composition");
  return c;
}

/** Current frame, relative to the nearest <Sequence>. */
export function useFrame(): number {
  const t = useContext(TimelineContext);
  if (!t) throw new Error("useFrame must be used inside a fastmotion composition");
  return t.absolute - t.offset;
}

/** Frame in the whole composition, ignoring sequences. Use with beat grids, which are absolute. */
export function useAbsoluteFrame(): number {
  const t = useContext(TimelineContext);
  if (!t) throw new Error("useAbsoluteFrame must be used inside a fastmotion composition");
  return t.absolute;
}

/** Current time in seconds, relative to the nearest <Sequence>. */
export function useTime(): number {
  return useFrame() / useVideoConfig().fps;
}

/** Length of the nearest <Sequence> (or of the whole composition) in frames. */
export function useSequenceDuration(): number {
  const t = useContext(TimelineContext);
  if (!t) throw new Error("useSequenceDuration must be used inside a fastmotion composition");
  return t.duration;
}

export interface FormatInfo {
  name: string;
  width: number;
  height: number;
  aspect: number;
  isVertical: boolean;
  isLandscape: boolean;
  /** Shorter side in px. Use it to size type so it reads the same in every format. */
  unit: number;
  /**
   * Choose a value per format: pick({ landscape: 0.5, vertical: 0.85 }).
   * Lookup order: the format's name, then its orientation (landscape/vertical/square), then `default`.
   */
  pick<T>(values: { [format: string]: T | undefined; default?: T }): T;
}

/** Layout info for the format being rendered. Components use it to rearrange, not just scale. */
export function useFormat(): FormatInfo {
  const { format, width, height } = useVideoConfig();
  return useMemo(
    () => ({
      name: format,
      width,
      height,
      aspect: width / height,
      isVertical: height > width,
      isLandscape: width > height,
      unit: Math.min(width, height),
      pick<T>(values: { [format: string]: T | undefined; default?: T }): T {
        const orientation = height > width ? "vertical" : width > height ? "landscape" : "square";
        const v = values[format] ?? values[orientation] ?? values.default;
        if (v === undefined) throw new Error(`pick(): no value for format "${format}" (${orientation}) and no default`);
        return v;
      },
    }),
    [format, width, height],
  );
}

/** Convert a Time ("0.4s" or frames) to frames using the composition fps. */
export function useFrames(): (t: Time) => number {
  const { fps } = useVideoConfig();
  return (t: Time) => toFrames(t, fps);
}

export interface SequenceProps {
  /** Start, relative to the parent sequence. */
  from?: Time;
  /** Length. Defaults to the rest of the parent. */
  duration?: Time;
  children: ReactNode;
  /** Render as an absolutely-filled layer (default) or with no wrapper. */
  layout?: "fill" | "none";
  style?: CSSProperties;
  /** Shows in the studio timeline and in lint output. */
  name?: string;
  /** "scene" marks a top-level scene (set by Series); lint checks that scenes start on a beat. */
  kind?: "scene" | "sequence";
}

export interface SequenceInfo {
  name: string;
  kind: "scene" | "sequence";
  /** Absolute start frame. */
  start: number;
  duration: number;
}

const sequences = new Map<string, SequenceInfo>();

/** Every sequence rendered so far in this page (read by lint). */
export function collectSequences(): SequenceInfo[] {
  return [...sequences.values()].sort((a, b) => a.start - b.start);
}

const fill: CSSProperties = { position: "absolute", inset: 0 };

/** Shifts time for its children and only mounts them while active. */
export function Sequence({ from = 0, duration, children, layout = "fill", style, name, kind = "sequence" }: SequenceProps) {
  const parent = useContext(TimelineContext);
  const { fps } = useVideoConfig();
  if (!parent) throw new Error("<Sequence> must be used inside a fastmotion composition");

  const start = parent.offset + toFrames(from, fps);
  const remaining = parent.offset + parent.duration - start;
  const length = duration === undefined ? remaining : Math.min(toFrames(duration, fps), remaining);

  const active = parent.absolute >= start && parent.absolute < start + length;
  sequences.set(`${name ?? ""}@${start}`, { name: name ?? "", kind, start, duration: length });
  const value = useMemo(() => ({ absolute: parent.absolute, offset: start, duration: length }), [parent.absolute, start, length]);
  if (!active) return null;

  const content = <TimelineContext.Provider value={value}>{children}</TimelineContext.Provider>;
  if (layout === "none") return content;
  return (
    <div data-fm-sequence={name} style={{ ...fill, ...style }}>
      {content}
    </div>
  );
}

/** Absolutely-filled layer, the usual container for a scene. */
export function Fill({ children, style }: { children?: ReactNode; style?: CSSProperties }) {
  return <div style={{ ...fill, ...style }}>{children}</div>;
}

/**
 * Render children frozen at one moment of the video: `<At frame="8.2s"><Main /></At>`.
 * `frame` is absolute (from the start of the whole video). Use it in a thumbnail to reuse a
 * scene you already built (the product UI, a payoff) behind a big headline, or in the video
 * for a freeze-frame. Thumbnail lint treats text inside it as part of the picture (product UI),
 * not as the thumbnail's copy: it doesn't count toward the word limit or the text checks.
 */
export function At({ frame, children }: { frame: Time; children: ReactNode }) {
  const { fps, durationInFrames } = useVideoConfig();
  const f = toFrames(frame, fps);
  if (f < 0 || f >= durationInFrames) throw new Error(`<At frame>: ${f} is outside the video (0..${durationInFrames - 1})`);
  const value = useMemo(() => ({ absolute: f, offset: 0, duration: durationInFrames }), [f, durationInFrames]);
  return (
    <div data-fm-at="" style={{ display: "contents" }}>
      <TimelineContext.Provider value={value}>{children}</TimelineContext.Provider>
    </div>
  );
}
