/**
 * Entrance/exit building blocks. Kit components are built on these, and they're the
 * intended way to animate your own custom components:
 *
 *   function MyCard() {
 *     const p = useEnter({ delay: "0.2s" });          // 0 → 1 spring
 *     return <div style={presetStyle("up", p)}>…</div>;
 *   }
 *
 *   <Animate in="pop" delay="0.3s" out="blur" outAt="2s"><Logo /></Animate>
 *   <Stagger each="0.06s" in="up">{items}</Stagger>
 */
import { Children, type CSSProperties, type ReactNode } from "react";
import {
  useFrame,
  useVideoConfig,
  useFormat,
  toFrames,
  spring,
  interpolate,
  Easing,
  SpringPresets,
  type Time,
  type SpringConfig,
  type EasingFn,
} from "@fastmotion/core";

export interface EnterOptions {
  delay?: Time;
  /** Spring physics (default: snappy). Ignored when `duration` is set. */
  spring?: SpringConfig;
  /** Use a fixed-length eased tween instead of a spring. */
  duration?: Time;
  easing?: EasingFn;
}

/** Progress 0 → 1 (springs can overshoot slightly) starting at `delay`. */
export function useEnter({ delay = 0, spring: cfg = SpringPresets.snappy, duration, easing = Easing.out }: EnterOptions = {}): number {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const d = toFrames(delay, fps);
  if (duration !== undefined) return interpolate(frame, [d, d + Math.max(1, toFrames(duration, fps))], [0, 1], { easing });
  return spring({ frame, fps, delay: d, ...cfg });
}

/** Progress 0 → 1 of an exit that starts at `at`. Stays 0 when `at` is undefined. */
export function useExit({ at, duration = "0.3s", easing = Easing.in }: { at?: Time; duration?: Time; easing?: EasingFn }): number {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  if (at === undefined) return 0;
  const a = toFrames(at, fps);
  return interpolate(frame, [a, a + Math.max(1, toFrames(duration, fps))], [0, 1], { easing });
}

/**
 * Squash amount for a button press at `at`: 0 → 1 (pressed) → 0 over about 0.25s.
 * Use as `transform: scale(${1 - 0.06 * press})`.
 */
export function usePress(at: Time | undefined, length: Time = "0.26s"): number {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  if (at === undefined) return 0;
  const a = toFrames(at, fps);
  const l = Math.max(2, toFrames(length, fps));
  return interpolate(frame, [a, a + l * 0.35, a + l], [0, 1, 0], { easing: Easing.inOut });
}

export type Preset = "fade" | "up" | "down" | "left" | "right" | "pop" | "blur" | "scale" | "rise" | "none";

/**
 * Style for preset motion at progress p (0 = hidden, 1 = in place).
 * `distance` is in px; the default scales with the format.
 */
export function presetStyle(preset: Preset, p: number, distance = 48): CSSProperties {
  const o = Math.min(1, Math.max(0, p * 1.4));
  const inv = 1 - p;
  switch (preset) {
    case "none":
      return {};
    case "fade":
      return { opacity: o };
    case "up":
      return { opacity: o, transform: `translateY(${inv * distance}px)` };
    case "down":
      return { opacity: o, transform: `translateY(${-inv * distance}px)` };
    case "left":
      return { opacity: o, transform: `translateX(${inv * distance}px)` };
    case "right":
      return { opacity: o, transform: `translateX(${-inv * distance}px)` };
    case "pop":
      return { opacity: o, transform: `scale(${0.6 + 0.4 * p})` };
    case "scale":
      return { opacity: o, transform: `scale(${1.15 - 0.15 * p})` };
    case "blur":
      return { opacity: o, filter: `blur(${Math.max(0, inv) * 16}px)`, transform: `scale(${1.04 - 0.04 * p})` };
    case "rise":
      return { opacity: o, filter: `blur(${Math.max(0, inv) * 10}px)`, transform: `translateY(${inv * distance * 0.6}px)` };
  }
}

