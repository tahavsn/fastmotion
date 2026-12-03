import { describe, expect, it } from "vitest";
import { interpolate, Easing, spring, springDuration, SpringPresets, random, toFrames, defineComposition } from "../src/index.js";

describe("interpolate", () => {
  it("maps linearly and clamps by default", () => {
    expect(interpolate(5, [0, 10], [0, 100])).toBe(50);
    expect(interpolate(-5, [0, 10], [0, 100])).toBe(0);
    expect(interpolate(15, [0, 10], [0, 100])).toBe(100);
  });
  it("supports multi-segment ranges", () => {
    expect(interpolate(15, [0, 10, 20], [0, 1, 0])).toBeCloseTo(0.5);
  });
  it("extends when asked", () => {
    expect(interpolate(20, [0, 10], [0, 1], { extrapolateRight: "extend" })).toBeCloseTo(2);
  });
  it("rejects bad ranges", () => {
    expect(() => interpolate(0, [0, 0], [0, 1])).toThrow(/strictly increasing/);
    expect(() => interpolate(0, [0, 1], [0])).toThrow(/differ in length/);
  });
});

describe("easing", () => {
  it("hits the endpoints", () => {
    for (const fn of [Easing.standard, Easing.out, Easing.in, Easing.inOut, Easing.snap, Easing.back]) {
      expect(fn(0)).toBe(0);
      expect(fn(1)).toBe(1);
    }
  });
  it("matches CSS ease (0.25, 0.1, 0.25, 1) at the midpoint", () => {
    expect(Easing.bezier(0.25, 0.1, 0.25, 1)(0.5)).toBeCloseTo(0.8024, 3);
  });
  it("back overshoots", () => {
    const max = Math.max(...Array.from({ length: 101 }, (_, i) => Easing.back(i / 100)));
    expect(max).toBeGreaterThan(1);
  });
});

describe("spring", () => {
  it("starts at from and settles at to", () => {
    expect(spring({ frame: 0, fps: 30 })).toBe(0);
    expect(spring({ frame: 120, fps: 30, from: 10, to: 20 })).toBeCloseTo(20, 2);
  });
  it("respects delay", () => {
    expect(spring({ frame: 5, fps: 30, delay: 10 })).toBe(0);
  });
  it("is a pure function of frame (seeking matches playback)", () => {
    const a = Array.from({ length: 60 }, (_, f) => spring({ frame: f, fps: 30, ...SpringPresets.bouncy }));
    const b = Array.from({ length: 60 }, (_, f) => spring({ frame: f, fps: 30, ...SpringPresets.bouncy }));
    expect(a).toEqual(b);
  });
  it("bouncy overshoots, snappy barely does", () => {
    const peak = (cfg: object) => Math.max(...Array.from({ length: 90 }, (_, f) => spring({ frame: f, fps: 30, ...cfg })));
    expect(peak(SpringPresets.bouncy)).toBeGreaterThan(1.1);
    expect(peak(SpringPresets.snappy)).toBeLessThan(1.02);
  });
  it("reports a sensible settle duration", () => {
    const d = springDuration(30, SpringPresets.snappy);
    expect(d).toBeGreaterThan(5);
    expect(d).toBeLessThan(30);
  });
});

describe("random", () => {
  it("is deterministic and in range", () => {
    expect(random("a")).toBe(random("a"));
    expect(random("a")).not.toBe(random("b"));
    for (let i = 0; i < 100; i++) {
      const v = random(i);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe("composition", () => {
  const C = () => null;
  it("converts seconds to frames", () => {
    expect(toFrames("1.5s", 30)).toBe(45);
    expect(toFrames(12, 30)).toBe(12);
    expect(() => toFrames("1.5" as never, 30)).toThrow(/Invalid time/);
  });
  it("defaults to landscape + vertical", () => {
    const c = defineComposition({ id: "x", duration: 2, component: C });
    expect(c.durationInFrames).toBe(60);
    expect(Object.keys(c.formats)).toEqual(["landscape", "vertical"]);
  });
  it("rejects odd dimensions", () => {
    expect(() => defineComposition({ id: "x", duration: 1, component: C, formats: { odd: { width: 1001, height: 1000 } } })).toThrow(/even/);
  });
});
