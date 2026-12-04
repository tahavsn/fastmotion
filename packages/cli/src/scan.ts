/**
 * `fastmotion scan <repo>`: read a product's codebase and collect what a video needs from it:
 * identity (name, tagline, URL), brand (colors, fonts), logos, screenshots, screens and copy
 * files. Plain, deterministic code: it finds and lists; the agent decides what to use.
 */
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFile, readdir, stat } from "node:fs/promises";

export interface ScanColor {
  name: string;
  /** #rrggbb or #rrggbbaa. */
  hex: string;
  /** The value as written. */
  raw: string;
  file: string;
  line: number;
  scheme?: "dark";
}

export interface ScanFont {
  family: string;
  /** Where it was found: a file, or a dependency. */
  source: string;
  /** Key in fastmotion/fonts when it's bundled: loadFont(fonts.<bundled>). */
  bundled?: string;
}

export interface ScanAsset {
  file: string;
  kind: "logo" | "icon" | "favicon" | "screenshot" | "font-file" | "image" | "video";
  bytes: number;
  /** Short content hash, so `sync` can tell when a file changed. */
  hash: string;
}

export interface ScanResult {
  repo: string;
  scannedAt: string;
  git?: { commit: string; date: string; branch?: string };
  identity: {
    name?: string;
    displayName?: string;
    description?: string;
    urls: string[];
    bundleIds: string[];
    sources: string[];
  };
  colors: ScanColor[];
  /** Best guesses for the theme: the action color, the dark and light grounds. */
  guess: { primary?: string; ink?: string; paper?: string };
  fonts: ScanFont[];
  assets: ScanAsset[];
  /** Screens and pages, as route-like paths, with the file that renders them. */
  screens: { route: string; file: string }[];
  /** Locale / copy files (UI strings). */
  copy: string[];
  /** Brand docs and design notes worth reading (DESIGN.md, brand guides, storyboards). */
  docs: string[];
}

const SKIP_DIRS = new Set([
  "node_modules", ".git", "dist", "build", "out", ".next", ".nuxt", ".svelte-kit", ".expo", ".turbo", ".vercel", ".wrangler",
  ".cache", "coverage", "Pods", "DerivedData", ".gradle", "vendor", ".venv", "venv", "__pycache__", "target", ".idea", ".vscode",
  ".claude", ".agents", ".output", "storybook-static", "tmp", ".parcel-cache",
]);
const MAX_FILES = 40000;
const MAX_READ = 1_000_000;

/** Bundled fonts in fastmotion/fonts, by lower-cased family name. */
const BUNDLED: Record<string, string> = {
  inter: "inter",
  geist: "geist",
  "geist mono": "geistMono",
  manrope: "manrope",
  "dm sans": "dmSans",
  "plus jakarta sans": "plusJakartaSans",
  "space grotesk": "spaceGrotesk",
  "instrument sans": "instrumentSans",
  "instrument serif": "instrumentSerif",
  "jetbrains mono": "jetbrainsMono",
  figtree: "figtree",
  outfit: "outfit",
  "bricolage grotesque": "bricolageGrotesque",
};
const GENERIC_FONTS = /^(-apple-system|blinkmacsystemfont|system-ui|ui-sans-serif|ui-serif|ui-monospace|sans-serif|serif|monospace|cursive|fantasy|emoji|math|inherit|initial|segoe ui|segoe ui emoji|segoe ui symbol|apple color emoji|noto color emoji|roboto|helvetica|helvetica neue|arial|georgia|times|times new roman|courier|courier new|menlo|monaco|consolas|sf mono|sf pro|sf pro text|sf pro display|var\(.*\)|yumincho|yu mincho|hiragino.*|songti.*|simsun|nanum.*|batang)$/i;

