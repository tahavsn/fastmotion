/**
 * Preview studio served by `fastmotion dev`. It plays in real time, scrubs, steps frames and
 * switches formats.
 *
 * Keys: Space play/pause · ←/→ one frame · Shift+←/→ one second · Home/End · L loop · 1/2/3 speed
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Composition } from "./composition.js";
import type { VideoConfig } from "./context.js";

const ui = {
  bg: "#0e0e11",
  panel: "#17171c",
  line: "#2a2a31",
  text: "#e8e8ea",
  dim: "#8a8a93",
  accent: "#5b7cff",
};

function Btn({ on, children, onClick, title }: { on?: boolean; children: ReactNode; onClick: () => void; title?: string }) {
  return (
    <button
      title={title}
      onClick={onClick}
      style={{ background: on ? ui.accent : "transparent", color: on ? "#fff" : ui.text, border: `1px solid ${on ? ui.accent : ui.line}`, borderRadius: 7, padding: "5px 10px", font: "500 12px system-ui", cursor: "pointer" }}
    >
      {children}
    </button>
  );
}

function readFrameFromUrl(max: number): number {
  const f = Number(new URLSearchParams(location.search).get("f"));
  return Number.isFinite(f) ? Math.min(Math.max(0, Math.round(f)), max - 1) : 0;
}

export function Studio({ comp, config, renderStage }: { comp: Composition; config: VideoConfig; renderStage: (frame: number) => ReactNode }) {
  const total = config.durationInFrames;
  const [frame, setFrame] = useState(() => readFrameFromUrl(total));
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [vp, setVp] = useState({ w: window.innerWidth, h: window.innerHeight });
  const frameRef = useRef(frame);
  frameRef.current = frame;

  useEffect(() => {
    const onResize = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const startFrame = frameRef.current >= total - 1 ? 0 : frameRef.current;
    const t0 = performance.now();
    const tick = (now: number) => {
      let f = startFrame + Math.floor(((now - t0) / 1000) * config.fps * speed);
      if (f >= total) {
        if (!loop) {
          setFrame(total - 1);
          setPlaying(false);
          return;
        }
        f %= total;
      }
      setFrame(f);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, loop, speed, total, config.fps]);

  // Remember the paused frame in the URL, so a reload (or hot update) lands on the same spot.
  useEffect(() => {
    if (playing) return;
    const p = new URLSearchParams(location.search);
    p.set("f", String(frame));
    history.replaceState(null, "", `?${p}`);
  }, [frame, playing]);

  const seek = useCallback(
    (f: number) => {
      setPlaying(false);
      setFrame(Math.min(total - 1, Math.max(0, f)));
    },
    [total],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT" && e.key !== " ") return;
      const step = e.shiftKey ? config.fps : 1;
      if (e.key === " ") setPlaying((p) => !p);
      else if (e.key === "ArrowRight") seek(frameRef.current + step);
      else if (e.key === "ArrowLeft") seek(frameRef.current - step);
      else if (e.key === "Home") seek(0);
      else if (e.key === "End") seek(total - 1);
      else if (e.key.toLowerCase() === "l") setLoop((l) => !l);
      else if (e.key === "1") setSpeed(0.25);
      else if (e.key === "2") setSpeed(0.5);
      else if (e.key === "3") setSpeed(1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [seek, total, config.fps]);

  const switchFormat = (name: string) => {
    const p = new URLSearchParams(location.search);
    p.set("format", name);
    p.set("f", String(frame));
    location.search = `?${p}`;
  };

  const barH = 92;
  const scale = Math.min((vp.w - 48) / config.width, (vp.h - barH - 48) / config.height, 1);
  const w = config.width * scale;
  const h = config.height * scale;
  const sec = (f: number) => (f / config.fps).toFixed(2);
  const page: CSSProperties = { position: "fixed", inset: 0, background: ui.bg, color: ui.text, font: "13px system-ui", display: "flex", flexDirection: "column" };

  return (
    <div style={page}>
      <div style={{ flex: 1, display: "grid", placeItems: "center", minHeight: 0 }}>
        <div style={{ width: w, height: h, boxShadow: "0 0 0 1px #2a2a31, 0 20px 60px rgba(0,0,0,0.5)" }}>
          <div style={{ transform: `scale(${scale})`, transformOrigin: "0 0", width: config.width, height: config.height }}>{renderStage(frame)}</div>
        </div>
      </div>
      <div style={{ height: barH, background: ui.panel, borderTop: `1px solid ${ui.line}`, padding: "10px 16px", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 10 }}>
        <input type="range" min={0} max={total - 1} value={frame} onChange={(e) => seek(Number(e.target.value))} style={{ width: "100%", accentColor: ui.accent }} />
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Btn on={playing} onClick={() => setPlaying((p) => !p)} title="Space">
            {playing ? "Pause" : "Play"}
          </Btn>
          <Btn onClick={() => seek(frame - 1)} title="←">‹</Btn>
          <Btn onClick={() => seek(frame + 1)} title="→">›</Btn>
          <code style={{ color: ui.text, minWidth: 150 }}>
            {sec(frame)}s <span style={{ color: ui.dim }}>/ {sec(total)}s · f{frame}</span>
          </code>
          <span style={{ flex: 1 }} />
          {[0.25, 0.5, 1].map((s) => (
            <Btn key={s} on={speed === s} onClick={() => setSpeed(s)}>
              {s}×
            </Btn>
          ))}
          <Btn on={loop} onClick={() => setLoop((l) => !l)} title="L">
            Loop
          </Btn>
          <span style={{ width: 12 }} />
          {Object.entries(comp.formats).map(([name, f]) => (
            <Btn key={name} on={name === config.format} onClick={() => switchFormat(name)} title={`${f.width}×${f.height}`}>
              {name}
            </Btn>
          ))}
          <span style={{ color: ui.dim, marginLeft: 8 }}>{comp.id}</span>
        </div>
      </div>
    </div>
  );
}
