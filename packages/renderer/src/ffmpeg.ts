import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { writeFile } from "node:fs/promises";

export interface EncoderOptions {
  fps: number;
  output: string;
  /** Halve the resolution (for quick review renders). */
  draft?: boolean;
  /** x264 quality: lower is better. 14 keeps gradients and thin UI text clean. */
  crf?: number;
  /** Image codec of the piped frames. */
  input?: "png" | "jpeg";
}

/**
 * Convert RGB screenshots to BT.709 limited-range YUV. Without an explicit matrix, swscale
 * falls back to BT.601, which shifts colors (brand colors come out wrong).
 */
function videoFilter(draft: boolean): string {
  // Always even dimensions (H.264 4:2:0 needs them); drafts are half size.
  const size = draft ? "w=trunc(iw/4)*2:h=trunc(ih/4)*2:flags=lanczos:" : "w=trunc(iw/2)*2:h=trunc(ih/2)*2:";
  return `scale=${size}in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p`;
}

export class FrameEncoder {
  private proc: ChildProcessWithoutNullStreams;
  private stderr = "";
  private exited: Promise<void>;

  constructor({ fps, output, draft = false, crf = 14, input = "png" }: EncoderOptions) {
    const args = [
      "-y", "-loglevel", "error",
      "-f", "image2pipe", "-framerate", String(fps), "-c:v", input === "png" ? "png" : "mjpeg", "-i", "-",
      "-vf", videoFilter(draft),
      "-c:v", "libx264", "-preset", draft ? "veryfast" : "slow", "-crf", String(draft ? 23 : crf),
      // Motion graphics: aq-mode 3 spends bits on dark, flat areas (where gradients band), and
      // keeping psy-rd low avoids ringing around crisp UI edges.
      ...(draft ? [] : ["-x264-params", "aq-mode=3:aq-strength=0.9:psy-rd=0.6,0.0:deblock=-1,-1"]),
      "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
      "-movflags", "+faststart",
      output,
    ];
    this.proc = spawn("ffmpeg", args, { stdio: ["pipe", "pipe", "pipe"] });
    this.proc.stderr.on("data", (d) => (this.stderr += d));
    this.exited = new Promise((resolve, reject) => {
      this.proc.on("error", (e) =>
        reject(new Error(`Could not start ffmpeg (${e.message}). Install it, e.g. "brew install ffmpeg".`)),
      );
      this.proc.on("close", (code) =>
        code === 0 ? resolve() : reject(new Error(`ffmpeg exited with ${code}: ${this.stderr.trim()}`)),
      );
    });
  }

  /** Write one PNG frame, waiting on backpressure so memory stays flat on long renders. */
  async write(png: Buffer): Promise<void> {
    if (!this.proc.stdin.write(png)) {
      await new Promise<void>((resolve, reject) => {
        this.proc.stdin.once("drain", resolve);
        this.exited.catch(reject);
      });
    }
  }

  async finish(): Promise<void> {
    this.proc.stdin.end();
    await this.exited;
  }

  /** Abort after an error elsewhere; the encoder's own exit is then expected, not an error. */
  kill() {
    this.exited.catch(() => undefined);
    this.proc.kill("SIGKILL");
  }
}

export function runFfmpeg(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const p = spawn("ffmpeg", ["-y", "-loglevel", "error", ...args]);
    let err = "";
    p.stderr.on("data", (d) => (err += d));
    p.on("error", reject);
    p.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited with ${code}: ${err.trim()}`))));
  });
}

/** Join same-encoding segments without re-encoding. */
export async function concatSegments(segments: string[], output: string, listFile: string): Promise<void> {
  await writeFile(listFile, segments.map((s) => `file '${s.replace(/'/g, "'\\''")}'`).join("\n"));
  await runFfmpeg(["-f", "concat", "-safe", "0", "-i", listFile, "-c", "copy", "-movflags", "+faststart", output]);
}
