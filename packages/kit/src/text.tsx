import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useFrame, useVideoConfig, useFormat, toFrames, interpolate, spring, Easing, random, SpringPresets, useCue, type Time } from "@fastmotion/core";
import { presetStyle, useEnter, useExit, type Preset } from "./animate.js";
import { useTheme, useAccent } from "./theme.js";

/* ------------------------------------------------------------------ markup */

export interface Token {
  text: string;
  accent: boolean;
  /** A forced line break ("\n" in the text). */
  br?: boolean;
}

/**
 * Split text into words. `*word*` or `*several words*` marks accent words, "\n" forces a
 * line break, and a non-breaking space (\u00A0) keeps two words together on one line.
 */
export function parseWords(text: string): Token[] {
  const out: Token[] = [];
  // Words are separated by ordinary spaces/tabs only, so U+00A0 stays inside a word.
  const re = /\n|\*([^*]+)\*|([^ \t\n*]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m[0] === "\n") out.push({ text: "", accent: false, br: true });
    else if (m[1]) for (const w of m[1].split(/[ \t]+/).filter(Boolean)) out.push({ text: w, accent: true });
    else out.push({ text: m[2]!, accent: false });
  }
  return out;
}

/** Split text into characters, keeping accent flags. */
function parseChars(text: string): Token[] {
  const out: Token[] = [];
  let accent = false;
  for (const ch of text) {
    if (ch === "*") {
      accent = !accent;
      continue;
    }
    out.push({ text: ch, accent });
  }
  return out;
}

interface TypeStyleProps {
  /** Font size as a fraction of the format's short side (0.085 ≈ 92px at 1080). */
  size?: number;
  weight?: number;
  color?: string;
  /** Color of `*accent*` words. Default: the scene accent. */
  accentColor?: string;
  align?: "left" | "center" | "right";
  font?: string;
  tracking?: number;
  lineHeight?: number;
  maxWidth?: string | number;
  style?: CSSProperties;
}

function useTypeStyle({ size = 0.085, weight = 700, color, align = "center", font, tracking, lineHeight = 1.06, maxWidth = "86%", style }: TypeStyleProps): CSSProperties {
  const t = useTheme();
  const { unit } = useFormat();
  return {
    fontFamily: font ?? t.fonts.display,
    fontSize: unit * size,
    fontWeight: weight,
    letterSpacing: `${tracking ?? t.displayTracking}em`,
    lineHeight,
    color: color ?? t.colors.fg,
    textAlign: align,
    maxWidth,
    margin: 0,
    textWrap: "balance",
    ...style,
  } as CSSProperties;
}

/* ------------------------------------------------------------------ WordBuild */

/** Centers of laid-out units relative to their <p>'s center, in px (layout px, unaffected by transforms). */
function useUnitCenters(enabled: boolean): [(i: number) => ((el: HTMLElement | null) => void) | undefined, Array<[number, number]>] {
  const els = useRef<Array<HTMLElement | null>>([]);
  const [centers, setCenters] = useState<Array<[number, number]>>([]);
  useLayoutEffect(() => {
    if (!enabled) return;
    const next = els.current.map((el): [number, number] => {
      const parent = el?.offsetParent as HTMLElement | null;
      if (!el || !parent) return [0, 0];
      return [el.offsetLeft + el.offsetWidth / 2 - parent.offsetWidth / 2, el.offsetTop + el.offsetHeight / 2 - parent.offsetHeight / 2];
    });
    if (next.length !== centers.length || next.some(([x, y], i) => Math.abs(x - centers[i]![0]) > 0.5 || Math.abs(y - centers[i]![1]) > 0.5)) setCenters(next);
  });
  return [(i) => (enabled ? (el) => void (els.current[i] = el) : undefined), centers];
}

