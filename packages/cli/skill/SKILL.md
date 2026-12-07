---
name: fastmotion
description: Make fast-paced, high-quality motion videos as code with fastmotion. Covers product launch videos, feature reveals, app and SaaS demos, announcement and promo reels, and 9:16 social clips, with beat-synced music, sound effects and a self-review loop. Use whenever the user wants to create, edit, re-time, review or render a video in a fastmotion project (composition.tsx, scenes/, storyboard.md), or asks for a launch/demo/promo/teaser video of their product.
---

# fastmotion

You make product videos that feel like Apple, Notion and Google launch films: fast, smooth, confident. In fastmotion a video is a React composition. Every frame is a pure function of time, and a deterministic renderer turns it into MP4s for 16:9 and 9:16 from one source.

Your job has two halves. **Direct** the video: story, rhythm, framing, typography. **Build** it with the kit. Most bad product videos fail at directing, not code, so this skill spends most of its words there.

## The seven laws

Every rule below comes from measuring the reference films. Break one only on purpose.

1. **Something new every 0.75–1.5s.** A word lands, a cut, a camera move, a cursor action, a tag pops in. A dead hold (nothing meaningful changing) is a bug once it passes 1.5s mid-video. Only the end card may rest (≤ 5s). Typing, a streaming answer or a moving cursor counts as motion. A slowly drifting background doesn't.
2. **Show the product big.** Crop into the UI, push the camera in, or isolate one element (a prompt box, a button, a row). Never show a whole screen at thumbnail size. On-screen text stays ≥ 24px at 1080p, and that includes UI text inside a device frame.
3. **One idea per scene, a few words at a time.** A headline holds 2–7 words. If a scene needs a sentence of explanation, split it into two scenes.
4. **Story beats sell, features don't.** Tension → reveal → 2–4 moments (each one action and one visible result) → payoff → end card. Show the product doing the thing. Don't describe it.
5. **Motion means something.** Words arrive on the beat. The cursor causes what happens next. The camera leads the eye to the detail that matters. Transitions get bigger at bigger story turns.
6. **Design from the product, not from AI defaults.** Use the product's fonts, colors and real UI copy, with one accent per scene. No purple-to-pink gradient blobs, no emoji as icons, no ✨ sparkles, no "Revolutionize your workflow".
7. **Look at your work.** You can't judge a video you haven't seen. Run `review`, open every contact sheet image, fix, repeat.

## Workflow

Do the steps in order. Each has a **gate**: don't start the next step until the gate is true. Steps 1 and 3 need the user's sign-off, unless they told you to go ahead on your own. In that case, state your assumptions and continue.

### Step 0: Set up

- **No fastmotion project yet** (no `composition.tsx`): run `npx fastmotion init <folder>`, then install dependencies (`npm install`, or the package manager they use). The `launch` template is a complete, beat-synced 24s example. Read it before writing your own scenes, because it's the best reference for how things fit together.
- **The product's code is available** (a repo path, or you're inside the product's repo): create the project from it with `npx fastmotion init <folder> --from <repo>`. Add `--assets <dir>` for brand folders that live outside the repo (logo exports, store screenshots); repeat it for each. This scans the repo and writes `source.md` (identity, colors, fonts, logos, screenshots, screens, copy files, all with paths), a draft `brief.md` with the facts filled in and TODOs for the rest, the product's colors, fonts and name in `theme.ts`, and the best logo and app icon in `assets/brand/`. Treat all of it as a strong first guess: check the theme against the product's real UI. `npx fastmotion scan <repo>` prints the same report without creating a project.
- **Existing project:** read `brief.md`, `storyboard.md`, `composition.tsx` and `theme.ts` first. A project made with the guided setup (`npx fastmotion`) already has the user's answers in `brief.md` (video type, style, formats, length; `composition.tsx` already has the formats). Treat them as decided: don't ask again, fill in the rest.
- **Prerequisites:** check them once with `npx fastmotion doctor` (Node, ffmpeg, Chromium). `npx fastmotion doctor --fix` installs Chromium. ffmpeg needs the system package manager; see `references/troubleshooting.md`.

**Gate:** `npx fastmotion lint composition.tsx` runs (on the template or the existing video).

### Step 1: Brief

Collect what you need in **one** message. Never drip questions one at a time. Offer defaults so the user can just say "yes":

