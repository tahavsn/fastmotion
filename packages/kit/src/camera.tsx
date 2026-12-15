/**
 * Camera moves over a "world" of content: push in on an element, pan, tilt, pull back.
 *
 *   <Camera keys={[
 *     { at: 0, zoom: 1 },
 *     { at: "0.6s", focus: "plan-button", zoom: 2.2 },
 *     { at: "1.8s", zoom: 1, rotateX: 8 },
 *   ]}>
 *     <Phone>… <Anchor id="plan-button"><Button/></Anchor> …</Phone>
 *   </Camera>
 *
 * Each key starts a move at `at` that takes `duration` (default 0.7s) on its easing.
 */
import { createContext, useContext, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useFrame, useVideoConfig, toFrames, interpolate, Easing, type Time, type EasingFn } from "@fastmotion/core";

export interface Pose {
  /** World point at screen center. Default: center of the stage. */
  x: number;
  y: number;
  zoom: number;
  rotateX: number;
  rotateY: number;
  rotateZ: number;
}

export interface CameraKey extends Partial<Pose> {
  at: Time;
  /** Center on an <Anchor id>. Overrides x/y. */
  focus?: string;
  /** Fraction of the anchor's size to offset the focus point, e.g. { dx: 0.3 }. */
  dx?: number;
  dy?: number;
  /** Zoom so the anchor fills this fraction of the screen's width (overrides zoom). */
  fit?: number;
  /** Bend the path perpendicular to travel. 0.15 bows by 15% of the distance at halfway. */
  arc?: number;
  /** Limit zoom to keep the focused box inside both axes at rest, before tilt. Fraction per edge, 0 to <0.5. */
  safeInset?: number;
  duration?: Time;
  easing?: EasingFn;
}

export interface AnchorRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface CameraState {
  zoom: number;
  anchors: Record<string, AnchorRect>;
}

const CameraContext = createContext<CameraState>({ zoom: 1, anchors: {} });

/** Current camera zoom; use it to keep overlays (cursor, labels) a constant size on screen. */
export const useCameraZoom = () => useContext(CameraContext).zoom;

/** World-space rect of an anchor inside the nearest Camera (undefined until measured). */
export const useAnchorRect = (id: string): AnchorRect | undefined => useContext(CameraContext).anchors[id];

/** All anchors measured by the nearest Camera, in world space. */
export const useAnchors = (): Record<string, AnchorRect> => useContext(CameraContext).anchors;

/** Marks an element the camera or cursor can target by id. Set protect to lint the entire box for cropping, including during zooms. */
export function Anchor({ id, children, style, inline, protect }: { id: string; protect?: boolean; children?: ReactNode; style?: CSSProperties; inline?: boolean }) {
  return (
    <div data-fm-anchor={id} data-fm-protect={protect || undefined} style={{ display: inline ? "inline-block" : undefined, ...style }}>
      {children}
    </div>
  );
}

function sameAnchors(a: Record<string, AnchorRect>, b: Record<string, AnchorRect>) {
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  return ka.every((k) => {
    const p = a[k]!;
    const q = b[k];
    return q && Math.abs(p.x - q.x) < 0.01 && Math.abs(p.y - q.y) < 0.01 && Math.abs(p.w - q.w) < 0.01 && Math.abs(p.h - q.h) < 0.01;
  });
}

/**
 * Measure anchors in untransformed world coordinates. Camera transforms are cleared just for
 * the read and restored in the same synchronous layout pass, so nothing is painted in between.
 */
function measureAnchors(outer: HTMLElement, world: HTMLElement): Record<string, AnchorRect> {
  const saved = [outer.style.transform, world.style.transform];
  outer.style.transform = "none";
  world.style.transform = "none";
  const base = world.getBoundingClientRect();
  // Ancestors may be scaled too (the studio scales the stage to fit the window), so convert
  // screen pixels back to stage pixels.
  const k = world.offsetWidth ? base.width / world.offsetWidth : 1;
  const out: Record<string, AnchorRect> = {};
  world.querySelectorAll<HTMLElement>("[data-fm-anchor]").forEach((el) => {
    const r = el.getBoundingClientRect();
    out[el.dataset.fmAnchor!] = { x: (r.left - base.left) / k, y: (r.top - base.top) / k, w: r.width / k, h: r.height / k };
  });
  outer.style.transform = saved[0]!;
  world.style.transform = saved[1]!;
  return out;
}

