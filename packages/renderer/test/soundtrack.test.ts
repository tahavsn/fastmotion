import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { decode, encodeWav } from "@fastmotion/audio";
import { buildSoundtrack } from "../src/soundtrack.js";

const SR = 48000;
let tmp: string;
let click: string;

/** The second of the loudest sample in a stereo PCM. */
function peakSecond(data: Float32Array): number {
  let at = 0;
  for (let i = 0; i < data.length; i += 2) if (Math.abs(data[i]!) > Math.abs(data[at]!)) at = i;
  return at / 2 / SR;
}

beforeAll(async () => {
  tmp = await mkdtemp(path.join(tmpdir(), "fm-soundtrack-"));
  // 0.5 s of silence with one loud sample at 0.25 s: the sound's "peak".
  const data = new Float32Array(SR * 0.5 * 2);
  data[SR * 0.25 * 2] = data[SR * 0.25 * 2 + 1] = 0.9;
  click = path.join(tmp, "click.wav");
  await writeFile(click, encodeWav({ sampleRate: SR, channels: 2, data }));
});
afterAll(() => rm(tmp, { recursive: true, force: true }));

describe("custom sounds", () => {
  const cues = [{ name: "hit", frame: 30, volume: 1, rate: 1 }];
  const run = (def: string | { src: string; sync?: number }) =>
    buildSoundtrack({ audio: { loudness: false, sfx: { volume: 1, sounds: { hit: def } } }, cues, fps: 30, range: [0, 60], total: 60, serverUrl: "http://localhost/", tmp });

  it("plays a plain URL from its first sample", async () => {
    const r = await run(pathToFileURL(click).href);
    expect(peakSecond((await decode(r!.wav)).data)).toBeCloseTo(1.25, 2);
  });

  it("starts a sound with a sync point early, so its peak lands on the cue frame", async () => {
    const r = await run({ src: pathToFileURL(click).href, sync: 0.25 });
    expect(peakSecond((await decode(r!.wav)).data)).toBeCloseTo(1.0, 2);
  });
});
