<p align="center">
  <img src="https://raw.githubusercontent.com/tahavsn/fastmotion/main/.github/assets/fastmotion-speed-trails.gif" alt="fastmotion" width="100%">
</p>

Fast, smooth product motion videos for demos and launches, written by your coding agent.

Use the Claude or ChatGPT subscription you already have: Claude Code or Codex writes the video as a React composition, and fastmotion renders it deterministically to MP4. You don't need an API key.

> **Status: early (M4).** Done so far: the engine, the motion kit, fonts, the studio, beat-synced audio, the quality loop, and the agent skill with project templates.

## Motion controls

The [30-second release film](examples/gallery/update.tsx) demonstrates five additions in both 16:9 and 9:16. The scripted introduction uses the full display name “GPT-6.3 Astra” from the Codex model picker.

- **Shared elements** carry a shape between scenes. Give each copy the same `SharedElement` id and connect the scenes with `<Series.Transition kind="shared" duration="0.8s" />`.
- **Curved camera moves** use `arc` on a camera key. A value of `0.15` bends the path by 15% of the travel distance at its midpoint.
- **Kinetic type** reveals masked words or individual characters and animates tracking and variable font weight.
- **Motion presets** give `KineticText` four timing and typography styles. Choose `precision`, `editorial`, `spatial` or `playful` with `MotionTheme`.
- **Framing checks** flag sustained crops of an `<Anchor protect>` in lint and review. Use `safeInset` on the camera key to leave room around the subject.

Render the film from the repository root after installing dependencies and Chromium. The example pairs bundled effects with [Clementine](examples/gallery/clementine.m4a), an original 120 BPM score written for these cuts. Edit [the arrangement](examples/gallery/score.mjs) and run `node examples/gallery/score.mjs` to rebuild the music with FFmpeg.

```bash
node packages/cli/bin/fastmotion.js render examples/gallery/update.tsx --density 1 -o examples/gallery/out
```

## Make a video with your agent

```bash
npx fastmotion
```

A short guided setup asks for the project folder, your product's repo (if you have one), the kind of video, the style and the formats. It creates the project, installs it, and starts your coding agent with a first prompt. Your answers are already in `brief.md`, so the agent picks up from there.

**Works with any coding agent.** Projects include `AGENTS.md` (read by Codex, Cursor, GitHub Copilot, OpenCode and most others), `CLAUDE.md` for Claude Code and `GEMINI.md` for Gemini CLI, all pointing at the same playbook. The setup starts Claude Code, Codex, Gemini CLI or the Cursor CLI for you; for an agent in your editor, it gives you the prompt to paste. No API key: your existing subscription does the work.