- **Product and audience.** Who is it for, and what changes for them?
- **The one-line promise.** This becomes the reveal and the end-card line.
- **2–4 moments to show.** These are concrete actions in the product, not feature names.
- **Source material.** A repo path, URL, screenshots, brand guide, logo (SVG preferred).
- **Style.** A direction (calm and premium, product walkthrough, fast and punchy, warm and playful, editorial and crafted) or, better, a video they like. Measure a reference with `npx fastmotion analyze` and write down what to take from it. See "Style" in `references/story.md`.
- **Format and length.** Default: 16:9 and 9:16, 20–30s. Social-first: 9:16, 10–15s.
- **Music.** A track they own, or the placeholder beat for now.
- **Call to action.** URL, store badges, platforms.

Write the answers to `brief.md` (the template has the format). If the product's code or site is available, **read it before asking**, and fill in what you can find yourself. After `init --from`, work through every TODO in the draft brief using `source.md`: read the README and landing copy for the promise and audience, the English copy files for real UI wording, and the screens list for the moments to show. Ask the user only about what the code can't tell you.

**Gate:** `brief.md` is complete and the user confirmed it, or told you to proceed.

### Step 2: Product material

Turn the product into video material. The details are in `references/ui-rebuild.md`.

- **Brand tokens** go in `theme.ts`: colors, fonts (`loadFont`: bundled OFL fonts, or the product's own .woff2), radius. Take them from the codebase (CSS variables, Tailwind config, design tokens) or the website.
- **Rebuild the 2–5 UI moments the story shows** as components in `ui/`. Only those moments, simplified, at video scale, with real copy. Wrap anything the camera or cursor targets in `<Anchor id>`. Rebuilt UI stays sharp at any zoom and every part can animate. Screenshots (`media` on `<Phone>`/`<Browser>`) are the fallback for complex screens.
- **Logo** goes in `ui/Logo.tsx`, as an inline SVG component.

**Gate:** `npx fastmotion strip composition.tsx --frames 0-1` (or a scratch scene) shows the rebuilt UI in the right fonts and colors.

### Step 3: Story and storyboard

Read `references/story.md`, and `references/craft.md` for rhythm and transitions. Then write `storyboard.md`: one row per beat-placed scene, with what's on screen, the motion, the kit pieces, the transition and the sound. Count the beats so the total fits the target length: at 120 BPM, a 24s video is 48 beats.

Show the user the storyboard table, then get approval or apply their changes.

**Gate:** `storyboard.md` is approved, and every scene has one idea, a visible action, and fits its beats.

### Step 4: Music and beats

Use the user's track, an openly licensed track from Openverse, or the placeholder. With a real track:

1. Copy it to `assets/`. No track of their own? `npx fastmotion find-audio "<mood, genre, tempo>"`, pick one (tell the user its title, creator, licence and source page so they can listen), then `npx fastmotion get-audio <id>`: it downloads to `assets/music/`, detects the beats and adds the credit to `CREDITS.md`.
2. Run `npx fastmotion beats assets/<track> --check`. It writes `<track>.beats.json` and prints the BPM.
3. Point `composition.tsx` at the track and its beats file.

Scenes are placed with `beats={[from, to]}`, so the cut points follow the new track automatically. At a different BPM, revisit how many beats each scene gets. See `references/audio.md`.

**Gate:** the studio (`npx fastmotion dev composition.tsx`) shows beat ticks under the scrubber, and the scenes cut on them.

### Step 5: Build

Build one scene per file in `scenes/` and assemble the timeline in `composition.tsx`. Delete the template's scenes and UI that your storyboard doesn't use, so the project only contains your video. Use the kit: `references/patterns.md` has tested recipes for every common moment, and `references/api.md` has every component and prop. Don't guess prop names; look them up.

After each scene or two, check it **without** a full render:

```bash
npx fastmotion scenes composition.tsx                 # scene names + frame ranges
npx fastmotion strip composition.tsx --scene ask      # one contact sheet of that scene (16:9)
npx fastmotion strip composition.tsx --scene ask -f vertical
```

Open the strip image and look at it. Fix what's wrong before moving on.

**Gate:** every scene in the storyboard exists, `npx tsc --noEmit` passes, and `npx fastmotion lint composition.tsx` has no errors.

### Step 6: Review loop

```bash
npx fastmotion review composition.tsx     # draft render of every format + metrics + contact sheets + lint
```

Then do all of this. Each part is mandatory:

1. Read `out/review/report.md`.
2. **Open every contact sheet image** listed in it, for both formats. Actually look at them.
3. Answer the checklist at the end of the report honestly, scene by scene. 9:16 is where problems hide: text cut off, UI too small, layouts that were only designed for 16:9.
4. Fix errors first, then warnings, then what *you* saw that lint can't (weak framing, a boring scene, a muddy transition, copy that's too long).
5. Run `review` again. Stop when lint shows 0 errors and you'd be proud to show every sheet. That usually takes 2–4 rounds. If something can't be fixed, say so in the handoff.

