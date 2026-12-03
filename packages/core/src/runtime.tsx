/**
 * Browser entry point. Mounts a composition and exposes `window.__fastmotion`, which the
 * renderer drives one frame at a time. Without `?render=1` it plays in real time as a
 * simple preview.
 */
import { useEffect, useState, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import type { Composition } from "./composition.js";
import { TimelineContext, VideoConfigContext, type VideoConfig } from "./context.js";
import { waitForPending } from "./delay.js";

export interface FastmotionHandle {
  meta: { id: string; fps: number; durationInFrames: number; width: number; height: number; format: string; audio?: string };
  formats: Record<string, { width: number; height: number }>;
  /** Render the given frame and resolve once it is fully painted. */
  seek(frame: number): Promise<void>;
}

declare global {
  interface Window {
    __fastmotion?: FastmotionHandle;
    __fastmotionError?: string;
  }
}

const nextPaint = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

function Stage({ comp, config, frame }: { comp: Composition; config: VideoConfig; frame: number }) {
  const Component = comp.component;
  const stage: CSSProperties = {
    position: "relative",
    width: config.width,
    height: config.height,
    overflow: "hidden",
    background: "#000",
  };
  return (
    <VideoConfigContext.Provider value={config}>
      <TimelineContext.Provider value={{ absolute: frame, offset: 0, duration: config.durationInFrames }}>
        <div id="fm-stage" style={stage}>
          <Component />
        </div>
      </TimelineContext.Provider>
    </VideoConfigContext.Provider>
  );
}

function Preview({ comp, config }: { comp: Composition; config: VideoConfig }) {
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const start = performance.now() - (frame / config.fps) * 1000;
    const tick = (now: number) => {
      const f = Math.floor(((now - start) / 1000) * config.fps) % config.durationInFrames;
      setFrame(f);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, config]);

  const scale = Math.min((window.innerWidth - 32) / config.width, (window.innerHeight - 96) / config.height, 1);
  return (
    <div style={{ display: "grid", placeItems: "center", gap: 12, padding: 16, fontFamily: "system-ui", color: "#ddd" }}>
      <div style={{ width: config.width * scale, height: config.height * scale }}>
        <div style={{ transform: `scale(${scale})`, transformOrigin: "0 0" }}>
          <Stage comp={comp} config={config} frame={frame} />
        </div>
      </div>
      <div style={{ display: "flex", gap: 12, alignItems: "center", width: Math.max(320, config.width * scale) }}>
        <button onClick={() => setPlaying((p) => !p)}>{playing ? "Pause" : "Play"}</button>
        <input
          type="range"
          min={0}
          max={config.durationInFrames - 1}
          value={frame}
          style={{ flex: 1 }}
          onChange={(e) => {
            setPlaying(false);
            setFrame(Number(e.target.value));
          }}
        />
        <code>
          {(frame / config.fps).toFixed(2)}s · f{frame}
        </code>
      </div>
    </div>
  );
}

export function mount(comp: Composition, el: HTMLElement | null = document.getElementById("root")) {
  if (!el) throw new Error("fastmotion: missing #root element");
  const params = new URLSearchParams(location.search);
  const formatNames = Object.keys(comp.formats);
  const format = params.get("format") ?? formatNames[0]!;
  const spec = comp.formats[format];
  if (!spec) {
    window.__fastmotionError = `Unknown format "${format}". Available: ${formatNames.join(", ")}`;
    throw new Error(window.__fastmotionError);
  }
  const config: VideoConfig = { fps: comp.fps, durationInFrames: comp.durationInFrames, format, ...spec };
  const root = createRoot(el);

  if (params.get("render") !== "1") {
    document.body.style.cssText = "margin:0;background:#111;min-height:100vh";
    root.render(<Preview comp={comp} config={config} />);
    return;
  }

  document.body.style.cssText = "margin:0;background:#000;overflow:hidden";
  const timeoutMs = Number(params.get("timeout") ?? 30000);

  window.__fastmotion = {
    meta: { id: comp.id, fps: comp.fps, durationInFrames: comp.durationInFrames, format, audio: comp.audio, ...spec },
    formats: comp.formats,
    async seek(frame: number) {
      if (!Number.isInteger(frame) || frame < 0 || frame >= comp.durationInFrames) {
        throw new Error(`seek: frame ${frame} is outside 0..${comp.durationInFrames - 1}`);
      }
      flushSync(() => root.render(<Stage comp={comp} config={config} frame={frame} />));
      await document.fonts.ready;
      await waitForPending(timeoutMs);
      // Wait for any <img> mounted this frame to decode, so it never captures half-loaded.
      const imgs = Array.from(document.images).filter((i) => !i.complete);
      await Promise.all(imgs.map((i) => i.decode().catch(() => undefined)));
      await nextPaint();
    },
  };
}
