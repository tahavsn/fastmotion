/**
 * One command for the agent's self-check loop: draft-render every format, measure pacing,
 * write contact sheets, lint, and summarize in report.md / report.json.
 */
import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { Renderer } from "@fastmotion/renderer";
import { analyzeVideo, type Analysis } from "./analyze.js";
import { lintComposition, type Issue, type LintResult } from "./lint.js";
import { targets } from "./targets.js";
import { exportThumbnails } from "./thumbnail.js";

export interface ReviewOptions {
  entry: string;
  outDir?: string;
  formats?: string[];
  onProgress?: (msg: string) => void;
}

export interface ReviewResult {
  dir: string;
  /** Thumbnail feed preview, when the composition has thumbnails. */
  thumbnailPreview?: string;
  report: string;
  videos: Record<string, string>;
  analyses: Record<string, Analysis>;
  lint: LintResult;
  pass: boolean;
}

/** The questions an agent answers while looking at the thumbnail feed preview. */
export const thumbnailChecklist = [
  "In the 168px tile, can you read the headline and tell what the video is about in one second?",
  "Does the thumbnail add one idea the title doesn't say, instead of repeating it?",
  "Is there one large subject (the product UI cropped big, a result, a face), not a full tiny screen?",
  "Do the variants differ in idea (product / outcome / tension), not only in color?",
  "Does the 9:16 cover still read when cropped to the 3:4 grid cell?",
];

/** The questions an agent answers while looking at the contact sheets. */
export const critiqueChecklist = [
  "Can every word on screen be read in the 9:16 sheet, not just in 16:9?",
  "Does each scene say one idea, and is that idea obvious without sound?",
  "Is the product UI shown big (cropped, zoomed or isolated), never as a tiny full screen?",
  "Does something new arrive about every 0.75–1.5s: a word, a cut, a camera move, a cursor action?",
  "Do transitions vary, and do the bigger ones mark the bigger story turns?",
  "Is there one accent color per scene, used for the word or element that matters?",
  "Does the story go problem → product → payoffs → end card, with a payoff moment (check, toast, number)?",
  "Does the end card build up in stages and finish within about 3s?",
];

function table(a: Analysis): string {
  const ok = (good: boolean) => (good ? "✓" : "✗");
  const midHold = a.holds.find((h) => h.end < a.duration - 1)?.duration ?? 0;
  return [
    "| Metric | Value | Target |",
    "|---|---|---|",
    `| Longest hold mid-video | ${midHold}s | ≤ ${targets.holdWarn}s ${ok(midHold <= targets.holdWarn)} |`,
    `| Time in holds > 1s | ${a.heldPct}% | ≤ ${targets.heldPctMax}% ${ok(a.heldPct <= targets.heldPctMax)} |`,
    `| Frames with meaningful change | ${a.eventPct}% | references: 37–90% |`,
    `| Hard cuts per minute | ${a.cutsPerMinute} | references: 0–18 |`,
  ].join("\n");
}

function issueLine(i: Issue): string {
  return `- **${i.severity === "error" ? "Error" : "Warning"}** (${i.rule}) ${i.message}\n  ${i.hint}`;
}

export async function reviewComposition({ entry, outDir, formats, onProgress }: ReviewOptions): Promise<ReviewResult> {
  const r = await Renderer.start(entry);
  try {
    const probe = await r.formats();
    const names = formats?.length ? formats : Object.keys(probe.formats);
    const dir = path.resolve(outDir ?? path.join(path.dirname(path.resolve(entry)), "out", "review"));
    await mkdir(dir, { recursive: true });

    const videos: Record<string, string> = {};
    const analyses: Record<string, Analysis> = {};
    for (const format of names) {
      onProgress?.(`rendering ${format} draft`);
      const res = await r.renderFormat(format, { outDir: dir, draft: true });
      videos[format] = res.file;
      onProgress?.(`analyzing ${format}`);
      analyses[format] = await analyzeVideo(res.file, { sheetsDir: path.join(dir, "sheets") });
    }
    onProgress?.("linting");
    const lint = await lintComposition({ entry, formats: names, videos, renderer: r });

    const md: string[] = [`# Review: ${probe.meta.id}`, "", lint.errors === 0 ? `**Pass**: ${lint.warnings} warning(s).` : `**${lint.errors} error(s)**, ${lint.warnings} warning(s). Fix the errors, then run review again.`, ""];
    for (const format of names) {
      const a = analyses[format]!;
      md.push(`## ${format}`, "", `Video: \`${path.relative(dir, videos[format]!)}\` (${a.duration}s, ${a.width}×${a.height})`, "", table(a), "");
      const fi = lint.issues.filter((i) => i.format === format && !i.thumbnail);
      md.push(fi.length ? fi.map(issueLine).join("\n") : "No issues.", "");
      md.push("Contact sheets (look at every one):", ...a.sheets.map((s) => `- \`${path.relative(dir, s)}\``), "");
    }
    let thumbnailPreview: string | undefined;
    if (probe.meta.thumbnails?.length) {
      onProgress?.("thumbnails");
      const t = await exportThumbnails({ entry, outDir: path.join(dir, "thumbnails"), formats: names, lint: false, renderer: r });
      thumbnailPreview = t.preview;
      const ti = lint.issues.filter((i) => i.thumbnail);
      md.push("## Thumbnails", "", ...t.files.map((f) => `- \`${path.relative(dir, f.file)}\` (${f.width}×${f.height}, ${Math.round(f.bytes / 1024)} KB)`), "");
      md.push(ti.length ? ti.map((i) => issueLine(i).replace(") ", `, ${i.thumbnail} · ${i.format}) `)).join("\n") : "No issues.", "");
      md.push(`Feed preview (look at it): \`${path.relative(dir, t.preview!)}\``, "", ...thumbnailChecklist.map((q) => `- [ ] ${q}`), "");
    } else {
      md.push("## Thumbnails", "", "None yet. Add `thumbnails` to defineComposition before handing off (see references/thumbnail.md).", "");
    }
    md.push("## Look at the sheets and answer", "", ...critiqueChecklist.map((q) => `- [ ] ${q}`), "");
    const report = path.join(dir, "report.md");
    await writeFile(report, md.join("\n"));
    await writeFile(path.join(dir, "report.json"), JSON.stringify({ issues: lint.issues, analyses, videos }, null, 2));
    return { dir, report, thumbnailPreview, videos, analyses, lint, pass: lint.errors === 0 };
  } finally {
    await r.close();
  }
}
