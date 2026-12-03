import { spawn } from "node:child_process";

/** Encode a WAV buffer to whatever format the output extension implies (m4a, mp3, wav…). */
export function runEncode(wav: Buffer, out: string): Promise<void> {
  const codec = out.endsWith(".m4a") || out.endsWith(".aac") ? ["-c:a", "aac", "-b:a", "160k"] : [];
  return new Promise((resolve, reject) => {
    const p = spawn("ffmpeg", ["-y", "-v", "error", "-f", "wav", "-i", "-", ...codec, out]);
    let err = "";
    p.stderr.on("data", (d) => (err += d));
    p.on("error", reject);
    p.on("close", (c) => (c === 0 ? resolve() : reject(new Error(err.trim()))));
    p.stdin.end(wav);
  });
}
