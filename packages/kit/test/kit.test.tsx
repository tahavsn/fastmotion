import { describe, expect, it } from "vitest";
import { createElement as h } from "react";
import { Series, planSeries, seriesDuration, parseWords, createTheme, defaultTheme, scatterLayout } from "../src/index.js";

describe("parseWords", () => {
  it("marks *accent* words, including multi-word spans", () => {
    expect(parseWords("Meet the *new* AI")).toEqual([
      { text: "Meet", accent: false },
      { text: "the", accent: false },
      { text: "new", accent: true },
      { text: "AI", accent: false },
    ]);
    expect(parseWords("Tell Lena. *She plans it.*").filter((w) => w.accent).map((w) => w.text)).toEqual(["She", "plans", "it."]);
  });
});

describe("planSeries", () => {
  const S = Series.Scene;
  const T = Series.Transition;
  it("lays scenes end to end, overlapping by each transition", () => {
    const kids = [h(S, { key: 1, duration: 30 }), h(T, { key: 2, duration: 6 }), h(S, { key: 3, duration: 30 }), h(T, { key: 4, kind: "cut" }), h(S, { key: 5, duration: "1s" })];
    const { scenes, total } = planSeries(kids, 30);
    expect(scenes.map((s) => s.start)).toEqual([0, 24, 54]);
    expect(total).toBe(84);
    expect(seriesDuration(kids, 30)).toBeCloseTo(2.8);
  });
  it("rejects a transition longer than the scene before it", () => {
    expect(() => planSeries([h(S, { key: 1, duration: 4 }), h(T, { key: 2, duration: 10 }), h(S, { key: 3, duration: 30 })], 30)).toThrow(/longer than the scene/);
  });
  it("rejects a leading transition and stray children", () => {
    expect(() => planSeries([h(T, { key: 1 }), h(S, { key: 2, duration: 30 })], 30)).toThrow(/after a <Series.Scene>/);
    expect(() => planSeries([h("div", { key: 1 })], 30)).toThrow(/must be <Series.Scene>/);
  });
});

describe("createTheme", () => {
  it("deep-merges fonts and colors", () => {
    const t = createTheme({ fonts: { display: "Geist" }, colors: { bg: "#fff" } });
    expect(t.fonts.display).toBe("Geist");
    expect(t.fonts.text).toBe(defaultTheme.fonts.text);
    expect(t.colors.bg).toBe("#fff");
    expect(t.colors.accents).toEqual(defaultTheme.colors.accents);
  });
});

describe("scatterLayout", () => {
  const cases = [
    { W: 1920, H: 1080, sizes: Array.from({ length: 8 }, () => ({ w: 390, h: 70 })) },
    { W: 1080, H: 1920, sizes: Array.from({ length: 8 }, () => ({ w: 390, h: 70 })) },
    { W: 1080, H: 1920, sizes: [140, 110, 160, 90, 100, 90].map((w) => ({ w, h: 50 })) },
  ];
  for (const { W, H, sizes } of cases) {
    it(`keeps ${sizes.length} items apart and inside ${W}×${H}`, () => {
      const pad = 20;
      const pts = scatterLayout(sizes, W, H, pad, "t");
      pts.forEach(([x, y], i) => {
        const { w, h } = sizes[i]!;
        expect(x - w / 2).toBeGreaterThanOrEqual(pad - 0.5);
        expect(x + w / 2).toBeLessThanOrEqual(W - pad + 0.5);
        expect(y - h / 2).toBeGreaterThanOrEqual(pad - 0.5);
        expect(y + h / 2).toBeLessThanOrEqual(H - pad + 0.5);
        for (let j = i + 1; j < pts.length; j++) {
          const [x2, y2] = pts[j]!;
          const overlapX = (w + sizes[j]!.w) / 2 - Math.abs(x - x2);
          const overlapY = (h + sizes[j]!.h) / 2 - Math.abs(y - y2);
          expect(overlapX <= 0.5 || overlapY <= 0.5, `items ${i} and ${j} overlap`).toBe(true);
        }
      });
    });
  }
});
