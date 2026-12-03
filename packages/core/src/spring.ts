/**
 * Frame-deterministic damped spring. It is solved in closed form, so seeking straight to any
 * frame gives the same value as playing through to it.
 */
export interface SpringConfig {
  /** Stiffness k. Higher means faster. */
  stiffness?: number;
  /** Damping c. Lower means more bounce. */
  damping?: number;
  mass?: number;
  /** Initial velocity in units per second (the spring travels 0 → 1). */
  velocity?: number;
}

export const SpringPresets = {
  /** Crisp UI settle, almost no overshoot. The default. */
  snappy: { stiffness: 260, damping: 28, mass: 1 },
  /** Gentle and smooth, for large camera moves. */
  smooth: { stiffness: 120, damping: 22, mass: 1 },
  /** Visible bounce, for pops, toasts and badges. */
  bouncy: { stiffness: 300, damping: 14, mass: 1 },
  /** Heavy and slow, for big cards and devices. */
  heavy: { stiffness: 140, damping: 26, mass: 1.6 },
} satisfies Record<string, SpringConfig>;

export interface SpringOptions extends SpringConfig {
  frame: number;
  fps: number;
  /** Delay in frames before the spring starts. */
  delay?: number;
  from?: number;
  to?: number;
}

/** Position of a 0→1 spring at time t (seconds). */
function springAt(t: number, { stiffness = 260, damping = 28, mass = 1, velocity = 0 }: SpringConfig): number {
  if (t <= 0) return 0;
  const w0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  const x0 = -1; // displacement from target
  const v0 = velocity;

  let x: number;
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    x = Math.exp(-zeta * w0 * t) * (x0 * Math.cos(wd * t) + ((v0 + zeta * w0 * x0) / wd) * Math.sin(wd * t));
  } else if (zeta === 1) {
    x = Math.exp(-w0 * t) * (x0 + (v0 + w0 * x0) * t);
  } else {
    const s = w0 * Math.sqrt(zeta * zeta - 1);
    const r1 = -zeta * w0 + s;
    const r2 = -zeta * w0 - s;
    const c2 = (v0 - r1 * x0) / (r2 - r1);
    const c1 = x0 - c2;
    x = c1 * Math.exp(r1 * t) + c2 * Math.exp(r2 * t);
  }
  return 1 + x;
}

/** Damped spring from `from` to `to` (default 0 → 1), starting `delay` frames into the sequence. Pure function of the frame. Use SpringPresets: snappy (UI, default), smooth (camera), bouncy (pops), heavy (devices). */
export function spring({ frame, fps, delay = 0, from = 0, to = 1, ...config }: SpringOptions): number {
  const merged = { ...SpringPresets.snappy, ...config };
  const p = springAt((frame - delay) / fps, merged);
  return from + (to - from) * p;
}

/**
 * Number of frames until the spring stays within `threshold` of its target.
 * Use this to size sequences so a scene never cuts while something is still moving.
 */
export function springDuration(fps: number, config: SpringConfig = {}, threshold = 0.002): number {
  const merged = { ...SpringPresets.snappy, ...config };
  const maxFrames = fps * 10;
  let settledSince = -1;
  for (let f = 0; f <= maxFrames; f++) {
    const off = Math.abs(1 - springAt(f / fps, merged));
    if (off < threshold) {
      if (settledSince < 0) settledSince = f;
      if (f - settledSince >= Math.ceil(fps / 10)) return settledSince;
    } else {
      settledSince = -1;
    }
  }
  return maxFrames;
}
