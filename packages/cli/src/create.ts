/**
 * `npx fastmotion` (or `fastmotion create`) in a terminal: a guided setup for people. It asks a
 * few questions, creates the project (from the product's repo when there is one), writes the
 * answers into brief.md and composition.tsx, installs dependencies, and starts the user's
 * coding agent with a starter prompt, or tells them what to paste where.
 *
 * Agents never see this: without a TTY, the CLI prints help as before.
 */
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import * as p from "@clack/prompts";
import { init, templatesDir } from "./init.js";
import { applySource } from "./source.js";

export type VideoKind = "launch" | "feature" | "social" | "other";
export type StyleChoice = "calm" | "walkthrough" | "punchy" | "playful" | "editorial" | "reference" | "agent";
export type FormatName = "landscape" | "vertical" | "portrait" | "square";

export interface SetupAnswers {
  dir: string;
  repo?: string;
  assets: string[];
  kind: VideoKind;
  style: StyleChoice;
  /** A video the user likes (style = "reference"). */
  reference?: string;
  formats: FormatName[];
}

export const KINDS: Record<VideoKind, { label: string; hint: string; length: string; formats: FormatName[] }> = {
  launch: { label: "Launch film", hint: "the product and its promise, 20–30s", length: "25–30s", formats: ["landscape", "vertical"] },
  feature: { label: "Feature drop", hint: "one new feature, 10–15s", length: "10–15s", formats: ["landscape", "vertical"] },
  social: { label: "Social clip", hint: "9:16 for Reels, TikTok and Shorts, 8–15s", length: "8–15s", formats: ["vertical"] },
  other: { label: "Something else", hint: "describe it to your agent", length: "", formats: ["landscape", "vertical"] },
};

export const STYLES: Record<Exclude<StyleChoice, "reference" | "agent">, { label: string; hint: string; brief: string }> = {
  calm: { label: "Calm and premium", hint: "Apple: space, big type, music first", brief: "calm and premium (Apple) → a change every 1–1.5s, lots of space, one element at a time, big type, slow pushes and soft dissolves, music first with few quiet sounds" },
  walkthrough: { label: "Product walkthrough", hint: "Notion, Linear: the UI big, a cursor driving it", brief: "product walkthrough (Notion, Linear) → a change every 0.8–1.2s, the UI big and cropped, the cursor drives everything, typed prompts, push-ins on results, clicks and typing under the music" },
  punchy: { label: "Fast and punchy", hint: "social ads: cuts on every beat, bold color", brief: "fast and punchy (social ads) → a change every 0.5–0.8s, cuts on the beat, kinetic type and word swaps, bold color fields, whips and zooms, louder music with hits on cuts" },
  playful: { label: "Warm and playful", hint: "consumer apps: bright, bouncy, pops", brief: "warm and playful (consumer apps) → a change every 0.8–1.2s, bright colors, bouncy springs, pops and rounded shapes, soft tones and upbeat music" },
  editorial: { label: "Editorial and crafted", hint: "design brands: paper, quiet type, a character", brief: "editorial and crafted (design brands) → a change every 0.6–1s, warm paper with grain, small quiet type, a logo that builds from a dot, a mascot or illustration, one flash montage, stickers, the logo build again at the end; chill-hop with snare hits on the cuts" },
};

const FORMAT_LABELS: Record<FormatName, string> = { landscape: "16:9 landscape", vertical: "9:16 vertical", portrait: "4:5 portrait", square: "1:1 square" };

/* --------------------------------------------------------------- agents */

export interface Agent {
  id: string;
  name: string;
  /** Command to start it, when it has one. */
  bin?: string;
  /** Arguments that start an interactive session with a first prompt; undefined = can't pass one. */
  args?: (prompt: string) => string[] | undefined;
}

function geminiArgs(prompt: string): string[] | undefined {
  const help = spawnSync("gemini", ["--help"], { encoding: "utf8", timeout: 15000 });
  return /prompt-interactive/.test(help.stdout ?? "") ? ["-i", prompt] : undefined;
}

