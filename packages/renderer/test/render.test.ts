import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Renderer, chunkFrames, render } from "../src/index.js";
import { decode } from "@fastmotion/audio";
import os from "node:os";
import { mkdtemp, rm } from "node:fs/promises";

const entry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../examples/hello/composition.tsx");
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");

describe("chunkFrames", () => {
  it("covers the range exactly, with no gaps or overlaps", () => {
    for (const [a, b, n] of [[0, 90, 4], [10, 17, 3], [0, 5, 8], [0, 1, 6]] as const) {
      const chunks = chunkFrames(a, b, n);
      expect(chunks[0]![0]).toBe(a);
      expect(chunks.at(-1)![1]).toBe(b);
      for (let i = 1; i < chunks.length; i++) expect(chunks[i]![0]).toBe(chunks[i - 1]![1]);
    }
  });
});

describe("renderer", () => {
  let r: Renderer;
  beforeAll(async () => {
    r = await Renderer.start(entry);
  });
  afterAll(async () => {
    await r?.close();
  });

  it("renders the same frame identically every time, in any order", async () => {
    const first = await r.still(40, "landscape");
    await r.still(75, "landscape");
    await r.still(3, "landscape");
    const again = await r.still(40, "landscape");
    expect(sha(again.png)).toBe(sha(first.png));
  });

  it("renders each format at its own size", async () => {
    const v = await r.still(10, "vertical");
    expect(v.meta.width).toBe(1080);
    expect(v.meta.height).toBe(1920);
    // PNG IHDR: width and height at byte offsets 16 and 20.
    expect(v.png.readUInt32BE(16)).toBe(1080);
    expect(v.png.readUInt32BE(20)).toBe(1920);
  });

  it("rejects unknown formats with the list of valid ones", async () => {
    await expect(r.still(0, "cinema")).rejects.toThrow(/landscape, vertical/);
  });
});

describe("renderer with fonts + camera", () => {
  const gallery = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../examples/gallery/composition.tsx");
  let r: Renderer;
  beforeAll(async () => {
    r = await Renderer.start(gallery);
  });
  afterAll(async () => {
    await r?.close();
  });

  it("is deterministic across camera layout passes, custom fonts and confetti", async () => {
    // 175: camera zoom with cursor (prompt scene); 470: phone push-in with confetti.
    for (const f of [175, 470]) {
      const a = await r.still(f, "landscape");
      await r.still(f + 37, "landscape");
      const b = await r.still(f, "landscape");
      expect(sha(b.png), `frame ${f}`).toBe(sha(a.png));
    }
  });
});

describe("soundtrack", () => {
  it("mixes sequence-relative cues at the right absolute time, across parallel workers", async () => {
    const out = await mkdtemp(path.join(os.tmpdir(), "fm-sfx-"));
    try {
      const fixture = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "fixtures/sfx.tsx");
      const [res] = await render({ entry: fixture, outDir: out, workers: 3, draft: true });
      expect(res!.audio?.cues).toBe(2);
      const pcm = await decode(res!.file, { sampleRate: 48000, channels: 1 });
      // Energy per 10 ms window; clicks should start at 0.5 s and 1.333 s (frames 15 and 40).
      const win = 480;
      const loud: number[] = [];
      for (let w = 0; w * win < pcm.data.length; w++) {
        let e = 0;
        for (let i = w * win; i < (w + 1) * win && i < pcm.data.length; i++) e += pcm.data[i]! ** 2;
        if (e > 0.05) loud.push(w * 0.01);
      }
      const onsets = loud.filter((t, i) => i === 0 || t - loud[i - 1]! > 0.1);
      expect(onsets.length).toBe(2);
      expect(Math.abs(onsets[0]! - 0.5)).toBeLessThan(0.03);
      expect(Math.abs(onsets[1]! - 40 / 30)).toBeLessThan(0.03);
    } finally {
      await rm(out, { recursive: true, force: true });
    }
  });
});


describe("release film", () => {
  const film = path.resolve(path.dirname(entry), "../gallery/update.tsx");
  let renderer: Renderer;
  beforeAll(async () => { renderer = await Renderer.start(film); });
  afterAll(async () => { await renderer?.close(); });

  it("matches the two live boxes halfway through a shared transition, including backwards seeks", async () => {
    const { results } = await renderer.inspect("landscape", [264, 340, 125, 264], () =>
      Array.from(document.querySelectorAll("[data-fm-shared]"), el => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return [x, y, width, height];
      }), null);
    const [mid, after, before, again] = results.map(r => r.result);
    expect(mid).toHaveLength(2);
    expect(again).toEqual(mid);
    expect(after).toHaveLength(1);
    expect(before).toHaveLength(1);
    for (let i = 0; i < 4; i++) {
      const expected = (before![0]![i]! + after![0]![i]!) / 2;
      for (const rect of mid!) expect(Math.abs(rect[i]! - expected)).toBeLessThan(1);
    }
  });

  it("keeps the protected headline inside the requested inset in both formats", async () => {
    for (const format of ["vertical", "landscape"]) {
      const { results } = await renderer.inspect(format, [1470], () => {
        const r = document.querySelector("[data-fm-protect]")!.getBoundingClientRect();
        return [r.left / innerWidth, r.right / innerWidth, r.top / innerHeight, r.bottom / innerHeight];
      }, null);
      const [left, right, top, bottom] = results[0]!.result;
      expect(left).toBeCloseTo(.12, 3);
      expect(right).toBeCloseTo(.88, 3);
      expect(top).toBeGreaterThan(.12);
      expect(bottom).toBeLessThan(.88);
    }
  });

  it("renders the same masked glyphs and curved camera poses when scrubbing", async () => {
    const { pngs } = await renderer.stills("vertical", [565, 903, 1150, 903, 565], .25);
    expect(sha(pngs[0]!)).toBe(sha(pngs[4]!));
    expect(sha(pngs[1]!)).toBe(sha(pngs[3]!));
  });
});
