/** The product's mark and wordmark. Replace with the real SVG logo. */
import { useFormat, useTheme } from "fastmotion";
import { brand } from "../theme.js";

export function Mark({ size = 0.09, color }: { size?: number; color?: string }) {
  const { unit } = useFormat();
  const d = unit * size;
  return (
    <svg width={d} height={d} viewBox="0 0 48 48" aria-label={brand.name}>
      <rect width="48" height="48" rx="13" fill={color ?? brand.primary} />
      <path d="M14 30 L22 18 L28 26 L34 16" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Wordmark({ size = 0.07 }: { size?: number }) {
  const { unit } = useFormat();
  const t = useTheme();
  return (
    <div style={{ display: "flex", alignItems: "center", gap: unit * size * 0.35 }}>
      <Mark size={size * 1.05} />
      <span style={{ fontFamily: t.fonts.display, fontWeight: 700, fontSize: unit * size, letterSpacing: "-0.04em", color: t.colors.fg }}>{brand.name}</span>
    </div>
  );
}
