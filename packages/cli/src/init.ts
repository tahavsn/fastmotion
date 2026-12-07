/**
 * `fastmotion init <dir>`: scaffold a video project that an agent (Claude Code, Codex, …)
 * can pick up straight away: template, placeholder music + beat grid, the fastmotion skill
 * in .claude/skills/, and AGENTS.md / CLAUDE.md pointing at it.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cp, mkdir, readFile, readdir, rename, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { demoTrack, encodeWav, toMono } from "@fastmotion/audio";
import { runEncode } from "./encode.js";
import { addCredits, BUNDLED_CREDITS } from "./sounds.js";

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const templatesDir = path.join(pkgRoot, "templates");
export const skillDir = path.join(pkgRoot, "skill");

export interface InitOptions {
  dir: string;
  template?: string;
  /** Link a local fastmotion checkout instead of the npm version. */
  local?: string;
  bpm?: number;
}

export async function listTemplates(): Promise<string[]> {
  return (await readdir(templatesDir)).filter((d) => !d.startsWith("_"));
}

async function isEmptyDir(dir: string): Promise<boolean> {
  if (!existsSync(dir)) return true;
  if (!(await stat(dir)).isDirectory()) return false;
  return (await readdir(dir)).filter((f) => f !== ".git" && f !== ".DS_Store").length === 0;
}

/** Install (or refresh) the skill and agent instructions in a project. */
export async function installSkill(target: string): Promise<void> {
  const dest = path.join(target, ".claude", "skills", "fastmotion");
  await mkdir(path.dirname(dest), { recursive: true });
  await cp(skillDir, dest, { recursive: true, force: true });
  // AGENTS.md is the entry point for Codex, Cursor, Copilot, OpenCode and most other agents.
  await cp(path.join(skillDir, "AGENTS.md"), path.join(target, "AGENTS.md"), { force: true });
  // CLAUDE.md for Claude Code, GEMINI.md for Gemini CLI: both point at the same playbook.
  for (const file of ["CLAUDE.md", "GEMINI.md"]) {
    const dest = path.join(target, file);
    if (!existsSync(dest)) {
      await writeFile(dest, "# Video project\n\nThis is a fastmotion video project. Use the `fastmotion` skill (`.claude/skills/fastmotion/SKILL.md`, and `AGENTS.md`) for any work on the video, and follow its workflow.\n");
    }
  }
}

export async function init({ dir, template = "launch", local, bpm = 120 }: InitOptions): Promise<{ dir: string; template: string }> {
  const target = path.resolve(dir);
  const templates = await listTemplates();
  if (!templates.includes(template)) throw new Error(`Unknown template "${template}". Available: ${templates.join(", ")}`);
  if (!(await isEmptyDir(target))) throw new Error(`${dir} is not empty. Pick a new folder.`);

  await mkdir(target, { recursive: true });
  await cp(path.join(templatesDir, "_shared"), target, { recursive: true });
  await cp(path.join(templatesDir, template), target, { recursive: true });
  await rename(path.join(target, "gitignore"), path.join(target, ".gitignore"));

  const name = path.basename(target).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "") || "video";
  const ownVersion = JSON.parse(await readFile(path.join(pkgRoot, "package.json"), "utf8")).version as string;
  const dep = local ? `link:${path.relative(target, path.join(path.resolve(local), "packages", "cli"))}` : `^${ownVersion}`;
  const pkgFile = path.join(target, "package.json");
  await writeFile(pkgFile, (await readFile(pkgFile, "utf8")).replace("__NAME__", name).replace("__FASTMOTION_VERSION__", dep));

  // Placeholder music: a synthesized beat, so the template is beat-synced out of the box.
  const assets = path.join(target, "assets");
  await mkdir(assets, { recursive: true });
  const track = demoTrack({ bpm, bars: 16 });
  await runEncode(encodeWav(track), path.join(assets, "track.m4a"));
  const mono = toMono(track);
  // The synthesized grid is known exactly; real tracks go through `fastmotion beats`.
  const beats = Array.from({ length: 16 * 4 }, (_, i) => Math.round(((i * 60) / bpm) * 1e4) / 1e4);
  const data = { bpm, beats, downbeats: beats.filter((_, i) => i % 4 === 0), duration: Math.round((mono.length / track.sampleRate) * 1e4) / 1e4 };
  await writeFile(path.join(assets, "track.beats.json"), JSON.stringify(data, null, 2) + "\n");

  await addCredits(target, BUNDLED_CREDITS);
  await installSkill(target);
  return { dir: target, template };
}
