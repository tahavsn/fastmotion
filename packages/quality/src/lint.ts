/**
 * Lint a composition:
 *  - pacing: holds where nothing meaningful changes (from a quick quarter-scale render);
 *  - readability: visible text too small, or cut off / too close to the frame edge;
 *  - determinism: real-time CSS animations or transitions;
 *  - rhythm: scene cuts that miss the beat (when the composition has a beat grid).
 */
import os from "node:os";
import path from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { beatGrid } from "@fastmotion/core";
import { Renderer } from "@fastmotion/renderer";
import { analyzeVideo, type Analysis } from "./analyze.js";
import { pageCheck, type PageCheckResult } from "./page-check.js";
import { targets } from "./targets.js";
import { lintThumbnails } from "./thumbnail.js";

export type Severity = "error" | "warning";

export interface Issue {
  severity: Severity;
  rule: "subject-crop" | "hold" | "held-time" | "text-size" | "text-edge" | "css-animation" | "off-beat" | "thumb-text-size" | "thumb-words" | "thumb-badge" | "thumb-crop" | "thumb-contrast" | "thumb-filesize";
  format: string;
  /** Set for issues in a thumbnail variant (its name). */
  thumbnail?: string;
  /** Time range in seconds. */
  at?: [number, number];
  message: string;
  hint: string;
}

const fmt = (s: number) => `${s.toFixed(2)}s`;

/** Pacing issues from an analysis of the rendered video. */
export function pacingIssues(a: Analysis, format: string): Issue[] {
  const issues: Issue[] = [];
  for (const h of a.holds) {
    // The end card's rest may be cut short by tiny late changes (fades, drift): within 1s counts.
    const final = h.end >= a.duration - 1;
    if (final) {
      if (h.duration > targets.endHoldAllowed)
        issues.push({ severity: "warning", rule: "hold", format, at: [h.start, h.end], message: `End card holds still for ${fmt(h.duration)}.`, hint: `Trim the ending or build the end card in stages (logo → title → chips → URL). Up to ${targets.endHoldAllowed}s is fine.` });
      continue;
    }
    if (h.duration > targets.holdWarn) {
      issues.push({
        severity: h.duration > targets.holdError ? "error" : "warning",
        rule: "hold",
        format,
        at: [h.start, h.end],
        message: `Nothing moves for ${fmt(h.duration)} (${fmt(h.start)}–${fmt(h.end)}).`,
        hint: "Cut sooner, or keep something alive: typing, a streaming answer, a cursor move, a camera push, the next word arriving.",
      });
    }
  }
  // The end card's allowed rest doesn't count: this is about waiting *during* the story.
  const midHeld = a.holds.filter((h) => h.duration > 1 && h.end < a.duration - 1).reduce((s, h) => s + h.duration, 0);
  const midPct = Math.round((100 * midHeld) / a.duration);
  if (midPct > targets.heldPctMax) {
    issues.push({ severity: "warning", rule: "held-time", format, message: `${midPct}% of the runtime (before the end card) sits in holds longer than 1s.`, hint: "Shorten scenes or add micro-motion so a new beat lands every 0.75–1.5s." });
  }
  return issues;
}

interface TextRun {
  kind: "small" | "edge" | "subject";
  text: string;
  px: number;
  severity: Severity;
  start: number;
  end: number;
}

/**
 * Turn per-frame text findings into a few readable issues:
 *  1. track each text block over time; ignore problems shorter than `targets.persist`
 *     (entrances and exits pass through small sizes);
 *  2. downgrade problems shorter than 1s to warnings (a passing state, e.g. mid push-in);
 *  3. merge overlapping problems of the same kind into one issue per moment.
 */
