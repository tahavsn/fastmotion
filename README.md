# fastmotion

Fast, smooth product motion videos for demos and launches, written by your coding agent.

Use the Claude or ChatGPT subscription you already have: Claude Code or Codex writes the video as a React composition, and fastmotion renders it deterministically to MP4. You don't need an API key.

> **Status: early (M3).** Done so far: the engine, the motion kit, fonts, the preview studio, beat-synced audio, and the quality loop (lint, analyze, review). The agent skill is next.

## Quick start

```bash
pnpm install
pnpm --filter @fastmotion/renderer exec playwright install chromium   # once

cd examples/gallery
pnpm exec fastmotion dev composition.tsx                 # studio: scrub, step frames, switch formats
pnpm exec fastmotion render composition.tsx --draft      # half-res, fast, for review
pnpm exec fastmotion render composition.tsx              # final, every format → out/
pnpm exec fastmotion still composition.tsx --frame 45    # one PNG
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

Built-in sounds (`click`, `key`, `whoosh`, `swish`, `pop`, `tick`, `success`) are synthesized by fastmotion itself. They're deterministic and free of licensing questions, and repeated sounds vary slightly so they don't sound robotic. The mix ducks the music under sound effects, fades it out at the end, and soft-limits the result. `--no-audio` skips the soundtrack.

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
| `@fastmotion/audio` | Beat tracking, synthesized SFX, deterministic mixer |
| `@fastmotion/quality` | `analyze`, `lint` and `review`, plus reference profiles |
| `@fastmotion/renderer` | Vite + headless Chromium capture via CDP → ffmpeg (BT.709), parallel workers |
| `fastmotion` | CLI: `dev`, `render`, `still`, `beats`, `demo-track`, `lint`, `review`, `analyze` |

## License

MIT. Bundled fonts are under the SIL Open Font License.
