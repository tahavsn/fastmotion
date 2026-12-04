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

export interface WordBuildProps extends TypeStyleProps {
  /** Supports *accent*, "\n" for a line break, and \u00A0 to keep two words together. */
  text: string;
  delay?: Time;
  /** Time between words. */
  stagger?: Time;
  preset?: Preset;
  /** All words leave together at this time. */
  outAt?: Time;
  outPreset?: Preset;
}

/** Headline that arrives word by word ("One → Endless → Endless creativity."). */
export function WordBuild({ text, delay = 0, stagger = "0.09s", preset = "rise", outAt, outPreset = "blur", accentColor, ...type }: WordBuildProps) {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const css = useTypeStyle(type);
  const accent = useAccent();
  const words = useMemo(() => parseWords(text), [text]);
  const d = toFrames(delay, fps);
  const s = toFrames(stagger, fps);
  const exit = useExit({ at: outAt, duration: "0.28s" });
  const align = type.align ?? "center";
  return (
    <p style={{ ...css, display: "flex", flexWrap: "wrap", justifyContent: align === "center" ? "center" : align === "right" ? "flex-end" : "flex-start", columnGap: "0.26em" }}>
      {words.map((w, i) => {
        if (w.br) return <span key={i} style={{ flexBasis: "100%", height: 0 }} />;
        const p = spring({ frame, fps, delay: d + i * s, ...SpringPresets.snappy });
        const enter = presetStyle(preset, p, (css.fontSize as number) * 0.5);
        const leave = exit > 0 ? presetStyle(outPreset, 1 - exit, (css.fontSize as number) * 0.3) : {};
        return (
          <span key={i} style={{ display: "inline-block", ...enter, ...leave, opacity: Number(enter.opacity ?? 1) * Number(leave.opacity ?? 1), color: w.accent ? (accentColor ?? accent) : undefined }}>
            {w.text}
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
