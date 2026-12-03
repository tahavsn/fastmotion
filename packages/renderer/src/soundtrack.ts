/**
 * Build the soundtrack for a render: fetch the music and custom sounds from the dev server,
 * mix them with the SFX cues collected during capture, and mux the result into the MP4.
 */
import path from "node:path";
import { writeFile, rename } from "node:fs/promises";
import type { AudioSettings, Cue } from "@fastmotion/core";
import { decode, mix, writeWav, type Pcm } from "@fastmotion/audio";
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
  const inRange = sfxOn ? cues.filter((c) => c.frame >= start && c.frame < end).map((c) => ({ ...c, frame: c.frame - start })) : [];
  if (!audio?.src && inRange.length === 0) return null;

  const duration = (end - start) / fps;
  let music: Pcm | undefined;
  if (audio?.src) {
    const file = await fetchAsset(audio.src, serverUrl, tmp, "music");
    music = await decode(file, { start: (audio.offset ?? 0) + start / fps, duration });
  }

  const sounds: Record<string, Pcm> = {};
  for (const [name, src] of Object.entries(sfx.sounds ?? {})) {
    sounds[name] = await decode(await fetchAsset(src, serverUrl, tmp, `sfx-${name}`));
  }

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
  });
  const wav = path.join(tmp, "soundtrack.wav");
  await writeWav(wav, pcm);
  return { wav, cueCount: inRange.length, missing, hasMusic: !!music };
}

/** Replace `video` with a copy that has `wav` as its audio track (video stream copied, not re-encoded). */
export async function muxAudio(video: string, wav: string, tmp: string): Promise<void> {
  const out = path.join(tmp, "muxed.mp4");
  await runFfmpeg(["-i", video, "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out]);
  await rename(out, video);
}
