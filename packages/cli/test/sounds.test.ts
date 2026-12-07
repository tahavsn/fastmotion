import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { addCredits, EARSHOT_CREDIT, openverseCredit, parseEarshot, slug, type AudioHit } from "../src/sounds.js";

const hit: AudioHit = {
  id: "12966e50-ea5e-4600-9359-892b35661602",
  title: "Upbeat loop",
  creator: "mistermender",
  license: "cc0",
  licenseVersion: "1.0",
  licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
  duration: 57.6,
  url: "https://cdn.freesound.org/previews/512/512340_x-hq.mp3",
  filetype: "mp3",
  landingUrl: "https://freesound.org/people/mistermender/sounds/512340",
  source: "freesound",
  category: null,
  tags: ["upbeat"],
  attribution: "",
};

describe("earshot answers", () => {
  it("reads the design, length and peak", () => {
    const out = "land.wav: thump/soft (0.09 s, peak at 0.01 s, -20 LUFS, clean) [soft thump, lands]\nalso: thump/book, land/soft\n";
    expect(parseEarshot(out, "/x/assets/sfx/land.wav")).toMatchObject({ design: "thump/soft", duration: 0.09, peak: 0.01 });
  });
  it("fails loudly on an answer it can't read", () => {
    expect(() => parseEarshot("something else", "a.wav")).toThrow(/could not read/);
  });
});

describe("credits", () => {
  it("lists each work once, with title, creator, licence, source and Openverse", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "fm-credits-"));
    try {
      expect(await addCredits(dir, [openverseCredit(hit, "assets/music/upbeat.mp3"), EARSHOT_CREDIT])).toBe(2);
      expect(await addCredits(dir, [openverseCredit(hit, "assets/music/upbeat.mp3")])).toBe(0);
      const text = await readFile(path.join(dir, "CREDITS.md"), "utf8");
      expect(text).toContain('"Upbeat loop" by mistermender');
      expect(text).toContain("CC0 1.0");
      expect(text).toContain(hit.landingUrl);
      expect(text).toContain("Openverse");
      expect(text).toContain("earshot");
      expect(text.match(/openverse:12966e50/g)).toHaveLength(1);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

it("slugs titles into file names", () => {
  expect(slug("Swosh swoosh whoosh air sound, free!")).toBe("swosh-swoosh-whoosh-air-sound-free");
  expect(slug("***")).toBe("sound");
});
