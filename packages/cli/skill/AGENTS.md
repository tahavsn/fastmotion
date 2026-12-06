# AGENTS.md: fastmotion video project

This folder is a **fastmotion** project. A video is a React composition (`composition.tsx`) that renders deterministically to MP4 in 16:9 and 9:16. These instructions apply to any coding agent (Codex, Claude Code, Cursor, Gemini CLI, …).

The full playbook lives in `.claude/skills/fastmotion/`. Read `SKILL.md` there first, then each reference file when you reach its step:

| File | When |
|---|---|
| `.claude/skills/fastmotion/SKILL.md` | Always first: laws, workflow, commands |
| `.claude/skills/fastmotion/references/story.md` | Brief and storyboard |
| `.claude/skills/fastmotion/references/craft.md` | Rhythm, type, camera, transitions, color |
| `.claude/skills/fastmotion/references/patterns.md` | Tested scene recipes to copy |
| `.claude/skills/fastmotion/references/api.md` | Every component and prop. Look things up, don't guess |
| `.claude/skills/fastmotion/references/ui-rebuild.md` | Rebuilding the product's UI |
| `.claude/skills/fastmotion/references/audio.md` | Music, beats, sound effects |
| `.claude/skills/fastmotion/references/sounds.md` | The 320 bundled sounds and their ids |
| `.claude/skills/fastmotion/references/review.md` | Lint rule → fix, visual problem → fix |
| `.claude/skills/fastmotion/references/troubleshooting.md` | Errors |

## The seven laws

1. **Something new every 0.75–1.5s.** A mid-video hold over 1.5s is a bug. Only the end card rests (≤ 5s). Typing, streaming text and cursor moves count as motion; a drifting background doesn't.
2. **Show the product big.** Crop with the camera, push in, or isolate one element. Never a whole screen at thumbnail size. On-screen text ≥ 24px at 1080p.
3. **One idea per scene,** 2–7 words per headline.
4. **Tension → reveal → 2–4 moments (action → visible result) → payoff → end card.** Show the product doing things; don't describe features.
5. **Motion means something:** words on the beat, the cursor causes results, the camera points at what matters.
6. **Design from the product:** its fonts, colors and real copy, one accent per scene. No AI-default look (purple gradients, emoji icons, sparkles, "Revolutionize").
7. **Look at your work.** Run `review`, open every contact-sheet PNG with your image viewing tool, fix, repeat.

## Workflow (each step has a gate)

0. **Setup.** If there's no `composition.tsx`, run `npx fastmotion init <dir>` and install. **Gate:** `npx fastmotion lint composition.tsx` runs.
1. **Brief.** Fill `brief.md` from the product's code, site or screenshots first, then ask the user for the rest in **one** message, with defaults. **Gate:** the user confirms, or told you to proceed (then list your assumptions).
2. **Product material.** Brand tokens and fonts go in `theme.ts`, the rebuilt UI moments in `ui/` (wrap camera or cursor targets in `<Anchor id>`), the logo SVG in `ui/Logo.tsx`. **Gate:** a `strip` shows the UI in the right fonts and colors.
3. **Storyboard.** Write `storyboard.md` (a beat table; format in story.md) and show it to the user. **Gate:** approved, every scene has one idea and a visible action, and the total fits the target length.
4. **Music.** `npx fastmotion beats assets/<track> --check`, then wire the track and beats into `composition.tsx`. **Gate:** scenes are placed with `beats={[a, b]}`.
5. **Build.** One scene per file in `scenes/`, assembled in `composition.tsx` with `<Series>`. After each scene: `npx fastmotion strip composition.tsx --scene <name>` (and `-f vertical`), then look at the PNG. **Gate:** `npx tsc --noEmit` passes and `npx fastmotion lint composition.tsx` has 0 errors.
6. **Review loop.** `npx fastmotion review composition.tsx`. Read `out/review/report.md`, open every sheet in `out/review/sheets/`, fix errors, then warnings, then what you see. Repeat (usually 2–4 rounds). **Gate:** 0 errors, deliberate warnings only, and the final sheets look right in both formats.
7. **Render.** `npx fastmotion render composition.tsx`. Report the files in `out/`, the length, the one-line story, your assumptions and easy next tweaks.

## Hard rules

- **Every visual value is a function of the frame:** `useFrame()`, `interpolate()`, `spring()` or the kit. No CSS transitions or animations, timers, `requestAnimationFrame` or `Date.now()`.
- **No `Math.random()`.** Use `random(seed)`.
- **Async work** goes in `delayRender()`. `loadFont` already does this.
- **Size from the format:** `const { unit, pick, isVertical } = useFormat()`. Restructure 9:16 instead of shrinking it.
- **Imports:** `from "fastmotion"` and `from "fastmotion/fonts"`. Local imports work with or without the `.js` suffix (`./scenes/Hook.js`). Assets: `import url from "./assets/x.png"`.
- **Inside a Series scene,** time with `const beat = useSceneBeats(); beat(2)`.

## Commands

```bash
npx fastmotion dev composition.tsx                     # live studio (for the user)
npx fastmotion scenes composition.tsx                  # scene names + frame ranges
npx fastmotion strip composition.tsx --scene <name> [-f vertical]   # contact sheet of one scene, in seconds
npx fastmotion still composition.tsx --frame <n> [-f vertical]      # one frame
npx fastmotion lint composition.tsx [--json]           # pacing, text size, safe area, CSS animation, beat sync
npx fastmotion review composition.tsx [--json]         # drafts + metrics + sheets + lint → out/review/report.md
npx fastmotion thumbnail composition.tsx               # thumbnails + covers (JPEG ≤ 2 MB) + lint + feed-preview.png
npx fastmotion render composition.tsx                  # final MP4s with music + SFX → out/, thumbnails → out/thumbnails/
npx fastmotion beats <audio> [--check]                 # tempo, beats, downbeats → JSON
npx fastmotion doctor [--fix]                          # check Node, ffmpeg, Chromium (--fix installs Chromium)
```