export interface WordBuildProps extends TypeStyleProps {
  /** Supports *accent*, "\n" for a line break, and a non-breaking space (U+00A0) to keep two words together. */
  text: string;
  delay?: Time;
  /** Time between words (or letters, with `split="char"`). */
  stagger?: Time;
  preset?: Preset;
  /** Animate word by word (default) or letter by letter. Letters suit wordmarks and one-word reveals. */
  split?: "word" | "char";
  /**
   * Words start scattered across the frame and fly into the line: 0 = off, 1 = spread over
   * most of the frame. For an editorial hook: loose words gather into one sentence.
   */
  scatter?: number;
  /** With `scatter`: words appear in their scattered spots, then all fly into the line at this time. Omit to let each word fly in as it appears. */
  gatherAt?: Time;
  /** Arrival color: each word (or letter) lands in this color and settles to its own color over `flashFor`. A fresh, warm accent without coloring the whole line. */
  flash?: string;
  /** How long the arrival color takes to settle. */
  flashFor?: Time;
  /** Words leave at this time: all together, or one after another with `outStagger`. */
  outAt?: Time;
  outPreset?: Preset;
  /** Time between words leaving, in reading order. 0 = all together. */
  outStagger?: Time;
  seed?: string;
}

/**
 * Headline that arrives word by word ("One → Endless → Endless creativity."), or letter by
 * letter with `split="char"`. Add `scatter` for words that gather from across the frame,
 * `flash` for an arrival color that settles, and `outStagger` to leave word by word.
 */
export function WordBuild({ text, delay = 0, stagger = "0.09s", preset = "rise", split = "word", scatter = 0, gatherAt, flash, flashFor = "0.4s", outAt, outPreset = "blur", outStagger = 0, seed = "words", accentColor, ...type }: WordBuildProps) {
  const frame = useFrame();
  const { fps, width, height } = useVideoConfig();
  const css = useTypeStyle(type);
  const accent = useAccent();
  const words = useMemo(() => parseWords(text), [text]);
  const d = toFrames(delay, fps);
  const s = toFrames(stagger, fps);
  const os = toFrames(outStagger, fps);
  const out = outAt === undefined ? undefined : toFrames(outAt, fps);
  const exitLen = Math.max(1, Math.round(fps * 0.28));
  const flashLen = Math.max(1, toFrames(flashFor, fps));
  const fs = css.fontSize as number;
  const g = gatherAt === undefined ? undefined : toFrames(gatherAt, fps);
  const gather = g === undefined ? undefined : spring({ frame, fps, delay: g, ...SpringPresets.snappy });
  const align = type.align ?? "center";
  const base = String(css.color ?? "currentColor");
  const [measure, centers] = useUnitCenters(scatter > 0);

  // One animated unit: a word, or one letter of a word. `n` is its index in reading order.
  let n = 0;
  const unit = (content: string, accentWord: boolean, key: string | number) => {
    const i = n++;
    const start = d + i * s;
    const p = spring({ frame, fps, delay: start, ...SpringPresets.snappy });
    let style = presetStyle(preset, p, fs * 0.5);
    if (scatter > 0) {
      // Fly from a random spot inside the frame (around the line's center) to the word's place.
      const away = gather === undefined ? 1 - p : 1 - gather;
      const [cx, cy] = centers[i] ?? [0, 0];
      const dx = (random(`${seed}:${i}:x`) - 0.5) * 2 * 0.36 * width * scatter - cx;
      const dy = (random(`${seed}:${i}:y`) - 0.5) * 2 * 0.36 * height * scatter - cy;
      style = { ...style, transform: `translate(${dx * away}px, ${dy * away}px) ${style.transform ?? ""}`.trim() };
    }
    if (out !== undefined) {
      const x = interpolate(frame, [out + i * os, out + i * os + exitLen], [0, 1], { easing: Easing.in });
      if (x > 0) {
        const leave = presetStyle(outPreset, 1 - x, fs * 0.3);
        style = {
          ...style,
          ...leave,
          transform: [style.transform, leave.transform].filter(Boolean).join(" ") || undefined,
          filter: [style.filter, leave.filter].filter(Boolean).join(" ") || undefined,
          opacity: Number(style.opacity ?? 1) * Number(leave.opacity ?? 1),
        };
      }
    }
    const final = accentWord ? (accentColor ?? accent) : base;
    let color: string | undefined = accentWord ? final : undefined;
    if (flash) {
      // Fresh on arrival, settled once it has landed (after the gather, when there is one).
      const landed = g === undefined ? start : Math.max(start, g);
      const k = interpolate(frame, [landed + flashLen * 0.35, landed + flashLen], [1, 0], { easing: Easing.inOut });
      if (k > 0) color = `color-mix(in srgb, ${flash} ${Math.round(k * 100)}%, ${final})`;
    }
    return (
      <span key={key} ref={measure(i)} style={{ display: "inline-block", whiteSpace: "pre", ...style, color }}>
        {content}
      </span>
    );
  };

  return (
    <p style={{ ...css, position: "relative", display: "flex", flexWrap: "wrap", justifyContent: align === "center" ? "center" : align === "right" ? "flex-end" : "flex-start", columnGap: "0.26em" }}>
      {words.map((w, i) => {
        if (w.br) return <span key={i} style={{ flexBasis: "100%", height: 0 }} />;
        if (split === "word") return unit(w.text, w.accent, i);
        return (
          <span key={i} style={{ display: "inline-flex", whiteSpace: "nowrap" }}>
            {Array.from(w.text).map((ch, j) => unit(ch, w.accent, j))}
          </span>
        );
      })}
    </p>
  );
}

