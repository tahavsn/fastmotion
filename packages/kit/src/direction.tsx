import { createContext, useContext, type ReactNode } from "react";
import { Easing, interpolate, toFrames, useFormat, useFrame, useVideoConfig, type Time, type EasingFn } from "@fastmotion/core";
import { useTheme } from "./theme.js";

// Timing in seconds, spacing in em. Brand colors and fonts stay with Theme.
const directions = {
  precision: { duration: .52, stagger: .026, tracking: -.045, ease: Easing.standard, move: Easing.inOut, arc: 0, tilt: 0 },
  editorial: { duration: .76, stagger: .045, tracking: -.065, ease: Easing.out, move: Easing.bezier(.45, 0, .2, 1), arc: 0, tilt: 0 },
  spatial: { duration: .68, stagger: .032, tracking: -.05, ease: Easing.out, move: Easing.inOut, arc: .13, tilt: 7 },
  playful: { duration: .6, stagger: .04, tracking: -.035, ease: Easing.back, move: Easing.standard, arc: -.18, tilt: -9 },
} as const;
export type MotionDirection = keyof typeof directions;
const Direction = createContext<MotionDirection>("precision");

/** Set the timing, tracking and tilt of KineticText. Read the matching camera curve and arc with useMotionDirection(). */
export function MotionTheme({ direction, children }: { direction: MotionDirection; children: ReactNode }) {
  return <Direction.Provider value={direction}>{children}</Direction.Provider>;
}

/** Current motion preset. For a camera key use { easing: preset.move, arc: preset.arc }. */
export function useMotionDirection() {
  return directions[useContext(Direction)];
}

export interface KineticTextProps {
  text: string;
  /** Fraction of the short side. */
  size?: number;
  split?: "words" | "characters";
  delay?: Time;
  /** Per word or character. */
  duration?: Time;
  stagger?: Time;
  easing?: EasingFn;
  color?: string;
  /** Start and end values in em. */
  tracking?: [number, number];
  /** A pair animates a variable font's weight. */
  weight?: number | [number, number];
}

/** Short masked headlines. Words wrap as units. Character mode preserves grapheme clusters. For connected scripts use words. */
export function KineticText({ text, size = .1, split = "words", delay = 0, duration, stagger, easing, color, tracking, weight = 700 }: KineticTextProps) {
  const { unit } = useFormat();
  const { fps } = useVideoConfig();
  const frame = useFrame() - toFrames(delay, fps);
  const theme = useTheme();
  const preset = useMotionDirection();
  const span = Math.max(1, duration === undefined ? preset.duration * fps : toFrames(duration, fps));
  const step = stagger === undefined ? preset.stagger * fps : toFrames(stagger, fps);
  const segmenter = split === "characters" ? new Intl.Segmenter("en") : null;
  const words = text.trim().split(/\s+/).map(w => segmenter ? Array.from(segmenter.segment(w), s => s.segment) : [w]);
  const end = span + step * (words.flat().length - 1);
  const t = interpolate(frame, [0, Math.max(1, end)], [0, 1], { easing: Easing.standard });
  let index = 0;
  return (
    <div aria-label={text} style={{ fontFamily: theme.fonts.display, color: color ?? theme.colors.fg, fontSize: unit * size,
      fontWeight: typeof weight === "number" ? weight : interpolate(t, [0, 1], weight),
      letterSpacing: (tracking ? interpolate(t, [0, 1], tracking) : preset.tracking) + "em",
      lineHeight: 1.18, display: "flex", flexWrap: "wrap", justifyContent: "center", columnGap: ".24em", maxWidth: "100%" }}>
      {words.map((word, i) => (
        <span key={i} style={{ display: "flex", overflow: "hidden", paddingInline: ".09em", marginInline: "-.09em" }}>
          {word.map((part, j) => {
            const start = index++ * step;
            const p = interpolate(frame, [start, start + span], [0, 1], { easing: easing ?? preset.ease });
            return <span key={j} style={{ transform: `translateY(${110 * (1 - p)}%) rotate(${preset.tilt * (1 - p)}deg)` }}>{part}</span>;
          })}
        </span>
      ))}
    </div>
  );
}