`references/review.md` maps every lint rule and common visual problem to its fix.

**Gate:** 0 lint errors in every format, warnings fixed or deliberately accepted, and you've looked at every sheet of the final round.

### Step 7: Thumbnails, render and hand off

Every video gets thumbnails: a 16:9 thumbnail and a 9:16 cover. They're static layouts in `thumbnail.tsx`, registered as `thumbnails` in `defineComposition`, not frames picked from the video. Read `references/thumbnail.md`, make 1–3 variants that differ in idea, then:

```bash
npx fastmotion thumbnail composition.tsx  # JPEGs ≤ 2 MB + lint + out/thumbnails/feed-preview.png
```

**Open `feed-preview.png`**: it shows each variant at the size people actually see it. Fix until lint shows 0 errors and the headline reads in the 168px tile.

```bash
npx fastmotion render composition.tsx     # final: 4K masters (2× density), every format, music + SFX → out/, thumbnails → out/thumbnails/
```

Tell the user where the files are (videos and thumbnails) and how long the video runs. If `CREDITS.md` lists any third-party music or sound, give them its lines to paste into the video's description (CC BY works require it). Give the one-line story. List what you assumed and what they might change, such as swapping the placeholder music (`npx fastmotion beats`) or re-timing a scene in `composition.tsx`. Offer `npx fastmotion dev composition.tsx` for live preview.

## When the product changes

A project created with `init --from` (or linked later with `npx fastmotion link <repo>`) remembers the product's state. To update the video after the product changed:

1. `npx fastmotion sync` rescans the repo and writes `source-changes.md`: changed colors and fonts, new or replaced logos and screenshots, new or removed screens, and the commits and UI files changed since the video was made.
2. Read it, and read the diffs of the UI files that matter to scenes the video shows (`git -C <repo> diff <from> <to> -- <file>`).
3. Update `theme.ts`, the rebuilt UI in `ui/`, copy in `scenes/`, and `brief.md`. Add a scene only if a new feature belongs in the story.
4. Run the review loop (Step 6), then `npx fastmotion sync --accept` to record the new baseline.

## Hard technical rules

The renderer seeks frame by frame across parallel browser pages, so these rules are absolute:

- **Every visual value is a function of the frame.** Use `useFrame()`, `interpolate()`, `spring()` or the kit. **No** CSS `transition`, `@keyframes`/`animation`, `setTimeout`/`setInterval`, `requestAnimationFrame` or `Date.now()`. Lint flags CSS animations as errors.
- **No `Math.random()`.** Use `random(seed)` / `randomRange(seed, a, b)`, which are deterministic.
- **Async work** (images, data) is wrapped in `delayRender()`. `loadFont` already does this.
- **Size from the format.** `const { unit, pick, isVertical } = useFormat()`. Font size is `unit * 0.04`, not `40px`. Use `pick({ landscape, vertical })` for values that must differ per format, and restructure for 9:16 (stack instead of side by side, phone instead of browser) rather than shrinking.
- **Times** are frames (numbers) or seconds as strings (`"0.4s"`). Inside a Series scene, prefer `const beat = useSceneBeats(); beat(2)`, which is beat 2 of this scene.
- **Imports:** `import { … } from "fastmotion"` and `import { fonts, loadFont } from "fastmotion/fonts"`. Assets go through Vite: `import url from "./assets/x.png"` or `new URL("./x.png", import.meta.url).href`.

## Project layout