async function walk(root: string): Promise<string[]> {
  const out: string[] = [];
  const queue = [""];
  while (queue.length && out.length < MAX_FILES) {
    const rel = queue.shift()!;
    let entries;
    try {
      entries = await readdir(path.join(root, rel), { withFileTypes: true });
    } catch {
      continue;
    }
    // A fastmotion video project inside the product's repo isn't part of the product.
    if (rel && entries.some((e) => e.name === ".fastmotion" && e.isDirectory())) continue;
    for (const e of entries) {
      const p = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) {
        if (!SKIP_DIRS.has(e.name) && !(e.name.startsWith(".") && e.name !== ".github")) queue.push(p);
      } else if (e.isFile()) out.push(p);
    }
  }
  return out.sort();
}

async function read(root: string, rel: string): Promise<string | undefined> {
  try {
    const s = await stat(path.join(root, rel));
    if (s.size > MAX_READ) return undefined;
    return await readFile(path.join(root, rel), "utf8");
  } catch {
    return undefined;
  }
}

async function hashOf(root: string, rel: string): Promise<{ bytes: number; hash: string }> {
  const buf = await readFile(path.join(root, rel));
  return { bytes: buf.length, hash: createHash("sha1").update(buf).digest("hex").slice(0, 10) };
}

const hex2 = (n: number) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, "0");

function hslToHex(h: number, s: number, l: number, a = 1): string {
  s /= 100;
  l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const f = (n: number) => l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return `#${hex2(f(0) * 255)}${hex2(f(8) * 255)}${hex2(f(4) * 255)}${a < 1 ? hex2(a * 255) : ""}`;
}

/** A CSS color value as hex, or undefined. Accepts bare shadcn-style "H S% L%" triples. */
export function toHex(value: string): string | undefined {
  const v = value.trim().toLowerCase();
  let m = v.match(/^#([0-9a-f]{3,8})$/);
  if (m) {
    const h = m[1]!;
    if (h.length === 3 || h.length === 4) return "#" + [...h].map((c) => c + c).join("");
    if (h.length === 6 || h.length === 8) return "#" + h;
    return undefined;
  }
  m = v.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/);
  if (m) {
    const a = m[4] ? (m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4])) : 1;
    return `#${hex2(+m[1]!)}${hex2(+m[2]!)}${hex2(+m[3]!)}${a < 1 ? hex2(a * 255) : ""}`;
  }
  m = v.match(/^(?:hsla?\(\s*)?([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%(?:[\s,/]+([\d.]+%?))?\s*\)?$/);
  if (m) {
    const a = m[4] ? (m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4])) : 1;
    return hslToHex(+m[1]!, +m[2]!, +m[3]!, a);
  }
  return undefined;
}

/** Relative luminance (0 black … 1 white). */
function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
}

const lineOf = (text: string, index: number) => text.slice(0, index).split("\n").length;

