/**
 * Thumbnails: export every variant × format as a JPEG under YouTube's 2 MB limit, lint each
 * one for how it reads at feed size, and draw a feed preview (every variant at the sizes
 * people actually see it).
 */
import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { Renderer, encodeJpeg, decodeRgb } from "@fastmotion/renderer";
import { thumbnailCheck, type ThumbCheckResult, type ThumbText } from "./thumbnail-check.js";
import { thumbnailTargets as T, targets } from "./targets.js";
import type { Issue, Severity } from "./lint.js";

/** WCAG relative luminance of an sRGB color (0–255 channels). */
export function luminance([r, g, b]: [number, number, number]): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG contrast ratio between two luminances (1–21). */
export function contrastRatio(a: number, b: number): number {
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/**
 * Contrast of a text block against what's behind it, from the captured pixels: inside the
 * text's box, pixels clearly unlike the text color are background (or outline); their median
 * luminance is compared with the text color. Returns null when it can't tell.
 */
export function textContrast(t: ThumbText, rgb: Buffer, width: number, height: number): number | null {
  if (!t.color) return null;
  const [x0, y0, x1, y1] = [Math.max(0, Math.floor(t.box[0])), Math.max(0, Math.floor(t.box[1])), Math.min(width, Math.ceil(t.box[2])), Math.min(height, Math.ceil(t.box[3]))];
  if (x1 - x0 < 2 || y1 - y0 < 2) return null;
  const [tr, tg, tb] = t.color;
  const step = Math.max(1, Math.floor(Math.sqrt(((x1 - x0) * (y1 - y0)) / 6000)));
  const lums: number[] = [];
  let total = 0;
  for (let y = y0; y < y1; y += step) {
    for (let x = x0; x < x1; x += step) {
      const i = (y * width + x) * 3;
      const r = rgb[i]!, g = rgb[i + 1]!, b = rgb[i + 2]!;
      total++;
      if (Math.abs(r - tr) + Math.abs(g - tg) + Math.abs(b - tb) > 90) lums.push(luminance([r, g, b]));
    }
  }
  // Almost every pixel looks like the text color: the background matches it (invisible text).
  if (lums.length < total * 0.15) return lums.length < total * 0.02 ? 1 : null;
  lums.sort((a, b) => a - b);
  return contrastRatio(luminance(t.color), lums[Math.floor(lums.length / 2)]!);
}

const overlap = (a: [number, number, number, number], b: [number, number, number, number]) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const quote = (ts: ThumbText[]) => ts.slice(0, 3).map((t) => `"${t.text}"`).join(", ") + (ts.length > 3 ? ` and ${ts.length - 3} more` : "");

/** Lint one captured thumbnail. `rgb` (raw pixels) enables the contrast check. */
export function thumbnailIssues(check: ThumbCheckResult, opts: { format: string; thumbnail: string; rgb?: Buffer; bytes?: number }): Issue[] {
  const { width: W, height: H, text } = check;
  const unit = Math.min(W, H);
  const base = { format: opts.format, thumbnail: opts.thumbnail };
  const issues: Issue[] = [];
  const add = (severity: Severity, rule: Issue["rule"], message: string, hint: string) => issues.push({ severity, rule, ...base, message, hint });

  if (text.length) {
    const headline = text.reduce((a, b) => (b.px > a.px ? b : a));
    const k = headline.px / unit;
    if (k < T.headlineWarn) {
      add(k < T.headlineError ? "error" : "warning", "thumb-text-size", `Headline "${headline.text}" is ${headline.px}px (${(k * 100).toFixed(1)}% of the short side): about ${Math.round(headline.px * (168 / W))}px in a 168px-wide feed tile.`, `Make it at least ${Math.round(T.headlineWarn * unit)}px: fewer words, bigger type. A thumbnail headline is 2–5 words.`);
    }
    const small = text.filter((t) => t !== headline && t.px / unit < T.textMin);
    if (small.length) add("warning", "thumb-text-size", `Text too small to read at feed size: ${quote(small)}.`, `Remove it or make it at least ${Math.round(T.textMin * unit)}px. Fine print and UI labels disappear in a thumbnail; crop the UI tighter instead.`);
  }

  if (check.words > T.maxWords) add("warning", "thumb-words", `${check.words} words on the thumbnail.`, `Keep it to ${T.maxWords} or fewer (2–5 is best). The title carries the details; the thumbnail adds one idea the title doesn't say.`);

  if (W > H) {
    const badge: [number, number, number, number] = [W * (1 - T.badgeWidth), H * (1 - T.badgeHeight), W, H];
    const hit = text.filter((t) => overlap(t.box, badge));
    if (hit.length) add("warning", "thumb-badge", `Text under the duration badge (bottom-right corner): ${quote(hit)}.`, "Players cover that corner with the video length. Move text and key elements out of the bottom-right.");
  } else if (H > W) {
    const ch = W / T.coverCrop;
    const crop: [number, number, number, number] = [0, (H - ch) / 2, W, (H + ch) / 2];
    const out = text.filter((t) => t.box[1] < crop[1] - 1 || t.box[3] > crop[3] + 1);
    if (out.length) add("warning", "thumb-crop", `Text outside the centered 3:4 crop that profile grids show: ${quote(out)}.`, `Keep the headline between y=${Math.round(crop[1])} and y=${Math.round(crop[3])}, so the cover still reads in the grid.`);
  }

  const mx = targets.edgeMargin * W;
  const my = targets.edgeMargin * H;
  const edge = text.filter((t) => t.box[0] < mx || t.box[1] < my || t.box[2] > W - mx || t.box[3] > H - my);
  if (edge.length) {
    const cut = edge.some((t) => t.box[0] < -1 || t.box[1] < -1 || t.box[2] > W + 1 || t.box[3] > H + 1);
    add(cut ? "error" : "warning", "text-edge", `Text ${cut ? "cut off by" : "too close to"} the edge: ${quote(edge)}.`, "Keep text inside the safe area; feeds round the corners and crop slightly.");
  }

  if (opts.rgb) {
    const low = text
      .map((t) => ({ t, c: textContrast(t, opts.rgb!, W, H) }))
      .filter((x): x is { t: ThumbText; c: number } => x.c !== null && x.c < T.contrastWarn);
    const bad = low.filter((x) => x.c < T.contrastError);
    if (low.length) {
      add(bad.length ? "error" : "warning", "thumb-contrast", `Low contrast against the background: ${low.slice(0, 3).map((x) => `"${x.t.text}" ${x.c.toFixed(1)}:1`).join(", ")}${low.length > 3 ? ` and ${low.length - 3} more` : ""}.`, `Aim for ${T.contrastWarn}:1 or more: a solid or darkened panel behind the text, a darker scrim over the image, or a heavier weight with a shadow.`);
    }
  }

  if (opts.bytes !== undefined && opts.bytes > T.maxBytes) add("error", "thumb-filesize", `The JPEG is ${(opts.bytes / 1024 / 1024).toFixed(1)} MB even at the lowest quality used.`, "YouTube rejects thumbnails over 2 MB. Simplify the image: fewer fine textures, less grain, flatter backgrounds.");
  return issues;
}

export interface ThumbnailFile {
  name: string;
  format: string;
  file: string;
  width: number;
  height: number;
  bytes: number;
}

export interface ExportThumbnailsOptions {
  entry: string;
  /** Output folder. Default: out/thumbnails next to the current directory. */
  outDir?: string;
  /** Only these formats. Default: every format. */
  formats?: string[];
  /** Only these variants. Default: every variant. */
  names?: string[];
  /** Lint each thumbnail. Default true. */
  lint?: boolean;
  /** Write feed-preview.png. Default true. */
  preview?: boolean;
  /** With no thumbnails defined, export this video frame instead. Default: the last frame (the end card). */
  frame?: number;
  renderer?: Renderer;
}

export interface ExportThumbnailsResult {
  files: ThumbnailFile[];
  issues: Issue[];
  errors: number;
  warnings: number;
  /** feed-preview.png, when written. */
  preview?: string;
  /** True when the composition has no thumbnails and a video frame was used instead. */
  fallback: boolean;
}

/** Capture and lint one thumbnail variant in one format. */
async function checkOne(r: Renderer, name: string, format: string, size: { width: number; height: number }, png?: Buffer, bytes?: number): Promise<Issue[]> {
  png ??= (await r.thumbnail(name, format)).png;
  bytes ??= (await encodeJpeg(png, T.maxBytes)).jpeg.length;
  const { results } = await r.inspect(format, [0], thumbnailCheck, undefined, { thumbnail: name });
  const rgb = await decodeRgb(png, size.width, size.height);
  return thumbnailIssues(results[0]!.result, { format, thumbnail: name, rgb, bytes });
}

/** Lint every thumbnail variant of a composition (none defined: no issues). */
export async function lintThumbnails(r: Renderer, formats?: string[]): Promise<Issue[]> {
  const probe = await r.formats();
  const issues: Issue[] = [];
  for (const name of probe.meta.thumbnails ?? []) {
    for (const format of formats?.length ? formats : Object.keys(probe.formats)) issues.push(...(await checkOne(r, name, format, probe.formats[format]!)));
  }
  return issues;
}

/**
 * Export every thumbnail variant in every format as a JPEG (≤ 2 MB, at the format's layout
 * size, e.g. 1920×1080), lint them, and write feed-preview.png. Without thumbnails in the
 * composition, exports one video frame per format and says so (`fallback`).
 */
export async function exportThumbnails(opts: ExportThumbnailsOptions): Promise<ExportThumbnailsResult> {
  const r = opts.renderer ?? (await Renderer.start(opts.entry));
  try {
    const { meta, formats } = await r.formats();
    const outDir = path.resolve(opts.outDir ?? path.join("out", "thumbnails"));
    await mkdir(outDir, { recursive: true });
    const fnames = opts.formats?.length ? opts.formats : Object.keys(formats);
    for (const f of fnames) if (!formats[f]) throw new Error(`Unknown format "${f}". Available: ${Object.keys(formats).join(", ")}`);
    const all = meta.thumbnails ?? [];
    const fallback = all.length === 0;
    const names = fallback ? ["frame"] : opts.names?.length ? opts.names : all;
    for (const n of names) if (!fallback && !all.includes(n)) throw new Error(`Unknown thumbnail "${n}". Available: ${all.join(", ")}`);

    const files: ThumbnailFile[] = [];
    const issues: Issue[] = [];
    const shots: Array<{ name: string; format: string; jpeg: Buffer }> = [];
    for (const name of names) {
      for (const format of fnames) {
        const { width, height } = formats[format]!;
        const png = fallback ? (await r.still(opts.frame ?? meta.durationInFrames - 1, format)).png : (await r.thumbnail(name, format)).png;
        const { jpeg } = await encodeJpeg(png, T.maxBytes);
        const file = path.join(outDir, `${meta.id}-${name}-${format}.jpg`);
        await writeFile(file, jpeg);
        files.push({ name, format, file, width, height, bytes: jpeg.length });
        shots.push({ name, format, jpeg });
        if (opts.lint !== false && !fallback) issues.push(...(await checkOne(r, name, format, { width, height }, png, jpeg.length)));
      }
    }

    let preview: string | undefined;
    if (opts.preview !== false) {
      preview = path.join(outDir, "feed-preview.png");
      await writeFile(preview, await r.screenshotHtml(feedPreviewHtml(shots, formats), { width: 1200, height: 400 }, 2));
    }
    issues.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "error" ? -1 : 1));
    return { files, issues, preview, fallback, errors: issues.filter((i) => i.severity === "error").length, warnings: issues.filter((i) => i.severity === "warning").length };
  } finally {
    if (!opts.renderer) await r.close();
  }
}

