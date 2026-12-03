/**
 * Measure the pacing of any MP4: holds (stretches where nothing meaningful changes), hard
 * cuts, and timestamped contact sheets for visual review.
 */
import path from "node:path";
import os from "node:os";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, mkdir } from "node:fs/promises";
import { targets } from "./targets.js";

export interface Hold {
  start: number;
  end: number;
  duration: number;
}

export interface Analysis {
  file: string;
  duration: number;
  fps: number;
  width: number;
  height: number;
  /** Stretches with no event, longest first. */
  holds: Hold[];
  longestHold: number;
  /** % of runtime inside holds longer than 1s. */
  heldPct: number;
  /** % of frames that are events (something meaningful changed). */
  eventPct: number;
  /** Hard cut times in seconds. */
  cuts: number[];
  cutsPerMinute: number;
  /** Contact sheet PNGs, if requested. */
  sheets: string[];
}

function ffmpeg(args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const p = spawn("ffmpeg", ["-hide_banner", "-v", "error", ...args]);
    let err = "";
    p.stderr.on("data", (d) => (err += d));
    p.on("error", (e) => reject(new Error(`Could not start ffmpeg (${e.message}).`)));
    p.on("close", (c) => (c === 0 ? resolve(err) : reject(new Error(err.trim()))));
  });
}

function ffprobe(file: string): Promise<{ duration: number; fps: number; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const p = spawn("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate:format=duration", "-of", "json", file]);
    let out = "";
    p.stdout.on("data", (d) => (out += d));
    p.on("error", reject);
    p.on("close", (c) => {
      if (c !== 0) return reject(new Error(`ffprobe could not read ${file}`));
      const j = JSON.parse(out);
      const s = j.streams?.[0];
      if (!s) return reject(new Error(`${file} has no video stream`));
      const [n, d] = String(s.r_frame_rate).split("/").map(Number);
      resolve({ duration: Number(j.format.duration), fps: n! / (d || 1), width: s.width, height: s.height });
    });
  });
}

/** Parse `metadata=print` output into per-frame values for one key. */
function parseMetadata(text: string, key: string): Array<{ t: number; v: number }> {
  const out: Array<{ t: number; v: number }> = [];
  let t = 0;
  for (const line of text.split("\n")) {
    const m = /pts_time:([\d.]+)/.exec(line);
    if (m) t = Number(m[1]);
    else if (line.startsWith(key + "=")) out.push({ t, v: Number(line.slice(key.length + 1)) });
  }
  return out;
}

export interface AnalyzeOptions {
  /** Write contact sheets here (timestamped tiles). */
  sheetsDir?: string;
  /** Seconds between contact-sheet tiles. Default: about 48 tiles over the video. */
  sheetInterval?: number;
}

export async function analyzeVideo(file: string, opts: AnalyzeOptions = {}): Promise<Analysis> {
  const info = await ffprobe(file);
  const tmp = await mkdtemp(path.join(os.tmpdir(), "fm-analyze-"));
  try {
    const w = targets.analysisWidth;
    const avgFile = path.join(tmp, "avg.txt");
    const chgFile = path.join(tmp, "chg.txt");
    const cutFile = path.join(tmp, "cut.txt");
    // One decode pass, three measurements: mean change, strong-change fraction, scene cuts.
    // Two branches end in nullsink; the scdet branch is the mapped output so ffmpeg has a stream.
    const graph = [
      `[0:v]scale=${w}:-2,format=gray,split=2[m][s]`,
      `[m]tblend=all_mode=difference,split=2[d1][d2]`,
      `[d1]signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=${avgFile},nullsink`,
      `[d2]lut=y='if(gt(val,${targets.strongChange}),255,0)',signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=${chgFile},nullsink`,
      `[s]scdet=threshold=10,metadata=print:key=lavfi.scd.time:file=${cutFile}[o]`,
    ].join(";");
    await ffmpeg(["-i", file, "-filter_complex", graph, "-map", "[o]", "-f", "null", "-"]);

    const avg = parseMetadata(await readFile(avgFile, "utf8"), "lavfi.signalstats.YAVG");
    const chg = parseMetadata(await readFile(chgFile, "utf8"), "lavfi.signalstats.YAVG");
    const cuts = parseMetadata(await readFile(cutFile, "utf8"), "lavfi.scd.time").map((c) => Math.round(c.v * 1000) / 1000);

    const n = Math.min(avg.length, chg.length);
    const events = Array.from({ length: n }, (_, i) => chg[i]!.v / 255 > targets.eventFraction || avg[i]!.v > targets.eventMeanDiff);
    const frameDur = 1 / info.fps;

    const holds: Hold[] = [];
    let runStart = -1;
    // tblend outputs frame i as the diff between frames i and i+1, timestamped at frame i+1.
    const timeOf = (i: number) => avg[i]!.t - frameDur;
    for (let i = 0; i <= n; i++) {
      const quiet = i < n && !events[i];
      if (quiet && runStart < 0) runStart = i;
      if (!quiet && runStart >= 0) {
        const start = timeOf(runStart);
        const end = i < n ? timeOf(i) + frameDur : info.duration;
        holds.push({ start: round(start), end: round(end), duration: round(end - start) });
        runStart = -1;
      }
    }
    holds.sort((a, b) => b.duration - a.duration);
    const held = holds.filter((h) => h.duration > 1).reduce((s, h) => s + h.duration, 0);

    let sheets: string[] = [];
    if (opts.sheetsDir) sheets = await contactSheets(file, info, opts.sheetsDir, opts.sheetInterval);

    return {
      file,
      duration: round(info.duration),
      fps: round(info.fps),
      width: info.width,
      height: info.height,
      holds,
      longestHold: holds[0]?.duration ?? 0,
      heldPct: Math.round((100 * held) / info.duration),
      eventPct: Math.round((100 * events.filter(Boolean).length) / Math.max(1, n)),
      cuts,
      cutsPerMinute: round((cuts.length / info.duration) * 60),
      sheets,
    };
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}

const round = (x: number) => Math.round(x * 100) / 100;

/** Timestamped contact sheets, 6 tiles per row, up to 24 tiles per sheet. */
async function contactSheets(file: string, info: { duration: number; width: number; height: number }, dir: string, interval?: number): Promise<string[]> {
  await mkdir(dir, { recursive: true });
  const every = interval ?? Math.max(0.25, Math.round((info.duration / 48) * 4) / 4);
  const vertical = info.height > info.width;
  const tileW = vertical ? 200 : 320;
  const cols = vertical ? 8 : 6;
  const rows = vertical ? 2 : 4;
  const perSheet = cols * rows;
  const count = Math.ceil(info.duration / every / perSheet);
  const base = path.basename(file, path.extname(file));
  const pattern = path.join(dir, `${base}-sheet-%02d.png`);
  const vf = `fps=1/${every},scale=${tileW}:-2,drawtext=text='%{pts\\:hms}':x=4:y=4:fontsize=13:fontcolor=yellow:box=1:boxcolor=black@0.7,tile=${cols}x${rows}:padding=2:color=0x111111`;
  await ffmpeg(["-y", "-i", file, "-vf", vf, "-frames:v", String(count), pattern]);
  return Array.from({ length: count }, (_, i) => pattern.replace("%02d", String(i + 1).padStart(2, "0")));
}
