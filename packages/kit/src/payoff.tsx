/** Payoff moments: things finishing, succeeding, celebrating. */
import { type CSSProperties, type ReactNode } from "react";
import { useFrame, useVideoConfig, useFormat, toFrames, interpolate, spring, Easing, random, SpringPresets, useCue, type Time } from "@fastmotion/core";
import { useEnter, presetStyle } from "./animate.js";
import { useTheme, useAccent } from "./theme.js";

/** Check mark that draws itself inside a filled circle. */
export function CheckCircle({ at = 0, size = 0.03, color, sfx = true }: { at?: Time; size?: number; color?: string; sfx?: boolean }) {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const { unit } = useFormat();
  const th = useTheme();
  const a = toFrames(at, fps);
  const cue = useCue();
  if (sfx) cue("tick", a);
  const fill = spring({ frame, fps, delay: a, ...SpringPresets.bouncy });
  const draw = interpolate(frame, [a + 2, a + 10], [0, 1], { easing: Easing.out });
  const d = unit * size;
  return (
    <svg width={d} height={d} viewBox="0 0 24 24" style={{ flex: "none", overflow: "visible" }}>
      <circle cx="12" cy="12" r="10.5" fill="none" stroke={th.colors.border} strokeWidth="1.5" />
      <circle cx="12" cy="12" r={11 * Math.max(0, fill)} fill={color ?? th.colors.success} />
      <path d="M7 12.5 L10.5 16 L17 8.5" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - draw} />
    </svg>
  );
}

/** Spinner for work in progress (deterministic rotation). */
export function Spinner({ size = 0.026, color }: { size?: number; color?: string }) {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const { unit } = useFormat();
  const th = useTheme();
  const d = unit * size;
  return (
    <svg width={d} height={d} viewBox="0 0 24 24" style={{ flex: "none", transform: `rotate(${(frame / fps) * 360 * 1.2}deg)` }}>
      <circle cx="12" cy="12" r="9" fill="none" stroke={th.colors.border} strokeWidth="2.5" />
      <path d="M12 3 A9 9 0 0 1 21 12" fill="none" stroke={color ?? th.colors.surfaceMuted} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export interface ChecklistItem {
  label: ReactNode;
  /** When this item completes. */
  doneAt: Time;
}

/** Steps that tick off one by one ("Building backend ✓ → Designing frontend ✓ …"). */
export function Checklist({ items, delay = 0, size = 0.034, style }: { items: ChecklistItem[]; delay?: Time; size?: number; style?: CSSProperties }) {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const { unit } = useFormat();
  const th = useTheme();
  const fs = unit * size;
  const enter = useEnter({ delay });
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: fs * 0.5, padding: fs * 0.9, borderRadius: fs * 0.8, background: th.colors.surface, boxShadow: "0 20px 60px rgba(0,0,0,0.12)", fontFamily: th.fonts.text, fontSize: fs, color: th.colors.surfaceFg, ...presetStyle("up", enter, fs * 2), ...style }}>
      {items.map((it, i) => {
        const done = frame >= toFrames(it.doneAt, fps);
        const prevDone = i === 0 || frame >= toFrames(items[i - 1]!.doneAt, fps);
        return (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: fs * 0.6, opacity: prevDone || done ? 1 : 0.45, fontWeight: prevDone && !done ? 600 : 500 }}>
            {done ? <CheckCircle at={it.doneAt} size={size * 1.1} /> : <Spinner size={size * 1.1} />}
            <span>{it.label}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Progress bar that fills from `from` to `to` (0–100) with an optional counting label. */
export function ProgressBar({ from = 0, to = 100, delay = 0, duration = "1s", width = 0.5, label = true, color, style }: { from?: number; to?: number; delay?: Time; duration?: Time; width?: number; label?: boolean; color?: string; style?: CSSProperties }) {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const { unit } = useFormat();
  const th = useTheme();
  const accent = useAccent();
  const d = toFrames(delay, fps);
  const v = interpolate(frame, [d, d + toFrames(duration, fps)], [from, to], { easing: Easing.inOut });
  const W = unit * width;
  const H = unit * 0.03;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: H * 0.6, width: W, ...style }}>
      {label && (
        <div style={{ fontFamily: th.fonts.display, fontSize: unit * 0.05, fontWeight: 600, color: color ?? accent, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.03em" }}>
          {Math.round(v)}
          <span style={{ opacity: 0.35 }}>/100</span>
        </div>
      )}
      <div style={{ width: "100%", height: H, borderRadius: H, background: "rgba(127,127,127,0.18)", overflow: "hidden" }}>
        <div style={{ width: `${v}%`, height: "100%", borderRadius: H, background: `linear-gradient(90deg, ${color ?? accent}88, ${color ?? accent})`, boxShadow: `0 0 ${H}px ${color ?? accent}66` }} />
      </div>
    </div>
  );
}

/** Notification-style toast that springs in ("Your app is ready!"). */
export function Toast({ children, icon, delay = 0, outAt, size = 0.034, style, sfx = true }: { children: ReactNode; icon?: ReactNode; delay?: Time; outAt?: Time; size?: number; style?: CSSProperties; sfx?: boolean }) {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const cue = useCue();
  if (sfx) cue("pop", toFrames(delay, fps));
  const { unit } = useFormat();
  const th = useTheme();
  const p = spring({ frame, fps, delay: toFrames(delay, fps), ...SpringPresets.bouncy });
  const out = outAt === undefined ? 0 : interpolate(frame, [toFrames(outAt, fps), toFrames(outAt, fps) + 8], [0, 1], { easing: Easing.in });
  const fs = unit * size;
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: fs * 0.55,
        padding: `${fs * 0.7}px ${fs * 1.1}px`,
        borderRadius: fs * 0.9,
        background: th.colors.surface,
        color: th.colors.surfaceFg,
        fontFamily: th.fonts.text,
        fontSize: fs,
        fontWeight: 500,
        boxShadow: "0 18px 50px rgba(0,0,0,0.16), 0 0 0 1px rgba(0,0,0,0.04)",
        transform: `translateY(${(1 - p) * -fs * 2 + out * -fs}px) scale(${0.85 + 0.15 * p})`,
        opacity: Math.min(1, p * 1.5) * (1 - out),
        ...style,
      }}
    >
      {icon ?? <CheckCircle at={delay} size={size * 1.1} sfx={false} />}
      {children}
    </div>
  );
}

