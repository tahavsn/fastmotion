/// <reference path="./modules.d.ts" />
/**
 * Fonts for compositions.
 *
 *   import { loadFont, fonts } from "@fastmotion/fonts";
 *   const display = loadFont(fonts.geist);          // → '"Geist Variable", system-ui, sans-serif'
 *   const brand = loadFont({ family: "Acme Sans", src: new URL("./acme.woff2", import.meta.url).href });
 *
 * Call loadFont at module top level. It holds the renderer (delayRender) until the font has
 * actually loaded, so no frame is ever captured in a fallback font.
 */
import { delayRender } from "@fastmotion/core";

export interface BundledFont {
  /** CSS family name the @font-face registers. */
  family: string;
  /** Fallback stack appended after the family. */
  fallback: string;
  /** Dynamic import of the font's CSS, so only the fonts you use are loaded. */
  load: () => Promise<unknown>;
  /** Weights to warm up, so the first frame using them is already correct. */
  weights: number[];
  /** Also warm up the italic of each weight. */
  italic?: boolean;
}

export interface CustomFont {
  family: string;
  /** URL of a .woff2/.woff/.ttf file. Use new URL("./file.woff2", import.meta.url).href. */
  src: string;
  /** A single weight ("700") or a variable range ("100 900"). Default "100 900". */
  weight?: string;
  style?: "normal" | "italic";
  fallback?: string;
}

const sans = `system-ui, -apple-system, "Segoe UI", sans-serif`;
const mono = `ui-monospace, "SF Mono", Menlo, monospace`;
const serif = `ui-serif, Georgia, serif`;
const all = [300, 400, 500, 600, 700, 800];

const font = (family: string, fallback: string, load: () => Promise<unknown>, weights = all, italic = false): BundledFont => ({ family, fallback, load, weights, italic });

/** Curated, open-source (SIL OFL) fonts that suit product motion. */
export const fonts = {
  inter: font("Inter Variable", sans, () => import("@fontsource-variable/inter")),
  geist: font("Geist Variable", sans, () => import("@fontsource-variable/geist")),
  geistMono: font("Geist Mono Variable", mono, () => import("@fontsource-variable/geist-mono"), [400, 500, 600]),
  manrope: font("Manrope Variable", sans, () => import("@fontsource-variable/manrope")),
  dmSans: font("DM Sans Variable", sans, () => import("@fontsource-variable/dm-sans")),
  plusJakartaSans: font("Plus Jakarta Sans Variable", sans, () => import("@fontsource-variable/plus-jakarta-sans")),
  spaceGrotesk: font("Space Grotesk Variable", sans, () => import("@fontsource-variable/space-grotesk"), [400, 500, 600, 700]),
  instrumentSans: font("Instrument Sans Variable", sans, () => import("@fontsource-variable/instrument-sans"), [400, 500, 600, 700]),
  /** Editorial serif with a true italic: use `fontStyle: "italic"` for a one-line accent. */
  instrumentSerif: font("Instrument Serif", serif, () => Promise.all([import("@fontsource/instrument-serif"), import("@fontsource/instrument-serif/400-italic.css")]), [400], true),
  jetbrainsMono: font("JetBrains Mono Variable", mono, () => import("@fontsource-variable/jetbrains-mono"), [400, 500, 700]),
  figtree: font("Figtree Variable", sans, () => import("@fontsource-variable/figtree")),
  outfit: font("Outfit Variable", sans, () => import("@fontsource-variable/outfit")),
  bricolageGrotesque: font("Bricolage Grotesque Variable", sans, () => import("@fontsource-variable/bricolage-grotesque")),
} satisfies Record<string, BundledFont>;

export type FontName = keyof typeof fonts;

const loaded = new Map<string, string>();

/** Load a bundled or custom font. Returns a CSS font-family value to use in styles. */
export function loadFont(f: BundledFont | CustomFont | FontName): string {
  const def = typeof f === "string" ? fonts[f] : f;
  if (!def) throw new Error(`Unknown font "${String(f)}". Available: ${Object.keys(fonts).join(", ")}`);
  const stack = `"${def.family}", ${def.fallback ?? sans}`;
  if (loaded.has(def.family) || typeof document === "undefined") return stack;
  loaded.set(def.family, stack);

  const done = delayRender(`font ${def.family}`);
  const ready =
    "load" in def
      ? def.load().then(() => Promise.all(def.weights.flatMap((w) => [`${w} 32px`, ...(def.italic ? [`italic ${w} 32px`] : [])]).map((f) => document.fonts.load(`${f} "${def.family}"`))))
      : new FontFace(def.family, `url(${JSON.stringify(def.src)})`, { weight: def.weight ?? "100 900", style: def.style ?? "normal" })
          .load()
          .then((face) => {
            document.fonts.add(face);
          });

  ready
    .then((r) => {
      // document.fonts.load resolves with [] when no face matched: the family name is wrong.
      if (Array.isArray(r) && r.every((faces) => Array.isArray(faces) && faces.length === 0)) {
        console.error(`fastmotion: font "${def.family}" loaded no faces. Check the family name.`);
      }
    })
    .catch((e: Error) => console.error(`fastmotion: failed to load font "${def.family}": ${e.message}`))
    .finally(done);
  return stack;
}
