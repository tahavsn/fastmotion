import path from "node:path";
import { writeFile, mkdir } from "node:fs/promises";
import { parseArgs } from "node:util";
import { scanRepo, scanToMarkdown } from "./scan.js";
import { runCreate } from "./create.js";
import { applySource, linkSource, syncSource, SOURCE_FILE } from "./source.js";
import { render, Renderer, startServer, runChecks, installChromium } from "@fastmotion/renderer";
import { detectBeats, decode, mix, writeWav, demoTrack, encodeWav, metronome, envelope } from "@fastmotion/audio";
import { analyzeVideo, lintComposition, reviewComposition, exportThumbnails, targets, type Issue } from "@fastmotion/quality";
import { runEncode } from "./encode.js";
import { init, installSkill, listTemplates } from "./init.js";
import { searchAudio, audioById, downloadAudio, addCredits, openverseCredit, makeSound, slug, EARSHOT_CREDIT } from "./sounds.js";

const HELP = `fastmotion — fast, smooth product motion videos

Start
  fastmotion                             Guided setup (in a terminal): asks a few questions, creates the
                                         project, installs it and starts your coding agent
  fastmotion init <dir> [--template launch] Create a video project (template, music, agent skill)
  fastmotion init <dir> --from <repo>    …pre-filled from a product's repo: brief, theme, logo, source.md
  fastmotion skill [dir]                 Install or refresh the agent skill in a project
  fastmotion doctor [--fix]              Check Node, ffmpeg and Chromium (--fix installs Chromium)

Your product
  fastmotion scan <repo>                 List a repo's identity, colors, fonts, logos, screens → Markdown
  fastmotion link <repo>                 Link this video project to a product repo (for sync)
  fastmotion sync [--accept]             What changed in the linked product since the video → source-changes.md

Preview and check
  fastmotion dev <entry>                 Preview a composition in the browser
  fastmotion scenes <entry>              List scenes with their frame ranges
  fastmotion strip <entry> --scene <n>   Contact sheet of one scene, in seconds (no video render)
  fastmotion still <entry> [options]     Save one frame as PNG
  fastmotion thumbnail <entry> [options] Thumbnails (16:9) and covers (9:16) as JPEG ≤ 2 MB, lint, feed preview
  fastmotion lint <entry>                Check pacing, text size, safe area, CSS animation, beat sync
  fastmotion review <entry>              Draft render + analysis + contact sheets + lint → report.md
  fastmotion analyze <video.mp4>         Measure pacing of any video (holds, cuts) + contact sheets

Render
  fastmotion render <entry> [options]    Render MP4s (4K masters, every format, music + sound) and thumbnails

Audio
  fastmotion beats <audio> [options]     Detect tempo, beats and downbeats → JSON
  fastmotion envelope <audio> [--fps 30] Per-frame loudness of a clip → JSON (drive an orb or waveform from a voice)
  fastmotion demo-track <out.m4a>        Write a placeholder beat (--bpm 120, --bars 16)
  fastmotion find-audio <query> [--sfx]  Search Openverse for openly licensed music (or --sfx sound effects)
  fastmotion get-audio <id>              Download an Openverse work → assets/, credit it in CREDITS.md
                                         (music: also detects its beats)
  fastmotion make-sound "<description>"  Render a sound effect with earshot → assets/sfx/, prints the cue setup

Render options:
  -f, --format <name>    Format to render (repeatable). Default: all
  -o, --out <dir>        Output directory. Default: ./out
      --draft            Half resolution, fast encode (for review)
  -w, --workers <n>      Parallel browser pages
      --frames <a-b>     Render only frames a..b-1
      --crf <n>          x264 quality (default 14)
      --density <n>      Pixel density: 2 = 4K masters from the 1080p layout (default), 1 = 1080p
      --no-audio         Skip music and sound effects
      --no-thumbnails    Skip the thumbnails (written to <out>/thumbnails when the composition has them)

Lint / review / analyze options:
  -f, --format <name>    Only these formats (repeatable)
      --json             Machine-readable output (for agents)
      --sheets <dir>     analyze: write contact sheets here
  -o, --out <dir>        review: output folder (default: out/review next to the entry)

Strip options:
  -s, --scene <name>     Scene name (from \`fastmotion scenes\`), or use --frames a-b
      --every <sec>      Seconds between tiles (default 0.25)
  -f, --format <name>    Format (default: first)
  -o, --out <file>       Output PNG (default out/strip-<scene>-<format>.png)

Product options (init --from, scan, link):
      --from <repo>      The product's repo (init)
      --assets <dir>     A brand folder outside the repo (logos, store screenshots); repeatable
      --json             scan: print JSON instead of Markdown
  -o, --out <file>       scan: write to a file

Sync options:
      --accept           Record the product's current state as the new baseline (after updating the video)

Beats options:
  -o, --out <file>       Output JSON (default: <audio>.beats.json)
      --check            Also write <audio>.beats-check.wav: the track with a click on every
                         beat (accented on downbeats), to verify the grid by ear

Thumbnail options:
  -n, --name <variant>   Only this variant (repeatable). Default: every variant in defineComposition({ thumbnails })
  -f, --format <name>    Only these formats (repeatable). Default: all
  -o, --out <dir>        Output folder (default out/thumbnails)
      --frame <n>        No thumbnails defined: use this video frame (default: the last, the end card)
      --json             Machine-readable output

Find / get / make audio options:
      --sfx              find-audio: sound effects instead of music
      --license <list>   find-audio: Openverse licences (default cc0,pdm,by: no NC, ND or SA)
      --count <n>        find-audio: results (default 10)
      --json             find-audio: machine-readable output
  -o, --out <path>       get-audio: folder (default assets/music or assets/sfx); make-sound: file
                         (default assets/sfx/<name>.wav)
  -n, --name <name>      get-audio / make-sound: file name, and make-sound's cue name
      --dur <sec>        make-sound: length (beds, risers); other earshot options after --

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
  const argv = process.argv.slice(2);
  const [command, ...rest] = argv;
  // A person in a terminal with no command gets the guided setup; agents and scripts get help.
  const interactive = process.stdin.isTTY && process.stdout.isTTY;
  if ((!command || command.startsWith("--")) && interactive && !argv.includes("--help") && !argv.includes("-h")) {
    const { values } = parseArgs({ args: argv, options: { local: { type: "string" } }, allowPositionals: false });
    await runCreate({ local: values.local });
    return;
  }
  if (!command || command === "help" || command === "--help" || command === "-h") {
    console.log(HELP);
    return;
  }
  if (command === "create") {
    if (!interactive) fail('create asks questions, so it needs a terminal. Agents and scripts: use "fastmotion init <dir> [--from <repo>]".');
    const { values, positionals } = parseArgs({ args: rest, options: { local: { type: "string" } }, allowPositionals: true });
    await runCreate({ dir: positionals[0], local: values.local });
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
      "no-thumbnails": { type: "boolean" },
      name: { type: "string", short: "n", multiple: true },
      check: { type: "boolean" },
      bpm: { type: "string" },
      bars: { type: "string" },
      json: { type: "boolean" },
      template: { type: "string", short: "t" },
      scene: { type: "string", short: "s" },
      every: { type: "string" },
      local: { type: "string" },
      fix: { type: "boolean" },
      density: { type: "string" },
      sheets: { type: "string" },
      fps: { type: "string" },
      from: { type: "string" },
      assets: { type: "string", multiple: true },
      accept: { type: "boolean" },
      sfx: { type: "boolean" },
      license: { type: "string" },
      count: { type: "string" },
      dur: { type: "string" },
    },
  });
  if (command === "skill") {
    const dir = path.resolve(positionals[0] ?? ".");
    await installSkill(dir);
    console.log(`✓ skill installed in ${path.relative(process.cwd(), dir) || "."}/.claude/skills/fastmotion (+ AGENTS.md)`);
    return;
  }
  if (command === "doctor") {
    if (values.fix) {
      const before = await runChecks();
      if (!before.find((c) => c.name.startsWith("Chromium"))!.ok && !installChromium()) fail("Chromium install failed");
    }
    const checks = await runChecks();
    for (const c of checks) console.log(`${c.ok ? "✓" : "✗"} ${c.name.padEnd(22)} ${c.detail}${c.ok || !c.fix ? "" : `\n  → ${c.fix}`}`);
    process.exitCode = checks.every((c) => c.ok) ? 0 : 1;
    return;
  }
  if (command === "sync") {
    const dir = path.resolve(positionals[0] ?? ".");
    const c = await syncSource(dir, { accept: values.accept });
    const short = (x?: string) => x?.slice(0, 10) ?? "?";
    if (values.accept) {
      console.log(`✓ Baseline updated to ${short(c.to)} (source.md rewritten)`);
    } else if (!c.count) {
      console.log(`✓ No product changes since ${short(c.from)}`);
    } else {
      console.log(`${c.count} change(s) in the product since ${short(c.from)} → ${short(c.to)}:`);
      for (const [label, xs] of [["identity", c.identity], ["colors", c.colors], ["fonts", c.fonts], ["assets", c.assets], ["screens", c.screens], ["commits", c.commits], ["UI files", c.files]] as const)
        if (xs.length) console.log(`  ${label.padEnd(9)} ${xs.length}`);
      console.log(`→ ${path.relative(process.cwd(), path.join(dir, "source-changes.md")) || "source-changes.md"}. Update the video, then: npx fastmotion sync --accept`);
    }
    return;
  }
  if (command === "templates") {
    console.log((await listTemplates()).join("\n"));
    return;
  }

  const entry = positionals[0];
  if (!entry) fail(`missing ${command === "beats" ? "<audio>" : command === "demo-track" ? "<out file>" : command === "analyze" ? "<video>" : command === "scan" || command === "link" ? "<repo>" : command === "find-audio" ? "<query>" : command === "get-audio" ? "<openverse id>" : command === "make-sound" ? '"<description>"' : "<entry>"}. Run "fastmotion help".`);

  switch (command) {
    case "scan": {
      const r = await scanRepo(entry, { assets: values.assets });
      const text = values.json ? JSON.stringify(r, null, 1) + "\n" : scanToMarkdown(r);
      if (values.out) {
        await writeFile(values.out, text);
        console.log(`✓ ${values.out}  ${r.colors.length} colors · ${r.fonts.length} fonts · ${r.assets.length} images · ${r.screens.length} screens`);
      } else process.stdout.write(text);
      return;
    }

    case "link": {
      const r = await linkSource(process.cwd(), entry, values.assets);
      console.log(`✓ Linked to ${r.repo}${r.git ? ` @ ${r.git.commit.slice(0, 10)}` : ""}. Wrote source.md and ${SOURCE_FILE}. Later: npx fastmotion sync`);
      return;
    }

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
        density: values.density ? Number(values.density) : undefined,
        audio: !values["no-audio"],
        frameRange,
        onProgress: ({ format, done, total }) => {
          const line = `  ${format.padEnd(10)} ${bar(done, total)} ${done}/${total}`;
          if (line !== last && process.stdout.isTTY) process.stdout.write(`\r${line}`);
          last = line;
        },
      });
      if (process.stdout.isTTY) process.stdout.write("\n");
      // Thumbnails come with a full render (not drafts or partial renders), when there are any.
      let thumbs: Awaited<ReturnType<typeof exportThumbnails>> | undefined;
      if (!values["no-thumbnails"] && !values.draft && !frameRange && results[0]?.meta.thumbnails.length) {
        thumbs = await exportThumbnails({ entry, outDir: path.join(path.resolve(values.out ?? "out"), "thumbnails"), formats: values.format, lint: false });
      }
      for (const r of results) {
        const fps = (r.frames / r.seconds).toFixed(1);
        console.log(`✓ ${path.relative(process.cwd(), r.file)}  (${r.width}×${r.height}, ${r.seconds.toFixed(1)}s, ${fps} frames/s)`);
        if (r.audio) console.log(`  audio: ${r.audio.music ? "music + " : ""}${r.audio.cues} sound cues`);
        if (r.audio?.missing.length) console.warn(`  ⚠ no sound for cue(s): ${r.audio.missing.join(", ")}. Add them to audio.sfx.sounds.`);
      }
      for (const t of thumbs?.files ?? []) console.log(`✓ ${path.relative(process.cwd(), t.file)}  (${t.width}×${t.height}, ${(t.bytes / 1024).toFixed(0)} KB)`);
      return;
    }

    case "thumbnail": {
      const res = await exportThumbnails({ entry, outDir: values.out, formats: values.format, names: values.name, frame: values.frame !== undefined ? Number(values.frame) : undefined });
      if (values.json) {
        console.log(JSON.stringify({ fallback: res.fallback, files: res.files, preview: res.preview, errors: res.errors, warnings: res.warnings, issues: res.issues }, null, 2));
      } else {
        if (res.fallback) console.warn("! No thumbnails in defineComposition, so this is a video frame. Video frames rarely make good thumbnails: add thumbnails: { … } (see the skill's thumbnail reference).");
        for (const t of res.files) console.log(`✓ ${path.relative(process.cwd(), t.file)}  (${t.width}×${t.height}, ${(t.bytes / 1024).toFixed(0)} KB)`);
        if (res.preview) console.log(`  feed preview: ${path.relative(process.cwd(), res.preview)}  (look at this one: it's how people see them)`);
        if (!res.fallback) printIssues(res.issues, res.errors, res.warnings);
      }
      process.exitCode = res.errors > 0 ? 1 : 0;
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
        const { pcm } = mix({ duration: music.data.length / 2 / music.sampleRate, fps, music, musicVolume: 0.7, fadeOut: 0, cues, sfxVolume: 1, sounds: metronome(), duck: 0 });
        const check = entry.replace(/\.[^.]+$/, "") + ".beats-check.wav";
        await writeWav(check, pcm);
        console.log(`✓ ${path.relative(process.cwd(), check)}  (listen: clicks should sit on the beat; high ticks on bar starts)`);
      }
      return;
    }

    case "envelope": {
      const fps = Number(values.fps ?? 30);
      const env = envelope(await decode(entry), fps);
      const out = path.resolve(values.out ?? entry.replace(/\.[^.]+$/, "") + ".envelope.json");
      await writeFile(out, JSON.stringify(env) + "\n");
      console.log(`✓ ${path.relative(process.cwd(), out)}  ${env.levels.length} frames at ${fps} fps (${env.duration.toFixed(2)}s)`);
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

    case "find-audio": {
      const hits = await searchAudio(positionals.join(" "), { kind: values.sfx ? "sfx" : "music", license: values.license, count: Number(values.count ?? 10) });
      if (values.json) {
        console.log(JSON.stringify(hits, null, 2));
        return;
      }
      if (!hits.length) console.log("No results. Try broader words, or --license cc0,pdm,by,by-sa.");
      for (const h of hits) {
        const len = h.duration === null ? "?" : h.duration < 60 ? `${h.duration.toFixed(1)}s` : `${Math.floor(h.duration / 60)}:${String(Math.round(h.duration % 60)).padStart(2, "0")}`;
        console.log(`${h.id}  ${len.padStart(5)}  ${(h.license.toUpperCase() + " " + h.licenseVersion).padEnd(10)} "${h.title}" by ${h.creator} (${h.source})`);
        if (h.tags.length) console.log(`${" ".repeat(38)}${h.tags.slice(0, 8).join(", ")}`);
      }
      if (hits.length) console.log(`\nListen on the source page (${hits[0]!.landingUrl}), then: fastmotion get-audio <id>`);
      return;
    }

    case "get-audio": {
      const hit = await audioById(entry);
      // Openverse's category when the provider gives one; else anything under 30 s is an effect.
      const music = !values.sfx && (hit.category ? hit.category === "music" : !(hit.duration !== null && hit.duration < 30));
      const dir = path.resolve(values.out ?? (music ? "assets/music" : "assets/sfx"));
      const file = await downloadAudio(hit, dir, values.name?.[0]);
      const rel = path.relative(process.cwd(), file);
      await addCredits(process.cwd(), [openverseCredit(hit, rel)]);
      console.log(`✓ ${rel}  "${hit.title}" by ${hit.creator} · ${hit.license.toUpperCase()} ${hit.licenseVersion}`);
      console.log(`✓ CREDITS.md  credit: ${hit.attribution}`);
      if (music) {
        const res = await detectBeats(file);
        const out = file.replace(/\.[^.]+$/, "") + ".beats.json";
        await writeFile(out, JSON.stringify(res, null, 2) + "\n");
        console.log(`✓ ${path.relative(process.cwd(), out)}  ${res.bpm} BPM · ${res.beats.length} beats · ${res.downbeats.length} bars`);
      }
      return;
    }

    case "make-sound": {
      // Arguments after "--" go to earshot as they are.
      const passthrough = rest.includes("--") ? rest.slice(rest.indexOf("--") + 1) : [];
      const description = positionals.slice(0, positionals.length - passthrough.length).join(" ");
      const name = values.name?.[0] ?? slug(description, 24);
      const file = path.resolve(values.out ?? path.join("assets/sfx", `${name}.wav`));
      await mkdir(path.dirname(file), { recursive: true });
      const made = makeSound(description, file, [...(values.dur ? ["--dur", values.dur] : []), ...passthrough]);
      await addCredits(process.cwd(), [EARSHOT_CREDIT]);
      const rel = path.relative(process.cwd(), file);
      console.log(made.report);
      console.log(`\n✓ ${rel}  ${made.design} · ${made.duration.toFixed(2)}s · peak at ${made.peak.toFixed(2)}s`);
      console.log(`Add it to the composition, then cue("${name}", frame) lands its peak on that frame:`);
      console.log(`  audio: { sfx: { sounds: { "${name}": { src: new URL("./${rel.split(path.sep).join("/")}", import.meta.url).href, sync: ${made.peak.toFixed(2)} } } } }`);
      return;
    }

    case "init": {
      if (values.assets && !values.from) fail("--assets needs --from <repo>");
      const res = await init({ dir: entry, template: values.template, local: values.local, bpm: values.bpm ? Number(values.bpm) : undefined });
      const rel = path.relative(process.cwd(), res.dir) || ".";
      console.log(`✓ Created ${rel} from the "${res.template}" template`);
      if (values.from) {
        const scan = await applySource(res.dir, values.from, values.assets);
        const name = scan.identity.displayName ?? scan.identity.name ?? "?";
        console.log(`✓ Scanned ${name}: ${scan.colors.length} colors · ${scan.fonts.length} fonts · ${scan.assets.filter((a) => a.kind === "logo").length} logos · ${scan.screens.length} screens`);
        console.log(`  Wrote brief.md (draft), theme.ts (brand), source.md, assets/brand/. Later: npx fastmotion sync`);
      }
      console.log("");
      console.log(`Next:`);
      console.log(`  cd ${rel}`);
      console.log(`  npm install            # or pnpm install / bun install`);
      console.log(`  npx fastmotion dev composition.tsx   # preview the template\n`);
      console.log(`Then open the folder in Claude Code or Codex and describe your video, e.g.:`);
      console.log(values.from ? `  "Make a 30-second launch video for this product. The brief draft and source.md are from its repo."` : `  "Make a 30-second launch video for <product>. Here's the site/repo/screenshots: …"`);
      return;
    }

    case "scenes": {
      const r = await Renderer.start(entry);
      try {
        const { meta } = await r.formats();
        const seqs = (await r.sequences()).filter((s) => s.kind === "scene" || s.name);
        if (values.json) console.log(JSON.stringify(seqs, null, 2));
        else for (const s of seqs) console.log(`${s.kind === "scene" ? "scene" : "  seq"}  ${s.name.padEnd(18)} frames ${String(s.start).padStart(5)}–${String(s.start + s.duration).padEnd(5)} ${(s.start / meta.fps).toFixed(2)}s–${((s.start + s.duration) / meta.fps).toFixed(2)}s`);
      } finally {
        await r.close();
      }
      return;
    }

    case "strip": {
      const r = await Renderer.start(entry);
      try {
        const { meta, formats } = await r.formats();
        const format = values.format?.[0] ?? Object.keys(formats)[0]!;
        let range: [number, number];
        let label: string;
        if (values.scene) {
          const s = (await r.sequences(format)).find((x) => x.name === values.scene);
          if (!s) fail(`no scene named "${values.scene}". Run "fastmotion scenes ${entry}".`);
          range = [s.start, s.start + s.duration];
          label = values.scene;
        } else if (values.frames) {
          const m = /^(\d+)-(\d+)$/.exec(values.frames);
          if (!m) fail("--frames must look like 0-90");
          range = [Number(m[1]), Number(m[2])];
          label = `f${m[1]}-${m[2]}`;
        } else {
          range = [0, meta.durationInFrames];
          label = "all";
        }
        const step = Math.max(1, Math.round(Number(values.every ?? 0.25) * meta.fps));
        const frames: number[] = [];
        for (let f = range[0]; f < range[1]; f += step) frames.push(f);
        const vertical = formats[format]!.height > formats[format]!.width;
        const tileW = vertical ? 270 : 480;
        const { pngs } = await r.stills(format, frames, tileW / formats[format]!.width);
        const out = path.resolve(values.out ?? `out/strip-${label}-${format}.png`);
        await mkdir(path.dirname(out), { recursive: true });
        await writeStrip(pngs, frames, meta.fps, vertical ? 8 : 5, out);
        console.log(`✓ ${path.relative(process.cwd(), out)}  (${frames.length} frames, every ${(step / meta.fps).toFixed(2)}s, ${format})`);
      } finally {
        await r.close();
      }
      return;
    }

    case "lint": {
      const res = await lintComposition({ entry, formats: values.format });
      if (values.json) console.log(JSON.stringify({ errors: res.errors, warnings: res.warnings, issues: res.issues }, null, 2));
      else printIssues(res.issues, res.errors, res.warnings);
      process.exitCode = res.errors > 0 ? 1 : 0;
      return;
    }

    case "review": {
      const res = await reviewComposition({ entry, formats: values.format, outDir: values.out, onProgress: (m) => !values.json && console.log(`  ${m}…`) });
      if (values.json) {
        console.log(JSON.stringify({ pass: res.pass, report: res.report, videos: res.videos, sheets: Object.fromEntries(Object.entries(res.analyses).map(([f, a]) => [f, a.sheets])), issues: res.lint.issues }, null, 2));
      } else {
        printIssues(res.lint.issues, res.lint.errors, res.lint.warnings);
        console.log(`\nReport: ${path.relative(process.cwd(), res.report)}`);
        for (const [f, a] of Object.entries(res.analyses)) console.log(`  ${f}: ${a.sheets.map((s) => path.relative(process.cwd(), s)).join(", ")}`);
      }
      process.exitCode = res.pass ? 0 : 1;
      return;
    }

    case "analyze": {
      const a = await analyzeVideo(entry, { sheetsDir: values.sheets });
      if (values.json) {
        console.log(JSON.stringify(a, null, 2));
        return;
      }
      const mid = a.holds.find((h) => h.end < a.duration - 0.1);
      console.log(`${path.basename(entry)}  ${a.duration}s ${a.width}×${a.height} @ ${a.fps}fps`);
      console.log(`  longest hold mid-video  ${mid ? `${mid.duration}s (${mid.start}–${mid.end}s)` : "none"}   target ≤ ${targets.holdWarn}s`);
      console.log(`  time in holds > 1s      ${a.heldPct}%   target ≤ ${targets.heldPctMax}%`);
      console.log(`  frames with change      ${a.eventPct}%`);
      console.log(`  hard cuts per minute    ${a.cutsPerMinute}`);
      if (a.sheets.length) console.log(`  sheets: ${a.sheets.map((s) => path.relative(process.cwd(), s)).join(", ")}`);
      return;
    }

    default:
      fail(`unknown command "${command}". Run "fastmotion help".`);
  }
}

