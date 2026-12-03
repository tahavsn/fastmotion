import path from "node:path";
import { writeFile, mkdir } from "node:fs/promises";
import { parseArgs } from "node:util";
import { render, Renderer, startServer } from "@fastmotion/renderer";

const HELP = `fastmotion — fast, smooth product motion videos

Usage:
  fastmotion dev <entry>                 Preview a composition in the browser
  fastmotion render <entry> [options]    Render MP4s
  fastmotion still <entry> [options]     Save one frame as PNG

Render options:
  -f, --format <name>    Format to render (repeatable). Default: all
  -o, --out <dir>        Output directory. Default: ./out
      --draft            Half resolution, fast encode (for review)
  -w, --workers <n>      Parallel browser pages
      --frames <a-b>     Render only frames a..b-1
      --crf <n>          x264 quality (default 16)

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
    },
  });
  const entry = positionals[0];
  if (!entry) fail(`missing <entry>. Run "fastmotion help".`);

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
        frameRange,
        onProgress: ({ format, done, total }) => {
          const line = `  ${format.padEnd(10)} ${bar(done, total)} ${done}/${total}`;
          if (line !== last && process.stdout.isTTY) process.stdout.write(`\r${line}`);
          last = line;
        },
      });
      if (process.stdout.isTTY) process.stdout.write("\n");
      for (const r of results) {
        const fps = (r.meta.durationInFrames / r.seconds).toFixed(1);
        console.log(`✓ ${path.relative(process.cwd(), r.file)}  (${r.meta.width}×${r.meta.height}, ${r.seconds.toFixed(1)}s, ${fps} frames/s)`);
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

    default:
      fail(`unknown command "${command}". Run "fastmotion help".`);
  }
}

main().catch((e: Error) => fail(e.message));
