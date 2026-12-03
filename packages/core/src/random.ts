/**
 * Seeded randomness. Never use Math.random() in a composition: frames are rendered out of
 * order by parallel workers, so every value must be a pure function of (seed, frame).
 */
function hashString(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic value in [0, 1) for a seed (mulberry32 over a string hash). */
export function random(seed: string | number): number {
  let a = (typeof seed === "number" ? Math.floor(seed * 2654435761) : hashString(seed)) >>> 0;
  a = (a + 0x6d2b79f5) >>> 0;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Deterministic value in [min, max). */
export const randomRange = (seed: string | number, min: number, max: number) => min + random(seed) * (max - min);
