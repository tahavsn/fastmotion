/**
 * A cursor that narrates the UI: glide to a target, press, ripple.
 *
 *   <Cursor path={[
 *     { at: 0, x: 1400, y: 900 },
 *     { at: "0.5s", target: "plan-button", click: true },
 *   ]} />
 *
 * Put it inside the same <Camera> as its targets: it measures anchors in world space and
 * counter-scales itself, so it stays the same size on screen while the camera zooms.
 * Pair the click with `usePress(at)` on the button for a squash.
 */
import { useFrame, useVideoConfig, useFormat, toFrames, interpolate, Easing, useCue, type Time } from "@fastmotion/core";
import { useAnchors, useCameraZoom } from "./camera.js";

export interface CursorPoint {
  at: Time;
  x?: number;
  y?: number;
  /** <Anchor id> to move to (its center, offset by dx/dy as a fraction of its size). */
  target?: string;
  dx?: number;
  dy?: number;
  /** Press when the cursor arrives. */
  click?: boolean;
  /** Travel time to this point. Default 0.55s. */
  duration?: Time;
}

export interface CursorProps {
  path: CursorPoint[];
  /** "arrow" (macOS-like pointer) or "hand". */
  kind?: "arrow" | "hand";
  /** Size as a fraction of the format's short side. */
  size?: number;
  color?: string;
  /** Fade in at the first point and out after the last. */
  fadeOutAt?: Time;
  /** Click sound on each press. Default true. */
  sfx?: boolean;
}

function ArrowIcon({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 24 24" width="100%" height="100%" style={{ overflow: "visible", filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.35))" }}>
      <path d="M4 2.5 L4 19.5 L8.6 15.4 L11.6 22 L14.6 20.7 L11.7 14.3 L18 14.3 Z" fill={color} stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

function HandIcon({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 24 24" width="100%" height="100%" style={{ overflow: "visible", filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.35))" }}>
      <path
        d="M9 3.5a1.6 1.6 0 0 1 3.2 0V10l.2-.1a1.6 1.6 0 0 1 3 .9l.2-.1a1.6 1.6 0 0 1 3 1v.3a1.6 1.6 0 0 1 2.4 1.4V17c0 3-2.4 5.5-5.5 5.5h-2.3c-1.7 0-3.3-.8-4.3-2.2L4.6 15.4a1.7 1.7 0 0 1 2.6-2.1L9 15V3.5Z"
        fill="#fff"
        stroke={color}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Mouse cursor that glides along `path` (points or <Anchor> targets), presses on `click: true` with a ripple and click sound, and stays the same size while the Camera zooms. Pair with usePress(at) on the clicked element. */
export function Cursor({ path, kind = "arrow", size = 0.034, color = "#111", fadeOutAt, sfx = true }: CursorProps) {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const { unit } = useFormat();
  const zoom = useCameraZoom();
  const anchors = useAnchors();
  const cue = useCue();
  if (sfx) {
    for (const p of path.slice(1)) {
      if (p.click) cue("click", toFrames(p.at, fps) + Math.max(1, toFrames(p.duration ?? "0.55s", fps)));
    }
  }

  const pointPos = (p: CursorPoint, prev: { x: number; y: number }) => {
    const r = p.target ? anchors[p.target] : undefined;
    if (r) return { x: r.x + r.w * (0.5 + (p.dx ?? 0)), y: r.y + r.h * (0.5 + (p.dy ?? 0)) };
    return { x: p.x ?? prev.x, y: p.y ?? prev.y };
  };

  let pos = pointPos(path[0]!, { x: 0, y: 0 });
  let pressAt: number | undefined;
  for (let i = 1; i < path.length; i++) {
    const p = path[i]!;
    const start = toFrames(p.at, fps);
    if (frame < start) break;
    const dur = Math.max(1, toFrames(p.duration ?? "0.55s", fps));
    const dest = pointPos(p, pos);
    const t = interpolate(frame, [start, start + dur], [0, 1], { easing: Easing.inOut });
    // Slight arc, like a hand moving a mouse, not a robot drawing a line.
    const arc = Math.sin(t * Math.PI) * Math.hypot(dest.x - pos.x, dest.y - pos.y) * 0.08;
    pos = { x: pos.x + (dest.x - pos.x) * t, y: pos.y + (dest.y - pos.y) * t - arc };
    if (p.click && frame >= start + dur) pressAt = start + dur;
  }

  const first = toFrames(path[0]!.at, fps);
  const appear = interpolate(frame, [first, first + 6], [0, 1]);
  const fade = fadeOutAt === undefined ? 1 : interpolate(frame, [toFrames(fadeOutAt, fps), toFrames(fadeOutAt, fps) + 6], [1, 0]);
  const press = pressAt === undefined ? 0 : interpolate(frame, [pressAt, pressAt + 3, pressAt + 9], [0, 1, 0]);
  const ripple = pressAt === undefined ? 1 : interpolate(frame, [pressAt, pressAt + 14], [0, 1], { easing: Easing.out });
  const px = unit * size;
  const s = 1 / zoom;

  return (
    <div style={{ position: "absolute", left: pos.x, top: pos.y, width: 0, height: 0, opacity: appear * fade, zIndex: 1000, pointerEvents: "none", transform: `scale(${s})` }}>
      {pressAt !== undefined && ripple < 1 && (
        <div style={{ position: "absolute", left: -px * 0.9 * ripple, top: -px * 0.9 * ripple, width: px * 1.8 * ripple, height: px * 1.8 * ripple, borderRadius: "50%", border: `${Math.max(1, px * 0.06)}px solid rgba(255,255,255,0.9)`, boxShadow: "0 0 0 1px rgba(0,0,0,0.12)", opacity: 1 - ripple }} />
      )}
      <div style={{ position: "absolute", left: kind === "hand" ? -px * 0.38 : -px * 0.17, top: kind === "hand" ? -px * 0.1 : -px * 0.1, width: px, height: px, transform: `scale(${1 - 0.18 * press})`, transformOrigin: "20% 15%" }}>
        {kind === "hand" ? <HandIcon color={color} /> : <ArrowIcon color={color} />}
      </div>
    </div>
  );
}
