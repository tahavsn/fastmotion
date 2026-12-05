import { type CSSProperties, type ReactNode } from "react";
import { useFrame, useVideoConfig, useFormat, toFrames, interpolate, spring, Easing, useCue, type Time } from "@fastmotion/core";

export interface StickerProps {
  /** The printed side: a logo, a badge, an illustration, a wordmark. Transparent PNG/SVG shapes get a die-cut outline that follows their shape. */
  children: ReactNode;
  /** When the sticker starts flying in; it lands about 0.15s later. */
  delay?: Time;
  /** Resting tilt in degrees. Vary it per sticker (−12…12) so a collage looks hand-placed. */
  rotate?: number;
  /** Width of the die-cut border as a fraction of the short side. 0 for none. */
  border?: number;
  borderColor?: string;
  /** Land with the blank back facing up, then flip to the printed side, like peeling a sticker off its sheet. */
  flip?: boolean;
  /** Shadow strength 0–1. The shadow is big while the sticker is in the air and tight once it's stuck. */
  shadow?: number;
  /** A soft tap when it lands. Default true. */
  sfx?: boolean;
  style?: CSSProperties;
}

/**
 * Die-cut sticker that slaps onto the frame: it drops in from slightly above the camera,
 * lands with a small overshoot and its shadow tightens as it sticks. Use several with
 * staggered delays for a collage ending; `flip` adds the peel-and-flip moment.
 *
 *   <Sticker delay={beat(0)} rotate={-8}><Logo /></Sticker>
 *   <Sticker delay={beat(0.5)} rotate={6} flip><Badge /></Sticker>
 */
export function Sticker({ children, delay = 0, rotate = 0, border = 0.008, borderColor = "#fff", flip = false, shadow = 1, sfx = true, style }: StickerProps) {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const { unit } = useFormat();
  const cue = useCue();
  const d = toFrames(delay, fps);
  const p = spring({ frame, fps, delay: d, stiffness: 420, damping: 24, mass: 1 });
  const land = d + Math.round(fps * 0.14);
  if (sfx) cue("tap", land, { volume: 0.7 });

  // Flip after landing: 180° (back up) → 0° (print up), squashed horizontally like a card turning.
  let angle = 0;
  if (flip) {
    const f0 = land + Math.round(fps * 0.12);
    angle = interpolate(frame, [f0, f0 + Math.round(fps * 0.3)], [180, 0], { easing: Easing.inOut });
  }
  const showBack = angle > 90;
  const squash = Math.max(0.02, Math.abs(Math.cos((angle * Math.PI) / 180)));

  const air = Math.max(0, 1 - p); // 1 in the air, 0 stuck
  const b = unit * border;
  const outline = b > 0 ? [[b, 0], [-b, 0], [0, b], [0, -b], [b * 0.7, b * 0.7], [-b * 0.7, b * 0.7], [b * 0.7, -b * 0.7], [-b * 0.7, -b * 0.7]].map(([x, y]) => `drop-shadow(${x}px ${y}px 0 ${borderColor})`).join(" ") : "";
  const sy = unit * (0.006 + 0.04 * air);
  const sb = unit * (0.01 + 0.05 * air);
  const cast = shadow > 0 ? `drop-shadow(0 ${sy}px ${sb}px rgba(0,0,0,${(0.22 - 0.08 * air) * shadow}))` : "";

  return (
    <div
      style={{
        display: "inline-block",
        opacity: Math.min(1, p * 3),
        transform: `translateY(${-air * unit * 0.05}px) scale(${1 + 0.35 * air}) rotate(${rotate - 10 * air}deg)`,
        filter: cast || undefined,
        ...style,
      }}
    >
      <div style={{ transform: `scaleX(${squash})`, filter: outline || undefined }}>
        {/* The back is the same shape, blank. */}
        <div style={showBack ? { filter: "brightness(0) invert(0.95)" } : undefined}>{children}</div>
      </div>
    </div>
  );
}