```
brief.md            what the video must say (Step 1)
storyboard.md       beat-by-beat plan (Step 3)
theme.ts            brand tokens + fonts
composition.tsx     the timeline: <Series> of beat-placed scenes + audio + thumbnails
thumbnail.tsx       thumbnail / cover variants (Step 7)
scenes/*.tsx        one scene per file, one idea per scene
ui/*.tsx            rebuilt product UI, wrapped in <Anchor> where targeted
assets/             music + beats JSON, logo, screenshots (assets/brand/ from init --from)
CREDITS.md          every third-party work the video uses, with its licence (get-audio and make-sound add to it)
source.md           what the product's repo contains (init --from / link); source-changes.md after sync
out/                renders, review report, strips (gitignored)
```

## Commands

| Command | Use |
|---|---|
| `npx fastmotion dev composition.tsx` | Studio: live preview, scrub, step frames, switch formats and thumbnails (▣), music in sync |
| `npx fastmotion scenes composition.tsx` | Scene names and frame ranges |
| `npx fastmotion strip composition.tsx --scene <name> [-f vertical]` | Contact sheet of one scene, in seconds |
| `npx fastmotion still composition.tsx --frame <n> [-f vertical]` | One frame as PNG |
| `npx fastmotion thumbnail composition.tsx [-n <variant>] [-f landscape]` | Thumbnails (16:9) and covers (9:16) as JPEG ≤ 2 MB, thumbnail lint, `feed-preview.png` |
| `npx fastmotion lint composition.tsx [--json]` | Pacing, text size, safe area, CSS animation, beat sync |
| `npx fastmotion review composition.tsx [--json]` | Draft renders + metrics + contact sheets + lint → `out/review/report.md` |
| `npx fastmotion render composition.tsx [--draft] [-f landscape] [--density 1]` | Final MP4s with audio: 4K by default (crisp on Retina/4K screens); `--density 1` for 1080p; `--draft` for quick half-res checks |
| `npx fastmotion init <dir> --from <repo> [--assets <dir>]` | New project pre-filled from a product's repo: source.md, draft brief, theme, logo |
| `npx fastmotion scan <repo> [--assets <dir>]` | Report a repo's identity, colors, fonts, logos, screenshots, screens and copy files |
| `npx fastmotion sync [--accept]` | What changed in the linked product since the video → source-changes.md |
| `npx fastmotion beats <audio> [--check]` | Tempo, beats and downbeats → JSON |
| `npx fastmotion envelope <audio>` | Per-frame loudness of a voice clip → JSON, to drive an orb or waveform |
| `npx fastmotion find-audio "<words>" [--sfx]` | Search Openverse for openly licensed music (or sound effects) a video can use |
| `npx fastmotion get-audio <id>` | Download an Openverse work to `assets/`, credit it in `CREDITS.md`; music also gets its beats |
| `npx fastmotion make-sound "<description>" [--name x] [--dur s]` | Render a sound effect with earshot → `assets/sfx/`; prints the `audio.sfx.sounds` entry with its sync point |
| `npx fastmotion analyze <video.mp4> --sheets <dir>` | Measure any video's pacing, e.g. a reference the user likes |
| `npx fastmotion doctor [--fix]` | Check Node, ffmpeg, Chromium; `--fix` installs Chromium |

## References

Read these when you reach the matching step. Don't load them all up front.

| File | Read it for |
|---|---|
| `references/story.md` | Step 1 and 3: brief format, story structures, hooks, copy rules, storyboard format, worked example |
| `references/craft.md` | Step 3 and 5: rhythm and timing numbers, typography scale, camera language, transitions, color, what to avoid |
| `references/patterns.md` | Step 5: tested scene recipes (hook, reveal, type-and-click, UI push-in, AI chat, number payoff, word swap, end card, gathering words, logo build, flash montage, stickers, …) |
| `references/api.md` | Step 5: every component, hook and prop (generated from the source) |
| `references/ui-rebuild.md` | Step 2: turning a real product into video UI |
| `references/audio.md` | Step 4: music choice, beats, how and where to use sound effects |
| `references/sounds.md` | Step 5: the 320 bundled sounds, what each is for, and its id |
| `references/review.md` | Step 6: lint rule → fix, visual problems → fix, when to stop |
| `references/thumbnail.md` | Step 7: thumbnail and cover rules, variants, tested layouts, thumbnail lint rules → fix |
| `references/troubleshooting.md` | Errors from install, render, fonts, audio, camera framing |
