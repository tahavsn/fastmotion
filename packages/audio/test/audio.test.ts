import os from "node:os";
import path from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { beatGrid } from "@fastmotion/core";
import { readFileSync } from "node:fs";
import { aliases, findSound, sounds } from "@fastmotion/sfx";
import { detectBeats, demoTrack, writeWav, mix, loadLibrary, librarySound, metronome, fft, SR } from "../src/index.js";

let dir: string;
beforeAll(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "fm-audio-"));
});
afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("fft", () => {
  it("finds a pure tone in the right bin", () => {
    const n = 1024;
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    for (let i = 0; i < n; i++) re[i] = Math.sin((2 * Math.PI * 50 * i) / n);
    fft(re, im);
    let best = 0;
    for (let k = 1; k < n / 2; k++) if (Math.hypot(re[k]!, im[k]!) > Math.hypot(re[best]!, im[best]!)) best = k;
    expect(best).toBe(50);
  });
});

describe("beat detection", () => {
  const cases = [
    { bpm: 120, delay: 0 },
    { bpm: 97, delay: 0.37 },
    { bpm: 140, delay: 0.1 },
    // AAC adds encoder padding and smears transients: a realistic delivery format.
    { bpm: 118, delay: 0, aac: true },
  ];
  for (const { bpm, delay, aac } of cases) {
    it(`tracks ${bpm} BPM (start ${delay}s${aac ? ", AAC" : ""}) to within one video frame`, async () => {
      const wav = path.join(dir, `t${bpm}.wav`);
      await writeWav(wav, demoTrack({ bpm, bars: 8, startDelay: delay }));
      const file = aac ? path.join(dir, `t${bpm}.m4a`) : wav;
      if (aac) execFileSync("ffmpeg", ["-y", "-v", "error", "-i", wav, "-c:a", "aac", "-b:a", "160k", file]);
      const res = await detectBeats(file);
      expect(res.bpm).toBeGreaterThan(bpm - 1.5);
      expect(res.bpm).toBeLessThan(bpm + 1.5);

      const period = 60 / bpm;
      const truth = Array.from({ length: 32 }, (_, i) => delay + i * period);
      // Every true beat (except the very first and last) has a detected beat within 20 ms.
      const errs = truth.slice(1, -1).map((t) => Math.min(...res.beats.map((b) => Math.abs(b - t))));
      expect(Math.max(...errs)).toBeLessThan(0.02);
      // Downbeats land on bar starts.
      for (const d of res.downbeats.slice(1, -1)) {
        const bar = (d - delay) / (period * 4);
        expect(Math.abs(bar - Math.round(bar))).toBeLessThan(0.02);
      }
    });
  }
});

describe("beatGrid", () => {
  const data = { bpm: 120, beats: [0.5, 1, 1.5, 2, 2.5, 3], downbeats: [1, 3], duration: 4 };
  it("maps beats and bars to frames, extending past the data", () => {
    const g = beatGrid(data, 30);
    expect(g.beat(0)).toBe(15);
    expect(g.beat(7)).toBe(120); // extrapolated: 3s + 2 × 0.5s
    expect(g.bar(0)).toBe(30); // first downbeat is beat index 1
    expect(g.bar(1)).toBe(90);
    expect(g.span(0, 4)).toBe(60);
    expect(g.seconds(0, 4)).toBe(2);
    expect(g.snap(40)).toBe(45);
    expect(g.indexAt(46)).toBe(2);
    expect(g.beat(1.5)).toBe(38); // halfway between 1.0s and 1.5s
    expect(g.span(0, 0.5)).toBe(8);
  });
  it("applies the audio offset", () => {
    const g = beatGrid(data, 30, 1);
    expect(g.beat(0)).toBe(0); // the beat at 1s is now at frame 0
  });
  it("counts a beat just before a rounded offset as beat 0", () => {
    const g = beatGrid({ ...data, beats: [0.497, 0.997, 1.497] }, 30, 0.5);
    expect(g.beat(0)).toBe(0);
    expect(g.beat(1)).toBe(15);
  });
});

const energy = (data: Float32Array, a: number, b: number) => {
  let e = 0;
  for (let i = Math.max(0, Math.floor(a * SR)) * 2; i < Math.floor(b * SR) * 2; i++) e += data[i]! ** 2;
  return e;
};