/** Tile PNG frames into one labeled contact sheet with ffmpeg. */
async function writeStrip(pngs: Buffer[], frames: number[], fps: number, cols: number, out: string) {
  const { mkdtemp, rm } = await import("node:fs/promises");
  const os = await import("node:os");
  const { spawnSync } = await import("node:child_process");
  const tmp = await mkdtemp(path.join(os.tmpdir(), "fm-strip-"));
  try {
    await Promise.all(pngs.map((p, i) => writeFile(path.join(tmp, `${String(i).padStart(4, "0")}.png`), p)));
    const rows = Math.ceil(pngs.length / cols);
    // Label each tile with its time and frame number (drawtext evaluates per input frame n).
    const step = frames.length > 1 ? frames[1]! - frames[0]! : 1;
    const f = `(n*${step}+${frames[0]})`;
    const label = `%{eif\\:floor(${f}/${fps})\\:d}.%{eif\\:mod(floor(${f}*100/${fps})\\,100)\\:d\\:2}s  f%{eif\\:${f}\\:d}`;
    const vf = `drawtext=text='${label}':fontsize=14:fontcolor=yellow:box=1:boxcolor=black@0.7:x=4:y=4,tile=${cols}x${rows}:padding=3:color=0x111111`;
    const res = spawnSync("ffmpeg", ["-y", "-v", "error", "-framerate", "1", "-i", path.join(tmp, "%04d.png"), "-vf", vf, "-frames:v", "1", out]);
    if (res.status !== 0) throw new Error(`ffmpeg: ${res.stderr.toString().trim()}`);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}

function printIssues(issues: Issue[], errors: number, warnings: number) {
  for (const i of issues) {
    console.log(`${i.severity === "error" ? "✗" : "!"} ${i.rule.padEnd(15)} [${i.format}${i.thumbnail ? ` · thumbnail ${i.thumbnail}` : ""}] ${i.message}`);
    console.log(`  ${" ".repeat(15)} ${i.hint}`);
  }
  console.log(issues.length ? `\n${errors} error(s), ${warnings} warning(s)` : "✓ No issues");
}

main().catch((e: Error) => fail(e.message));
