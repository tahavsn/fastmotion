import { Easing, type EasingFn } from "./easing.js";

export type Extrapolate = "clamp" | "extend" | "identity";

export interface InterpolateOptions {
  easing?: EasingFn;
  extrapolateLeft?: Extrapolate;
  extrapolateRight?: Extrapolate;
}

/**
 * Map `input` from `inputRange` to `outputRange` (piecewise linear, then eased per segment).
 * Clamps on both sides by default: motion design almost always wants that.
 *
 *   interpolate(frame, [0, 12], [0, 1], { easing: Easing.out })
 */
export function interpolate(
  input: number,
  inputRange: readonly number[],
  outputRange: readonly number[],
  options: InterpolateOptions = {},
): number {
  if (inputRange.length !== outputRange.length) {
    throw new Error(`interpolate: inputRange (${inputRange.length}) and outputRange (${outputRange.length}) differ in length`);
  }
  if (inputRange.length < 2) throw new Error("interpolate: ranges need at least 2 points");
  for (let i = 1; i < inputRange.length; i++) {
    if (inputRange[i]! <= inputRange[i - 1]!) {
      throw new Error(`interpolate: inputRange must be strictly increasing, got [${inputRange.join(", ")}]`);
    }
  }

  const { easing = Easing.linear, extrapolateLeft = "clamp", extrapolateRight = "clamp" } = options;
  const last = inputRange.length - 1;

  if (input < inputRange[0]!) {
    if (extrapolateLeft === "clamp") return outputRange[0]!;
    if (extrapolateLeft === "identity") return input;
  }
  if (input > inputRange[last]!) {
    if (extrapolateRight === "clamp") return outputRange[last]!;
    if (extrapolateRight === "identity") return input;
  }

  let seg = 0;
  while (seg < last - 1 && input > inputRange[seg + 1]!) seg++;

  const inStart = inputRange[seg]!;
  const inEnd = inputRange[seg + 1]!;
  const outStart = outputRange[seg]!;
  const outEnd = outputRange[seg + 1]!;

  let t = (input - inStart) / (inEnd - inStart);
  // Easing only applies inside the range; extrapolation stays linear.
  if (t >= 0 && t <= 1) t = easing(t);
  return outStart + (outEnd - outStart) * t;
}

/** Linear blend between two numbers. */
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Clamp v to [min, max] (default 0–1). */
export const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
