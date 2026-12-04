import os from "node:os";
import path from "node:path";
import { mkdtemp, readFile, rm, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { setupProject, starterPrompt, STYLES } from "../src/create.js";

let tmp: string;
beforeAll(async () => {
  tmp = await mkdtemp(path.join(os.tmpdir(), "fm-create-"));
});
afterAll(async () => {
  await rm(tmp, { recursive: true, force: true });
});

describe("guided setup", () => {
  it("writes the answers into a blank brief and the composition's formats", async () => {
    const { dir, prompt } = await setupProject({ dir: path.join(tmp, "social"), assets: [], kind: "social", style: "punchy", formats: ["vertical", "square"] });
    const brief = await readFile(path.join(dir, "brief.md"), "utf8");
    expect(brief).not.toContain("Relay"); // the template's example product is gone
    expect(brief).toContain("- Formats: 9:16 vertical + 1:1 square");
    expect(brief).toContain("- Length: 8–15s");
    expect(brief).toContain("- Video type: Social clip");
    expect(brief).toContain(`- Style: ${STYLES.punchy.brief}`);
    expect(await readFile(path.join(dir, "composition.tsx"), "utf8")).toContain('formats: ["vertical", "square"]');
    expect(existsSync(path.join(dir, "GEMINI.md"))).toBe(true);
    expect(existsSync(path.join(dir, "AGENTS.md"))).toBe(true);
    expect(prompt).toBe(starterPrompt({ kind: "social" }));
    expect(prompt).toContain("show me the brief and the storyboard before you build");
  });

  it("copies a reference video and starts from the product's repo", async () => {
    const repo = path.join(tmp, "app");
    await mkdir(path.join(repo, "styles"), { recursive: true });
    await writeFile(path.join(repo, "package.json"), JSON.stringify({ name: "orbit", description: "Plans for teams." }));
    await writeFile(path.join(repo, "styles/app.css"), ":root { --primary: #ff5a1f; --background: #ffffff; --foreground: #111111; }");
    execFileSync("git", ["-C", repo, "init", "-q"]);
    const ref = path.join(tmp, "a launch I like.mp4");
    await writeFile(ref, "video");

    const { dir, product, prompt } = await setupProject({ dir: path.join(tmp, "launch"), repo, assets: [], kind: "launch", style: "reference", reference: ref, formats: ["landscape", "vertical"] });
    expect(product).toBe("orbit");
    expect(prompt).toContain("Make a launch film for orbit");
    expect(prompt).toContain("source.md");
    const brief = await readFile(path.join(dir, "brief.md"), "utf8");
    expect(brief).toContain("- Product: orbit, Plans for teams.");
    expect(brief).toContain("- Style: like references/a launch I like.mp4: measure it");
    expect(brief).toContain("- Length: 25–30s");
    expect(existsSync(path.join(dir, "references", "a launch I like.mp4"))).toBe(true);
    expect(await readFile(path.join(dir, ".gitignore"), "utf8")).toContain("references/");
    expect(await readFile(path.join(dir, "theme.ts"), "utf8")).toContain('primary: "#ff5a1f"');
  }, 60_000);
});
