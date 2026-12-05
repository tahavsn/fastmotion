import { Children, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useFrame, useVideoConfig, useFormat, toFrames, interpolate, spring, Easing, random, SpringPresets, useCue, type Time } from "@fastmotion/core";
import { useEnter, presetStyle } from "./animate.js";

/* ------------------------------------------------------------------ ScatterGather */

export interface ScatterGatherProps {
  children: ReactNode;
  /** When the first item appears; the rest follow every `each`. */
  delay?: Time;
  each?: Time;
  /** Positions as fractions of the stage [x, y]. Default: seeded, spread across the frame. */
  positions?: Array<[number, number]>;
  /** When everything is pulled to the gather point. Omit to keep the chaos. */
  gatherAt?: Time;
  /** Gather point as fractions of the stage. */
  gatherTo?: [number, number];
  gatherDuration?: Time;
  /** Max random tilt in degrees. */
  tilt?: number;
  /** Space kept free at the frame edges and between items, as a fraction of the short side. */
  padding?: number;
  seed?: string;
  /** Pop per item and a whoosh on the gather. Default true. */
  sfx?: boolean;
}

interface Size {
  w: number;
  h: number;
}

/**
 * Default scatter layout in px: jittered grid points, then pushed apart until no two items
 * overlap and every item sits fully inside the frame. Deterministic (seeded, fixed iterations).
 */
export function scatterLayout(sizes: Size[], W: number, H: number, pad: number, seed: string): Array<[number, number]> {
  const n = sizes.length;
  const cols = Math.max(1, Math.round(Math.sqrt(n * (W / H))));
  const rows = Math.ceil(n / cols);
  const pts = sizes.map((_, i) => {
    const r = (k: string) => random(`${seed}:${i}:${k}`);
    return [((i % cols) + 0.5 + (r("x") - 0.5) * 0.7) / cols * W, (Math.floor(i / cols) + 0.5 + (r("y") - 0.5) * 0.6) / rows * H] as [number, number];
  });
  const clampAll = () =>
    pts.forEach((p, i) => {
      const { w, h } = sizes[i]!;
      p[0] = Math.min(Math.max(p[0], w / 2 + pad), W - w / 2 - pad);
      p[1] = Math.min(Math.max(p[1], h / 2 + pad), H - h / 2 - pad);
    });
  clampAll();
  for (let iter = 0; iter < 80; iter++) {
    let moved = false;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const a = pts[i]!;
        const b = pts[j]!;
        const ox = (sizes[i]!.w + sizes[j]!.w) / 2 + pad - Math.abs(a[0] - b[0]);
        const oy = (sizes[i]!.h + sizes[j]!.h) / 2 + pad - Math.abs(a[1] - b[1]);
        if (ox <= 0 || oy <= 0) continue;
        moved = true;
        // Separate along the axis that needs the smaller push.
        if (ox / W < oy / H) {
          const s = a[0] < b[0] ? -1 : 1;
          a[0] += (s * ox) / 2;
          b[0] -= (s * ox) / 2;
        } else {
          const s = a[1] < b[1] ? -1 : 1;
          a[1] += (s * oy) / 2;
          b[1] -= (s * oy) / 2;
        }
      }
    }
    clampAll();
    if (!moved) break;
  }
  return pts;
}

/**
 * Chaos → order. Items pop in at scattered spots (notifications, logos, tools), then all get
 * sucked into one point, where you put the product's mark. Items are measured, so the default
 * layout never overlaps them or cuts them off, in any format.
 */
