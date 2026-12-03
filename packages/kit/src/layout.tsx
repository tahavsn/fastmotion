import { Children, type CSSProperties, type ReactNode } from "react";
import { useFrame, useVideoConfig, useFormat, toFrames, interpolate, spring, Easing, random, SpringPresets, type Time } from "@fastmotion/core";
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
  /** Keep default positions this far from the edges (fractions of [width, height]), so items aren't cut off. */
  margin?: [number, number];
  seed?: string;
}

/**
 * Chaos → order. Items pop in at scattered spots (notifications, logos, tools), then all get
 * sucked into one point, where you put the product's mark.
 */
export function ScatterGather({ children, delay = 0, each = "0.18s", positions, gatherAt, gatherTo = [0.5, 0.5], gatherDuration = "0.6s", tilt = 7, margin, seed = "scatter" }: ScatterGatherProps) {
  const frame = useFrame();
  const { fps, width, height } = useVideoConfig();
  const items = Children.toArray(children);
  const d = toFrames(delay, fps);
  const step = toFrames(each, fps);
  const g = gatherAt === undefined ? Infinity : toFrames(gatherAt, fps);
  const isVertical = height > width;
  // Items are usually wide cards, so vertical frames need a bigger horizontal margin.
  const [mx, my] = margin ?? (isVertical ? [0.3, 0.12] : [0.16, 0.12]);
  const gd = Math.max(1, toFrames(gatherDuration, fps));

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      {items.map((child, i) => {
        const r = (k: string) => random(`${seed}:${i}:${k}`);
        // Default layout: jittered points on a loose grid, so items don't pile up.
        const cols = Math.max(isVertical ? 2 : 1, Math.round(Math.sqrt(items.length * (width / height))));
        const rows = Math.ceil(items.length / cols);
        const gx = ((i % cols) + 0.5 + (r("x") - 0.5) * 0.7) / cols;
        const gy = (Math.floor(i / cols) + 0.5 + (r("y") - 0.5) * 0.6) / rows;
        const [fx, fy] = positions?.[i] ?? [mx + gx * (1 - 2 * mx), my + gy * (1 - 2 * my)];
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
          <div key={i} style={{ position: "absolute", left: x, top: y + drift * (1 - q), transform: `translate(-50%, -50%) rotate(${rot}deg) scale(${(0.6 + 0.4 * p) * (1 - 0.85 * q)})`, opacity: Math.min(1, p * 1.5) * (1 - q * q), filter: q > 0 ? `blur(${q * 6}px)` : undefined }}>
            {child}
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