/**
 * A page showing each thumbnail the way people meet it: in a mobile feed card (360px), a
 * sidebar tile (168px) with a duration badge, on dark and light; 9:16 covers in a shelf
 * (180px) and in a 3:4 profile grid cell (120px). Generic mock UI, no platform branding.
 */
function feedPreviewHtml(shots: Array<{ name: string; format: string; jpeg: Buffer }>, formats: Record<string, { width: number; height: number }>): string {
  const src = (j: Buffer) => `data:image/jpeg;base64,${j.toString("base64")}`;
  const lines = (w: number, c: string) => `<div style="flex:1;min-width:0"><div style="height:10px;width:${w}%;background:${c};border-radius:3px;margin:2px 0 6px"></div><div style="height:10px;width:${w - 25}%;background:${c};border-radius:3px;opacity:.6"></div></div>`;
  const badge = `<span style="position:absolute;right:4px;bottom:4px;background:rgba(0,0,0,.8);color:#fff;font:600 11px system-ui;padding:1px 4px;border-radius:4px">4:12</span>`;
  const panel = (dark: boolean) => {
    const bg = dark ? "#0f0f0f" : "#ffffff";
    const fg = dark ? "#f1f1f1" : "#0f0f0f";
    const bar = dark ? "#3a3a3a" : "#dcdcdc";
    const rows = shots.map(({ name, format, jpeg }) => {
      const f = formats[format]!;
      const label = `<div style="font:600 12px system-ui;color:${fg};opacity:.7;margin-bottom:6px">${name} · ${format}</div>`;
      if (f.width >= f.height) {
        return `<div style="margin-bottom:22px">${label}<div style="display:flex;gap:28px;align-items:flex-start">
          <div style="width:360px"><div style="position:relative;width:360px;aspect-ratio:${f.width}/${f.height};border-radius:12px;overflow:hidden"><img src="${src(jpeg)}" style="width:100%;height:100%;object-fit:cover;display:block">${badge}</div>
            <div style="display:flex;gap:10px;margin-top:10px"><div style="width:36px;height:36px;border-radius:50%;background:${bar}"></div>${lines(90, bar)}</div></div>
          <div style="display:flex;gap:8px;width:400px"><div style="position:relative;width:168px;flex:none;aspect-ratio:${f.width}/${f.height};border-radius:8px;overflow:hidden"><img src="${src(jpeg)}" style="width:100%;height:100%;object-fit:cover;display:block">${badge}</div>${lines(95, bar)}</div>
        </div></div>`;
      }
      const ch = f.width / (3 / 4);
      return `<div style="margin-bottom:22px">${label}<div style="display:flex;gap:28px;align-items:flex-start">
        <div style="width:180px;aspect-ratio:${f.width}/${f.height};border-radius:12px;overflow:hidden"><img src="${src(jpeg)}" style="width:100%;height:100%;object-fit:cover;display:block"></div>
        <div style="width:120px;aspect-ratio:3/4;overflow:hidden"><img src="${src(jpeg)}" style="width:100%;height:${(f.height / ch) * 100}%;object-fit:cover;display:block;margin-top:${(-((f.height - ch) / 2) / f.width) * 100}%"></div>
      </div></div>`;
    });
    return `<div style="flex:1;background:${bg};padding:24px">${rows.join("")}</div>`;
  };
  return `<!doctype html><html><body style="margin:0;display:flex">${panel(true)}${panel(false)}</body></html>`;
}