/* ------------------------------------------------------------------ WordSwap */

/** Measure the rendered widths of a list of nodes (re-measured every commit; fonts may load late). */
function useWidths(count: number): [(i: number) => (el: HTMLElement | null) => void, number[]] {
  const els = useRef<Array<HTMLElement | null>>([]);
  const [widths, setWidths] = useState<number[]>([]);
  useLayoutEffect(() => {
    const next = Array.from({ length: count }, (_, i) => els.current[i]?.offsetWidth ?? 0);
    if (next.some((w, i) => w !== widths[i])) setWidths(next);
  });
  return [(i) => (el) => void (els.current[i] = el), widths];
}

export interface WordSwapProps extends TypeStyleProps {
  /** Fixed text before the swapping slot. Supports *accent*. */
  prefix?: string;
  /** Words cycled through the slot; the last one stays. */
  words: ReactNode[];
  suffix?: string;
  /** How long each word stays. */
  each?: Time;
  delay?: Time;
}

/** "One AI tool to [Ask → Find → Summarize → do it all.]" The slot's width eases between words. */
export function WordSwap({ prefix, words, suffix, each = "0.6s", delay = 0, ...type }: WordSwapProps) {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const css = useTypeStyle(type);
  const accent = useAccent();
  const [measureRef, widths] = useWidths(words.length);
  const d = toFrames(delay, fps);
  const step = toFrames(each, fps);
  const swap = Math.max(4, Math.round(fps * 0.28));
  const local = frame - d;
  const idx = Math.max(0, Math.min(words.length - 1, Math.floor(local / step)));
  const sinceSwitch = local - idx * step;
  const t = idx === 0 ? 1 : interpolate(sinceSwitch, [0, swap], [0, 1], { easing: Easing.out });
  const prevW = widths[Math.max(0, idx - 1)] ?? 0;
  const width = interpolate(t, [0, 1], [prevW, widths[idx] ?? 0]);
  const fs = css.fontSize as number;
  const enter = useEnter({ delay: d });
  const prefixTokens = prefix ? parseWords(prefix) : [];

  const slotItem = (i: number) => {
    let y = 0;
    let o = 0;
    let blur = 0;
    if (i === idx) {
      y = (1 - t) * fs * 0.55;
      o = idx === 0 ? 1 : t;
      blur = (1 - t) * 8;
    } else if (i === idx - 1 && t < 1) {
      y = -t * fs * 0.55;
      o = 1 - t;
      blur = t * 8;
    }
    if (o <= 0) return null;
    return (
      <span key={i} style={{ position: "absolute", left: 0, top: 0, lineHeight: css.lineHeight, whiteSpace: "nowrap", transform: `translateY(${y}px)`, opacity: o, filter: blur ? `blur(${blur}px)` : undefined }}>
        {words[i]}
      </span>
    );
  };

  return (
    <p style={{ ...css, display: "flex", alignItems: "center", justifyContent: "center", flexWrap: "nowrap", gap: "0.26em", maxWidth: "none", ...presetStyle("rise", enter, fs * 0.4) }}>
      {prefixTokens.length > 0 && (
        <span style={{ whiteSpace: "nowrap", lineHeight: css.lineHeight }}>
          {prefixTokens.map((w, i) => (
            <span key={i} style={{ color: w.accent ? accent : undefined }}>
              {(i ? " " : "") + w.text}
            </span>
          ))}
        </span>
      )}
      {/* Fixed line box; every word sits at the same top, so baselines match the prefix. */}
      <span style={{ position: "relative", display: "inline-block", width, height: `${css.lineHeight}em` }}>
        {words.map((_, i) => slotItem(i))}
      </span>
      {suffix && <span>{suffix}</span>}
      {/* Invisible copies of every word, used only to measure their widths. */}
      <span aria-hidden style={{ position: "absolute", visibility: "hidden", pointerEvents: "none", whiteSpace: "nowrap", left: -99999 }}>
        {words.map((w, i) => (
          <span key={i} ref={measureRef(i)} style={{ display: "inline-block" }}>
            {w}
          </span>
        ))}
      </span>
    </p>
  );
}