function textIssues(samples: Array<{ frame: number; result: PageCheckResult }>, fps: number, step: number, format: string): Issue[] {
  const open = new Map<string, TextRun & { last: number }>();
  const runs: TextRun[] = [];
  const close = (key: string) => {
    const r = open.get(key)!;
    open.delete(key);
    const start = r.start / fps;
    const end = (r.last + step) / fps;
    if (end - start < targets.persist) return;
    runs.push({ ...r, start, end, severity: end - start < 1 ? "warning" : r.severity });
  };
  for (const { frame, result } of samples) {
    const present = new Set<string>();
    for (const t of result.text) {
      const key = `${t.kind}|${t.text}`;
      present.add(key);
      const r = open.get(key);
      if (r && frame - r.last <= step) {
        r.last = frame;
        r.px = Math.min(r.px, t.px);
        if (t.severity === "error") r.severity = "error";
      } else {
        if (r) close(key);
        open.set(key, { kind: t.kind, text: t.text, px: t.px, severity: t.severity, start: frame, end: frame, last: frame });
      }
    }
    for (const key of [...open.keys()]) if (!present.has(key)) close(key);
  }
  for (const key of [...open.keys()]) close(key);

  // Merge runs of the same kind that overlap in time.
  runs.sort((a, b) => a.start - b.start);
  const groups: Array<{ kind: TextRun["kind"]; runs: TextRun[]; start: number; end: number }> = [];
  for (const r of runs) {
    const g = groups.find((x) => x.kind === r.kind && r.start <= x.end + 0.2);
    if (g) {
      g.runs.push(r);
      g.end = Math.max(g.end, r.end);
    } else groups.push({ kind: r.kind, runs: [r], start: r.start, end: r.end });
  }

  return groups.map((g) => {
    const at: [number, number] = [g.start, g.end];
    const severity: Severity = g.runs.some((r) => r.severity === "error") ? "error" : "warning";
    const names = g.runs.slice(0, 3).map((r) => `"${r.text}"`).join(", ") + (g.runs.length > 3 ? ` and ${g.runs.length - 3} more` : "");
    const when = `${fmt(at[0])}–${fmt(at[1])}`;
    if (g.kind === "subject") {
      return { severity, rule: "subject-crop", format, at, message: `Protected subject outside the frame (${when}): ${names}.`,
        hint: "Set safeInset on the focused camera key, reduce the arc or reframe the subject." } satisfies Issue;
    }
    if (g.kind === "small") {
      const pxs = g.runs.map((r) => r.px);
      const range = Math.min(...pxs) === Math.max(...pxs) ? `${pxs[0]}px` : `${Math.min(...pxs)}–${Math.max(...pxs)}px`;
      return { severity, rule: "text-size", format, at, message: `Text too small to read (${range} on screen, ${when}): ${names}.`, hint: `Body text should be at least ${Math.round(targets.textWarn * 1080)}px at 1080p. Crop the UI tighter, zoom the camera in, isolate the element, or size type from useFormat().unit.` } satisfies Issue;
    }
    const cut = severity === "error";
    return { severity, rule: "text-edge", format, at, message: `Text ${cut ? "cut off by" : "too close to"} the frame edge (${when}): ${names}.`, hint: "Keep text inside the safe area. In 9:16, use useFormat().pick() to rearrange the layout instead of shrinking it." } satisfies Issue;
  });
}

export interface LintOptions {
  entry: string;
  formats?: string[];
  /** Already-rendered videos per format, to measure pacing on instead of rendering a quick pass. */
  videos?: Record<string, string>;
  /** Skip the pacing render. */
  pacing?: boolean;
  /** Also lint the thumbnail variants (defineComposition({ thumbnails })). Default true. */
  thumbnails?: boolean;
  /** Seconds between page-check samples. Default 0.2. */
  sampleEvery?: number;
  renderer?: Renderer;
}

export interface LintResult {
  issues: Issue[];
  analyses: Record<string, Analysis>;
  errors: number;
  warnings: number;
}

export async function lintComposition(opts: LintOptions): Promise<LintResult> {
  const r = opts.renderer ?? (await Renderer.start(opts.entry));
  const tmp = await mkdtemp(path.join(os.tmpdir(), "fm-lint-"));
  const issues: Issue[] = [];
  const analyses: Record<string, Analysis> = {};
  try {
    const { meta, formats } = await r.formats();
    const names = opts.formats?.length ? opts.formats : Object.keys(formats);
    const step = Math.max(1, Math.round((opts.sampleEvery ?? 0.2) * meta.fps));
    const frames: number[] = [];
    for (let f = 0; f < meta.durationInFrames; f += step) frames.push(f);

    for (const format of names) {
      const { results, sequences } = await r.inspect(format, frames, pageCheck, { textWarn: targets.textWarn, textError: targets.textError, edgeMargin: targets.edgeMargin });

      const anims = new Set(results.flatMap((x) => x.result.animations));
      for (const a of anims) {
        issues.push({ severity: "error", rule: "css-animation", format, message: `Real-time CSS ${a} is running.`, hint: "Renders seek frame by frame, so CSS animations and transitions render inconsistently. Drive the style from useFrame(), interpolate() or spring()." });
      }
      issues.push(...textIssues(results, meta.fps, step, format));

      const beats = meta.audio?.beats;
      if (beats) {
        const grid = beatGrid(beats, meta.fps, meta.audio?.offset ?? 0);
        for (const s of sequences.filter((x) => x.kind === "scene" && x.start > 0)) {
          const off = s.start - grid.snap(s.start);
          if (Math.abs(off) > targets.beatTolerance) {
            issues.push({ severity: "warning", rule: "off-beat", format, at: [s.start / meta.fps, s.start / meta.fps], message: `Scene "${s.name}" starts ${Math.abs(off)} frames ${off > 0 ? "after" : "before"} the nearest beat.`, hint: "Size scenes with the beat grid: duration={grid.span(a, b)}, or cut on grid.bar(n)." });
          }
        }
      }

      if (opts.pacing !== false) {
        let video = opts.videos?.[format];
        if (!video) {
          const res = await r.renderFormat(format, { outDir: tmp, scale: 0.25, audio: false });
          video = res.file;
        }
        const a = await analyzeVideo(video);
        analyses[format] = a;
        issues.push(...pacingIssues(a, format));
      }
    }
    if (opts.thumbnails !== false) issues.push(...(await lintThumbnails(r, names)));
  } finally {
    if (!opts.renderer) await r.close();
    await rm(tmp, { recursive: true, force: true });
  }
  issues.sort((a, b) => (a.severity === b.severity ? (a.at?.[0] ?? 0) - (b.at?.[0] ?? 0) : a.severity === "error" ? -1 : 1));
  return { issues, analyses, errors: issues.filter((i) => i.severity === "error").length, warnings: issues.filter((i) => i.severity === "warning").length };
}