Prefer flags (or you're an agent)? The same thing, without questions:

```bash
npx fastmotion init my-launch                     # template + placeholder music + the agent skill
npx fastmotion init my-launch --from ../my-app    # …pre-filled from your product's repo
cd my-launch && npm install
```

Then open the folder in your agent and describe the video:

> Make a 25-second launch video for our app. Here's the repo / site / screenshots: …

### How you direct it

It doesn't make a video on its own. You direct it the way you'd direct an editor, with checkpoints along the way:

1. **Brief.** The agent reads your code and site first, then asks what it couldn't find, in one message with defaults: who it's for, the one-line promise, the 2–4 moments to show, length, formats, music, and **style**.
2. **Storyboard.** A beat-by-beat table of every scene: what's on screen, how it moves, the sound. Nothing gets built until you approve it, so this is where you change the story.
3. **Build and self-review.** It builds the scenes, renders drafts, measures pacing and looks at contact sheets of every scene, and fixes what's off.
4. **Your notes.** Watch the draft and say what you'd tell an editor: "slower in the middle", "too much going on", "the music doesn't fit", "show the calendar bigger".

**Style** is the part everyone wants differently. Name a direction, or better, show a video you like:

> Make a 30s launch video for our app. Calm and premium, like Apple's product films: lots of space, one idea at a time, music first.

> Make it feel like this one: references/competitor-launch.mp4. Same pace and energy, our brand.

With a reference video, the agent measures it (`fastmotion analyze`: cuts per second, longest holds, how much of it is static), looks at its frames, and writes down what to borrow: pace, framing, type, transitions, sound. It takes the style, never the footage, music or brand. Without one, it picks a direction that fits your product and tells you which.

| Direction | Feels like |
|---|---|
| Calm and premium | Apple: space, big type, slow pushes, music first |
| Product walkthrough | Notion, Linear: the UI big, a cursor driving it, typed prompts |
| Fast and punchy | Social ads: cuts on every beat, kinetic type, bold color |
| Warm and playful | Consumer apps: bright colors, bouncy springs, pops |
| Editorial and crafted | Design brands: warm paper, quiet type, a logo that builds, a mascot, stickers |

### Start from your product's repo

Point fastmotion at the product's code, and the project starts with its name, colors, fonts and logo already in place:

```bash
npx fastmotion init my-launch --from ../my-app            # add --assets <dir> for brand folders outside the repo
```

It writes `source.md` (what the repo contains, with paths), a draft `brief.md`, the brand in `theme.ts`, and the logo in `assets/brand/`. When the product changes later, `npx fastmotion sync` reports what's different (colors, fonts, logos, screens, the commits since), so the agent updates the video instead of starting over. `npx fastmotion scan <repo>` prints the report on its own.

The agent follows the fastmotion skill (`.claude/skills/fastmotion/`, plus `AGENTS.md` for Codex and other agents):
1. brief;
2. brand and rebuilt product UI;
3. a beat-by-beat storyboard for you to approve;
4. scenes built with the kit;
5. a review loop where it renders drafts, measures pacing, lints, and **looks at contact sheets of every scene**;
6. the final MP4s in 16:9 and 9:16 with music and sound effects.

You watch along in the studio (`npx fastmotion dev composition.tsx`).

| Agent | Subscription | How |
|---|---|---|
| Claude Code | Claude Pro / Max | Run `claude` in the project folder. The skill in `.claude/skills/fastmotion/` loads automatically |
| Codex CLI | ChatGPT Plus / Pro | Run `codex` in the project folder. It reads `AGENTS.md`, which points at the same skill files |
| Others (Cursor, Gemini CLI, …) | their own | They read `AGENTS.md` |

No API keys: rendering, beat detection, sound effects and review all run locally. Check your machine with `npx fastmotion doctor`.

Templates: `launch` (default, a complete 24s beat-synced launch) and `blank`. To refresh the skill in an existing project, run `npx fastmotion skill`.

### Without an agent

You can make a video by hand too: it's a React project.

1. `npx fastmotion` and pick "No agent", or `npx fastmotion init my-launch && cd my-launch && npm install`.
2. `npx fastmotion dev composition.tsx` opens the studio: live preview, scrubbing, both formats, music in sync.
3. Put your brand in `theme.ts` (colors, fonts) and your logo in `ui/Logo.tsx`.
4. Change the scenes in `scenes/`. The template is a complete, working launch video; each scene is one file. Copy recipes from `.claude/skills/fastmotion/references/patterns.md` and look up components in `references/api.md`.
5. Re-time it in `composition.tsx` (scenes are placed on the music's beats), swap the music with `npx fastmotion beats`.
6. `npx fastmotion review composition.tsx` checks pacing and text sizes and makes contact sheets; `npx fastmotion render composition.tsx` writes the final 4K MP4s.
7. `npx fastmotion thumbnail composition.tsx` writes the YouTube thumbnail (16:9) and the Reels/TikTok/Shorts cover (9:16) from `thumbnail.tsx`, checks they read at feed size, and shows them in a feed preview.

## Quick start (this repo)

```bash
pnpm install
node packages/cli/bin/fastmotion.js doctor --fix   # once: checks Node + ffmpeg, installs Chromium

cd examples/gallery
pnpm exec fastmotion dev composition.tsx                 # studio: scrub, step frames, switch formats
pnpm exec fastmotion render composition.tsx --draft      # half-res, fast, for review
pnpm exec fastmotion render composition.tsx              # final 4K masters, every format → out/
pnpm exec fastmotion still composition.tsx --frame 45    # one PNG
pnpm exec fastmotion thumbnail composition.tsx           # thumbnails + covers, lint, feed preview
```

Requires Node 20+ and ffmpeg on your PATH.

**Studio keys:** Space play/pause · ←/→ one frame · Shift+←/→ one second · Home/End · L loop · M mute · 1/2/3 speed (¼×, ½×, 1×). Music plays in sync, and beat and bar ticks sit under the scrubber.

## A composition

```tsx
import { defineComposition } from "@fastmotion/core";
import { fonts, loadFont } from "@fastmotion/fonts";
import { Theme, createTheme, Series, seriesDuration, MeshGradient, Center, WordBuild, EndCard } from "@fastmotion/kit";

const geist = loadFont(fonts.geist);
const theme = createTheme({ fonts: { display: geist, text: geist } });

const timeline = [
  <Series.Scene key="a" duration="1.8s">
    <MeshGradient />
    <Center><WordBuild text="Meet the *new* planner." /></Center>
  </Series.Scene>,
  <Series.Transition key="t" kind="blurScale" duration="0.35s" />,
  <Series.Scene key="b" duration="2.5s">
    <MeshGradient seed="end" />
    <EndCard title="Tell Lena. *She plans it.*" chips={["iPhone", "Web"]} url="example.com" />
  </Series.Scene>,
];

export default defineComposition({
  id: "launch",
  duration: seriesDuration(timeline, 30),
  formats: ["landscape", "vertical"],          // one composition, every format
  component: () => <Theme theme={theme}><Series>{timeline}</Series></Theme>,
});
```

In any text prop, `*word*` colors that word with the scene accent.

## Motion kit (`@fastmotion/kit`)

| Group | Components |
|---|---|
| Text | `WordBuild` (word by word), `WordSwap` (one word cycles in a fixed sentence), `Typewriter` (human rhythm and caret), `BlurReveal`, `Counter`, `Underline` |
| Camera | `Camera` keys with `focus` (an `<Anchor id>`), `fit`, `zoom`, `rotateX/Y/Z`; zoom eases in log space |
| Interaction | `Cursor` (arc path, click, ripple; stays the same size while the camera zooms), `usePress` (button squash) |
| AI assistant | `Orb`, `ChatBubble`, `Thinking`, `StatusCycle`, `StreamText`, `VoiceWave` |
| Payoffs | `Checklist`, `CheckCircle`, `ProgressBar`, `Toast`, `Confetti` |
| Layout | `ScatterGather` (chaos → order), `Carousel3D`, `SplitPanel` (stacks in 9:16), `Isolate`, `Center` |
| Devices | `Phone`, `StatusBar`, `Browser`, drawn in CSS. Put rebuilt UI inside, or pass `media` (a screenshot) |
| Backgrounds | `MeshGradient`, `Solid`, `Spotlight` |
| Structure | `Series` + `Series.Transition` (`cut`, `crossfade`, `blurScale`, `push`, `pushUp`, `whip`, `zoom`, `reveal`), `EndCard`, `Chip` |

`examples/gallery` uses every component in one 25-second reel. `examples/beat-sync` shows cuts, words and pulses locked to the music.

## Music, beats and sound effects

```bash
fastmotion beats track.mp3            # → track.beats.json (tempo, beats, downbeats)
fastmotion beats track.mp3 --check    # also writes track.beats-check.wav with a click on every beat
fastmotion demo-track track.m4a --bpm 118 --bars 8   # synthesized placeholder beat
fastmotion find-audio "upbeat electronic"             # openly licensed music on Openverse (--sfx: sound effects)
fastmotion get-audio <id>                             # → assets/music/ + beats + a line in CREDITS.md
fastmotion make-sound "a soft thump when a card lands" --name land   # earshot renders it → assets/sfx/land.wav
```

```tsx
import { beatGrid, useBeat, type BeatsData } from "@fastmotion/core";
import beatsJson from "./track.beats.json";

const beats = beatsJson as BeatsData;
const grid = beatGrid(beats, 30);          // beat(i), bar(i), span(a, b), seconds(a, b), snap(f)

<Series.Scene duration={grid.bar(2)}> … </Series.Scene>          // cut exactly on bar 2
<WordBuild text="One word per beat." delay={grid.beat(0)} stagger={grid.span(0, 1)} />

function Pulse() {
  const b = useBeat();                     // { index, inBar, since, progress, hit(decay) }
  return <div style={{ transform: `scale(${1 + (b?.hit(10) ?? 0) * 0.1})` }} />;
}

defineComposition({
  durationInFrames: grid.beat(32),         // exactly 8 bars
  audio: {
    src: new URL("./track.mp3", import.meta.url).href,
    beats,
    volume: 0.8, offset: 0, fadeOut: 1.2,  // music
    sfx: { volume: 0.7, sounds: { click: new URL("./my-click.wav", import.meta.url).href } },
  },
  …
});
```

**Sound effects come with the components.** The cursor clicks, the typewriter plays keystrokes, toasts pop, checks tick, scatter items pop and whoosh on the gather, confetti chimes, and push, whip, zoom and reveal transitions get a swish or whoosh. Every component takes `sfx={false}`; `audio.sfx: false` mutes them all. For your own components, `const cue = useCue(); cue("pop", frame)`.

fastmotion bundles 320 sound effects from [SFX Kit by Wyzowl](https://github.com/wyzowl/sfx-kit) (CC0). Kit components cue them for you (clicks, typing, pops, transitions), and `useCue()` plays any of them by id or short name (`riser`, `boom`, `shimmer`, `sting` …). A cue marks the moment the sound should land; each sound starts early by its sync point, so a riser builds into the reveal. Voice clips (`audio.voice`) get their own bus: the music dips about 12 dB while someone speaks, and `fastmotion envelope` turns a clip into per-frame levels to animate an orb or waveform with it. The mix ducks the music under sound effects, fades it out at the end, and soft-limits the result. `--no-audio` skips the soundtrack.

**Music and sounds from outside.** `find-audio` and `get-audio` search and download from [Openverse](https://openverse.org), limited to licences a video can use with credit alone (CC0, public domain, CC BY). `make-sound` renders a sound effect the library lacks with [earshot](https://github.com/Leonxlnx/earshot) (needs Python and [uv](https://docs.astral.sh/uv/)), and prints its `audio.sfx.sounds` entry with a sync point at its peak: `{ src, sync }`. Each project keeps a `CREDITS.md`; both commands add what they bring in, so the credits for the video's description are ready at hand-off.

## Quality loop: lint, review, analyze

```bash
fastmotion lint composition.tsx      # pacing, text size, safe area, CSS animation, beat sync (exit 1 on errors)
fastmotion review composition.tsx    # draft render + metrics + contact sheets + lint → out/review/report.md
fastmotion analyze any-video.mp4 --sheets out/sheets   # measure any MP4, including the videos you want to beat
```

Add `--json` for agents. What lint checks:

| Rule | Error | Warning |
|---|---|---|
| `hold`: nothing meaningful changes | > 2.5s mid-video | > 1.5s; an end card over 5s |
| `held-time`: share of runtime in holds over 1s | | > 20% |
| `text-size`: on-screen size, including camera zoom and device scale | < 18px at 1080p for 1s+ | < 24px |
| `text-edge` | text cut off by the frame | text closer than 3% to the edge |
| `css-animation`: real-time CSS animations or transitions | any | |
| `off-beat`: a scene cut more than 1 frame from a beat (needs a beat grid) | | any |

"Meaningful change" means more than 0.03% of pixels changing strongly. Typing, a streaming answer or a cursor move counts; a slowly drifting gradient doesn't. Brief states (entrances, mid push-in) are ignored or reported as warnings. Text the camera zooms past the frame edge counts as a deliberate crop.

The thresholds come from measuring the reference videos (`packages/quality/profiles/references.json`):

| Reference | Longest hold mid-video | End-card hold | Time in holds over 1s |
|---|---|---|---|
| Google Vids | 0.6s | 1.1s | 1% |
| LangEase | 0.2s | 3.0s | 9% |
| SaaS UI demo | 1.0s | 2.6s | 12% |
| Apple Creator Studio | 0.7s | 5.1s | 14% |
| Peko | 2.0s | 4.1s | 16% |
| Notion AI | 2.5s | 0.9s | 21% |
| *Blitztask demo (before fastmotion)* | *9.3s* | | *69%* |

`review` writes contact sheets for every format, plus a checklist to answer while looking at them (readable in 9:16? one idea per scene? UI shown big? a new beat every 0.75–1.5s?).

## Fonts (`@fastmotion/fonts`)

```ts
import { fonts, loadFont } from "@fastmotion/fonts";

const display = loadFont(fonts.geist);            // or "geist"
const mono = loadFont("geistMono");
const brand = loadFont({ family: "Acme Sans", src: new URL("./acme.woff2", import.meta.url).href, weight: "100 900" });
```

Bundled (all SIL OFL): Inter, Geist, Geist Mono, Manrope, DM Sans, Plus Jakarta Sans, Space Grotesk, Instrument Sans, Instrument Serif, JetBrains Mono, Figtree, Outfit, Bricolage Grotesque. Only the fonts you load are fetched. `loadFont` holds the renderer until the font is ready, so no frame is ever captured in a fallback font.

## Custom components

Compositions are React, so any component works. These helpers make yours move like the kit's:

```tsx
import { useFormat } from "@fastmotion/core";
import { useEnter, useExit, usePress, presetStyle, Animate, Stagger, Anchor, useTheme } from "@fastmotion/kit";

function PlanButton({ pressAt }: { pressAt: `${number}s` }) {
  const t = useTheme();                       // brand tokens: fonts, colors, accents
  const { unit, pick } = useFormat();         // size from the short side; pick() per-format values
  const p = useEnter({ delay: "0.2s" });      // 0 → 1 spring
  const press = usePress(pressAt);            // 0 → 1 → 0 when the cursor clicks
  return (
    <Anchor id="plan">                         {/* lets Camera/Cursor target it */}
      <div style={{ ...presetStyle("pop", p), fontFamily: t.fonts.text, fontSize: unit * pick({ landscape: 0.03, vertical: 0.04 }), transform: `scale(${1 - 0.06 * press})` }}>
        Plan it
      </div>
    </Anchor>
  );
}

<Stagger each="0.06s" in="up">{rows}</Stagger>
<Animate in="blur" delay="0.3s" out="fade" outAt="2s"><Logo /></Animate>
```

Presets: `fade`, `up`, `down`, `left`, `right`, `pop`, `blur`, `scale`, `rise`.

## Rules that keep renders deterministic

- Every style is a function of the frame (`useFrame`, `interpolate`, `spring`). Don't use CSS transitions, CSS animations or timers.
- Use `random(seed)`, never `Math.random()`. Frames are rendered out of order by parallel workers.
- Wrap async work (images, data) in `delayRender()` so the renderer waits for it. `loadFont` already does this.

## Packages

| Package | What it does |
|---|---|
| `@fastmotion/core` | Timeline, `Sequence`, `interpolate`, `spring`, `Easing`, formats (`useFormat().pick`), seeded `random`, studio |
| `@fastmotion/kit` | Motion vocabulary and the custom-component helpers |
| `@fastmotion/fonts` | Curated OFL fonts plus `loadFont` for your own |
| `@fastmotion/audio` | Beat tracking, sound loading, deterministic mixer |
| `@fastmotion/sfx` | 320 CC0 sound effects with sync points and levels |
| `@fastmotion/quality` | `analyze`, `lint` and `review`, plus reference profiles |
| `@fastmotion/renderer` | Vite + headless Chromium capture via CDP → ffmpeg (BT.709), parallel workers |
| `fastmotion` | CLI: `dev`, `render`, `still`, `thumbnail`, `beats`, `demo-track`, `lint`, `review`, `analyze` |

## Credits

fastmotion is built on the work of others. Thank you.

**Bundled**

- Sound effects: [SFX Kit](https://github.com/wyzowl/sfx-kit) by Wyzowl, CC0 1.0.
- Typefaces, all under the [SIL Open Font License 1.1](https://openfontlicense.org), packaged by [Fontsource](https://fontsource.org): Bricolage Grotesque (Mathieu Triay), DM Sans (Colophon Foundry), Figtree (Erik Kennedy), Geist and Geist Mono (Vercel), Inter (Rasmus Andersson), Instrument Sans and Instrument Serif (Instrument), JetBrains Mono (JetBrains), Manrope (Mikhail Sharanda), Outfit (Rodrigo Fuenzalida), Plus Jakarta Sans (Tokotype), Space Grotesk (Florian Karsten).

**Services and tools fastmotion calls**

- [Openverse](https://openverse.org) (WordPress Foundation) for searching openly licensed music and sound effects. Each work keeps its creator's licence; `get-audio` records it in the project's `CREDITS.md`.
- [earshot](https://github.com/Leonxlnx/earshot) by Leonxlnx (MIT) for `make-sound`. It is run on demand, not bundled, and renders from public-domain recordings credited in its own repository.
- [FFmpeg](https://ffmpeg.org) (LGPL/GPL) for decoding, mixing and encoding, run as an external program.
- [Chromium](https://www.chromium.org) via [Playwright](https://playwright.dev) (Apache-2.0) for frame capture.

**Libraries**

- [React](https://react.dev) and React DOM (MIT), [Vite](https://vite.dev) and [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react) (MIT), [Playwright](https://playwright.dev) (Apache-2.0), [@clack/prompts](https://github.com/bombshell-dev/clack) (MIT), [tsx](https://tsx.is) (MIT).
- Development: [TypeScript](https://www.typescriptlang.org) (Apache-2.0), [Vitest](https://vitest.dev) (MIT), [pnpm](https://pnpm.io) (MIT), [Release Please](https://github.com/googleapis/release-please) (Apache-2.0).

## License

MIT. Bundled fonts are under the SIL Open Font License. Bundled sound effects (SFX Kit by Wyzowl) are CC0. See [Credits](#credits).