/* ------------------------------------------------------------------ Typewriter */

export interface TypewriterProps extends TypeStyleProps {
  /** Text to type. Supports *accent* spans. */
  text: string;
  delay?: Time;
  /** Characters per second (average; timing varies slightly per key, like a human). */
  cps?: number;
  caret?: boolean;
  caretColor?: string;
  seed?: string;
  /** A soft key click per typed character. Default true. */
  sfx?: boolean;
}

/** Characters revealed per frame, with a human rhythm: small per-key jitter, pauses after punctuation. */
export function useTyped(text: string, { delay = 0, cps = 20, seed = "type" }: { delay?: Time; cps?: number; seed?: string }) {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const chars = useMemo(() => parseChars(text), [text]);
  const times = useMemo(() => {
    let acc = 0;
    return chars.map((c, i) => {
      const base = 1 / cps;
      let dt = base * (0.6 + 0.8 * random(`${seed}:${i}`));
      if (/[,.!?;:]/.test(chars[i - 1]?.text ?? "")) dt += base * 3;
      acc += dt;
      return acc;
    });
  }, [chars, cps, seed]);
  const t = (frame - toFrames(delay, fps)) / fps;
  let count = 0;
  while (count < times.length && times[count]! <= t) count++;
  const done = count >= chars.length;
  const doneAt = (times.at(-1) ?? 0) + toFrames(delay, fps) / fps;
  /** Frame (relative to the sequence) each character appears on. */
  const charFrames = times.map((s) => Math.round(s * fps) + toFrames(delay, fps));
  return { chars, count, done, typing: t >= 0 && !done, doneAt, t, charFrames };
}

