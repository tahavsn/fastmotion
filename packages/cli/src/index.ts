import path from "node:path";
import { writeFile, mkdir } from "node:fs/promises";
import { parseArgs } from "node:util";
import { render, Renderer, startServer } from "@fastmotion/renderer";
import { detectBeats, decode, mix, writeWav, demoTrack, encodeWav } from "@fastmotion/audio";
import { runEncode } from "./encode.js";

const HELP = `fastmotion — fast, smooth product motion videos

Usage:
  fastmotion dev <entry>                 Preview a composition in the browser
  fastmotion render <entry> [options]    Render MP4s
  fastmotion still <entry> [options]     Save one frame as PNG
  fastmotion beats <audio> [options]     Detect tempo, beats and downbeats → JSON
  fastmotion demo-track <out.m4a>        Write a placeholder beat (--bpm 120, --bars 16)

Render options:
  -f, --format <name>    Format to render (repeatable). Default: all
  -o, --out <dir>        Output directory. Default: ./out
      --draft            Half resolution, fast encode (for review)
  -w, --workers <n>      Parallel browser pages
      --frames <a-b>     Render only frames a..b-1
      --crf <n>          x264 quality (default 16)
      --no-audio         Skip music and sound effects

Beats options:
  -o, --out <file>       Output JSON (default: <audio>.beats.json)
      --check            Also write <audio>.beats-check.wav: the track with a click on every
                         beat (accented on downbeats), to verify the grid by ear

Still options:
      --frame <n>        Frame number (default 0)
  -f, --format <name>    Format (default: first)
  -o, --out <file>       Output PNG path

<entry> is a .tsx file that default-exports defineComposition({...}).
`;

function fail(msg: string): never {
  console.error(`fastmotion: ${msg}`);
  process.exit(1);
}

function bar(done: number, total: number, width = 24) {
  const n = Math.round((done / total) * width);
  return "█".repeat(n) + "░".repeat(width - n);
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (!command || command === "help" || command === "--help" || command === "-h") {
    console.log(HELP);
    return;
  }

  const { values, positionals } = parseArgs({
    args: rest,
    allowPositionals: true,
    options: {
      format: { type: "string", short: "f", multiple: true },
      out: { type: "string", short: "o" },
      draft: { type: "boolean" },
      workers: { type: "string", short: "w" },
      frames: { type: "string" },
      frame: { type: "string" },
      crf: { type: "string" },
      port: { type: "string" },
      "no-audio": { type: "boolean" },
      check: { type: "boolean" },
      bpm: { type: "string" },
      bars: { type: "string" },
    },
  });
  const entry = positionals[0];
  if (!entry) fail(`missing ${command === "beats" ? "<audio>" : command === "demo-track" ? "<out file>" : "<entry>"}. Run "fastmotion help".`);

  switch (command) {
    case "dev": {
      const s = await startServer(entry, { port: values.port ? Number(values.port) : 3210 });
      console.log(`fastmotion studio → ${s.url}`);
      console.log(`  Space play · ←/→ frame · Shift+←/→ second · L loop · 1/2/3 speed`);
      return; // keep the server running
    }

    case "render": {
      let frameRange: [number, number] | undefined;
      if (values.frames) {
        const m = /^(\d+)-(\d+)$/.exec(values.frames);
        if (!m) fail(`--frames must look like 0-90`);
        frameRange = [Number(m[1]), Number(m[2])];
      }
      let last = "";
      const results = await render({
        entry,
        formats: values.format?.length ? values.format : "all",
        outDir: values.out,
        draft: values.draft,
        workers: values.workers ? Number(values.workers) : undefined,
        crf: values.crf ? Number(values.crf) : undefined,
        audio: !values["no-audio"],
        frameRange,
        onProgress: ({ format, done, total }) => {
          const line = `  ${format.padEnd(10)} ${bar(done, total)} ${done}/${total}`;
          if (line !== last && process.stdout.isTTY) process.stdout.write(`\r${line}`);
          last = line;
        },
      });
      if (process.stdout.isTTY) process.stdout.write("\n");
      for (const r of results) {
        const fps = (r.frames / r.seconds).toFixed(1);
        console.log(`✓ ${path.relative(process.cwd(), r.file)}  (${r.meta.width}×${r.meta.height}, ${r.seconds.toFixed(1)}s, ${fps} frames/s)`);
        if (r.audio) console.log(`  audio: ${r.audio.music ? "music + " : ""}${r.audio.cues} sound cues`);
        if (r.audio?.missing.length) console.warn(`  ⚠ no sound for cue(s): ${r.audio.missing.join(", ")}. Add them to audio.sfx.sounds.`);
      }
      return;
    }

    case "still": {
      const r = await Renderer.start(entry);
      try {
        const frame = Number(values.frame ?? 0);
        const { png, meta } = await r.still(frame, values.format?.[0]);
        const out = path.resolve(values.out ?? `out/${meta.id}-${meta.format}-f${frame}.png`);
        await mkdir(path.dirname(out), { recursive: true });
        await writeFile(out, png);
        console.log(`✓ ${path.relative(process.cwd(), out)}`);
      } finally {
        await r.close();
      }
      return;
    }

    case "beats": {
      const res = await detectBeats(entry);
      const out = path.resolve(values.out ?? entry.replace(/\.[^.]+$/, "") + ".beats.json");
      await writeFile(out, JSON.stringify(res, null, 2) + "\n");
      const bars = res.downbeats.length;
      console.log(`✓ ${path.relative(process.cwd(), out)}  ${res.bpm} BPM · ${res.beats.length} beats · ${bars} bars · first beat ${res.beats[0]?.toFixed(3)}s`);
      if (values.check) {
        const fps = 1000; // millisecond resolution for cue placement
        const cues = res.beats.map((b) => ({ name: res.downbeats.includes(b) ? "tick" : "click", frame: Math.round(b * fps), volume: 1, rate: 1 }));
        const music = await decode(entry);
        const { pcm } = mix({ duration: music.data.length / 2 / music.sampleRate, fps, music, musicVolume: 0.7, fadeOut: 0, cues, sfxVolume: 1, duck: 0 });
        const check = entry.replace(/\.[^.]+$/, "") + ".beats-check.wav";
        await writeWav(check, pcm);
        console.log(`✓ ${path.relative(process.cwd(), check)}  (listen: clicks should sit on the beat; high ticks on bar starts)`);
      }
      return;
    }

    case "demo-track": {
      const bpm = Number(values.bpm ?? 120);
      const bars = Number(values.bars ?? 16);
      const out = path.resolve(entry);
      await runEncode(encodeWav(demoTrack({ bpm, bars })), out);
      console.log(`✓ ${path.relative(process.cwd(), out)}  ${bpm} BPM · ${bars} bars (synthesized placeholder: use a real track for real videos)`);
      return;
    }

    default:
      fail(`unknown command "${command}". Run "fastmotion help".`);
  }
}

main().catch((e: Error) => fail(e.message));
