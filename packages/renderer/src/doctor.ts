/** Environment checks for `fastmotion doctor`. */
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { chromium } from "playwright";

export interface Check {
  name: string;
  ok: boolean;
  detail: string;
  fix?: string;
}

export async function runChecks(): Promise<Check[]> {
  const checks: Check[] = [];
  const major = Number(process.versions.node.split(".")[0]);
  checks.push({ name: "Node.js", ok: major >= 20, detail: process.versions.node, fix: "Install Node 20 or newer" });

  const ff = spawnSync("ffmpeg", ["-version"], { encoding: "utf8" });
  checks.push({
    name: "ffmpeg",
    ok: ff.status === 0,
    detail: ff.status === 0 ? ff.stdout.split("\n")[0]!.replace("ffmpeg version ", "") : "not found",
    fix: "macOS: brew install ffmpeg · Ubuntu: sudo apt install ffmpeg · Windows: winget install ffmpeg",
  });

  let browser = "";
  try {
    const b = await chromium.launch();
    browser = b.version();
    await b.close();
  } catch {
    browser = "";
  }
  checks.push({ name: "Chromium (Playwright)", ok: !!browser, detail: browser || "not installed", fix: "npx fastmotion doctor --fix" });
  return checks;
}

/** Download the Chromium build that fastmotion's own Playwright expects. */
export function installChromium(): boolean {
  const require = createRequire(import.meta.url);
  const cli = path.join(path.dirname(require.resolve("playwright/package.json")), "cli.js");
  const res = spawnSync(process.execPath, [cli, "install", "chromium"], { stdio: "inherit" });
  return res.status === 0;
}
