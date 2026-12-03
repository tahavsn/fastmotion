/**
 * Device frames drawn in HTML/CSS (no PNG mockups), so they stay sharp at any zoom.
 * Put rebuilt UI inside, or pass `media` (a screenshot or recording) as a fallback.
 */
import { type CSSProperties, type ReactNode } from "react";
import { useFormat } from "@fastmotion/core";

export interface DeviceProps {
  children?: ReactNode;
  /** Screenshot or video URL used as the screen when there are no children. */
  media?: string;
  /** Height as a fraction of the frame height (Phone) or width as a fraction of the frame width (Browser). */
  size?: number;
  style?: CSSProperties;
  screenStyle?: CSSProperties;
}

function Media({ src }: { src: string }) {
  const isVideo = /\.(mp4|webm|mov)$/i.test(src);
  const s: CSSProperties = { width: "100%", height: "100%", objectFit: "cover", display: "block" };
  // Video media is supported as a still poster for now; frame-accurate video layers are planned.
  return isVideo ? <video src={src} muted style={s} /> : <img src={src} style={s} alt="" />;
}

/**
 * Generic modern phone: 19.5:9 screen, thin bezel, camera pill. The screen's logical size is
 * 393×852 pt and children lay out in those units, then everything is scaled to `size`.
 */
export function Phone({ children, media, size = 0.78, style, screenStyle, dark = false }: DeviceProps & { dark?: boolean }) {
  const { height } = useFormat();
  const W = 393;
  const H = 852;
  const bezel = 14;
  const scale = (height * size) / (H + bezel * 2);
  return (
    <div style={{ width: (W + bezel * 2) * scale, height: (H + bezel * 2) * scale, ...style }}>
      <div
        style={{
          width: W + bezel * 2,
          height: H + bezel * 2,
          transform: `scale(${scale})`,
          transformOrigin: "0 0",
          borderRadius: 68,
          background: "linear-gradient(145deg, #2a2c31, #0c0d10 40%, #1c1d22)",
          padding: bezel,
          boxShadow: "0 0 0 2px #3a3c42 inset, 0 50px 120px rgba(0,0,0,0.45), 0 10px 30px rgba(0,0,0,0.3)",
          boxSizing: "border-box",
        }}
      >
        <div style={{ position: "relative", width: W, height: H, borderRadius: 55, overflow: "hidden", background: dark ? "#000" : "#fff", fontFamily: "system-ui, -apple-system, sans-serif", ...screenStyle }}>
          {children ?? (media ? <Media src={media} /> : null)}
          <div style={{ position: "absolute", top: 11, left: "50%", width: 124, height: 36, marginLeft: -62, borderRadius: 20, background: "#000", zIndex: 10 }} />
        </div>
      </div>
    </div>
  );
}

/** Status bar for a Phone screen (time, signal, battery), drawn in screen units. */
export function StatusBar({ time = "9:41", color = "#000" }: { time?: string; color?: string }) {
  return (
    <div style={{ height: 54, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 34px 0 46px", fontFamily: "system-ui, -apple-system, sans-serif", fontWeight: 600, fontSize: 17, color }}>
      <span>{time}</span>
      <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
        <svg width="18" height="12" viewBox="0 0 18 12">
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={i * 4.6} y={9 - i * 3} width="3.2" height={3 + i * 3} rx="1" fill={color} />
          ))}
        </svg>
        <svg width="27" height="13" viewBox="0 0 27 13">
          <rect x="0.5" y="0.5" width="23" height="12" rx="3.5" fill="none" stroke={color} opacity="0.4" />
          <rect x="2" y="2" width="19" height="9" rx="2" fill={color} />
          <rect x="24.5" y="4.5" width="1.6" height="4" rx="0.8" fill={color} opacity="0.4" />
        </svg>
      </span>
    </div>
  );
}

/** Desktop browser window with a minimal toolbar. Children lay out at 1440×900 CSS px. */
export function Browser({ children, media, size = 0.72, url = "", style, screenStyle, dark = false }: DeviceProps & { url?: string; dark?: boolean }) {
  const { width } = useFormat();
  const W = 1440;
  const H = 900;
  const bar = 60;
  const scale = (width * size) / W;
  const chrome = dark ? "#1d1e22" : "#f3f3f5";
  return (
    <div style={{ width: W * scale, height: (H + bar) * scale, ...style }}>
      <div style={{ width: W, height: H + bar, transform: `scale(${scale})`, transformOrigin: "0 0", borderRadius: 18, overflow: "hidden", background: chrome, boxShadow: "0 0 0 1px rgba(0,0,0,0.08), 0 50px 120px rgba(0,0,0,0.35)" }}>
        <div style={{ height: bar, display: "flex", alignItems: "center", gap: 9, padding: "0 20px" }}>
          {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
            <span key={c} style={{ width: 13, height: 13, borderRadius: "50%", background: c }} />
          ))}
          {url && (
            <div style={{ margin: "0 auto", minWidth: 420, padding: "7px 18px", borderRadius: 9, background: dark ? "#2b2c31" : "#fff", color: dark ? "#aaa" : "#666", fontFamily: "system-ui, sans-serif", fontSize: 24, textAlign: "center" }}>{url}</div>
          )}
        </div>
        <div style={{ position: "relative", width: W, height: H, overflow: "hidden", background: dark ? "#111" : "#fff", fontFamily: "system-ui, -apple-system, sans-serif", ...screenStyle }}>{children ?? (media ? <Media src={media} /> : null)}</div>
      </div>
    </div>
  );
}
