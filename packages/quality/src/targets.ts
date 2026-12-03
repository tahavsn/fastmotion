/**
 * Pacing targets, calibrated on the reference set (Google Vids, LangEase, Peko, Apple Creator
 * Studio, Notion AI, a SaaS UI demo). Measured there:
 *   - longest hold mid-video: 1.0–2.5s (Notion's AI answer is the longest);
 *   - final hold (end card): 2.6–5s;
 *   - time in holds longer than 1s: 1–21%.
 * The Blitztask demo they replace: 9.3s mid-video hold, 69% held.
 */
export const targets = {
  /** A frame is an "event" when more than this fraction of pixels changes strongly. */
  eventFraction: 0.0003,
  /** …or when the mean change is above this (slow but large motion, e.g. camera drift). */
  eventMeanDiff: 0.6,
  /** Pixel change (0–255) that counts as "strong". */
  strongChange: 24,
  /** Analysis width in px; all metrics are measured at this size. */
  analysisWidth: 320,

  /** Holds longer than this are warnings. */
  holdWarn: 1.5,
  /** Holds longer than this are errors. */
  holdError: 2.5,
  /** A hold that runs to the end of the video (the end card) may last this long. */
  endHoldAllowed: 5,
  /** Max share of runtime spent in holds longer than 1s, not counting the end card's rest. */
  heldPctMax: 20,

  /** Text smaller than this (fraction of the short side) is a warning... */
  textWarn: 0.022,
  /** ...and smaller than this an error. 0.0167 ≈ 18px at 1080. */
  textError: 0.0167,
  /** Text closer to the frame edge than this (fraction of each dimension) is a warning. */
  edgeMargin: 0.03,
  /** A problem must persist this long to be reported (ignores entrances/exits mid-animation). */
  persist: 0.4,

  /** A scene cut further than this many frames from a beat is off-beat. */
  beatTolerance: 1,
} as const;

export type Targets = typeof targets;
