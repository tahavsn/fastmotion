/**
 * Components for AI-assistant scenes, following the Notion AI reference: chat crop + mascot,
 * "Thinking…", cycling status, streamed answer, voice input.
 */
import { useMemo, type CSSProperties, type ReactNode } from "react";
import { useFrame, useVideoConfig, useFormat, toFrames, interpolate, Easing, random, type Time } from "@fastmotion/core";
import { useEnter, presetStyle } from "./animate.js";
import { useTheme, useAccent } from "./theme.js";

/* ------------------------------------------------------------------ Orb */

export interface OrbProps {
  /** Diameter as a fraction of the format's short side. */
  size?: number;
  colors?: string[];
  /** 0–1: how much it pulses (e.g. while "speaking"). */
  energy?: number;
  delay?: Time;
  style?: CSSProperties;
}

/** Living gradient orb, for an assistant like Lena. Rotates slowly and breathes with `energy`. */
export function Orb({ size = 0.12, colors = ["#ff5f6d", "#ffc371", "#3ad59f", "#3b82f6", "#a855f7", "#ff5f6d"], energy = 0, delay = 0, style }: OrbProps) {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const { unit } = useFormat();
  const p = useEnter({ delay });
  const t = frame / fps;
  const d = unit * size;
  const pulse = 1 + energy * 0.06 * Math.sin(t * 9) + energy * 0.03 * Math.sin(t * 23 + 1);
  return (
    <div style={{ width: d, height: d, transform: `scale(${(0.5 + 0.5 * p) * pulse})`, opacity: Math.min(1, p * 1.5), ...style }}>
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: "50%",
          background: `conic-gradient(from ${t * 70}deg, ${colors.join(", ")})`,
          filter: `blur(${d * 0.012}px) saturate(1.15)`,
          boxShadow: `0 ${d * 0.08}px ${d * 0.35}px rgba(0,0,0,0.25)`,
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div style={{ position: "absolute", inset: 0, borderRadius: "50%", background: `radial-gradient(circle at 35% 30%, rgba(255,255,255,0.75), rgba(255,255,255,0) 45%)` }} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Chat */

export interface BubbleProps {
  role?: "user" | "assistant";
  children: ReactNode;
  delay?: Time;
  /** Size of body text as a fraction of the short side. */
  size?: number;
  style?: CSSProperties;
}

/** Chat message. role "user" = grey bubble on the right; "assistant" = plain text on the left. Enters with a pop. */
export function ChatBubble({ role = "user", children, delay = 0, size = 0.034, style }: BubbleProps) {
  const t = useTheme();
  const { unit } = useFormat();
  const p = useEnter({ delay });
  const user = role === "user";
  const fs = unit * size;
  return (
    <div
      style={{
        alignSelf: user ? "flex-end" : "flex-start",
        maxWidth: "82%",
        padding: user ? `${fs * 0.55}px ${fs * 0.8}px` : 0,
        borderRadius: fs * 1.0,
        background: user ? "rgba(15,17,21,0.06)" : "transparent",
        color: t.colors.surfaceFg,
        fontFamily: t.fonts.text,
        fontSize: fs,
        lineHeight: 1.4,
        transformOrigin: user ? "100% 100%" : "0 0",
        ...presetStyle(user ? "pop" : "up", p, fs),
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/** "Thinking…" with a light shimmer sweeping across it. */
export function Thinking({ label = "Thinking", delay = 0, size = 0.03, style }: { label?: string; delay?: Time; size?: number; style?: CSSProperties }) {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const { unit } = useFormat();
  const th = useTheme();
  const p = useEnter({ delay });
  const sweep = ((frame / fps) * 1.4) % 1.6;
  return (
    <span
      style={{
        fontFamily: th.fonts.text,
        fontSize: unit * size,
        fontWeight: 500,
        backgroundImage: `linear-gradient(90deg, ${th.colors.surfaceMuted} ${(sweep - 0.3) * 100}%, ${th.colors.surfaceFg} ${sweep * 100}%, ${th.colors.surfaceMuted} ${(sweep + 0.3) * 100}%)`,
        WebkitBackgroundClip: "text",
        backgroundClip: "text",
        color: "transparent",
        opacity: Math.min(1, p * 1.4),
        ...style,
      }}
    >
      {label}
      {".".repeat(1 + (Math.floor((frame / fps) * 3) % 3))}
    </span>
  );
}

export interface StatusItem {
  icon?: ReactNode;
  text: string;
}

/** Status line that swaps every `each` ("Scanning Notion… → Scanning Slack…"). */
export function StatusCycle({ items, each = "0.6s", delay = 0, size = 0.03, style }: { items: StatusItem[]; each?: Time; delay?: Time; size?: number; style?: CSSProperties }) {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const { unit } = useFormat();
  const th = useTheme();
  const d = toFrames(delay, fps);
  const step = Math.max(1, toFrames(each, fps));
  const local = frame - d;
  if (local < 0) return null;
  const idx = Math.min(items.length - 1, Math.floor(local / step));
  const since = local - idx * step;
  const t = interpolate(since, [0, Math.min(step, fps * 0.25)], [0, 1], { easing: Easing.out });
  const fs = unit * size;
  const row = (item: StatusItem, y: number, o: number) => (
    <div style={{ position: "absolute", left: 0, top: 0, display: "flex", alignItems: "center", gap: fs * 0.5, whiteSpace: "nowrap", transform: `translateY(${y}px)`, opacity: o }}>
      {item.icon && <span style={{ display: "inline-flex", width: fs * 1.1, height: fs * 1.1 }}>{item.icon}</span>}
      <span>{item.text}</span>
    </div>
  );
  return (
    <div style={{ position: "relative", height: fs * 1.4, fontFamily: th.fonts.text, fontSize: fs, color: th.colors.surfaceMuted, overflow: "hidden", ...style }}>
      {idx > 0 && t < 1 && row(items[idx - 1]!, -t * fs * 1.2, 1 - t)}
      {row(items[idx]!, (1 - t) * fs * 1.2, t)}
    </div>
  );
}

/** Answer that streams in word by word, each word fading up as it arrives. */
export function StreamText({ text, delay = 0, wps = 14, size = 0.032, style }: { text: string; delay?: Time; wps?: number; size?: number; style?: CSSProperties }) {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const { unit } = useFormat();
  const th = useTheme();
  const words = useMemo(() => text.split(/(\s+)/), [text]);
  const t = (frame - toFrames(delay, fps)) / fps;
  let wi = 0;
  return (
    <p style={{ margin: 0, fontFamily: th.fonts.text, fontSize: unit * size, lineHeight: 1.45, color: th.colors.surfaceFg, whiteSpace: "pre-wrap", ...style }}>
      {words.map((w, i) => {
        if (/^\s+$/.test(w)) return w.includes("\n") ? w : " ";
        const at = wi++ / wps;
        const o = interpolate(t, [at, at + 0.18], [0, 1]);
        if (o <= 0) return null;
        return (
          <span key={i} style={{ opacity: o }}>
            {w}
          </span>
        );
      })}
    </p>
  );
}

/** Voice input bars driven by seeded noise; `level` 0–1 sets loudness. */
export function VoiceWave({ bars = 28, level = 1, delay = 0, width = 0.32, height = 0.08, color, style }: { bars?: number; level?: number; delay?: Time; width?: number; height?: number; color?: string; style?: CSSProperties }) {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const { unit } = useFormat();
  const accent = useAccent();
  const p = useEnter({ delay });
  const t = frame / fps;
  const W = unit * width;
  const H = unit * height;
  const bw = W / (bars * 1.8);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: bw * 0.8, width: W, height: H, opacity: Math.min(1, p * 1.5), ...style }}>
      {Array.from({ length: bars }, (_, i) => {
        const ph = random(`wave:${i}`) * Math.PI * 2;
        const env = Math.sin((i / (bars - 1)) * Math.PI) * 0.7 + 0.3;
        const n = 0.5 + 0.25 * Math.sin(t * 11 + ph) + 0.25 * Math.sin(t * 17.3 + ph * 2.1);
        const h = Math.max(bw, H * env * n * level * p);
        return <div key={i} style={{ width: bw, height: h, borderRadius: bw, background: color ?? accent }} />;
      })}
    </div>
  );
}
