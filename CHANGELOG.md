# Changelog

## [0.7.0](https://github.com/tahavsn/fastmotion/compare/v0.6.0...v0.7.0) (2026-12-15)


### Features

* add shared element transitions, curved camera moves, kinetic type and framing checks ([6cf0526](https://github.com/tahavsn/fastmotion/commit/6cf052683f28e75911a149aed1656037ea4445c4))

## [0.6.0](https://github.com/tahavsn/fastmotion/compare/v0.5.0...v0.6.0) (2026-12-07)


### Features

* openly licensed music and sounds from Openverse, sound effects from earshot, credits ([d809aec](https://github.com/tahavsn/fastmotion/commit/d809aeca4be890130947fc9d3c965d284238452a))

## [0.5.0](https://github.com/tahavsn/fastmotion/compare/v0.4.0...v0.5.0) (2026-12-06)


### Features

* thumbnails and covers ([3e0512a](https://github.com/tahavsn/fastmotion/commit/3e0512ac5caa5f48a45ebff5727e55a646af3dfc))
* thumbnails and covers ([5a8a68e](https://github.com/tahavsn/fastmotion/commit/5a8a68e0d20678ef58aa227a95324181c84a3705))

## [0.4.0](https://github.com/tahavsn/fastmotion/compare/v0.3.1...v0.4.0) (2026-12-05)


### Features

* editorial and crafted style: gathering words, logo build, stickers, flash cuts, grain ([dd808bc](https://github.com/tahavsn/fastmotion/commit/dd808bcd97565a573101aa67c2bfdd4cc4d2153d))

## [0.3.1](https://github.com/tahavsn/fastmotion/compare/v0.3.0...v0.3.1) (2026-12-04)


### Documentation

* speed-trails README banner ([1d8b3e2](https://github.com/tahavsn/fastmotion/commit/1d8b3e2a70254cfc79dd5d4e970f1c9d15767d70))

## [0.3.0](https://github.com/tahavsn/fastmotion/compare/v0.2.1...v0.3.0) (2026-12-04)

### Features

* **Guided setup:** `npx fastmotion` in a terminal asks for the folder, your product's repo, the kind of video, the style (four directions, a reference video, or "let the agent pick"), the formats and your coding agent. It creates and installs the project, writes your answers into `brief.md`, and starts Claude Code, Codex, Gemini CLI or the Cursor CLI with a starter prompt (editor agents get the prompt to paste; "No agent" gets the by-hand steps). Agents and scripts keep the flag-based CLI.
* **Start from your product's repo:** `init --from <repo>` scans the codebase (name, description, URLs, colors incl. CSS variables and HSL triples, fonts, logos, icons, screenshots, screens, copy files) and pre-fills `source.md`, a draft `brief.md`, `theme.ts` and `assets/brand/`. `--assets <dir>` adds brand folders outside the repo. `scan` prints the report on its own.
* **Keep videos in step with the product:** `link` connects a project to a repo; `sync` reports changed colors, fonts, logos, screens, commits and UI files since the video was made; `sync --accept` records the new baseline.
* **Style in the brief:** the skill asks for a style direction or a reference video (measured with `fastmotion analyze`) and turns it into pace, look and sound. The README explains how you direct a video.
* **Sound library:** 320 CC0 sound effects (SFX Kit by Wyzowl) in the new `@fastmotion/sfx` package. Cues mark the moment a sound meets, and each sound starts early by its sync point, so a riser cued on the reveal builds into it. Short names (`click`, `pop`, `whoosh`, `riser`, `boom`, `shimmer`, `sting`, …), and every id type-checked.
* **Voice:** `audio.voice` puts spoken lines on their own bus; the music dips about 12 dB while someone speaks. `fastmotion envelope` turns a clip into per-frame levels to animate an orb or waveform with the real voice.
* **Agents:** projects also get `GEMINI.md`; `--help` is grouped by task.

### Bug Fixes

* **beatGrid:** fractional beats (`beat(1.5)`) interpolate instead of returning NaN.
* **beatGrid:** a beat within half a frame before the audio offset counts as beat 0, so a rounded offset no longer skips it.
* **scan:** fastmotion projects inside the product's repo are skipped.

## [0.2.1](https://github.com/tahavsn/fastmotion/compare/v0.2.0...v0.2.1) (2026-12-03)

Not published to npm; included in 0.3.0.

### Bug Fixes

* **beatGrid:** fractional beats (`beat(1.5)`) interpolate instead of returning NaN.

## [0.2.0](https://github.com/tahavsn/fastmotion/compare/v0.1.0...v0.2.0) (2026-12-03)

Not published to npm; included in 0.3.0.

### Features

* **4K by default:** renders are 4K masters (2× pixel density from the 1080p layout) with graphics-tuned encoding; `--density 1` for 1080p.
* **Mastered sound:** the soundtrack is normalized to −14 LUFS with a true-peak-safe limiter.
* **WordBuild:** `\n` forces a line break and a non-breaking space keeps words together, so 9:16 headlines wrap where you want.
* `pnpm bump <version>` sets every package's version.

### Bug Fixes

* **lint:** held time ignores the end card's allowed rest.

## [0.1.0](https://github.com/tahavsn/fastmotion/releases/tag/v0.1.0) (2026-12-03)

First release.

* Deterministic engine: React compositions rendered frame by frame through headless Chromium to MP4, landscape and vertical from one source.
* Motion kit, bundled OFL fonts, custom components and a preview studio.
* Beat detection and a beat-synced timeline, sound effects and an audio mix.
* Quality loop: `analyze`, `lint` and `review`, calibrated against reference films.
* Agent skill (`SKILL.md`, `AGENTS.md`), project templates and `doctor`.