/** Merge two style objects, concatenating transforms and filters instead of overwriting them. */
export function mergeMotion(a: CSSProperties, b: CSSProperties): CSSProperties {
  const out: CSSProperties = { ...a, ...b };
  if (a.transform && b.transform) out.transform = `${a.transform} ${b.transform}`;
  if (a.filter && b.filter) out.filter = `${a.filter} ${b.filter}`;
  if (a.opacity !== undefined && b.opacity !== undefined) out.opacity = Number(a.opacity) * Number(b.opacity);
  return out;
}

export interface AnimateProps extends EnterOptions {
  in?: Preset;
  out?: Preset;
  /** When the exit starts. Omit to stay on screen. */
  outAt?: Time;
  outDuration?: Time;
  distance?: number;
  style?: CSSProperties;
  inline?: boolean;
  children?: ReactNode;
}

/** Wrap anything to give it an entrance (`in`, `delay`) and optionally an exit (`out`, `outAt`). The easiest way to animate custom components. */
export function Animate({ in: enter = "up", out = "fade", outAt, outDuration = "0.3s", distance, style, inline, children, ...enterOpts }: AnimateProps) {
  const { unit } = useFormat();
  const dist = distance ?? unit * 0.045;
  const p = useEnter(enterOpts);
  const x = useExit({ at: outAt, duration: outDuration });
  const motion = mergeMotion(presetStyle(enter, p, dist), x > 0 ? presetStyle(out, 1 - x, dist) : {});
  return <div style={{ display: inline ? "inline-block" : undefined, ...mergeMotion(style ?? {}, motion) }}>{children}</div>;
}

export interface StaggerProps extends Omit<AnimateProps, "delay"> {
  /** Gap between children. */
  each?: Time;
  delay?: Time;
  /** Style for each wrapper (e.g. flex children). */
  itemStyle?: CSSProperties;
}

/** Animates each child in turn. */
export function Stagger({ each = "0.07s", delay = 0, children, itemStyle, ...rest }: StaggerProps) {
  const { fps } = useVideoConfig();
  const base = toFrames(delay, fps);
  const step = toFrames(each, fps);
  return (
    <>
      {Children.toArray(children).map((child, i) => (
        <Animate key={i} {...rest} delay={base + i * step} style={itemStyle}>
          {child}
        </Animate>
      ))}
    </>
  );
}

export interface BreatheProps {
  /** Scale swing, as a fraction (0.012 = ±1.2%). Keep it small enough that nobody notices it directly. */
  amount?: number;
  /** One full breath. */
  period?: Time;
  /** Vertical float, as a fraction of the short side. */
  float?: number;
  /** When the breathing starts (fades in over one period, so it never jumps). */
  delay?: Time;
  style?: CSSProperties;
  inline?: boolean;
  children?: ReactNode;
}

/**
 * Slow, barely visible life for something that has finished arriving: a logo lockup on the
 * end card, a hero object between beats. Premium end cards keep breathing instead of
 * freezing. It isn't a beat: mid-video you still need something new every 0.75–1.5s.
 */
export function Breathe({ amount = 0.012, period = "3s", float = 0.004, delay = 0, style, inline, children }: BreatheProps) {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const { unit } = useFormat();
  const d = toFrames(delay, fps);
  const len = Math.max(1, toFrames(period, fps));
  const t = Math.max(0, frame - d);
  const ramp = Math.min(1, t / len);
  const w = Math.sin((t / len) * Math.PI * 2) * ramp;
  const v = Math.sin((t / len) * Math.PI * 2 + 1.3) * ramp;
  const motion: CSSProperties = { transform: `translateY(${v * float * unit}px) scale(${1 + w * amount})` };
  return <div style={{ display: inline ? "inline-block" : undefined, ...mergeMotion(style ?? {}, motion) }}>{children}</div>;
}