/** Types text with a human rhythm and a caret; plays a key click per character. Use for prompts, search boxes, chat input. Lasts about text.length / cps seconds. */
export function Typewriter({ text, delay = 0, cps = 20, caret = true, caretColor, seed = "type", accentColor, sfx = true, ...type }: TypewriterProps) {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const css = useTypeStyle({ align: "left", ...type });
  const accent = useAccent();
  const { chars, count, typing, t, charFrames } = useTyped(text, { delay, cps, seed });
  const cue = useCue();
  if (sfx) chars.forEach((c, i) => c.text.trim() && cue("key", charFrames[i]!, { volume: 0.55 }));
  // Solid while typing; blinks at 1Hz when idle.
  const caretOn = typing || t < 0 || Math.floor((frame / fps) * 2) % 2 === 0;
  return (
    <p style={{ ...css, whiteSpace: "pre-wrap" }}>
      {chars.slice(0, count).map((c, i) => (
        <span key={i} style={{ color: c.accent ? (accentColor ?? accent) : undefined }}>
          {c.text}
        </span>
      ))}
      {caret && (
        <span
          style={{
            display: "inline-block",
            width: "0.07em",
            height: "1em",
            marginLeft: "0.04em",
            verticalAlign: "-0.12em",
            borderRadius: 2,
            background: caretColor ?? accent,
            opacity: caretOn ? 1 : 0,
          }}
        />
      )}
    </p>
  );
}

/* ------------------------------------------------------------------ BlurReveal */

export interface BlurRevealProps extends TypeStyleProps {
  text: string;
  delay?: Time;
  /** Time for the sweep to cross the whole line. */
  duration?: Time;
  outAt?: Time;
}

/** Characters sweep in left to right out of blur (the Peko look). */
export function BlurReveal({ text, delay = 0, duration = "0.7s", outAt, accentColor, ...type }: BlurRevealProps) {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const css = useTypeStyle(type);
  const accent = useAccent();
  const chars = useMemo(() => parseChars(text), [text]);
  const d = toFrames(delay, fps);
  const span = Math.max(1, toFrames(duration, fps));
  const per = span * 0.45;
  const exit = useExit({ at: outAt, duration: "0.35s" });
  return (
    <p style={{ ...css, whiteSpace: "pre-wrap" }}>
      {chars.map((c, i) => {
        const start = d + (i / Math.max(1, chars.length - 1)) * (span - per);
        const p = interpolate(frame, [start, start + per], [0, 1], { easing: Easing.out });
        const o = p * (1 - exit);
        return (
          <span key={i} style={{ opacity: o, filter: `blur(${(1 - p) * 14 + exit * 10}px)`, color: c.accent ? (accentColor ?? accent) : undefined }}>
            {c.text}
          </span>
        );
      })}
    </p>
  );
}

/* ------------------------------------------------------------------ Counter */

export interface CounterProps extends TypeStyleProps {
  from?: number;
  to: number;
  delay?: Time;
  duration?: Time;
  decimals?: number;
  prefix?: string;
  suffix?: string;
}

/** Number that counts up with an ease-out ("1.0× → 1.4×", "93/100"). */
export function Counter({ from = 0, to, delay = 0, duration = "0.9s", decimals = 0, prefix = "", suffix = "", ...type }: CounterProps) {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const css = useTypeStyle(type);
  const d = toFrames(delay, fps);
  const v = interpolate(frame, [d, d + Math.max(1, toFrames(duration, fps))], [from, to], { easing: Easing.out });
  return <p style={{ ...css, fontVariantNumeric: "tabular-nums" }}>{prefix + v.toFixed(decimals) + suffix}</p>;
}

/* ------------------------------------------------------------------ Underline */

/** Hand-drawn stroke that draws itself under inline content (Notion's "new"). */
export function Underline({ children, delay = 0, duration = "0.45s", color, thickness = 0.09 }: { children: ReactNode; delay?: Time; duration?: Time; color?: string; thickness?: number }) {
  const p = useEnter({ delay, duration, easing: Easing.inOut });
  const accent = useAccent();
  return (
    <span style={{ position: "relative", display: "inline-block" }}>
      {children}
      <svg viewBox="0 0 100 10" preserveAspectRatio="none" style={{ position: "absolute", left: "-2%", width: "104%", bottom: "-0.12em", height: "0.28em", overflow: "visible" }}>
        <path d="M1 6 C 25 2, 55 9, 99 4" fill="none" stroke={color ?? accent} strokeWidth={thickness * 100} strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - p} vectorEffect="non-scaling-stroke" style={{ strokeWidth: `${thickness}em` }} />
      </svg>
    </span>
  );
}
