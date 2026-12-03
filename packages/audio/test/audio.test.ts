import os from "node:os";
import path from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { beatGrid } from "@fastmotion/core";
import { detectBeats, demoTrack, writeWav, mix, builtinSfx, builtinNames, fft, SR } from "../src/index.js";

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
});

describe("mix", () => {
  it("places cues at their frame and reports missing sounds", () => {
    const { pcm, missing, peak } = mix({
      duration: 2,
      fps: 30,
      cues: [
        { name: "click", frame: 30, volume: 1, rate: 1 },
        { name: "nope", frame: 10, volume: 1, rate: 1 },
      ],
    });
    expect(missing).toEqual(["nope"]);
    expect(peak).toBeLessThanOrEqual(1);
    const energy = (a: number, b: number) => {
      let e = 0;
      for (let i = Math.floor(a * SR) * 2; i < Math.floor(b * SR) * 2; i++) e += pcm.data[i]! ** 2;
      return e;
    };
    expect(energy(0, 0.95)).toBe(0);
    expect(energy(1, 1.06)).toBeGreaterThan(0.1);
  });
  it("is deterministic", () => {
    const opts = { duration: 1, fps: 30, cues: [{ name: "key", frame: 3, volume: 1, rate: 1 }, { name: "whoosh", frame: 9, volume: 1, rate: 1.1 }] };
    expect(Buffer.from(mix(opts).pcm.data.buffer).equals(Buffer.from(mix(opts).pcm.data.buffer))).toBe(true);
  });
  it("every built-in sound is non-silent and within range", () => {
    for (const n of builtinNames) {
      const s = builtinSfx(n);
      const peak = Math.max(...s.map(Math.abs));
      expect(peak, n).toBeGreaterThan(0.1);
      expect(peak, n).toBeLessThanOrEqual(0.6);
    }
  });
});