export const AGENTS: Agent[] = [
  { id: "claude", name: "Claude Code", bin: "claude", args: (prompt) => [prompt] },
  { id: "codex", name: "Codex", bin: "codex", args: (prompt) => [prompt] },
  { id: "gemini", name: "Gemini CLI", bin: "gemini", args: geminiArgs },
  { id: "cursor-agent", name: "Cursor CLI", bin: "cursor-agent", args: (prompt) => [prompt] },
  { id: "opencode", name: "OpenCode", bin: "opencode" },
  { id: "editor", name: "An agent in my editor", },
  { id: "none", name: "No agent: I'll edit it myself" },
];

export function isInstalled(bin: string): boolean {
  const r = spawnSync(process.platform === "win32" ? "where" : "which", [bin], { stdio: "ignore" });
  return r.status === 0;
}

/* --------------------------------------------------------------- setup */

/** The first message for the agent. It points at brief.md, where the answers are. */
export function starterPrompt(a: Pick<SetupAnswers, "kind" | "repo">, product?: string): string {
  const what = a.kind === "other" ? "a video" : `a ${KINDS[a.kind].label.toLowerCase()}`;
  return [
    `Make ${what} for ${product ?? "my product"} with fastmotion, following the fastmotion skill.`,
    `My answers are in brief.md${a.repo ? ", and source.md lists what's in the product's repo" : ""}.`,
    `Fill in the rest of the brief from the product${a.repo ? "'s code" : ""}, ask me only what you can't find out, then show me the brief and the storyboard before you build.`,
  ].join(" ");
}

function setLine(brief: string, label: string, value: string): string {
  const re = new RegExp(`^- ${label.replace(/[()]/g, "\\$&")}:.*$`, "m");
  return re.test(brief) ? brief.replace(re, `- ${label}: ${value}`) : brief.replace(/^- Brand/m, `- ${label}: ${value}\n- Brand`);
}

/**
 * Create the project from the answers: template, optional repo scan, the answers in brief.md
 * and composition.tsx, the reference video in references/. Returns the starter prompt.
 */
export async function setupProject(a: SetupAnswers, { local }: { local?: string } = {}): Promise<{ dir: string; product?: string; prompt: string }> {
  const { dir } = await init({ dir: a.dir, template: "launch", local });
  let product: string | undefined;
  let brief: string;
  if (a.repo) {
    const scan = await applySource(dir, a.repo, a.assets);
    product = scan.identity.displayName ?? scan.identity.name;
    brief = await readFile(path.join(dir, "brief.md"), "utf8");
  } else {
    // The launch template's brief describes its example product; start from the empty form.
    brief = await readFile(path.join(templatesDir, "blank", "brief.md"), "utf8");
  }

  const kind = KINDS[a.kind];
  brief = setLine(brief, "Formats", a.formats.map((f) => FORMAT_LABELS[f]).join(" + "));
  brief = setLine(brief, "Length", kind.length || "TODO (ask)");
  brief = setLine(brief, "Video type", a.kind === "other" ? "TODO (ask what kind of video they want)" : `${kind.label}: ${kind.hint}`);
  let style: string;
  if (a.style === "reference" && a.reference) {
    await mkdir(path.join(dir, "references"), { recursive: true });
    const dest = path.join("references", path.basename(a.reference));
    await copyFile(path.resolve(a.reference), path.join(dir, dest));
    style = `like ${dest}: measure it with \`npx fastmotion analyze ${dest} --sheets out/ref\`, look at the sheets, and write down here what to take from it (pace, framing, type, transitions, sound)`;
  } else if (a.style === "agent" || a.style === "reference") {
    style = "TODO (pick the direction that fits the product and audience; see \"Style\" in references/story.md)";
  } else {
    style = STYLES[a.style].brief;
  }
  brief = setLine(brief, "Style", style);
  await writeFile(path.join(dir, "brief.md"), brief);

  // Formats are the composition's, so renders and lint match the answer right away.
  const compFile = path.join(dir, "composition.tsx");
  const comp = await readFile(compFile, "utf8");
  await writeFile(compFile, comp.replace(/formats: \[[^\]]*\]/, `formats: [${a.formats.map((f) => JSON.stringify(f)).join(", ")}]`));

  if (!existsSync(path.join(dir, ".gitignore")) || !(await readFile(path.join(dir, ".gitignore"), "utf8")).includes("references/")) {
    await writeFile(path.join(dir, ".gitignore"), ((await readFile(path.join(dir, ".gitignore"), "utf8").catch(() => "")) + "references/\n").replace(/^\n/, ""));
  }
  return { dir, product, prompt: starterPrompt(a, product) };
}

