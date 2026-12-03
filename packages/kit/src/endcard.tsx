import { type CSSProperties, type ReactNode } from "react";
import { useFormat, toFrames, useVideoConfig, type Time } from "@fastmotion/core";
import { Animate } from "./animate.js";
import { WordBuild } from "./text.js";
import { useTheme } from "./theme.js";

/** Small rounded label ("iPhone", "Web", "ChatGPT"). */
export function Chip({ children, icon, size = 0.028, style }: { children: ReactNode; icon?: ReactNode; size?: number; style?: CSSProperties }) {
  const th = useTheme();
  const { unit } = useFormat();
  const fs = unit * size;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: fs * 0.45, padding: `${fs * 0.45}px ${fs * 0.95}px`, borderRadius: fs * 2, border: `1px solid ${th.colors.fg}33`, background: `${th.colors.fg}0d`, color: th.colors.fg, fontFamily: th.fonts.text, fontSize: fs, fontWeight: 500, whiteSpace: "nowrap", ...style }}>
      {icon}
      {children}
    </span>
  );
}

export interface EndCardProps {
  logo?: ReactNode;
  /** Headline; supports *accent*. */
  title?: string;
  subtitle?: string;
  chips?: ReactNode[];
  /** Store badges or buttons (pass official badge images for your own app). */
  badges?: ReactNode[];
  url?: string;
  delay?: Time;
  /** Color of *accent* words in the title. Default: dimmed foreground, readable on any background. */
  accentColor?: string;
}

/**
 * Closing card that builds up in about 1.5s: logo → title → chips → badges → URL.
 * Something new arrives every few frames, so it never reads as a static slide.
 */
export function EndCard({ logo, title, subtitle, chips = [], badges = [], url, delay = 0, accentColor }: EndCardProps) {
  const th = useTheme();
  const { unit } = useFormat();
  const { fps } = useVideoConfig();
  const d = toFrames(delay, fps);
  const at = (s: number) => d + Math.round(s * fps);
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: unit * 0.028 }}>
      {logo && (
        <Animate in="pop" delay={at(0)}>
          {logo}
        </Animate>
      )}
      {title && <WordBuild text={title} delay={at(0.18)} size={0.075} accentColor={accentColor ?? th.colors.muted} />}
      {subtitle && (
        <Animate in="rise" delay={at(0.5)}>
          <p style={{ margin: 0, fontFamily: th.fonts.text, fontSize: unit * 0.028, color: th.colors.muted, textAlign: "center" }}>{subtitle}</p>
        </Animate>
      )}
      {chips.length > 0 && (
        <div style={{ display: "flex", gap: unit * 0.012, flexWrap: "wrap", justifyContent: "center" }}>
          {chips.map((c, i) => (
            <Animate key={i} in="pop" delay={at(0.6 + i * 0.07)} inline>
              <Chip>{c}</Chip>
            </Animate>
          ))}
        </div>
      )}
      {badges.length > 0 && (
        <div style={{ display: "flex", gap: unit * 0.016 }}>
          {badges.map((b, i) => (
            <Animate key={i} in="up" delay={at(0.95 + i * 0.08)} inline>
              {b}
            </Animate>
          ))}
        </div>
      )}
      {url && (
        <Animate in="fade" delay={at(1.25)}>
          <p style={{ margin: 0, fontFamily: th.fonts.text, fontSize: unit * 0.026, color: th.colors.muted, letterSpacing: "0.01em" }}>{url}</p>
        </Animate>
      )}
    </div>
  );
}