describe("mix", () => {
  it("places cues at their frame and reports missing sounds", async () => {
    const cues = [
      { name: "click", frame: 30, volume: 1, rate: 1 },
      { name: "nope", frame: 10, volume: 1, rate: 1 },
    ];
    const { pcm, missing, peak } = mix({ duration: 2, fps: 30, cues, library: await loadLibrary(cues, 30) });
    expect(missing).toEqual(["nope"]);
    expect(peak).toBeLessThanOrEqual(1);
    expect(energy(pcm.data, 0, 0.95)).toBe(0);
    expect(energy(pcm.data, 0.98, 1.1)).toBeGreaterThan(0.01);
  });
  it("starts library sounds early so their sync point lands on the cue", async () => {
    const cues = [{ name: "riser", frame: 90, volume: 1, rate: 1 }];
    const sync = findSound("riser")!.sync.at;
    expect(sync).toBeGreaterThan(1);
    const { pcm } = mix({ duration: 4, fps: 30, cues, library: await loadLibrary(cues, 30) });
    // The riser builds before the cue (3s) and is already sounding a second before it.
    expect(energy(pcm.data, 3 - sync, 3)).toBeGreaterThan(0);
    expect(energy(pcm.data, 0, 3 - sync - 0.05)).toBe(0);
  });
  it("picks a typing bed that covers the cue's length and cuts it there", async () => {
    expect(librarySound({ name: "typing", length: 15 }, 30)!.id).toBe("keyboard-typing-steady-short");
    expect(librarySound({ name: "typing", length: 40 }, 30)!.id).toBe("keyboard-typing-steady-medium");
    expect(librarySound({ name: "typing-quick", length: 600 }, 30)!.id).toBe("keyboard-typing-quick-long");
    const cues = [{ name: "typing", frame: 0, volume: 1, rate: 1, length: 15 }];
    const { pcm } = mix({ duration: 3, fps: 30, cues, library: await loadLibrary(cues, 30) });
    expect(energy(pcm.data, 0, 0.5)).toBeGreaterThan(0);
    expect(energy(pcm.data, 0.75, 3)).toBe(0);
  });
  it("plays a synthesized key per typed character", () => {
    const cues = [0, 2, 4].map((frame) => ({ name: "key", frame, volume: 1, rate: 1 }));
    const { pcm, missing } = mix({ duration: 1, fps: 30, cues });
    expect(missing).toEqual([]);
    expect(energy(pcm.data, 0, 0.04)).toBeGreaterThan(0);
    expect(energy(pcm.data, 0.2, 1)).toBe(0);
  });
  it("custom sounds override the library and play from their first sample", async () => {
    const { pcm, missing } = mix({ duration: 1, fps: 30, cues: [{ name: "click", frame: 15, volume: 1, rate: 1 }], sounds: metronome() });
    expect(missing).toEqual([]);
    expect(energy(pcm.data, 0, 0.49)).toBe(0);
    expect(energy(pcm.data, 0.5, 0.56)).toBeGreaterThan(0);
  });
  it("is deterministic", async () => {
    const cues = [{ name: "pop", frame: 3, volume: 1, rate: 1 }, { name: "whoosh", frame: 9, volume: 1, rate: 1.1 }];
    const opts = { duration: 1, fps: 30, cues, library: await loadLibrary(cues, 30) };
    expect(Buffer.from(mix(opts).pcm.data.buffer).equals(Buffer.from(mix(opts).pcm.data.buffer))).toBe(true);
  });
});

describe("sound library", () => {
  it("every short name points at a sound", () => {
    for (const [alias, id] of Object.entries(aliases)) expect(findSound(alias)?.id, alias).toBe(id);
  });
  it("the SfxId type in core lists exactly the library's sounds", () => {
    const src = readFileSync(new URL("../../core/src/sfx-ids.ts", import.meta.url), "utf8");
    const ids = [...src.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    expect(ids).toEqual(sounds.map((s) => s.id));
  });
  it("the SfxAlias type in core matches the short names", () => {
    const src = readFileSync(new URL("../../core/src/audio.ts", import.meta.url), "utf8");
    const block = src.slice(src.indexOf("export type SfxAlias"), src.indexOf("export type SfxName"));
    const names = [...block.matchAll(/"([^"]+)"/g)].map((m) => m[1]).sort();
    // `key` is synthesized (per-character typing), so it has no library alias.
    expect(names).toEqual([...Object.keys(aliases), "key"].sort());
  });
});
