/**
 * Outside sources of sound:
 * - Openverse (https://openverse.org), WordPress Foundation's search of openly licensed media:
 *   find and download music and sound effects, with their attribution.
 * - earshot (https://github.com/Leonxlnx/earshot, MIT, by Leonxlnx): renders a sound effect in
 *   code from a plain description.
 * Everything fetched or made is recorded in the project's CREDITS.md.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const OPENVERSE = "https://api.openverse.org/v1/audio/";
const USER_AGENT = "fastmotion (+https://github.com/tahavsn/fastmotion)";

/**
 * Licences a video can use without extra obligations beyond credit: public domain (CC0, PDM)
 * and CC BY. Share-alike, no-derivatives and non-commercial licences are left out by default.
 */
export const VIDEO_LICENSES = "cc0,pdm,by";

/** earshot, pinned to a reviewed commit. */
export const EARSHOT_SPEC = "earshot @ git+https://github.com/Leonxlnx/earshot@7a7f7c5c70d4a763a1eca4b3666af7c77e313f97";

export interface AudioHit {
  id: string;
  title: string;
  creator: string;
  license: string;
  licenseVersion: string;
  licenseUrl: string;
  /** Length in seconds (null when the provider doesn't say). */
  duration: number | null;
  url: string;
  filetype: string;
  landingUrl: string;
  source: string;
  /** "music", "sound_effect", … or null when the provider doesn't say. */
  category: string | null;
  tags: string[];
  /** The attribution line Openverse composes for this work. */
  attribution: string;
}

interface OpenverseItem {
  id: string;
  title: string;
  creator?: string;
  license: string;
  license_version?: string;
  license_url?: string;
  duration?: number | null;
  url: string;
  filetype?: string | null;
  foreign_landing_url: string;
  source: string;
  category?: string | null;
  tags?: { name: string }[];
  attribution?: string;
}

function toHit(r: OpenverseItem): AudioHit {
  return {
    id: r.id,
    title: r.title,
    creator: r.creator ?? "unknown",
    license: r.license,
    licenseVersion: r.license_version ?? "",
    licenseUrl: r.license_url ?? "",
    duration: r.duration ? r.duration / 1000 : null,
    url: r.url,
    filetype: r.filetype ?? (path.extname(new URL(r.url).pathname).slice(1) || "mp3"),
    landingUrl: r.foreign_landing_url,
    source: r.source,
    category: r.category ?? null,
    tags: (r.tags ?? []).map((t) => t.name),
    attribution: r.attribution ?? `"${r.title}" by ${r.creator ?? "unknown"} (${r.license.toUpperCase()} ${r.license_version ?? ""})`,
  };
}

async function openverse(url: string): Promise<unknown> {
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/json" } });
  if (res.status === 429) throw new Error("Openverse is rate-limiting this machine; wait a minute and try again.");
  if (!res.ok) throw new Error(`Openverse answered ${res.status} ${res.statusText}`);
  return res.json();
}

/**
 * Search Openverse for audio a video can use. Most providers don't tag a category, so the kind
 * is chosen by length: music is 30 s or longer, a sound effect is under 30 s.
 */
export async function searchAudio(query: string, { kind = "music", license = VIDEO_LICENSES, count = 10 }: { kind?: "music" | "sfx"; license?: string; count?: number } = {}): Promise<AudioHit[]> {
  const length = kind === "music" ? "short,medium,long" : "shortest";
  const params = new URLSearchParams({ q: query, license, length, page_size: String(count), mature: "false" });
  const json = (await openverse(`${OPENVERSE}?${params}`)) as { results: OpenverseItem[] };
  return json.results.map(toHit);
}

/** One Openverse audio work by id. */
export async function audioById(id: string): Promise<AudioHit> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error(`"${id}" is not an Openverse id (a UUID from "fastmotion find-audio").`);
  return toHit((await openverse(`${OPENVERSE}${id}/`)) as OpenverseItem);
}

/** A file-name-safe slug. */
export function slug(s: string, max = 40): string {
  return (
    s
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, max)
      .replace(/-+$/, "") || "sound"
  );
}

