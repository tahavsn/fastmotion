/**
 * The bundled sound library: 320 CC0 sounds from SFX Kit by Wyzowl, with sync points and
 * levels. The mixer resolves cue names here; agents read the catalogue in the skill's
 * references/sounds.md.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export interface SoundInfo {
  id: string;
  name: string;
  category: string;
  /** Path relative to the package root. */
  file: string;
  /** Seconds. */
  duration: number;
  description: string;
  character: string;
  useFor: string[];
  avoidFor: string[];
  tags: string[];
  /** Length of on-screen moment the sound fits, in seconds. */
  fitsSeconds: [number, number];
  /** `at`: seconds into the file that should meet the moment (the hit, the peak of a move). */
  sync: { at: number; meets: string; how: string };
  /** Loudest 150 ms in LUFS, and the intensity tier within its category. */
  level: { lufs: number; tier: string };
  /** Playback-rate range that still sounds natural. */
  rate?: [number, number];
}

interface Library {
  source: { name: string; url: string; version: string; commit: string; license: string };
  categories: { id: string; title: string; description: string }[];
  sounds: SoundInfo[];
}

const root = new URL("../", import.meta.url);
const library = JSON.parse(readFileSync(new URL("sounds.json", root), "utf8")) as Library;
const byId = new Map(library.sounds.map((s) => [s.id, s]));

/**
 * Short names for the sounds videos use most. The kit components cue these, so changing a
 * mapping here changes every video's default sound for that moment. (`key`, the per-character
 * typing click, is synthesized by @fastmotion/audio instead.)
 */
export const aliases: Record<string, string> = {
  click: "click-mouse-soft",
  tap: "click-tap-soft",
  typing: "keyboard-typing-steady-short",
  "typing-quick": "keyboard-typing-quick-short",
  pop: "pop-small-in",
  toggle: "click-toggle-on-soft",
  tick: "click-toggle-on-soft",
  success: "notification-success-soft",
  whoosh: "whoosh-medium-soft",
  swish: "whoosh-fast-soft",
  swipe: "swipe-medium-soft",
  riser: "riser-2s-soft",
  reverse: "reverse-whoosh-medium-soft",
  boom: "boom-hit-soft",
  sub: "bass-sub-drop-short",
  shimmer: "shimmer-medium-soft",
  sting: "sting-minimal-short",
};

/** Where the library came from (name, URL, version, commit, license). */
export const source = library.source;
export const categories = library.categories;
export const sounds: readonly SoundInfo[] = library.sounds;

/** A sound by id or short name, or undefined. */
export function findSound(name: string): SoundInfo | undefined {
  return byId.get(aliases[name] ?? name);
}

/** Absolute path of a sound's file. */
export function soundPath(sound: SoundInfo): string {
  return fileURLToPath(new URL(sound.file, root));
}
