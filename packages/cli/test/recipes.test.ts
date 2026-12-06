/**
 * Every recipe in the skill's patterns.md must typecheck, render and pass lint, so agents
 * never copy broken code. The recipes are extracted into a scratch folder inside
 * examples/gallery (which depends on "fastmotion"), composed into one Series, then checked.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { afterAll, describe, expect, it } from "vitest";
import { lintComposition, exportThumbnails } from "@fastmotion/quality";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../../..");
const dir = path.join(repo, "examples/gallery/.recipes-test");
const thumbDir = path.join(repo, "examples/gallery/.thumbnail-recipes-test");

afterAll(async () => {
  if (process.env.KEEP_RECIPES) return;
  await rm(dir, { recursive: true, force: true });
  await rm(thumbDir, { recursive: true, force: true });
});

describe("skill recipes (patterns.md)", () => {
  it("all typecheck, render and lint clean in both formats", async () => {
    const md = await readFile(path.join(repo, "packages/cli/skill/references/patterns.md"), "utf8");
    const blocks = [...md.matchAll(/```tsx\n([\s\S]*?)```/g)].map((m) => m[1]!);
    expect(blocks.length).toBeGreaterThanOrEqual(15);

    await rm(dir, { recursive: true, force: true });
    await mkdir(dir, { recursive: true });
    const scenes: Array<{ file: string; name: string; length: string }> = [];
    for (const [i, code] of blocks.entries()) {
      const exported = [...code.matchAll(/export function (\w+)/g)].map((m) => m[1]!);
      expect(exported.length, `recipe ${i + 1} must export exactly one scene`).toBe(1);
      const file = `r${String(i + 1).padStart(2, "0")}.tsx`;
      await writeFile(path.join(dir, file), code);
      const length = /Scene length: ([\d.]+s)/.exec(code)?.[1];
      expect(length, `recipe ${exported[0]} needs a "// Scene length: Ns" line`).toBeTruthy();
      scenes.push({ file, name: exported[0]!, length: length! });
    }
    const imports = scenes.map((s) => `import { ${s.name} } from "./${s.file.replace(".tsx", ".js")}";`).join("\n");
    // Each recipe declares "// Scene length: 3.5s"; a 120 BPM grid makes useBeat/useSceneBeats real.
    const comp = `import { defineComposition, Series, seriesDuration, Theme, createTheme, beatGrid } from "fastmotion";
${imports}
const theme = createTheme({});
const beats = { bpm: 120, beats: Array.from({ length: 400 }, (_, i) => i * 0.5), downbeats: Array.from({ length: 100 }, (_, i) => i * 2), duration: 200 };
const timeline = [
  ${scenes.map((s, i) => `<Series.Scene key="${i}" name="${s.name}" duration="${s.length}"><${s.name} /></Series.Scene>`).join(",\n  ")}
];
export default defineComposition({ id: "recipes", fps: 30, duration: seriesDuration(timeline, 30), formats: ["landscape", "vertical"], audio: { beats, sfx: false }, component: () => <Theme theme={theme}><Series>{timeline}</Series></Theme> });
`;
    await writeFile(path.join(dir, "composition.tsx"), comp);
    await writeFile(path.join(dir, "tsconfig.json"), JSON.stringify({ extends: "../../../tsconfig.base.json", include: ["*.tsx"] }));

    // Typecheck the recipes exactly as an agent's project would.
    execFileSync(path.join(repo, "node_modules/.bin/tsc"), ["--noEmit", "-p", dir], { stdio: "pipe" });

    const res = await lintComposition({ entry: path.join(dir, "composition.tsx") });
    const errors = res.issues.filter((i) => i.severity === "error");
    expect(errors.map((e) => `[${e.format}] ${e.rule}: ${e.message}`)).toEqual([]);
  }, 600_000);

  it("thumbnail recipes (thumbnail.md) typecheck and pass thumbnail lint in both formats", async () => {
    const md = await readFile(path.join(repo, "packages/cli/skill/references/thumbnail.md"), "utf8");
    const blocks = [...md.matchAll(/```tsx\n([\s\S]*?)```/g)].map((m) => m[1]!).filter((b) => !b.startsWith("// composition.tsx"));
    expect(blocks.length).toBeGreaterThanOrEqual(3);

    await rm(thumbDir, { recursive: true, force: true });
    await mkdir(thumbDir, { recursive: true });
    const variants: string[] = [];
    const imports: string[] = [];
    for (const [i, code] of blocks.entries()) {
      const exported = [...code.matchAll(/export function (\w+)\(([^)]*)\)/g)];
      expect(exported.length, `thumbnail recipe ${i + 1} must export exactly one variant`).toBe(1);
      const [, name, params] = exported[0]!;
      const file = `t${i + 1}`;
      await writeFile(path.join(thumbDir, `${file}.tsx`), code);
      imports.push(`import { ${name} } from "./${file}.js";`);
      // Variants that show the video take { video, at }.
      variants.push(`"v${i + 1}": ${/video/.test(params!) ? `() => <${name} video={Video} at="0.5s" />` : name}`);
    }
    // A stand-in video: a light product list with small UI text (which <At> makes picture, not copy).
    const comp = `import type { ComponentType } from "react";
import { defineComposition, Fill, Theme, createTheme } from "fastmotion";
${imports.join("\n")}
const theme = createTheme({ colors: { accents: ["#3d6bff"] } });
function Video() {
  return <Fill style={{ background: "#f6f6f3", padding: 80, fontFamily: "sans-serif", fontSize: 30, color: "#333" }}>{["Priya · Needs reply", "Stripe · Receipts", "Dan · Needs reply"].map((r) => <p key={r}>{r}</p>)}</Fill>;
}
const wrap = (C: ComponentType) => () => <Theme theme={theme}><C /></Theme>;
export default defineComposition({ id: "thumbs", fps: 30, duration: 1, formats: ["landscape", "vertical"], component: Video, thumbnails: { ${variants.map((v) => v.replace(/: (.*)$/, ": wrap($1)")).join(", ")} } });
`;
    await writeFile(path.join(thumbDir, "composition.tsx"), comp);
    await writeFile(path.join(thumbDir, "tsconfig.json"), JSON.stringify({ extends: "../../../tsconfig.base.json", include: ["*.tsx"] }));
    execFileSync(path.join(repo, "node_modules/.bin/tsc"), ["--noEmit", "-p", thumbDir], { stdio: "pipe" });

    const res = await exportThumbnails({ entry: path.join(thumbDir, "composition.tsx"), outDir: path.join(thumbDir, "out"), preview: false });
    expect(res.files).toHaveLength(blocks.length * 2);
    expect(res.issues.filter((i) => i.severity === "error").map((e) => `[${e.thumbnail} ${e.format}] ${e.rule}: ${e.message}`)).toEqual([]);
  }, 600_000);
});