/** CSS custom properties, resolving var() one level; `.dark` blocks are tagged. */
function cssColors(file: string, text: string): ScanColor[] {
  const out: ScanColor[] = [];
  const raw = new Map<string, string>();
  const re = /--([\w-]+)\s*:\s*([^;}{]+);/g;
  let m;
  while ((m = re.exec(text))) {
    const before = text.slice(Math.max(0, text.lastIndexOf("{", m.index) - 120), text.lastIndexOf("{", m.index));
    const dark = /\.dark|prefers-color-scheme:\s*dark|\[data-theme=["']?dark/.test(before);
    const name = m[1]!;
    let value = m[2]!.trim();
    if (!dark) raw.set(name, value);
    const ref = value.match(/^var\(--([\w-]+)\)$/);
    if (ref && raw.has(ref[1]!)) value = raw.get(ref[1]!)!;
    const hex = toHex(value);
    if (hex) out.push({ name, hex, raw: m[2]!.trim(), file, line: lineOf(text, m.index), ...(dark && { scheme: "dark" as const }) });
  }
  return out;
}

const GENERIC_KEYS = /^(hex|color|colour|value|bg|fill|rgb|hsl)$/i;

/** `name: "#hex"` pairs in JS/TS theme, token and Tailwind files. */
function codeColors(file: string, text: string): ScanColor[] {
  const out: ScanColor[] = [];
  const re = /["']?([A-Za-z_$][\w$-]*)["']?\s*:\s*["'`](#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)|hsla?\([^)]+\))["'`]/g;
  let m;
  while ((m = re.exec(text))) {
    const hex = toHex(m[2]!);
    if (!hex) continue;
    let name = m[1]!;
    // { hex: "#007aff", token: "--area-work", name: "blue" }: name it by a sibling key.
    if (GENERIC_KEYS.test(name)) {
      const lineStart = text.lastIndexOf("\n", m.index) + 1;
      const lineEnd = text.indexOf("\n", m.index);
      const line = text.slice(lineStart, lineEnd < 0 ? undefined : lineEnd);
      const sib = ["token", "id", "key", "name", "label"].map((k) => line.match(new RegExp(`["']?${k}["']?\\s*:\\s*["'\`]([^"'\`]+)["'\`]`))?.[1]).find(Boolean);
      if (sib) name = sib.replace(/^--/, "");
    }
    out.push({ name, hex, raw: m[2]!, file, line: lineOf(text, m.index) });
  }
  return out;
}

function fontFamilies(value: string): string[] {
  return value
    .split(",")
    .map((f) => f.trim().replace(/^["']|["']$/g, "").trim())
    .filter((f) => f && !GENERIC_FONTS.test(f));
}

function bundledKey(family: string): string | undefined {
  return BUNDLED[family.toLowerCase().replace(/\s+variable$/, "").trim()];
}

function git(repo: string, args: string[]): string | undefined {
  try {
    return execFileSync("git", ["-C", repo, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return undefined;
  }
}

const IMAGE = /\.(svg|png|jpe?g|webp|avif)$/i;
const SCREENSHOT_DIR = /(^|\/)(screenshots?|store[-_ ]?screenshots?|marketing|press|media[-_ ]?kit|app[-_ ]?store|play[-_ ]?store|fastlane\/metadata|og)(\/|$)/i;

export interface ScanOptions {
  /**
   * Extra folders with brand material that live outside the repo (logo exports, store
   * screenshots, press kits). Their files are listed with absolute paths.
   */
  assets?: string[];
}

export async function scanRepo(repoPath: string, { assets = [] }: ScanOptions = {}): Promise<ScanResult> {
  const repo = path.resolve(repoPath);
  if (!(await stat(repo).catch(() => null))?.isDirectory()) throw new Error(`${repoPath} is not a folder`);
  const files = await walk(repo);
  const result: ScanResult = {
    repo,
    scannedAt: new Date().toISOString(),
    identity: { urls: [], bundleIds: [], sources: [] },
    colors: [],
    guess: {},
    fonts: [],
    assets: [],
    screens: [],
    copy: [],
    docs: [],
  };

  const commit = git(repo, ["rev-parse", "HEAD"]);
  if (commit) result.git = { commit, date: git(repo, ["log", "-1", "--format=%cI"]) ?? "", branch: git(repo, ["rev-parse", "--abbrev-ref", "HEAD"]) };

  // ---- identity
  const id = result.identity;
  const urls = new Set<string>();
  const pkgText = await read(repo, "package.json");
  if (pkgText) {
    try {
      const pkg = JSON.parse(pkgText) as { name?: string; description?: string; homepage?: string };
      id.name = pkg.name?.replace(/^@[^/]+\//, "");
      id.description = pkg.description;
      if (pkg.homepage) urls.add(pkg.homepage);
      id.sources.push("package.json");
    } catch {}
  }
  for (const f of files.filter((f) => /(^|\/)app\.(json|config\.json)$/.test(f) && f.split("/").length <= 3)) {
    try {
      const j = JSON.parse((await read(repo, f)) ?? "{}");
      const e = j.expo ?? j;
      if (e.name) id.displayName ??= e.name;
      if (e.ios?.bundleIdentifier) id.bundleIds.push(e.ios.bundleIdentifier);
      if (e.android?.package) id.bundleIds.push(e.android.package);
      id.sources.push(f);
    } catch {}
  }
  for (const f of files.filter((f) => /(^|\/)index\.html$/.test(f) && f.split("/").length <= 2)) {
    const t = (await read(repo, f)) ?? "";
    const title = t.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim();
    const desc = t.match(/<meta\s+name=["']description["']\s+content=["']([^"']+)["']/i)?.[1]?.trim();
    if (title) id.displayName ??= title.split(/\s[|–—-]\s/)[0];
    if (desc) id.description ??= desc;
    for (const u of t.matchAll(/<meta\s+property=["']og:url["']\s+content=["']([^"']+)["']/gi)) urls.add(u[1]!);
    id.sources.push(f);
  }
  const readme = files.find((f) => /^readme\.md$/i.test(f));
  if (readme) {
    const t = (await read(repo, readme)) ?? "";
    const h1 = t.match(/^#\s+(.+)$/m)?.[1]?.replace(/[*_`]/g, "").trim();
    if (h1 && !/<img/i.test(h1)) id.displayName ??= h1;
    const para = t
      .replace(/^#.*$/gm, "")
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .find((p) => p && !p.startsWith("<") && !p.startsWith("[!") && !p.startsWith("!") && !p.startsWith("```") && !p.startsWith("|") && !p.startsWith(">"));
    if (para) id.description ??= para.replace(/\s+/g, " ").slice(0, 300);
    id.sources.push(readme);
    const key = (id.displayName ?? id.name ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
    if (key) for (const u of t.matchAll(/https?:\/\/[^\s)"'<>]+/g)) if (u[0].toLowerCase().replace(/[^a-z0-9]/g, "").includes(key)) urls.add(u[0].replace(/[.,]$/, ""));
  }
  // Deploy configs: Cloudflare (wrangler), Vercel, Netlify.
  for (const f of files.filter((f) => /(^|\/)(wrangler\.(jsonc?|toml)|vercel\.json|netlify\.toml)$/.test(f) && f.split("/").length <= 2)) {
    const t = ((await read(repo, f)) ?? "").replace(/^\s*\/\/.*$/gm, "");
    for (const m of t.matchAll(/(?:pattern|zone_name|alias|domain)["']?\s*[:=]\s*["']([a-z0-9.-]+\.[a-z]{2,})(?:\/[^"']*)?["']/gi)) urls.add(`https://${m[1]}`);
    id.sources.push(f);
  }
  for (const f of files.filter((f) => /(^|\/)CNAME$/.test(f))) {
    const t = (await read(repo, f))?.trim();
    if (t) urls.add(`https://${t}`);
  }
  id.urls = [...urls].filter((u) => !/github\.com|npmjs|localhost|example\.com/.test(u)).slice(0, 8);
  id.bundleIds = [...new Set(id.bundleIds)];

  // ---- colors and fonts
  const fonts = new Map<string, ScanFont>();
  const addFont = (family: string, source: string) => {
    const key = family.toLowerCase().replace(/\s+variable$/, "");
    if (!fonts.has(key)) fonts.set(key, { family, source, ...(bundledKey(family) && { bundled: bundledKey(family) }) });
  };
  for (const f of files) {
    const lower = f.toLowerCase();
    if (/\.(css|scss|sass|less|pcss)$/.test(lower) && !/\.min\.css$/.test(lower)) {
      const t = await read(repo, f);
      if (!t) continue;
      result.colors.push(...cssColors(f, t));
      for (const m of t.matchAll(/font-family\s*:\s*([^;}]+)[;}]/g)) for (const fam of fontFamilies(m[1]!)) addFont(fam, f);
      for (const m of t.matchAll(/--font[\w-]*\s*:\s*([^;}]+);/g)) for (const fam of fontFamilies(m[1]!)) addFont(fam, f);
    } else if (/(^|\/)tailwind\.config\.(js|cjs|mjs|ts)$/.test(lower) || (/\.(ts|tsx|js|mjs|json)$/.test(lower) && /(theme|colou?rs|tokens|palette|brand|design[-_]?system)/.test(path.basename(lower)) && !/\.(test|spec)\./.test(lower))) {
      const t = await read(repo, f);
      if (!t) continue;
      result.colors.push(...codeColors(f, t));
      for (const m of t.matchAll(/fontFamily\s*:\s*\{([^}]+)\}/g)) for (const q of m[1]!.matchAll(/["']([^"']+)["']/g)) for (const fam of fontFamilies(q[1]!)) addFont(fam, f);
      for (const m of t.matchAll(/fontFamily\s*:\s*["']([^"']+)["']/g)) for (const fam of fontFamilies(m[1]!)) addFont(fam, f);
    } else if (/\.(woff2?|ttf|otf)$/.test(lower)) {
      result.assets.push({ file: f, kind: "font-file", ...(await hashOf(repo, f)) });
    }
  }
  // Fonts from dependencies and imports.
  for (const f of files.filter((f) => /(^|\/)package\.json$/.test(f) && f.split("/").length <= 3)) {
    const t = (await read(repo, f)) ?? "";
    for (const m of t.matchAll(/"@fontsource(?:-variable)?\/([\w-]+)"/g)) addFont(m[1]!.split("-").map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" "), `${f} (dependency)`);
    for (const m of t.matchAll(/"@expo-google-fonts\/([\w-]+)"/g)) addFont(m[1]!.split("-").map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" "), `${f} (dependency)`);
  }
  for (const f of files.filter((f) => /\.(tsx?|jsx?)$/.test(f) && /(layout|_app|_document|fonts?)\./i.test(path.basename(f)))) {
    const t = (await read(repo, f)) ?? "";
    for (const m of t.matchAll(/import\s*\{([^}]+)\}\s*from\s*["']next\/font\/google["']/g)) for (const n of m[1]!.split(",")) addFont(n.trim().replace(/_/g, " "), f);
  }
  result.fonts = [...fonts.values()];

  // Drop exact duplicates (same name and value), keep the first.
  const seen = new Set<string>();
  result.colors = result.colors.filter((c) => {
    const k = `${c.file}|${c.name}|${c.hex}|${c.scheme ?? ""}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  // Theme guesses from the light-scheme names.
  const light = result.colors.filter((c) => !c.scheme);
  const pick = (...names: string[]) => names.map((n) => light.find((c) => c.name.toLowerCase() === n)).find(Boolean)?.hex.slice(0, 7);
  result.guess.primary = pick("brand", "brand-primary", "primary", "accent", "tint", "action");
  result.guess.ink = pick("ink", "foreground", "text", "fg", "on-background");
  result.guess.paper = pick("bg", "background", "paper", "surface", "base");
  if (result.guess.ink && result.guess.paper && luminance(result.guess.ink) > luminance(result.guess.paper)) {
    [result.guess.ink, result.guess.paper] = [result.guess.paper, result.guess.ink];
  }

  // ---- logos, icons, screenshots
  for (const f of files.filter((f) => IMAGE.test(f))) {
    const lower = f.toLowerCase();
    const base = path.basename(lower);
    let kind: ScanAsset["kind"] | undefined;
    if (/logo|wordmark|lockup|brand/.test(base)) kind = "logo";
    else if (/^(favicon|apple-touch-icon|icon)[\w.-]*\.(svg|png)$/.test(base) || /appicon/.test(lower)) kind = base.startsWith("favicon") ? "favicon" : "icon";
    else if (SCREENSHOT_DIR.test(lower) || /^(og|og-image|opengraph-image|social-preview)\./.test(base)) kind = "screenshot";
    if (!kind) continue;
    // Third-party logos (payment providers, stores) aren't the product's.
    if (kind === "logo" && /(paypal|stripe|visa|mastercard|apple-pay|google-pay|app-store|play-store|badge)/.test(base)) continue;
    result.assets.push({ file: f, kind, ...(await hashOf(repo, f)) });
  }
  // Android ships one copy per screen density (drawable-hdpi, -xhdpi, …): keep the largest.
  const densities = new Map<string, ScanAsset>();
  result.assets = result.assets.filter((a) => {
    const m = a.file.match(/^(.*)\/(?:drawable|mipmap)-[a-z]*dpi\/([^/]+)$/);
    if (!m) return true;
    const key = `${m[1]}/${m[2]}`;
    const prev = densities.get(key);
    if (!prev || a.bytes > prev.bytes) densities.set(key, a);
    return false;
  });
  result.assets.push(...densities.values());

  // Brand folders outside the repo: every image and video counts.
  for (const dir of assets) {
    const root = path.resolve(dir);
    for (const rel of await walk(root)) {
      const lower = rel.toLowerCase();
      const isVideo = /\.(mp4|mov|webm)$/.test(lower);
      if (!IMAGE.test(lower) && !isVideo) continue;
      const kind: ScanAsset["kind"] = isVideo
        ? "video"
        : /logo|wordmark|lockup|brand/.test(lower)
          ? "logo"
          : SCREENSHOT_DIR.test(lower) || /screenshot/.test(lower)
            ? "screenshot"
            : /(^|\/)(app)?icons?[\w.-]*\.(svg|png)$/.test(lower)
              ? "icon"
              : "image";
      result.assets.push({ file: path.join(root, rel), kind, ...(await hashOf(root, rel)) });
    }
    for (const rel of (await walk(root)).filter((f) => /\.(md|html)$/i.test(f))) result.docs.push(path.join(root, rel));
  }

  const order: ScanAsset["kind"][] = ["logo", "icon", "favicon", "screenshot", "image", "video", "font-file"];
  const rank = (a: ScanAsset) => order.indexOf(a.kind) * 10 + (a.file.endsWith(".svg") ? 0 : 1);
  result.assets.sort((a, b) => rank(a) - rank(b) || a.file.localeCompare(b.file));

  // ---- screens
  for (const f of files) {
    if (!/\.(tsx|jsx|vue|svelte|astro|mdx)$/.test(f) || /\.(test|spec|stories)\./.test(f)) continue;
    let m = f.match(/(?:^|\/)(?:src\/)?app\/(.*?)\/?page\.(tsx|jsx|mdx)$/); // Next.js app router
    if (m) {
      result.screens.push({ route: "/" + m[1]!.replace(/\([^)]*\)\/?/g, ""), file: f });
      continue;
    }
    m = f.match(/(?:^|\/)(?:src\/)?pages\/(.+)\.(tsx|jsx|vue|svelte|astro|mdx)$/); // pages dirs
    if (m && !/(^|\/)_/.test(m[1]!) && !/(^|\/)api\//.test(m[1]!)) {
      result.screens.push({ route: "/" + m[1]!.replace(/(^|\/)index$/, ""), file: f });
      continue;
    }
    m = f.match(/(?:^|\/)app\/(.+)\.(tsx|jsx)$/); // Expo Router
    if (m && /\/(mobile|apps?\/[\w-]+)\//.test("/" + f) && !/(^|\/)_layout$/.test(m[1]!) && !/(^|\/)\+/.test(m[1]!)) {
      result.screens.push({ route: "app:/" + m[1]!.replace(/\([^)]*\)\/?/g, "").replace(/(^|\/)index$/, ""), file: f });
    }
  }
  result.screens = result.screens.slice(0, 80);

  // ---- copy and docs
  // English UI strings (other languages usually mirror them).
  result.copy = files.filter((f) => /(^|\/)(locales?|i18n|lang|translations|messages)\/.*\.(json|ya?ml|ts)$/i.test(f) && /(^|[/._-])en(-us|_us)?([/._-]|$)/i.test(f)).slice(0, 30);
  result.docs.unshift(...files
    .filter((f) => /\.(md|mdx|html)$/i.test(f) && /(design|brand|style[-_ ]?guide|storyboard|marketing|press|positioning|product|landing|copy)/i.test(f) && !/changelog/i.test(f))
    .slice(0, 30));
  return result;
}

/** The scan as Markdown for the agent: what was found and where, with the guesses marked. */
export function scanToMarkdown(r: ScanResult): string {
  const L: string[] = [];
  const id = r.identity;
  L.push(`# Product source`, "");
  L.push(`Scanned \`${r.repo}\`${r.git ? ` at commit \`${r.git.commit.slice(0, 10)}\` (${r.git.branch ?? "?"}, ${r.git.date.slice(0, 10)})` : ""} on ${r.scannedAt.slice(0, 10)}.`);
  L.push("", "Found by `fastmotion scan`: it lists what's in the code; you decide what the video uses. Paths are relative to the repo. Run `npx fastmotion sync` later to see what changed in the product.", "");
  L.push("## Identity", "");
  L.push(`- Name: ${id.displayName ?? id.name ?? "?"}${id.name && id.displayName && id.name !== id.displayName.toLowerCase() ? ` (package: ${id.name})` : ""}`);
  if (id.description) L.push(`- Description: ${id.description}`);
  if (id.urls.length) L.push(`- URLs: ${id.urls.join(", ")}`);
  if (id.bundleIds.length) L.push(`- App ids: ${id.bundleIds.join(", ")}`);
  L.push(`- From: ${id.sources.join(", ") || "nothing found"}`, "");

  L.push("## Theme guess", "");
  L.push(`- primary (action color): ${r.guess.primary ?? "not found"}`);
  L.push(`- ink (text, dark ground): ${r.guess.ink ?? "not found"}`);
  L.push(`- paper (light ground): ${r.guess.paper ?? "not found"}`);
  L.push("", "Check these against the colors below: a product may use ink as its action color and keep hue for one purpose (status, categories).", "");

  L.push("## Colors", "");
  if (!r.colors.length) L.push("None found.");
  const byFile = new Map<string, ScanColor[]>();
  for (const c of r.colors) byFile.set(c.file, [...(byFile.get(c.file) ?? []), c]);
  for (const [file, cs] of byFile) {
    L.push(`### \`${file}\``, "");
    for (const c of cs.slice(0, 60)) L.push(`- \`${c.name}\` ${c.hex}${c.scheme ? " (dark)" : ""}${c.raw.toLowerCase() !== c.hex ? ` ← \`${c.raw}\`` : ""} (line ${c.line})`);
    if (cs.length > 60) L.push(`- … ${cs.length - 60} more`);
    L.push("");
  }

  L.push("## Fonts", "");
  if (!r.fonts.length) L.push("None found (system fonts).");
  for (const f of r.fonts) L.push(`- ${f.family}: ${f.bundled ? `bundled, use \`loadFont(fonts.${f.bundled})\`` : "not bundled: load its .woff2 with `loadFont({ family, src })`"} (from ${f.source})`);
  const fontFiles = r.assets.filter((a) => a.kind === "font-file");
  for (const a of fontFiles.slice(0, 12)) L.push(`- file: \`${a.file}\``);
  L.push("");

  const list = (title: string, kind: ScanAsset["kind"][], max: number) => {
    const xs = r.assets.filter((a) => kind.includes(a.kind));
    L.push(`## ${title}`, "");
    if (!xs.length) L.push("None found.");
    for (const a of xs.slice(0, max)) L.push(`- \`${a.file}\` (${(a.bytes / 1024).toFixed(0)} KB)`);
    if (xs.length > max) L.push(`- … ${xs.length - max} more`);
    L.push("");
  };
  list("Logos", ["logo"], 20);
  list("App icons and favicons", ["icon", "favicon"], 12);
  list("Screenshots", ["screenshot"], 30);
  list("Other images and videos (brand folders)", ["image", "video"], 30);

  L.push("## Screens", "");
  if (!r.screens.length) L.push("None found.");
  for (const s of r.screens) L.push(`- \`${s.route}\` → \`${s.file}\``);
  L.push("");
  L.push("## Copy (UI strings)", "");
  if (!r.copy.length) L.push("None found.");
  for (const c of r.copy) L.push(`- \`${c}\``);
  L.push("");
  L.push("## Docs worth reading", "");
  if (!r.docs.length) L.push("None found.");
  for (const d of r.docs) L.push(`- \`${d}\``);
  L.push("");
  return L.join("\n");
}
