import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { analyzeVideo, lintComposition, exportThumbnails, thumbnailTargets, textContrast, contrastRatio, luminance } from "../src/index.js";

const here = path.dirname(fileURLToPath(import.meta.url));
let dir: string;
beforeAll(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "fm-quality-"));
});
afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("analyzeVideo", () => {
  it("finds a known hold and a hard cut", async () => {
    // 1s moving test pattern, 3s frozen frame, hard cut to 1s of a different moving pattern.
    const file = path.join(dir, "synthetic.mp4");
    execFileSync("ffmpeg", [
      "-y", "-v", "error",
      "-f", "lavfi", "-i", "testsrc2=size=640x360:rate=30:duration=1",
      "-f", "lavfi", "-i", "color=c=0x334455:size=640x360:rate=30:duration=3",
      "-f", "lavfi", "-i", "testsrc=size=640x360:rate=30:duration=1",
      "-filter_complex", "[0:v][1:v][2:v]concat=n=3:v=1[v]",
      "-map", "[v]", "-c:v", "libx264", "-pix_fmt", "yuv420p", file,
    ]);
    const a = await analyzeVideo(file, { sheetsDir: path.join(dir, "sheets") });
    expect(a.duration).toBeCloseTo(5, 1);
    const mid = a.holds.find((h) => h.end < a.duration - 0.1)!;
    expect(mid.duration).toBeGreaterThan(2.8);
    expect(mid.duration).toBeLessThan(3.2);
    expect(Math.abs(mid.start - 1)).toBeLessThan(0.1);
    expect(a.cuts.some((t) => Math.abs(t - 1) < 0.1)).toBe(true);
    expect(a.cuts.some((t) => Math.abs(t - 4) < 0.1)).toBe(true);
    expect(a.sheets.length).toBeGreaterThan(0);
  });
});

describe("lintComposition", () => {
  it("reports every rule the bad fixture breaks", async () => {
    const res = await lintComposition({ entry: path.join(here, "fixtures/bad.tsx") });
    const rules = new Set(res.issues.map((i) => i.rule));
    expect(rules).toContain("hold");
    expect(rules).toContain("subject-crop");
    expect(res.issues.some(i => i.message.includes("Masked"))).toBe(false);
    expect(rules).toContain("text-size");
    expect(rules).toContain("text-edge");
    expect(rules).toContain("css-animation");
    expect(rules).toContain("off-beat");
    expect(res.errors).toBeGreaterThan(0);
    const hold = res.issues.find((i) => i.rule === "hold")!;
    expect(hold.severity).toBe("error");
    expect(hold.at![0]).toBeGreaterThan(0.9);
    const offBeat = res.issues.find((i) => i.rule === "off-beat")!;
    expect(offBeat.message).toMatch(/2 frames before/);
  });
});

describe("thumbnails", () => {
  it("exports every variant × format as a JPEG under 2 MB, with a feed preview", async () => {
    const out = path.join(dir, "thumbs");
    const res = await exportThumbnails({ entry: path.join(here, "fixtures/thumbs.tsx"), outDir: out });
    expect(res.fallback).toBe(false);
    expect(res.files.map((f) => path.basename(f.file)).sort()).toEqual(["thumbs-bad-landscape.jpg", "thumbs-bad-vertical.jpg", "thumbs-good-landscape.jpg", "thumbs-good-vertical.jpg"]);
    for (const f of res.files) {
      const probe = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_name,width,height", "-of", "csv=p=0", f.file]).toString().trim();
      expect(probe).toBe(`mjpeg,${f.width},${f.height}`);
      expect(f.bytes).toBeLessThan(thumbnailTargets.maxBytes);
    }
    expect(res.preview && existsSync(res.preview)).toBe(true);

    // "good" is clean: its headline is big and clear, and the small UI text inside <At> is picture, not copy.
    expect(res.issues.filter((i) => i.thumbnail === "good")).toEqual([]);

    const bad = (format: string) => new Set(res.issues.filter((i) => i.thumbnail === "bad" && i.format === format).map((i) => i.rule));
    expect([...bad("landscape")].sort()).toEqual(["thumb-badge", "thumb-contrast", "thumb-text-size", "thumb-words"]);
    expect(bad("vertical")).toContain("thumb-crop");
    expect(res.issues.find((i) => i.thumbnail === "bad" && i.rule === "thumb-contrast")!.severity).toBe("error");
  });

  it("falls back to a video frame when the composition has no thumbnails", async () => {
    const res = await exportThumbnails({ entry: path.join(here, "fixtures/bad.tsx"), outDir: path.join(dir, "fallback"), preview: false });
    expect(res.fallback).toBe(true);
    expect(res.files).toHaveLength(1);
    expect(res.issues).toEqual([]);
  });
});

describe("textContrast", () => {
  it("measures text color against the pixels behind it", () => {
    const w = 10, h = 10;
    const rgb = Buffer.alloc(w * h * 3, 0); // black background
    for (let i = 0; i < 20; i++) rgb.fill(255, i * 3, i * 3 + 3); // a few white "glyph" pixels
    const c = textContrast({ text: "x", px: 10, box: [0, 0, 10, 10], color: [255, 255, 255] }, rgb, w, h)!;
    expect(c).toBeCloseTo(21, 0);
    expect(textContrast({ text: "x", px: 10, box: [0, 0, 10, 10], color: null }, rgb, w, h)).toBeNull();
    expect(contrastRatio(luminance([119, 119, 119]), luminance([136, 136, 136]))).toBeLessThan(1.5);
  });
});
