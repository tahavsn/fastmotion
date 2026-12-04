import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { scanRepo, scanToMarkdown, toHex } from "../src/scan.js";
import { applySource, syncSource } from "../src/source.js";
import { init } from "../src/init.js";

let tmp: string;
let repo: string;
let brand: string;

const write = async (root: string, file: string, text: string) => {
  await mkdir(path.dirname(path.join(root, file)), { recursive: true });
  await writeFile(path.join(root, file), text);
};
const git = (...args: string[]) => execFileSync("git", ["-C", repo, ...args], { stdio: "ignore" });

beforeAll(async () => {
  tmp = await mkdtemp(path.join(os.tmpdir(), "fm-source-"));
  repo = path.join(tmp, "acme");
  brand = path.join(tmp, "brand");
  await write(repo, "package.json", JSON.stringify({ name: "@acme/web", description: "Invoices that chase themselves.", homepage: "https://acme.example.org" }));
  await write(repo, "README.md", "# Acme\n\nInvoices that chase themselves. Try it at https://acme.example.org.\n");
  await write(
    repo,
    "styles/globals.css",
    `:root {\n  --background: 0 0% 100%;\n  --foreground: 222 47% 11%;\n  --primary: 221 83% 53%;\n  --font-sans: "Geist", -apple-system, sans-serif;\n}\n.dark {\n  --background: 222 47% 11%;\n}\n`,
  );
  await write(repo, "src/theme.ts", `export const areas = [\n  { hex: "#ff2d55", token: "--area-family" },\n];\n`);
  await write(repo, "public/logo.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>`);
  await write(repo, "public/logo-paypal.svg", `<svg xmlns="http://www.w3.org/2000/svg"/>`);
  await write(repo, "src/app/page.tsx", "export default function Home() { return null; }");
  await write(repo, "src/app/(app)/settings/page.tsx", "export default function Settings() { return null; }");
  await write(repo, "locales/en.json", `{ "send": "Send invoice" }`);
  await write(repo, "locales/de.json", `{ "send": "Rechnung senden" }`);
  await write(repo, "node_modules/x/logo.svg", "<svg/>");
  await write(brand, "store/screenshots/01.png", "not really a png");
  git("init", "-q");
  git("-c", "user.email=t@t", "-c", "user.name=t", "add", "-A");
  git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "first");
});
afterAll(async () => {
  await rm(tmp, { recursive: true, force: true });
});

describe("toHex", () => {
  it("reads hex, rgb, hsl and bare shadcn triples", () => {
    expect(toHex("#abc")).toBe("#aabbcc");
    expect(toHex("rgb(255, 0, 0)")).toBe("#ff0000");
    expect(toHex("hsl(0 0% 100%)")).toBe("#ffffff");
    expect(toHex("0 0% 3.9%")).toBe("#0a0a0a");
    expect(toHex("var(--x)")).toBeUndefined();
  });
});

describe("scan", () => {
  it("finds identity, colors, fonts, logos, screens and copy", async () => {
    const r = await scanRepo(repo, { assets: [brand] });
    expect(r.identity.name).toBe("web");
    expect(r.identity.displayName).toBe("Acme");
    expect(r.identity.description).toBe("Invoices that chase themselves.");
    expect(r.identity.urls).toContain("https://acme.example.org");
    expect(r.git?.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(r.guess).toEqual({ primary: "#2463eb", ink: "#0f1729", paper: "#ffffff" });
    expect(r.colors.find((c) => c.name === "background" && c.scheme === "dark")?.hex).toBe("#0f1729");
    expect(r.colors.find((c) => c.file === "src/theme.ts")?.name).toBe("area-family");
    expect(r.fonts).toEqual([{ family: "Geist", source: "styles/globals.css", bundled: "geist" }]);
    const logos = r.assets.filter((a) => a.kind === "logo").map((a) => a.file);
    expect(logos).toEqual(["public/logo.svg"]); // not the PayPal logo, not node_modules
    expect(r.assets.find((a) => a.kind === "screenshot")?.file).toBe(path.join(brand, "store/screenshots/01.png"));
    expect(r.screens.map((s) => s.route).sort()).toEqual(["/", "/settings"]);
    expect(r.copy).toEqual(["locales/en.json"]);
    expect(scanToMarkdown(r)).toContain("`loadFont(fonts.geist)`");
  });
});

describe("init --from and sync", () => {
  it("pre-fills a project, then reports and accepts product changes", async () => {
    const project = path.join(tmp, "video");
    await init({ dir: project });
    await applySource(project, repo, [brand]);
    const brief = await readFile(path.join(project, "brief.md"), "utf8");
    expect(brief).toContain("- Product: Acme, Invoices that chase themselves.");
    expect(brief).toContain("- Call to action: acme.example.org");
    expect(brief).toContain("assets/brand/logo.svg");
    const theme = await readFile(path.join(project, "theme.ts"), "utf8");
    expect(theme).toContain('name: "Acme"');
    expect(theme).toContain('primary: "#2463eb"');
    expect(theme).toContain("loadFont(fonts.geist)");
    expect(await readFile(path.join(project, "assets/brand/logo.svg"), "utf8")).toContain("<rect");

    expect((await syncSource(project)).count).toBe(0);

    // The product changes: a new brand color, a new screen, a new logo.
    const css = await readFile(path.join(repo, "styles/globals.css"), "utf8");
    await write(repo, "styles/globals.css", css.replace("--primary: 221 83% 53%", "--primary: 152 76% 36%"));
    await write(repo, "src/app/(app)/reports/page.tsx", "export default function Reports() { return null; }");
    await write(repo, "public/logo.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle r="5"/></svg>`);
    git("-c", "user.email=t@t", "-c", "user.name=t", "add", "-A");
    git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "rebrand to green, add reports");

    const changes = await syncSource(project);
    expect(changes.colors).toContain("~ styles/globals.css primary #2463eb → #16a260");
    expect(changes.colors).toContain("~ theme guess primary: #2463eb → #16a260");
    expect(changes.screens).toEqual(["+ /reports (src/app/(app)/reports/page.tsx)"]);
    expect(changes.assets).toEqual(["~ logo public/logo.svg (changed)"]);
    expect(changes.commits).toHaveLength(1);
    expect(changes.files).toContain("styles/globals.css");
    const report = await readFile(path.join(project, "source-changes.md"), "utf8");
    expect(report).toContain("rebrand to green");

    await syncSource(project, { accept: true });
    expect((await syncSource(project)).count).toBe(0);
  }, 60_000);
});
