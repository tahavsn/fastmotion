/**
 * Browser entry point. Mounts a composition and exposes `window.__fastmotion`, which the
 * renderer drives one frame at a time. Without `?render=1` it opens the preview studio.
 */
import { type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import type { Composition } from "./composition.js";
import { TimelineContext, VideoConfigContext, collectSequences, type VideoConfig, type SequenceInfo } from "./context.js";
import { waitForPending } from "./delay.js";
import { Studio } from "./studio.js";
import { collectCues, type AudioSettings, type Cue } from "./audio.js";
import { AudioContext as CompAudioContext } from "./audio-context.js";

export interface FastmotionHandle {
  meta: { id: string; fps: number; durationInFrames: number; width: number; height: number; format: string; audio?: AudioSettings };
  formats: Record<string, { width: number; height: number }>;
  /** Render the given frame and resolve once it is fully painted. */
  seek(frame: number): Promise<void>;
  /** Sound-effect cues registered by every frame rendered so far in this page. */
  cues(): Cue[];
  /** Sequences rendered so far in this page. */
  sequences(): SequenceInfo[];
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
      <CompAudioContext.Provider value={comp.audio ?? null}>
        <TimelineContext.Provider value={{ absolute: frame, offset: 0, duration: config.durationInFrames }}>
          <div id="fm-stage" style={stage}>
            <Component />
          </div>
        </TimelineContext.Provider>
      </CompAudioContext.Provider>
    </VideoConfigContext.Provider>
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
    document.body.style.cssText = "margin:0";
    root.render(<Studio comp={comp} config={config} renderStage={(f) => <Stage comp={comp} config={config} frame={f} />} />);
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
    cues: collectCues,
    sequences: collectSequences,
  };
}
