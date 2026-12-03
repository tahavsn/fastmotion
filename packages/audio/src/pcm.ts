import { spawn } from "node:child_process";
import { writeFile } from "node:fs/promises";

/** Interleaved float PCM. */
export interface Pcm {
  sampleRate: number;
  channels: number;
  data: Float32Array;
}

/** Decode any audio/video file ffmpeg understands to float PCM. */
export function decode(file: string, { sampleRate = 48000, channels = 2, start = 0, duration }: { sampleRate?: number; channels?: number; start?: number; duration?: number } = {}): Promise<Pcm> {
  const args = ["-v", "error", ...(start > 0 ? ["-ss", String(start)] : []), "-i", file, ...(duration !== undefined ? ["-t", String(duration)] : []), "-vn", "-ac", String(channels), "-ar", String(sampleRate), "-f", "f32le", "-"];
  return new Promise((resolve, reject) => {
    const p = spawn("ffmpeg", args);
    const chunks: Buffer[] = [];
    let err = "";
    p.stdout.on("data", (d: Buffer) => chunks.push(d));
    p.stderr.on("data", (d) => (err += d));
    p.on("error", (e) => reject(new Error(`Could not start ffmpeg (${e.message}). Install it, e.g. "brew install ffmpeg".`)));
    p.on("close", (code) => {
      if (code !== 0) return reject(new Error(`ffmpeg could not decode ${file}: ${err.trim()}`));
      const buf = Buffer.concat(chunks);
      // Copy into an aligned buffer: Float32Array needs 4-byte alignment.
      const data = new Float32Array(buf.length / 4);
      new Uint8Array(data.buffer).set(buf.subarray(0, data.length * 4));
      resolve({ sampleRate, channels, data });
    });
  });
}

/** Mix interleaved PCM down to mono. */
export function toMono(pcm: Pcm): Float32Array {
  if (pcm.channels === 1) return pcm.data;
  const n = pcm.data.length / pcm.channels;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let c = 0; c < pcm.channels; c++) s += pcm.data[i * pcm.channels + c]!;
    out[i] = s / pcm.channels;
  }
  return out;
}

/** Encode PCM as a 16-bit WAV file (with TPDF dither). */
export function encodeWav(pcm: Pcm): Buffer {
  const { sampleRate, channels, data } = pcm;
  const bytes = data.length * 2;
  const buf = Buffer.alloc(44 + bytes);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + bytes, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(channels, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * channels * 2, 28);
  buf.writeUInt16LE(channels * 2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(bytes, 40);
  // Seeded dither noise keeps the output byte-identical between runs.
  let seed = 22222;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  for (let i = 0; i < data.length; i++) {
    const d = (rnd() - rnd()) / 32768;
    const v = Math.max(-1, Math.min(1, data[i]! + d));
    buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  return buf;
}

export async function writeWav(file: string, pcm: Pcm): Promise<void> {
  await writeFile(file, encodeWav(pcm));
}