/** Seeded confetti burst from a point (fraction of the stage). Pure physics per frame. */
export function Confetti({ at = 0, count = 70, x = 0.5, y = 0.5, colors, spread = 1, seed = "confetti", sfx = true }: { at?: Time; count?: number; x?: number; y?: number; colors?: string[]; spread?: number; seed?: string; sfx?: boolean }) {
  const frame = useFrame();
  const { fps, width, height } = useVideoConfig();
  const cue = useCue();
  if (sfx) cue("success", toFrames(at, fps));
  const { unit } = useFormat();
  const th = useTheme();
  const palette = colors ?? th.colors.accents;
  const t = (frame - toFrames(at, fps)) / fps;
  if (t < 0 || t > 2.6) return null;
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
      {Array.from({ length: count }, (_, i) => {
        const r = (k: string) => random(`${seed}:${i}:${k}`);
        const ang = r("a") * Math.PI * 2;
        const speed = unit * (0.6 + r("s") * 1.4) * spread;
        const vx = Math.cos(ang) * speed;
        const vy = Math.sin(ang) * speed - unit * 0.9;
        const drag = Math.exp(-2.2 * t);
        const px = width * x + (vx * (1 - drag)) / 2.2;
        const py = height * y + (vy * (1 - drag)) / 2.2 + 0.5 * unit * 1.6 * t * t;
        const rot = r("r") * 360 + t * (r("w") - 0.5) * 1400;
        const sz = unit * (0.008 + r("z") * 0.012);
        const o = interpolate(t, [0, 0.05, 1.8, 2.6], [0, 1, 1, 0]);
        return <div key={i} style={{ position: "absolute", left: px, top: py, width: sz, height: sz * (r("h") > 0.5 ? 0.45 : 1), borderRadius: r("c") > 0.7 ? "50%" : sz * 0.15, background: palette[i % palette.length], transform: `rotate(${rot}deg) rotateX(${rot * 1.3}deg)`, opacity: o }} />;
      })}
    </div>
  );
}
