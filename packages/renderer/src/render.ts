import os from "node:os";
import path from "node:path";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { chromium, type Browser } from "playwright";
import { startServer, type StartedServer } from "./server.js";
import { FrameEncoder, concatSegments } from "./ffmpeg.js";
import "./page-globals.js";
import type { AudioSettings, Cue, SequenceInfo } from "@fastmotion/core";
import { buildSoundtrack, muxAudio } from "./soundtrack.js";

export interface CompositionMeta {
  id: string;
  fps: number;
  durationInFrames: number;
  width: number;
  height: number;
  format: string;
  audio?: AudioSettings;
  /** Names of the composition's thumbnail variants. */
  thumbnails: string[];
  /** Set when the page shows a thumbnail: the frame to capture. */
  thumbnail?: { name: string; frame: number };
}

export interface RenderOptions {
  /** Path to a file that default-exports defineComposition(...). */
  entry: string;
  /** Format names to render, or "all". Defaults to "all". */
  formats?: string[] | "all";
  outDir?: string;
  /** Half resolution and faster encoding, for quick review. */
  draft?: boolean;
  /** Capture at this scale (e.g. 0.25) for fast analysis renders. Implies draft encoding. */
  scale?: number;
  /**
   * Pixel density. 2 (the default for final renders) makes 4K masters from a 1080p layout
   * (3840×2160 / 2160×3840): crisp on Retina and 4K screens. 1 renders at the layout size.
   */
  density?: number;
  /** Number of parallel browser pages. */
  workers?: number;
  /** Render only frames [start, end). */
  frameRange?: [number, number];
  crf?: number;
  /** Mix and mux the soundtrack (music + SFX cues). Default true. */
  audio?: boolean;
  onProgress?: (p: { format: string; done: number; total: number }) => void;
}

export interface RenderResult {
  format: string;
  file: string;
  meta: CompositionMeta;
  seconds: number;
  /** Frames rendered (less than the composition when --frames is used). */
  frames: number;
  /** Size of the video file in pixels (layout size × density, halved for drafts). */
  width: number;
  height: number;
  /** Soundtrack details, when the video has audio. */
  audio?: { music: boolean; cues: number; missing: string[] };
}

export const defaultWorkers = () => Math.max(1, Math.min(6, Math.floor(os.cpus().length / 2)));

/** Open a page for a format and wait until the composition is mounted in render mode. */
async function openPage(browser: Browser, url: string, format: string | undefined, size?: { width: number; height: number }, density = 1, thumbnail?: string) {
  // density 2 renders every CSS pixel as 2×2 device pixels: same layout, twice the resolution.
  const page = await browser.newPage({ viewport: size ?? { width: 1920, height: 1080 }, deviceScaleFactor: density });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const q = new URLSearchParams({ render: "1", ...(format ? { format } : {}), ...(thumbnail ? { thumbnail } : {}) });
  await page.goto(`${url}?${q}`);
  try {
    await page.waitForFunction(() => window.__fastmotion || window.__fastmotionError, null, { timeout: 60_000 });
  } catch {
    throw new Error(`Composition did not mount within 60s.${errors.length ? "\n" + errors.join("\n") : ""}`);
  }
  const err = await page.evaluate(() => window.__fastmotionError);
  if (err || errors.length) throw new Error(err ?? errors.join("\n"));
  const meta = (await page.evaluate(() => window.__fastmotion!.meta)) as CompositionMeta;
  const formats = await page.evaluate(() => window.__fastmotion!.formats);
  const cdp = await page.context().newCDPSession(page);

  /**
   * Seek, then capture through CDP directly. That is about 5× faster than page.screenshot(),
   * which adds its own waits and re-encodes. PNG is lossless (finals); JPEG is for drafts.
   */
  const capture = async (frame: number, kind: ImageKind = "png", scale = 1): Promise<Buffer> => {
    await page.evaluate((f) => window.__fastmotion!.seek(f), frame);
    const { data } = await cdp.send("Page.captureScreenshot", {
      format: kind,
      ...(kind === "jpeg" ? { quality: 92 } : {}),
      optimizeForSpeed: true,
      clip: { x: 0, y: 0, width: meta.width, height: meta.height, scale },
    });
    return Buffer.from(data, "base64");
  };
  return { page, meta, formats, errors, capture };
}

type ImageKind = "png" | "jpeg";

/** Split [start, end) into `n` contiguous chunks. */
export function chunkFrames(start: number, end: number, n: number): Array<[number, number]> {
  const total = end - start;
  const count = Math.max(1, Math.min(n, total));
  const out: Array<[number, number]> = [];
  for (let i = 0; i < count; i++) {
    const a = start + Math.floor((total * i) / count);
    const b = start + Math.floor((total * (i + 1)) / count);
    if (b > a) out.push([a, b]);
  }
  return out;
}

