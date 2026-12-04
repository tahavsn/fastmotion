# Working on fastmotion (contributors)

This repo is the fastmotion toolkit itself. To *make a video*, scaffold a project (`node packages/cli/bin/fastmotion.js init <dir> --local .`) and follow the skill in `packages/cli/skill/`.

## Layout

- `packages/core`: timeline, springs, formats, audio grid and cues, runtime + studio (browser)
- `packages/kit`: motion primitives (React)
- `packages/fonts`: bundled OFL fonts + `loadFont`
- `packages/renderer`: Vite + Playwright (CDP) capture → ffmpeg
- `packages/audio`: beat tracking, synthesized SFX, mixer (Node)
- `packages/quality`: analyze, lint, review
- `packages/cli`: the `fastmotion` package: CLI, umbrella exports, **agent skill** (`skill/`), **templates** (`templates/`)
- `examples/`: hello, gallery (every primitive), beat-sync
- `references/`: third-party inspiration videos. Gitignored; never commit or distribute them.

## Commands

```bash
pnpm install
pnpm -r typecheck
pnpm test                # unit + render + lint tests (needs ffmpeg + Playwright chromium)
pnpm gen:api             # regenerate packages/cli/skill/references/api.md after changing exports or doc comments
```

## Rules

- Commits use Conventional Commits: `feat: …`, `fix: …`, `docs: …`, `chore: …` (`feat!:` for breaking changes). Release Please builds the version bump, CHANGELOG.md and the GitHub release from them, and publishes to npm (trusted publishing) when its release PR is merged. Don't bump versions or edit CHANGELOG.md by hand.
- Determinism first: every visual value comes from the frame. No CSS animation, timers or `Math.random` in runtime or kit code.
- Doc comments on exports are user documentation: they feed the generated API reference agents read. Write them for the reader, then run `pnpm gen:api` (a test fails if it's stale).
- Recipes in `skill/references/patterns.md` are extracted and linted by `packages/cli/test/recipes.test.ts`. Keep each one self-contained, with a `// Scene length:` line.
- Templates must type-check and lint with 0 errors in both formats after `init`.
- Lint thresholds live in `packages/quality/src/targets.ts`. They're calibrated against `packages/quality/profiles/references.json`, so change them only with new measurements.
