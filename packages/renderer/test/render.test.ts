import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Renderer, chunkFrames } from "../src/index.js";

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