export class Renderer {
  private constructor(
    private server: StartedServer,
    private browser: Browser,
  ) {}

  static async start(entry: string): Promise<Renderer> {
    const server = await startServer(entry, { hmr: false });
    try {
      const browser = await chromium.launch({
        // Fixed color profile and no GPU, so frames match across machines.
        args: ["--force-color-profile=srgb", "--disable-gpu", "--font-render-hinting=none", "--hide-scrollbars"],
      });
      return new Renderer(server, browser);
    } catch (e) {
      await server.close();
      throw new Error(
        `Could not launch Chromium: ${(e as Error).message}\nRun "npx fastmotion doctor --fix" once to download it.`,
      );
    }
  }

  async formats(): Promise<{ meta: CompositionMeta; formats: Record<string, { width: number; height: number }> }> {
    const { page, meta, formats } = await openPage(this.browser, this.server.url, undefined);
    await page.close();
    return { meta, formats };
  }

  /** Capture several frames of one format on a single page (fast). `scale` shrinks the capture. */
  async stills(format: string, frames: number[], scale = 1): Promise<{ pngs: Buffer[]; meta: CompositionMeta }> {
    const probe = await this.formats();
    const size = probe.formats[format];
    if (!size) throw new Error(`Unknown format "${format}". Available: ${Object.keys(probe.formats).join(", ")}`);
    const { page, meta, capture, errors } = await openPage(this.browser, this.server.url, format, size);
    try {
      const pngs: Buffer[] = [];
      for (const f of frames) {
        pngs.push(await capture(f, "png", scale));
        if (errors.length) throw new Error(`Error at frame ${f}: ${errors.join("\n")}`);
      }
      return { pngs, meta };
    } finally {
      await page.close();
    }
  }

  /** Every sequence (and Series scene) with its frame range. */
  async sequences(format?: string): Promise<SequenceInfo[]> {
    const probe = await this.formats();
    const name = format ?? probe.meta.format;
    return (await this.inspect(name, [0], () => null, null)).sequences;
  }

  /** Capture a single frame as PNG. */
  async still(frame: number, format?: string): Promise<{ png: Buffer; meta: CompositionMeta }> {
    const probe = await this.formats();
    const name = format ?? probe.meta.format;
    const size = probe.formats[name];
    if (!size) throw new Error(`Unknown format "${name}". Available: ${Object.keys(probe.formats).join(", ")}`);
    const { page, meta, capture } = await openPage(this.browser, this.server.url, name, size);
    try {
      return { png: await capture(frame, "png"), meta };
    } finally {
      await page.close();
    }
  }

  /**
   * Capture a thumbnail variant (see `thumbnails` in defineComposition) on its settled last
   * frame, as PNG at the format's layout size.
   */
  async thumbnail(name: string, format?: string): Promise<{ png: Buffer; meta: CompositionMeta }> {
    const probe = await this.formats();
    const fname = format ?? probe.meta.format;
    const size = probe.formats[fname];
    if (!size) throw new Error(`Unknown format "${fname}". Available: ${Object.keys(probe.formats).join(", ")}`);
    const { page, meta, capture, errors } = await openPage(this.browser, this.server.url, fname, size, 1, name);
    try {
      const png = await capture(meta.thumbnail!.frame, "png");
      if (errors.length) throw new Error(`Error in thumbnail "${name}": ${errors.join("\n")}`);
      return { png, meta };
    } finally {
      await page.close();
    }
  }

  /** Screenshot a standalone HTML document (contact sheets, feed previews) as PNG. */
  async screenshotHtml(html: string, viewport: { width: number; height: number }, density = 1): Promise<Buffer> {
    const page = await this.browser.newPage({ viewport, deviceScaleFactor: density });
    try {
      await page.setContent(html, { waitUntil: "load" });
      return await page.screenshot({ type: "png", fullPage: true });
    } finally {
      await page.close();
    }
  }

