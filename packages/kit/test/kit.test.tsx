import { describe, expect, it } from "vitest";
import { createElement as h } from "react";
import { Series, planSeries, seriesDuration, parseWords, createTheme, defaultTheme } from "../src/index.js";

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
