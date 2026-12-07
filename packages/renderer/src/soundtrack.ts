/**
 * Build the soundtrack for a render: fetch the music and custom sounds from the dev server,
 * mix them with the SFX cues collected during capture, and mux the result into the MP4.
 */
import path from "node:path";
import { writeFile, rename } from "node:fs/promises";
import type { AudioSettings, Cue } from "@fastmotion/core";
import { decode, loadLibrary, mix, writeWav, type Pcm, type Sound } from "@fastmotion/audio";
import { spawn } from "node:child_process";
import { runFfmpeg } from "./ffmpeg.js";

/** Fetch a URL the page used (e.g. new URL("./track.mp3", import.meta.url)) to a temp file. */
async function fetchAsset(src: string, serverUrl: string, tmp: string, name: string): Promise<string> {
  const url = new URL(src, serverUrl);
  if (url.protocol === "file:") return decodeURIComponent(url.pathname);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load audio "${src}" (HTTP ${res.status}). Use new URL("./file.mp3", import.meta.url).href.`);
  const file = path.join(tmp, name + path.extname(url.pathname));
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

export interface SoundtrackInput {
  audio: AudioSettings | undefined;
  cues: Cue[];
  fps: number;
  /** Frames being rendered [start, end). */
  range: [number, number];
  /** Composition length in frames. */
  total: number;
  serverUrl: string;
  tmp: string;
}

export interface SoundtrackResult {
  wav: string;
  cueCount: number;
  missing: string[];
  hasMusic: boolean;
}

/** Mix the soundtrack. Returns null when there's nothing to hear. */
export async function buildSoundtrack({ audio, cues, fps, range, total, serverUrl, tmp }: SoundtrackInput): Promise<SoundtrackResult | null> {
  const [start, end] = range;
  const sfxOn = audio?.sfx !== false;
  const sfx = typeof audio?.sfx === "object" ? audio.sfx : {};
  const voiceNames = new Set(Object.keys(audio?.voice?.sounds ?? {}));
  // Muting SFX keeps the voice.
  const inRange = cues.filter((c) => c.frame >= start && c.frame < end && (sfxOn || voiceNames.has(c.name))).map((c) => ({ ...c, frame: c.frame - start }));
  if (!audio?.src && inRange.length === 0) return null;

  const duration = (end - start) / fps;
  let music: Pcm | undefined;
  if (audio?.src) {
    const file = await fetchAsset(audio.src, serverUrl, tmp, "music");
    music = await decode(file, { start: (audio.offset ?? 0) + start / fps, duration });
  }

  const sounds: Record<string, Sound> = {};
  for (const [name, def] of Object.entries(sfx.sounds ?? {})) {
    const { src, sync } = typeof def === "string" ? { src: def, sync: 0 } : def;
    sounds[name] = { ...(await decode(await fetchAsset(src, serverUrl, tmp, `sfx-${name}`))), sync: sync ?? 0 };
  }
  const voices: Record<string, Sound> = {};
  for (const [name, src] of Object.entries(audio?.voice?.sounds ?? {})) {
    voices[name] = await decode(await fetchAsset(src, serverUrl, tmp, `voice-${name}`));
  }
  const library = await loadLibrary(inRange.filter((c) => !voices[c.name]), fps, sounds);

  const { pcm, missing } = mix({
    duration,
    fps,
    music,
    musicVolume: audio?.volume,
    // A partial render (--frames) only fades out if it reaches the real end.
    fadeOut: end < total ? 0 : audio?.fadeOut,
    cues: inRange,
    sfxVolume: sfx.volume,
    sounds,
    library,
    voices,
    voiceVolume: audio?.voice?.volume,
    voiceDuck: audio?.voice?.duck,
  });
  const raw = path.join(tmp, "soundtrack-raw.wav");
  await writeWav(raw, pcm);
  const wav = path.join(tmp, "soundtrack.wav");
  const target = audio?.loudness === undefined ? -14 : audio.loudness;
  if (target === false) await rename(raw, wav);
  else await masterLoudness(raw, wav, target);
  return { wav, cueCount: inRange.length, missing, hasMusic: !!music };
}

/**
 * Two-pass EBU R128 loudness normalization (ffmpeg loudnorm): measure, then apply a linear
 * gain to hit `lufs` integrated with a −1.5 dBTP ceiling. Linear mode keeps the dynamics.
 */
async function masterLoudness(input: string, output: string, lufs: number): Promise<void> {
  const measured = await new Promise<string>((resolve, reject) => {
    const p = spawn("ffmpeg", ["-hide_banner", "-i", input, "-af", `loudnorm=I=${lufs}:TP=-1.5:LRA=11:print_format=json`, "-f", "null", "-"]);
    let err = "";
    p.stderr.on("data", (d) => (err += d));
    p.on("error", reject);
    p.on("close", (c) => (c === 0 ? resolve(err) : reject(new Error(`loudness measurement failed: ${err.slice(-400)}`))));
  });
  const json = measured.slice(measured.lastIndexOf("{"), measured.lastIndexOf("}") + 1);
  const m = JSON.parse(json) as Record<string, string>;
  // Silence (e.g. no audio at all) can't be normalized; keep it as is.
  if (!Number.isFinite(Number(m.input_i)) || Number(m.input_i) < -70) {
    await rename(input, output);
    return;
  }
  const af = `loudnorm=I=${lufs}:TP=-1.5:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
  // A brick-wall limiter at −3 dBFS afterwards: the gain can push transients over full scale,
  // and AAC encoding overshoots broadband transients (whooshes) by up to ~1.5 dB.
  await runFfmpeg(["-i", input, "-af", `${af},alimiter=limit=0.708:attack=1:release=60:level=false`, "-ar", "48000", "-c:a", "pcm_s16le", output]);
}

/** Replace `video` with a copy that has `wav` as its audio track (video stream copied, not re-encoded). */
export async function muxAudio(video: string, wav: string, tmp: string): Promise<void> {
  const out = path.join(tmp, "muxed.mp4");
  await runFfmpeg(["-i", video, "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out]);
  await rename(out, video);
}