  async renderFormat(format: string, opts: Omit<RenderOptions, "entry" | "formats">): Promise<RenderResult> {
    const t0 = performance.now();
    const probe = await this.formats();
    const size = probe.formats[format];
    if (!size) throw new Error(`Unknown format "${format}". Available: ${Object.keys(probe.formats).join(", ")}`);

    const outDir = path.resolve(opts.outDir ?? "out");
    await mkdir(outDir, { recursive: true });
    const tmp = await mkdtemp(path.join(os.tmpdir(), "fastmotion-"));
    const [start, end] = opts.frameRange ?? [0, probe.meta.durationInFrames];
    const chunks = chunkFrames(start, end, opts.workers ?? defaultWorkers());
    const total = end - start;
    let done = 0;

    const file = path.join(outDir, `${probe.meta.id}-${format}${opts.draft ? "-draft" : ""}.mp4`);
    let meta = probe.meta;
    const cues = new Map<string, Cue>();
    let audioInfo: RenderResult["audio"];
    try {
      const segments = await Promise.all(
        chunks.map(async ([a, b], i) => {
          const scaled = opts.scale !== undefined && opts.scale !== 1;
          const density = opts.draft || scaled ? 1 : (opts.density ?? 2);
          const opened = await openPage(this.browser, this.server.url, format, size, density);
          meta = opened.meta;
          const seg = path.join(tmp, `seg-${String(i).padStart(3, "0")}.mp4`);
          const kind: ImageKind = opts.draft || scaled ? "jpeg" : "png";
          // A scaled capture is already small: encode it as is, no further halving.
          const enc = new FrameEncoder({ fps: meta.fps, output: seg, draft: opts.draft && !scaled, crf: scaled ? 23 : opts.crf, input: kind });
          try {
            for (let f = a; f < b; f++) {
              // CDP's clipped screenshots ignore device density, so the clip scale carries it.
              await enc.write(await opened.capture(f, kind, (opts.scale ?? 1) * density));
              if (opened.errors.length) throw new Error(`Error at frame ${f}: ${opened.errors.join("\n")}`);
              done++;
              opts.onProgress?.({ format, done, total });
            }
            await enc.finish();
            // Each page only saw the components it mounted, so merge cues from all workers.
            for (const c of await opened.page.evaluate(() => window.__fastmotion!.cues())) cues.set(`${c.name}@${c.frame}`, c);
          } catch (e) {
            enc.kill();
            throw e;
          } finally {
            await opened.page.close();
          }
          return seg;
        }),
      );
      await concatSegments(segments, file, path.join(tmp, "list.txt"));
      if (opts.audio !== false) {
        const track = await buildSoundtrack({ audio: meta.audio, cues: [...cues.values()], fps: meta.fps, range: [start, end], total: meta.durationInFrames, serverUrl: this.server.url, tmp });
        if (track) {
          await muxAudio(file, track.wav, tmp);
          audioInfo = { music: track.hasMusic, cues: track.cueCount, missing: track.missing };
        }
      }
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
    const scaled = opts.scale !== undefined && opts.scale !== 1;
    const factor = opts.draft && !scaled ? 0.5 : scaled ? opts.scale! : (opts.density ?? 2);
    const even = (n: number) => Math.round((n * factor) / 2) * 2;
    return { format, file, meta, seconds: (performance.now() - t0) / 1000, frames: total, width: even(meta.width), height: even(meta.height), audio: audioInfo };
  }

  /**
   * Seek to each frame and run `check` in the page (it must be self-contained: it's
   * serialized). Returns one result per frame, plus every sequence and cue the page saw.
   */
  async inspect<A, R>(format: string, frames: number[], check: (arg: A) => R, arg: A, opts: { thumbnail?: string } = {}): Promise<{ results: Array<{ frame: number; result: R }>; sequences: SequenceInfo[]; meta: CompositionMeta }> {
    const probe = await this.formats();
    const size = probe.formats[format];
    if (!size) throw new Error(`Unknown format "${format}". Available: ${Object.keys(probe.formats).join(", ")}`);
    const { page, meta, errors } = await openPage(this.browser, this.server.url, format, size, 1, opts.thumbnail);
    // A thumbnail is checked on the frame it is captured on.
    if (meta.thumbnail) frames = [meta.thumbnail.frame];
    try {
      // Check functions are serialized from Node; esbuild (tsx, vitest) may wrap named functions
      // in a __name() helper that doesn't exist in the page. A no-op shim makes them portable.
      await page.evaluate("globalThis.__name = globalThis.__name || ((f) => f)");
      const results: Array<{ frame: number; result: R }> = [];
      for (const frame of frames) {
        await page.evaluate((f) => window.__fastmotion!.seek(f), frame);
        if (errors.length) throw new Error(`Error at frame ${frame}: ${errors.join("\n")}`);
        results.push({ frame, result: (await page.evaluate(check as (a: unknown) => unknown, arg)) as R });
      }
      const sequences = await page.evaluate(() => window.__fastmotion!.sequences());
      return { results, sequences, meta };
    } finally {
      await page.close();
    }
  }

  async close() {
    await this.browser.close();
    await this.server.close();
  }
}

/** Render a composition to one MP4 per format. */
export async function render(opts: RenderOptions): Promise<RenderResult[]> {
  const r = await Renderer.start(opts.entry);
  try {
    const { formats } = await r.formats();
    const names = !opts.formats || opts.formats === "all" ? Object.keys(formats) : opts.formats;
    const results: RenderResult[] = [];
    for (const name of names) results.push(await r.renderFormat(name, opts));
    return results;
  } finally {
    await r.close();
  }
}