export function ScatterGather({ children, delay = 0, each = "0.18s", positions, gatherAt, gatherTo = [0.5, 0.5], gatherDuration = "0.6s", tilt = 7, padding = 0.06, seed = "scatter", sfx = true }: ScatterGatherProps) {
  const frame = useFrame();
  const { fps, width, height } = useVideoConfig();
  const { unit } = useFormat();
  const items = Children.toArray(children);
  const d = toFrames(delay, fps);
  const step = toFrames(each, fps);
  const g = gatherAt === undefined ? Infinity : toFrames(gatherAt, fps);
  const gd = Math.max(1, toFrames(gatherDuration, fps));
  const cue = useCue();
  if (sfx) {
    items.forEach((_, i) => cue("pop", d + i * step, { volume: 0.5, rate: 0.9 + 0.25 * random(`${seed}:${i}:pitch`) }));
    // A whoosh peaks mid-move.
    if (gatherAt !== undefined) cue("whoosh", g + Math.round(gd / 2));
  }

  // Measure untransformed item sizes (offsetWidth ignores transforms) every commit.
  const els = useRef<Array<HTMLDivElement | null>>([]);
  const [sizes, setSizes] = useState<Size[]>([]);
  useLayoutEffect(() => {
    const next = items.map((_, i) => ({ w: els.current[i]?.offsetWidth ?? 0, h: els.current[i]?.offsetHeight ?? 0 }));
    if (next.length !== sizes.length || next.some((s, i) => s.w !== sizes[i]!.w || s.h !== sizes[i]!.h)) setSizes(next);
  });
  const layout = useMemo(
    () => (sizes.length === items.length ? scatterLayout(sizes, width, height, unit * padding, seed) : null),
    [sizes, items.length, width, height, unit, padding, seed],
  );

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      {items.map((child, i) => {
        const r = (k: string) => random(`${seed}:${i}:${k}`);
        const px = positions?.[i] ? [positions[i]![0] * width, positions[i]![1] * height] : (layout?.[i] ?? [width / 2, height / 2]);
        const fx = px[0]! / width;
        const fy = px[1]! / height;
        const p = spring({ frame, fps, delay: d + i * step, ...SpringPresets.bouncy });
        // Stagger the pull slightly from the outside in, so it reads as suction, not a cut.
        const dist = Math.hypot(fx - gatherTo[0], fy - gatherTo[1]);
        const gs = g + Math.round((1 - dist) * gd * 0.35);
        // Ease in-out: you see items start toward the center, then accelerate into it.
        const q = interpolate(frame, [gs, gs + gd], [0, 1], { easing: Easing.inOut });
        const x = (fx + (gatherTo[0] - fx) * q) * width;
        const y = (fy + (gatherTo[1] - fy) * q) * height;
        const rot = (r("t") - 0.5) * 2 * tilt * (1 - q);
        const drift = (frame / fps) * (r("d") - 0.5) * 10;
        return (
          <div key={i} style={{ position: "absolute", left: x, top: y + drift * (1 - q), transform: `translate(-50%, -50%) rotate(${rot}deg) scale(${(0.6 + 0.4 * p) * (1 - 0.85 * q)})`, opacity: layout || positions ? Math.min(1, p * 1.5) * (1 - q * q) : 0, filter: q > 0 ? `blur(${q * 6}px)` : undefined }}>
            <div ref={(el) => void (els.current[i] = el)} style={{ width: "max-content" }}>
              {child}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ Carousel3D */

export interface Carousel3DProps {
  children: ReactNode;
  /** Focused card over time: [{ at, index }]. The index can be fractional mid-move. */
  focus?: Array<{ at: Time; index: number }>;
  /** Horizontal spacing as a fraction of the short side. */
  spacing?: number;
  angle?: number;
  depth?: number;
  delay?: Time;
  moveDuration?: Time;
}

/** Cards on a 3D arc; the focused one faces the camera (the SaaS and Peko feature fans). */
export function Carousel3D({ children, focus = [{ at: 0, index: 0 }], spacing = 0.34, angle = 32, depth = 0.22, delay = 0, moveDuration = "0.6s" }: Carousel3DProps) {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const { unit } = useFormat();
  const items = Children.toArray(children);
  let idx = focus[0]?.index ?? 0;
  for (const f of focus.slice(1)) {
    const a = toFrames(f.at, fps);
    if (frame < a) break;
    const t = interpolate(frame, [a, a + toFrames(moveDuration, fps)], [0, 1], { easing: Easing.inOut });
    idx = idx + (f.index - idx) * t;
  }
  const enter = useEnter({ delay, spring: SpringPresets.heavy });
  return (
    <div style={{ position: "absolute", inset: 0, perspective: unit * 2.4, display: "grid", placeItems: "center" }}>
      <div style={{ position: "relative", transformStyle: "preserve-3d", ...presetStyle("up", enter, unit * 0.1) }}>
        {items.map((child, i) => {
          const dlt = i - idx;
          const ad = Math.abs(dlt);
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                transform: `translate(-50%, -50%) translateX(${dlt * spacing * unit}px) translateZ(${-ad * depth * unit}px) rotateY(${-Math.sign(dlt) * Math.min(ad, 1.5) * angle}deg)`,
                zIndex: 100 - Math.round(ad * 10),
                opacity: interpolate(ad, [0, 2, 3], [1, 0.9, 0]),
                filter: ad > 0.5 ? `brightness(${1 - Math.min(0.15, ad * 0.06)})` : undefined,
              }}
            >
              {child}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ SplitPanel */

export interface SplitPanelProps {
  /** Main content (UI crop). */
  main: ReactNode;
  /** Side content (mascot, orb, big icon) on a solid color. */
  side: ReactNode;
  sideColor?: string;
  /** Fraction of the frame the side panel takes. */
  ratio?: number;
  /** Which side the panel is on in landscape. In vertical it always goes on top. */
  sideAt?: "left" | "right";
  delay?: Time;
  mainBg?: string;
}

/**
 * UI crop next to a solid-color panel (Notion's chat + mascot on blue). Stacks in vertical
 * formats instead of shrinking.
 */
export function SplitPanel({ main, side, sideColor = "#1f6feb", ratio = 0.38, sideAt = "right", delay = 0, mainBg = "transparent" }: SplitPanelProps) {
  const { isVertical } = useFormat();
  const p = useEnter({ delay, spring: SpringPresets.smooth });
  const sideSize = `${ratio * 100}%`;
  const slide = (1 - p) * 100;
  const sideStyle: CSSProperties = isVertical
    ? { position: "absolute", left: 0, right: 0, top: 0, height: sideSize, transform: `translateY(${-slide}%)` }
    : { position: "absolute", top: 0, bottom: 0, [sideAt]: 0, width: sideSize, transform: `translateX(${sideAt === "right" ? slide : -slide}%)` };
  const mainStyle: CSSProperties = isVertical
    ? { position: "absolute", left: 0, right: 0, bottom: 0, top: sideSize }
    : { position: "absolute", top: 0, bottom: 0, [sideAt === "right" ? "left" : "right"]: 0, width: `${(1 - ratio) * 100}%` };
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div style={{ ...mainStyle, background: mainBg, overflow: "hidden" }}>{main}</div>
      <div style={{ ...sideStyle, background: sideColor, display: "grid", placeItems: "center", overflow: "hidden" }}>{side}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ Isolate */

/**
 * One UI element, big, alone, in the middle of the frame (the SaaS "Generate" button and the
 * Google Vids prompt box). It scales up from `from` with a soft shadow.
 */
export function Isolate({ children, delay = 0, from = 0.7, scale = 1, outAt, style }: { children: ReactNode; delay?: Time; from?: number; scale?: number; outAt?: Time; style?: CSSProperties }) {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const p = useEnter({ delay, spring: SpringPresets.smooth });
  const out = outAt === undefined ? 0 : interpolate(frame, [toFrames(outAt, fps), toFrames(outAt, fps) + 9], [0, 1], { easing: Easing.in });
  const s = (from + (1 - from) * p) * scale * (1 + out * 0.15);
  return (
    <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}>
      <div style={{ transform: `scale(${s})`, opacity: Math.min(1, p * 1.6) * (1 - out), filter: out ? `blur(${out * 12}px)` : undefined, ...style }}>{children}</div>
    </div>
  );
}

/** Centers its children in the frame (a flex column with gap). */
export function Center({ children, gap = 0.03, style }: { children: ReactNode; gap?: number; style?: CSSProperties }) {
  const { unit } = useFormat();
  return <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: unit * gap, ...style }}>{children}</div>;
}

/* ------------------------------------------------------------------ FlashCuts */

export interface FlashCutsProps {
  /** One full-frame shot per child, shown in order. */
  children: ReactNode;
  /** How long each shot stays. 4–5 frames (0.13–0.17s) reads as a rapid-fire montage. */
  each?: Time;
  delay?: Time;
  /** Keep the last shot on screen after the montage. Default true. */
  hold?: boolean;
  /** A soft tick on every cut. Default true. */
  sfx?: boolean;
}

/**
 * Rapid-fire montage: hard cuts through many full-frame shots, a few frames each (one mascot
 * in twelve styles in two seconds). Use it once per video, for range ("one character, twelve
 * looks", "every kind of team"), right after a line that sets it up. Keep the subject in the
 * same place in every shot.
 */
export function FlashCuts({ children, each = "0.15s", delay = 0, hold = true, sfx = true }: FlashCutsProps) {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const cue = useCue();
  const shots = Children.toArray(children);
  const d = toFrames(delay, fps);
  const step = Math.max(1, toFrames(each, fps));
  if (sfx) shots.forEach((_, i) => i > 0 && cue("tick", d + i * step, { volume: 0.45 }));
  const i = Math.floor((frame - d) / step);
  if (i < 0 || (!hold && i >= shots.length)) return null;
  return <div style={{ position: "absolute", inset: 0 }}>{shots[Math.min(i, shots.length - 1)]}</div>;
}