function packageManager(local?: string): "npm" | "pnpm" | "bun" | "yarn" {
  // --local links the checkout with pnpm's link: protocol, which only pnpm installs.
  if (local && isInstalled("pnpm")) return "pnpm";
  const ua = process.env.npm_config_user_agent ?? "";
  if (ua.startsWith("pnpm")) return "pnpm";
  if (ua.startsWith("bun")) return "bun";
  if (ua.startsWith("yarn")) return "yarn";
  return "npm";
}

function run(cmd: string, args: string[], cwd: string): Promise<{ ok: boolean; output: string }> {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd, shell: process.platform === "win32" });
    let output = "";
    child.stdout.on("data", (d) => (output += d));
    child.stderr.on("data", (d) => (output += d));
    child.on("error", (e) => resolve({ ok: false, output: e.message }));
    child.on("close", (code) => resolve({ ok: code === 0, output }));
  });
}

function gitRoot(dir: string): string | undefined {
  const r = spawnSync("git", ["-C", dir, "rev-parse", "--show-toplevel"], { encoding: "utf8" });
  return r.status === 0 ? r.stdout.trim() : undefined;
}

const cancelled = <T>(v: T | symbol): v is symbol => {
  if (p.isCancel(v)) {
    p.cancel("Cancelled. Nothing was created.");
    return true;
  }
  return false;
};

