/**
 * Custom components. They're plain React styled with theme tokens, so the kit (ScatterGather,
 * Stagger, Camera, Cursor…) moves them like any built-in piece.
 */
import { useFormat, type Time } from "@fastmotion/core";
import { useTheme, usePress } from "@fastmotion/kit";

export function Notification({ from, text, color }: { from: string; text: string; color: string }) {
  const t = useTheme();
  const { unit } = useFormat();
  const fs = unit * 0.019;
  return (
    <div style={{ display: "flex", gap: fs * 0.7, alignItems: "center", width: unit * 0.36, padding: fs * 0.8, borderRadius: fs * 1.1, background: "rgba(28,28,32,0.92)", boxShadow: "0 20px 50px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.06) inset", fontFamily: t.fonts.text, color: "#fff" }}>
      <div style={{ flex: "none", width: fs * 2.1, height: fs * 2.1, borderRadius: fs * 0.55, background: color, display: "grid", placeItems: "center", fontWeight: 700, fontSize: fs * 0.95 }}>{from[0]}</div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: fs }}>{from}</div>
        <div style={{ fontSize: fs * 0.9, opacity: 0.7, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{text}</div>
      </div>
    </div>
  );
}

/** Primary button that squashes when the cursor clicks it at `pressAt`. */
export function PillButton({ label, pressAt, color }: { label: string; pressAt?: Time; color: string }) {
  const t = useTheme();
  const { unit } = useFormat();
  const press = usePress(pressAt);
  const fs = unit * 0.024;
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: fs * 0.45, padding: `${fs * 0.6}px ${fs * 1.3}px`, borderRadius: fs * 2, background: color, color: "#fff", fontFamily: t.fonts.text, fontWeight: 600, fontSize: fs, transform: `scale(${1 - 0.08 * press})`, boxShadow: `0 ${fs * 0.4}px ${fs * 1.4}px ${color}66` }}>
      <svg width={fs * 0.9} height={fs * 0.9} viewBox="0 0 24 24">
        <path d="M12 2 L14 10 L22 12 L14 14 L12 22 L10 14 L2 12 L10 10 Z" fill="#fff" />
      </svg>
      {label}
    </div>
  );
}
