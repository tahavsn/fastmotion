/**
 * Resolve cue names to sounds from the bundled library (@fastmotion/sfx) and decode them.
 */
import type { Cue } from "@fastmotion/core";
import { findSound, soundPath, type SoundInfo } from "@fastmotion/sfx";
import { decode, type Pcm } from "./pcm.js";

/** A decoded sound. `sync` is the second in the file that should land on the cue's frame. */
export interface Sound extends Pcm {
  sync?: number;
}

/** Typing beds by speed, shortest first. A `typing` cue with a length picks the first that covers it. */
const TYPING: Record<string, string[]> = {
  typing: ["keyboard-typing-steady-short", "keyboard-typing-steady-medium", "keyboard-typing-steady-long"],
  "typing-quick": ["keyboard-typing-quick-short", "keyboard-typing-quick-medium", "keyboard-typing-quick-long"],
};

/** The library sound a cue plays, or undefined if the name isn't in the library. */
export function librarySound(cue: Pick<Cue, "name" | "length">, fps: number): SoundInfo | undefined {
  const family = TYPING[cue.name];
  if (family && cue.length !== undefined) {
    const seconds = cue.length / fps;
    const fit = family.map((id) => findSound(id)!).find((s) => s.duration - s.sync.at >= seconds);
    return fit ?? findSound(family.at(-1)!);
  }
  return findSound(cue.name);
}

/**
 * Decode every library sound the cues need (custom sounds win and are skipped). Returns them
 * keyed by library id; pass the result to `mix({ library })`.
 */
export async function loadLibrary(cues: Cue[], fps: number, custom: Record<string, unknown> = {}): Promise<Record<string, Sound>> {
  const out: Record<string, Sound> = {};
  for (const cue of cues) {
    if (custom[cue.name]) continue;
    const s = librarySound(cue, fps);
    if (!s || out[s.id]) continue;
    out[s.id] = { ...(await decode(soundPath(s))), sync: s.sync.at };
  }
  return out;
}
