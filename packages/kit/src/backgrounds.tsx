import { type CSSProperties } from "react";
import { useFrame, useVideoConfig, useFormat, random } from "@fastmotion/core";

export interface MeshGradientProps {
  colors?: string[];
  base?: string;
  /** Drift speed; 1 is a slow, calm drift. */
  speed?: number;
  /** Blob size relative to the frame's long side. */
  scale?: number;
  seed?: string;
  style?: CSSProperties;
}

/**
 * Slowly drifting color blobs. Uses round radial gradients sized in px, so blobs stay
 * circles in 9:16 instead of stretching. Cheap to render (no CSS blur filter).
 */
export function MeshGradient({ colors = ["#ff7a18", "#e0245e", "#3a5bff", "#18b46b"], base = "#07070b", speed = 1, scale = 0.55, seed = "mesh", style }: MeshGradientProps) {
  const frame = useFrame();
  const { fps, width, height } = useVideoConfig();
  const t = (frame / fps) * 0.12 * speed;
  const L = Math.max(width, height);
  const layers = colors.map((c, i) => {
    const r = (k: string) => random(`${seed}:${i}:${k}`);
    const x = (0.15 + 0.7 * r("x") + 0.12 * Math.sin(t * (0.8 + r("fx")) * Math.PI * 2 + r("px") * 6)) * width;
    const y = (0.15 + 0.7 * r("y") + 0.12 * Math.cos(t * (0.7 + r("fy")) * Math.PI * 2 + r("py") * 6)) * height;
    const rad = L * scale * (0.7 + 0.5 * r("r"));
    return `radial-gradient(circle ${rad}px at ${x}px ${y}px, ${c} 0%, ${c}00 70%)`;
  });
  return <div style={{ position: "absolute", inset: 0, background: `${layers.join(", ")}, ${base}`, ...style }} />;
}

/** Flat color fill. */
export function Solid({ color, style }: { color: string; style?: CSSProperties }) {
  return <div style={{ position: "absolute", inset: 0, background: color, ...style }} />;
}

/** Soft spotlight vignette that keeps the eye on the center. */
export function Spotlight({ color = "rgba(255,255,255,0.10)", style }: { color?: string; style?: CSSProperties }) {
  const { width, height } = useVideoConfig();
  return <div style={{ position: "absolute", inset: 0, background: `radial-gradient(circle ${Math.max(width, height) * 0.5}px at 50% 40%, ${color}, transparent 70%)`, ...style }} />;
}

export interface GrainProps {
  /** Strength, 0–1. 0.05–0.1 reads as paper; more looks dirty. */
  opacity?: number;
  /** Grain size: the noise tile's width as a fraction of the short side. */
  size?: number;
  /** How the grain mixes with what's under it. "multiply" for light backgrounds, "screen" or "overlay" for dark ones. */
  blend?: CSSProperties["mixBlendMode"];
  seed?: number;
}

/**
 * Static paper grain over the whole frame: a tactile, printed feel for warm off-white
 * backgrounds. Put it last in a scene so it sits on top. It doesn't move,
 * so it never hides a dead hold from you or from lint.
 */
export function Grain({ opacity = 0.07, size = 0.24, blend = "multiply", seed = 3 }: GrainProps) {
  const { unit } = useFormat();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="${seed}" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>`;
  const tile = unit * size;
  return <div style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity, mixBlendMode: blend, backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, backgroundSize: `${tile}px ${tile}px` }} />;
}
