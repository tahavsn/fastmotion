/**
 * Easing functions map progress t in [0, 1] to eased progress.
 * All are pure, so the same frame always produces the same value.
 */
export type EasingFn = (t: number) => number;

/** CSS-style cubic-bezier, solved with Newton-Raphson plus a bisection fallback. */
export function bezier(x1: number, y1: number, x2: number, y2: number): EasingFn {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;

  const sampleX = (s: number) => ((ax * s + bx) * s + cx) * s;
  const sampleY = (s: number) => ((ay * s + by) * s + cy) * s;
  const slopeX = (s: number) => (3 * ax * s + 2 * bx) * s + cx;

  const solveX = (x: number) => {
    let s = x;
    for (let i = 0; i < 8; i++) {
      const err = sampleX(s) - x;
      if (Math.abs(err) < 1e-7) return s;
      const d = slopeX(s);
      if (Math.abs(d) < 1e-7) break;
      s -= err / d;
    }
    let lo = 0;
    let hi = 1;
    s = x;
    while (lo < hi) {
      const v = sampleX(s);
      if (Math.abs(v - x) < 1e-7) return s;
      if (x > v) lo = s;
      else hi = s;
      s = (hi - lo) / 2 + lo;
      if (hi - lo < 1e-9) break;
    }
    return s;
  };

  return (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return sampleY(solveX(t));
  };
}

/** Easing curves for interpolate(): standard (UI default), out (entrances), in (exits), inOut (moves), snap (whips), back (overshoot), linear, bezier(x1, y1, x2, y2). */
export const Easing = {
  linear: ((t) => t) as EasingFn,
  /** Default UI ease. Quick start, soft landing. */
  standard: bezier(0.2, 0, 0, 1),
  /** Expressive ease-out for entrances; most of the travel happens early. */
  out: bezier(0.16, 1, 0.3, 1),
  /** Ease-in for exits. */
  in: bezier(0.7, 0, 0.84, 0),
  inOut: bezier(0.65, 0, 0.35, 1),
  /** Fast snap used for cuts and whips. */
  snap: bezier(0.9, 0, 0.1, 1),
  /** Small overshoot, for "pop" entrances. */
  back: bezier(0.34, 1.56, 0.64, 1),
  bezier,
} as const;