/** The interactive setup. */
export async function runCreate({ dir: givenDir, local }: { dir?: string; local?: string } = {}): Promise<void> {
  p.intro(" fastmotion ");

  const dir = givenDir ?? (await p.text({ message: "Project folder?", placeholder: "launch-video", defaultValue: "launch-video", validate: (v) => (v && existsSync(path.resolve(v)) && spawnSync("ls", ["-A", path.resolve(v)], { encoding: "utf8" }).stdout.trim() ? "That folder isn't empty. Pick a new one." : undefined) }));
  if (cancelled(dir)) return;

  // The product's code: the repo we're standing in, if any, is the likely answer.
  const here = gitRoot(process.cwd());
  const repoChoice = await p.select({
    message: "Start from your product's code?",
    options: [
      ...(here ? [{ value: "here", label: `Yes: ${path.basename(here)}`, hint: "the repo you're in" }] : []),
      { value: "other", label: here ? "Yes, another folder" : "Yes", hint: "a path to the repo" },
      { value: "no", label: "No", hint: "I'll describe it or give a site and screenshots" },
    ],
  });
  if (cancelled(repoChoice)) return;
  let repo: string | undefined;
  if (repoChoice === "here") repo = here;
  if (repoChoice === "other") {
    const r = await p.text({ message: "Path to the product's repo?", placeholder: "../my-app", validate: (v) => (v && existsSync(path.resolve(v)) ? undefined : "No folder there.") });
    if (cancelled(r)) return;
    repo = path.resolve(r);
  }
  const assets: string[] = [];
  if (repo) {
    const more = await p.text({ message: "A brand folder outside the repo? (logo exports, store screenshots)", placeholder: "Enter to skip", defaultValue: "", validate: (v) => (!v || existsSync(path.resolve(v)) ? undefined : "No folder there.") });
    if (cancelled(more)) return;
    if (more) assets.push(path.resolve(more));
  }

  const kind = await p.select({ message: "What kind of video?", options: (Object.keys(KINDS) as VideoKind[]).map((k) => ({ value: k, label: KINDS[k].label, hint: KINDS[k].hint })) });
  if (cancelled(kind)) return;

  const style = await p.select({
    message: "Style?",
    options: [
      ...(Object.keys(STYLES) as (keyof typeof STYLES)[]).map((s) => ({ value: s as StyleChoice, label: STYLES[s].label, hint: STYLES[s].hint })),
      { value: "reference" as StyleChoice, label: "Like a video I have…", hint: "the agent measures it and borrows its style" },
      { value: "agent" as StyleChoice, label: "Let the agent pick", hint: "it chooses what fits the product" },
    ],
  });
  if (cancelled(style)) return;
  let reference: string | undefined;
  if (style === "reference") {
    const r = await p.text({ message: "Path to the video file?", placeholder: "~/Downloads/a-launch-i-like.mp4", validate: (v) => (v && existsSync(path.resolve(v.replace(/^~(?=\/)/, process.env.HOME ?? "~"))) ? undefined : "No file there.") });
    if (cancelled(r)) return;
    reference = path.resolve(r.replace(/^~(?=\/)/, process.env.HOME ?? "~"));
  }

  const formats = await p.multiselect({
    message: "Formats?",
    options: (Object.keys(FORMAT_LABELS) as FormatName[]).map((f) => ({ value: f, label: FORMAT_LABELS[f] })),
    initialValues: KINDS[kind].formats,
    required: true,
  });
  if (cancelled(formats)) return;

  const installed = AGENTS.filter((a) => a.bin && isInstalled(a.bin));
  const agentId = await p.select({
    message: "Which coding agent will make it?",
    options: AGENTS.map((a) => ({ value: a.id, label: a.name, hint: a.bin ? (installed.includes(a) ? "installed" : "not found") : a.id === "editor" ? "Cursor, Copilot, Windsurf…" : "templates, studio and render" })),
    initialValue: installed[0]?.id ?? "editor",
  });
  if (cancelled(agentId)) return;
  const agent = AGENTS.find((a) => a.id === agentId)!;

  const s = p.spinner();
  s.start(repo ? `Creating ${dir} and scanning ${path.basename(repo)}` : `Creating ${dir}`);
  let made;
  try {
    made = await setupProject({ dir, repo, assets, kind, style, reference, formats }, { local });
  } catch (e) {
    s.stop("Couldn't create the project", 1);
    p.cancel((e as Error).message);
    process.exitCode = 1;
    return;
  }
  s.stop(made.product ? `Created ${dir} for ${made.product}: brief.md, theme.ts, source.md, assets/brand/` : `Created ${dir}`);

  const pm = packageManager(local);
  s.start(`Installing dependencies (${pm} install)`);
  const inst = await run(pm, ["install"], made.dir);
  s.stop(inst.ok ? "Installed dependencies" : `${pm} install failed: run it yourself in ${dir}`, inst.ok ? 0 : 1);
  if (!inst.ok) p.log.message(inst.output.trim().split("\n").slice(-8).join("\n"));

  const rel = path.relative(process.cwd(), made.dir) || ".";
  if (agent.id === "none") {
    p.note(
      [
        `cd ${rel}`,
        `npx fastmotion dev composition.tsx    # live preview`,
        "",
        "Fill in brief.md, put your brand in theme.ts, then change",
        "the scenes in scenes/ (the template is a working example).",
        "When it looks right: npx fastmotion render composition.tsx",
        "",
        "Guide: https://github.com/tahavsn/fastmotion#without-an-agent",
      ].join("\n"),
      "Make it by hand",
    );
    p.outro("Have fun.");
    return;
  }

  const args = agent.bin && installed.includes(agent) ? agent.args?.(made.prompt) : undefined;
  if (agent.bin && installed.includes(agent)) {
    const go = await p.confirm({ message: `Start ${agent.name} in ${rel} now?`, initialValue: true });
    if (cancelled(go)) return;
    if (go) {
      if (!args) p.note(made.prompt, `Paste this into ${agent.name}`);
      p.outro(`Starting ${agent.name}…`);
      const child = spawn(agent.bin, args ?? [], { cwd: made.dir, stdio: "inherit", shell: process.platform === "win32" });
      await new Promise<void>((resolve) => child.on("close", () => resolve()));
      return;
    }
  }
  const how =
    agent.id === "editor"
      ? `Open ${rel} in your editor, start its agent (Cursor: Agent mode; VS Code: Copilot Chat in Agent mode) and paste:`
      : agent.bin && !installed.includes(agent)
        ? `Install ${agent.name}, then run it in ${rel} and paste:`
        : `cd ${rel} && ${agent.bin}\nthen paste:`;
  p.note(`${how}\n\n${made.prompt}`, "Next");
  p.outro("Your agent takes it from here.");
}