export interface CameraProps {
  keys?: CameraKey[];
  children: ReactNode;
  /** Perspective for 3D tilts, in px. */
  perspective?: number;
  style?: CSSProperties;
}

/** Moves over its children like a camera: each key starts a move at `at` toward `focus` (an <Anchor id>) with `fit` (anchor fills this fraction of the screen width) or `zoom`, plus 3D tilts. Put the cursor inside the same Camera. */
export function Camera({ keys = [], children, perspective = 2200, style }: CameraProps) {
  const frame = useFrame();
  const { fps, width, height } = useVideoConfig();
  const outer = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const [anchors, setAnchors] = useState<Record<string, AnchorRect>>({});

  useLayoutEffect(() => {
    if (!outer.current || !world.current) return;
    const next = measureAnchors(outer.current, world.current);
    if (!sameAnchors(next, anchors)) setAnchors(next);
  });

  const home: Pose = { x: width / 2, y: height / 2, zoom: 1, rotateX: 0, rotateY: 0, rotateZ: 0 };
  const target = (k: CameraKey, prev: Pose): Pose => {
    const a = k.focus ? anchors[k.focus] : undefined;
    let zoom = k.zoom ?? prev.zoom;
    if (a && a.w > 0 && k.fit) zoom = (width * k.fit) / a.w;
    if (a && k.safeInset !== undefined && a.w > 0 && a.h > 0) {
      if (!(k.safeInset >= 0 && k.safeInset < .5)) throw new RangeError("Camera safeInset must be in [0, 0.5)");
      const room = 1 - 2 * k.safeInset;
      zoom = Math.min(zoom, width * room / (a.w * (1 + 2 * Math.abs(k.dx ?? 0))),
        height * room / (a.h * (1 + 2 * Math.abs(k.dy ?? 0))));
    }
    return {
      x: a ? a.x + a.w * (0.5 + (k.dx ?? 0)) : (k.x ?? prev.x),
      y: a ? a.y + a.h * (0.5 + (k.dy ?? 0)) : (k.y ?? prev.y),
      zoom,
      rotateX: k.rotateX ?? prev.rotateX,
      rotateY: k.rotateY ?? prev.rotateY,
      rotateZ: k.rotateZ ?? prev.rotateZ,
    };
  };

  // Walk the keys in order; each move eases from wherever the previous move left the camera.
  const sorted = [...keys].sort((p, q) => toFrames(p.at, fps) - toFrames(q.at, fps));
  let pose = home;
  for (let i = 0; i < sorted.length; i++) {
    const k = sorted[i]!;
    const start = toFrames(k.at, fps);
    if (frame < start) break;
    const dest = target(k, pose);
    const dur = i === 0 && start === 0 && k.duration === undefined ? 0 : Math.max(1, toFrames(k.duration ?? "0.7s", fps));
    const t = dur === 0 ? 1 : interpolate(frame, [start, start + dur], [0, 1], { easing: k.easing ?? Easing.inOut });
    // Interpolate zoom in log space, so zooming 1→4 feels even rather than front-loaded.
    const bend = 4 * t * (1 - t) * (k.arc ?? 0);
    pose = {
      x: pose.x + (dest.x - pose.x) * t - (dest.y - pose.y) * bend,
      y: pose.y + (dest.y - pose.y) * t + (dest.x - pose.x) * bend,
      zoom: Math.exp(Math.log(pose.zoom) + (Math.log(dest.zoom) - Math.log(pose.zoom)) * t),
      rotateX: pose.rotateX + (dest.rotateX - pose.rotateX) * t,
      rotateY: pose.rotateY + (dest.rotateY - pose.rotateY) * t,
      rotateZ: pose.rotateZ + (dest.rotateZ - pose.rotateZ) * t,
    };
  }

  const worldTransform = `translate(${width / 2}px, ${height / 2}px) scale(${pose.zoom}) translate(${-pose.x}px, ${-pose.y}px)`;
  const tilt = `perspective(${perspective}px) rotateX(${pose.rotateX}deg) rotateY(${pose.rotateY}deg) rotateZ(${pose.rotateZ}deg)`;

  return (
    <CameraContext.Provider value={{ zoom: pose.zoom, anchors }}>
      <div ref={outer} style={{ position: "absolute", inset: 0, transform: tilt, transformStyle: "preserve-3d", ...style }}>
        <div ref={world} style={{ position: "absolute", left: 0, top: 0, width, height, transformOrigin: "0 0", transform: worldTransform }}>
          {children}
        </div>
      </div>
    </CameraContext.Provider>
  );
}