/** Download a work into `dir`. Returns the file path. */
export async function downloadAudio(hit: AudioHit, dir: string, name?: string): Promise<string> {
  const res = await fetch(hit.url, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(`could not download ${hit.url}: ${res.status} ${res.statusText}`);
  await mkdir(dir, { recursive: true });
  const ext = hit.filetype.replace(/^\./, "") || "mp3";
  const file = path.join(dir, `${name ?? slug(hit.title)}.${ext}`);
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

// ---------- credits ----------

export interface Credit {
  /** Stable key, so the same work is listed once (e.g. "openverse:<id>", "earshot"). */
  key: string;
  /** One Markdown line. */
  line: string;
}

const CREDITS_HEADER = `# Credits

Third-party work used in this video. Keep this file with the project, and put the music and
sound credits in the video's description (or end card) wherever it's published: CC BY works
require it, and crediting public-domain work is good practice.

`;

/** The credit line for an Openverse work: Openverse's attribution plus the source page. */
export function openverseCredit(hit: AudioHit, file: string): Credit {
  const licence = hit.licenseUrl ? `[${hit.license.toUpperCase()} ${hit.licenseVersion}](${hit.licenseUrl})` : hit.license.toUpperCase();
  return {
    key: `openverse:${hit.id}`,
    line: `- \`${file}\`: "${hit.title}" by ${hit.creator}, ${licence}. Source: ${hit.landingUrl} (via [Openverse](https://openverse.org), ${hit.source}).`,
  };
}

export const EARSHOT_CREDIT: Credit = {
  key: "earshot",
  line: "- Sound effects in `assets/sfx/` made with [earshot](https://github.com/Leonxlnx/earshot) by Leonxlnx (MIT). Its learned designs are rendered from public-domain recordings credited in earshot's own CREDITS files.",
};

/** What every project starts with: the bundled sounds and fonts fastmotion ships. */
export const BUNDLED_CREDITS: Credit[] = [
  {
    key: "sfx-kit",
    line: "- Sound effects from [SFX Kit](https://github.com/wyzowl/sfx-kit) by Wyzowl (CC0 1.0), bundled with fastmotion.",
  },
  {
    key: "fonts",
    line: "- Typefaces bundled with fastmotion (via [Fontsource](https://fontsource.org)), each under the [SIL Open Font License 1.1](https://openfontlicense.org) by its designers.",
  },
];

/** Add credits to `<dir>/CREDITS.md`, once each. Returns how many were new. */
export async function addCredits(dir: string, credits: Credit[]): Promise<number> {
  const file = path.join(dir, "CREDITS.md");
  let text = existsSync(file) ? await readFile(file, "utf8") : CREDITS_HEADER;
  let added = 0;
  for (const c of credits) {
    const marker = `<!-- ${c.key} -->`;
    if (text.includes(marker)) continue;
    if (!text.endsWith("\n")) text += "\n";
    text += `${c.line} ${marker}\n`;
    added++;
  }
  if (added) await writeFile(file, text);
  return added;
}

// ---------- earshot ----------

/** How to run earshot here: the installed command, else uvx with the pinned spec. Null if neither. */
export function earshotCommand(): string[] | null {
  const has = (cmd: string) => spawnSync(cmd, ["--version"], { stdio: "ignore" }).status === 0;
  if (process.env.FASTMOTION_EARSHOT) return process.env.FASTMOTION_EARSHOT.split(" ");
  if (has("earshot")) return ["earshot"];
  if (has("uvx")) return ["uvx", "--python", "3.12", "--from", EARSHOT_SPEC, "earshot"];
  return null;
}

export interface MadeSound {
  file: string;
  /** The catalogue design earshot chose, e.g. "thump/door". */
  design: string;
  duration: number;
  /** Second of the loudest moment: use it as the sync point so the cue frame lands on it. */
  peak: number;
  /** earshot's full answer, for the agent to read (alternatives, what it didn't follow). */
  report: string;
}

/** Parse earshot's result line: `x.wav: thump/door (0.51 s, peak at 0.10 s, -15 LUFS, clean) …`. */
export function parseEarshot(stdout: string, file: string): MadeSound {
  const base = path.basename(file).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = new RegExp(`${base}: (\\S+) \\(([\\d.]+) s, peak at ([\\d.]+) s`).exec(stdout);
  if (!m) throw new Error(`could not read earshot's answer:\n${stdout}`);
  return { file, design: m[1]!, duration: Number(m[2]), peak: Number(m[3]), report: stdout.trim() };
}

/** Render a sound effect from a description with earshot. Extra args pass through (e.g. --dur). */
export function makeSound(description: string, file: string, extra: string[] = []): MadeSound {
  const cmd = earshotCommand();
  if (!cmd) {
    throw new Error(
      `make-sound uses earshot (https://github.com/Leonxlnx/earshot), which needs Python 3.10+. Install uv (https://docs.astral.sh/uv/) so fastmotion can run it, or install earshot itself: pip install "${EARSHOT_SPEC}"`,
    );
  }
  const res = spawnSync(cmd[0]!, [...cmd.slice(1), "make", description, "-o", file, ...extra], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  if (res.status !== 0) throw new Error(`earshot failed: ${(res.stderr || res.stdout).trim().split("\n").slice(-5).join("\n")}`);
  return parseEarshot(res.stdout, file);
}
