/**
 * A video project's link to the product it shows. `init --from <repo>` scans the repo and
 * pre-fills the project; `sync` rescans it later and reports what changed, so the agent can
 * update the video instead of starting over.
 */
import path from "node:path";
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { scanRepo, scanToMarkdown, type ScanResult } from "./scan.js";

export const SOURCE_FILE = ".fastmotion/source.json";

interface SourceRecord {
  /** Absolute paths, as given to init. */
  repo: string;
  assets: string[];
  scan: ScanResult;
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const distance = (a: string, b: string) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]!));
function saturation(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => v / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return max === 0 ? 0 : (max - min) / max;
}

function abs(r: ScanResult, file: string) {
  return path.isAbsolute(file) ? file : path.join(r.repo, file);
}

/** Pre-fill a freshly initialised project from a scan: source files, logo, brief and theme. */
export async function applySource(target: string, repo: string, assets: string[] = []): Promise<ScanResult> {
  const scan = await scanRepo(repo, { assets });
  const record: SourceRecord = { repo: scan.repo, assets: assets.map((a) => path.resolve(a)), scan };
  await mkdir(path.join(target, ".fastmotion"), { recursive: true });
  await writeFile(path.join(target, SOURCE_FILE), JSON.stringify(record, null, 1) + "\n");
  await writeFile(path.join(target, "source.md"), scanToMarkdown(scan));

  // The best logo and app icon, ready for ui/Logo.tsx.
  const brandDir = path.join(target, "assets", "brand");
  const copied: string[] = [];
  const logo = scan.assets.find((a) => a.kind === "logo" && a.file.endsWith(".svg")) ?? scan.assets.find((a) => a.kind === "logo");
  const icon = scan.assets.find((a) => a.kind === "icon" && a.file.endsWith(".png"));
  for (const [a, name] of [
    [logo, "logo"],
    [icon, "icon"],
  ] as const) {
    if (!a) continue;
    await mkdir(brandDir, { recursive: true });
    const dest = `assets/brand/${name}${path.extname(a.file)}`;
    await copyFile(abs(scan, a.file), path.join(target, dest));
    copied.push(`${dest} (from ${a.file})`);
  }

  const id = scan.identity;
  const name = id.displayName ?? id.name ?? "the product";
  const url = id.urls.find((u) => !/\/\/(app|api|mcp|admin|dashboard)\./.test(u)) ?? id.urls[0];
  const font = scan.fonts.find((f) => f.bundled);
  // The template accents dark scenes with `primary`. A product whose action color is its ink
  // (black buttons) needs a real hue there instead: its first saturated color.
  let accent = scan.guess.primary;
  let accentNote = "";
  if (!accent || (scan.guess.ink && distance(accent, scan.guess.ink) < 60)) {
    const hue = scan.colors.find((c) => !c.scheme && saturation(c.hex) > 0.45 && !/danger|error|destructive|warning|success|focus|ring/i.test(c.name));
    if (hue) {
      accentNote = ` (the product's action color is ${accent ?? "not set"}; the video's accent uses \`${hue.name}\` ${hue.hex.slice(0, 7)} from ${hue.file}: check it)`;
      accent = hue.hex.slice(0, 7);
    }
  }

  // Draft brief: what the code says, and what the agent still has to find out.
  const brief = `# Brief

> Drafted by \`fastmotion init --from\` from \`${scan.repo}\`. Facts below come from the code
> (see \`source.md\`); every line marked TODO is yours to fill in by reading the product (its README,
> landing page, UI copy and screens) before you ask the user. Then confirm the brief with them.

- Product: ${name}${id.description ? `, ${id.description}` : ""}
- Audience: TODO
- Promise (≤ 7 words): TODO
- End line: TODO
- Tension: TODO
- Moments to show (2–4 concrete actions, from the screens in source.md):
  1. TODO
  2. TODO
  3. TODO
- Proof / payoff: TODO
- Call to action: ${url ? url.replace(/^https?:\/\//, "") : "TODO"}${id.bundleIds.length ? "; iPhone and Android apps" : ""}
- Formats: landscape + vertical
- Length: 24s (48 beats at 120 BPM)
- Music: assets/track.m4a (synthesized placeholder beat)
- Style: TODO (ask for a direction or a video they like; see "Style" in references/story.md)
- Brand (from the code): ${[font ? `${font.family}` : scan.fonts[0]?.family, scan.guess.ink && `ink ${scan.guess.ink}`, scan.guess.paper && `paper ${scan.guess.paper}`, accent && `accent ${accent}`].filter(Boolean).join("; ") || "TODO"}${accentNote}
- Logo: ${copied.length ? copied.join("; ") : "TODO (none found: ask for an SVG)"}
- Source: ${scan.repo}${scan.git ? ` @ ${scan.git.commit.slice(0, 10)}` : ""}${assets.length ? `, plus ${assets.join(", ")}` : ""}
- Assumptions: TODO
`;
  await writeFile(path.join(target, "brief.md"), brief);

  // Theme: the template's example brand → the product's, where the scan is confident.
  const themeFile = path.join(target, "theme.ts");
  if (existsSync(themeFile)) {
    let theme = await readFile(themeFile, "utf8");
    const set = (key: string, value: string | undefined) => {
      if (value) theme = theme.replace(new RegExp(`(\\n\\s+${key}: )"[^"]*"`), `$1${JSON.stringify(value)}`);
    };
    set("name", name);
    set("url", url?.replace(/^https?:\/\//, ""));
    set("primary", accent);
    set("ink", scan.guess.ink);
    set("paper", scan.guess.paper);
    if (font?.bundled) theme = theme.replace(/loadFont\(fonts\.geist\)/g, `loadFont(fonts.${font.bundled})`);
    await writeFile(themeFile, theme);
  }
  return scan;
}

export interface SourceChanges {
  repo: string;
  from?: string;
  to?: string;
  commits: string[];
  /** UI-relevant files changed in git since the scan. */
  files: string[];
  identity: string[];
  colors: string[];
  fonts: string[];
  assets: string[];
  screens: string[];
  count: number;
}

function git(repo: string, args: string[]): string {
  try {
    return execFileSync("git", ["-C", repo, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
}

const UI_FILE = /\.(css|scss|sass|less|tsx|jsx|vue|svelte|astro|html|svg|png|jpe?g|webp|woff2?|ttf|otf)$|(^|\/)(locales?|i18n|messages|translations)\/|(theme|tokens|colou?rs|tailwind\.config)\.[\w]+$|(^|\/)(app|package)\.json$/i;

/** Compare two scans (and git history between them). */
export function diffScans(before: ScanResult, after: ScanResult): SourceChanges {
  const c: SourceChanges = { repo: after.repo, from: before.git?.commit, to: after.git?.commit, commits: [], files: [], identity: [], colors: [], fonts: [], assets: [], screens: [], count: 0 };
  if (c.from && c.to && c.from !== c.to) {
    c.commits = git(after.repo, ["log", "--oneline", "--no-decorate", `${c.from}..${c.to}`]).split("\n").filter(Boolean);
    c.files = git(after.repo, ["diff", "--name-only", c.from, c.to]).split("\n").filter((f) => f && UI_FILE.test(f));
  }
  const a = before.identity;
  const b = after.identity;
  for (const k of ["name", "displayName", "description"] as const) if ((a[k] ?? "") !== (b[k] ?? "")) c.identity.push(`${k}: "${a[k] ?? ""}" → "${b[k] ?? ""}"`);
  if (a.urls.join() !== b.urls.join()) c.identity.push(`urls: ${a.urls.join(", ") || "none"} → ${b.urls.join(", ") || "none"}`);

  const key = (x: { file: string; name: string; scheme?: string }) => `${x.file} ${x.name}${x.scheme ? " (dark)" : ""}`;
  const was = new Map(before.colors.map((x) => [key(x), x.hex]));
  const now = new Map(after.colors.map((x) => [key(x), x.hex]));
  for (const [k, hex] of now) {
    if (!was.has(k)) c.colors.push(`+ ${k} ${hex}`);
    else if (was.get(k) !== hex) c.colors.push(`~ ${k} ${was.get(k)} → ${hex}`);
  }
  for (const [k, hex] of was) if (!now.has(k)) c.colors.push(`- ${k} ${hex}`);
  for (const g of ["primary", "ink", "paper"] as const) if (before.guess[g] !== after.guess[g]) c.colors.push(`~ theme guess ${g}: ${before.guess[g] ?? "none"} → ${after.guess[g] ?? "none"}`);

  const fa = new Set(before.fonts.map((f) => f.family));
  const fb = new Set(after.fonts.map((f) => f.family));
  for (const f of fb) if (!fa.has(f)) c.fonts.push(`+ ${f}`);
  for (const f of fa) if (!fb.has(f)) c.fonts.push(`- ${f}`);

  const xa = new Map(before.assets.map((x) => [x.file, x]));
  const xb = new Map(after.assets.map((x) => [x.file, x]));
  for (const [f, x] of xb) {
    if (!xa.has(f)) c.assets.push(`+ ${x.kind} ${f}`);
    else if (xa.get(f)!.hash !== x.hash) c.assets.push(`~ ${x.kind} ${f} (changed)`);
  }
  for (const [f, x] of xa) if (!xb.has(f)) c.assets.push(`- ${x.kind} ${f}`);

  const sa = new Set(before.screens.map((s) => s.route));
  const sb = new Set(after.screens.map((s) => s.route));
  for (const s of after.screens) if (!sa.has(s.route)) c.screens.push(`+ ${s.route} (${s.file})`);
  for (const s of before.screens) if (!sb.has(s.route)) c.screens.push(`- ${s.route} (${s.file})`);

  c.count = c.identity.length + c.colors.length + c.fonts.length + c.assets.length + c.screens.length + c.files.length;
  return c;
}

export function changesToMarkdown(c: SourceChanges): string {
  const L = [`# Product changes`, "", `\`${c.repo}\`: ${c.from ? `\`${c.from.slice(0, 10)}\`` : "?"} → ${c.to ? `\`${c.to.slice(0, 10)}\`` : "?"}.`, ""];
  L.push("Written by `fastmotion sync`. Update what the video shows (theme.ts, ui/, scenes/, brief.md), then run `npx fastmotion sync --accept` to record this state as the new baseline.", "");
  const section = (title: string, xs: string[], max = 60) => {
    if (!xs.length) return;
    L.push(`## ${title}`, "", ...xs.slice(0, max).map((x) => `- ${x.startsWith("+") || x.startsWith("-") || x.startsWith("~") ? `\`${x[0]}\` ${x.slice(2)}` : x}`));
    if (xs.length > max) L.push(`- … ${xs.length - max} more`);
    L.push("");
  };
  section("Identity", c.identity);
  section("Colors", c.colors);
  section("Fonts", c.fonts);
  section("Logos, icons and screenshots", c.assets);
  section("Screens", c.screens);
  section(`Commits (${c.commits.length})`, c.commits, 40);
  section("Changed UI files (read these diffs)", c.files.map((f) => `\`${f}\``), 80);
  if (!c.count) L.push("Nothing changed.");
  return L.join("\n");
}

/** Rescan the project's product and report changes. `accept` records the new state. */
export async function syncSource(target: string, { accept = false } = {}): Promise<SourceChanges> {
  const file = path.join(target, SOURCE_FILE);
  if (!existsSync(file)) throw new Error(`No ${SOURCE_FILE} here. Link a product first: npx fastmotion init <dir> --from <repo>, or npx fastmotion link <repo> in an existing project.`);
  const record = JSON.parse(await readFile(file, "utf8")) as SourceRecord;
  const scan = await scanRepo(record.repo, { assets: record.assets });
  const changes = diffScans(record.scan, scan);
  if (accept) {
    await writeFile(file, JSON.stringify({ ...record, scan }, null, 1) + "\n");
    await writeFile(path.join(target, "source.md"), scanToMarkdown(scan));
  } else {
    await writeFile(path.join(target, "source-changes.md"), changesToMarkdown(changes));
  }
  return changes;
}

/** Link an existing video project to a product repo (records the baseline, writes source.md). */
export async function linkSource(target: string, repo: string, assets: string[] = []): Promise<ScanResult> {
  const scan = await scanRepo(repo, { assets });
  await mkdir(path.join(target, ".fastmotion"), { recursive: true });
  await writeFile(path.join(target, SOURCE_FILE), JSON.stringify({ repo: scan.repo, assets: assets.map((a) => path.resolve(a)), scan }, null, 1) + "\n");
  await writeFile(path.join(target, "source.md"), scanToMarkdown(scan));
  return scan;
}
