import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { analyzeVideo, lintComposition } from "../src/index.js";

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
