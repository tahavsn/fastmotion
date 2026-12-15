# fastmotion API reference

Generated from the source by `pnpm gen:api`. Don't edit by hand.

Import everything from `"fastmotion"` (core and kit), fonts from `"fastmotion/fonts"`.

`Time` is a number of frames or a string of seconds, like `"0.4s"`. Sizes named `size` are fractions of the format's short side (`unit`), so they look the same in 16:9 and 9:16.

## Timeline, timing and audio

### composition

#### `defineComposition()`

Define a video. Default-export the result from your composition file. Give `duration` (seconds) or `durationInFrames`; `formats` defaults to ["landscape", "vertical"].

```ts
defineComposition(input: CompositionInput) => Composition
```

#### `toFrames()`

Convert a Time (frames, or seconds like "0.4s") to frames.

```ts
toFrames(t: Time, fps: number) => number
```

#### `Formats`

Built-in sizes: landscape 1920×1080, vertical 1080×1920, square 1080×1080, portrait 1080×1350.

```ts
Formats: { readonly landscape: { readonly width: 1920; readonly height: 1080; }; readonly vertical: { readonly width: 1080; readonly height: 1920; }; readonly square: { readonly width: 1080; readonly height: 1080; }; readonly portrait: { readonly width: 1080; readonly height: 1350; }; }
```

#### `THUMBNAIL_SECONDS`

Length of a thumbnail's own timeline in seconds. It is captured on its last frame.

```ts
THUMBNAIL_SECONDS: 2
```

#### type `Composition`

```ts
interface Composition {
  id: string;
  fps: number;
  durationInFrames: number;
  formats: Record<string, FormatSpec>;
  component: ComponentType;
  audio?: AudioSettings;
  thumbnails: Record<string, ComponentType>;
}
```

#### type `CompositionInput`

```ts
interface CompositionInput {
  id: string;
  fps?: number;
  duration?: number; // Length in seconds. Use this or `durationInFrames`.
  durationInFrames?: number;
  formats?: Record<string, FormatSpec> | ("landscape" | "vertical" | "square" | "portrait")[]; // Built-in format names or custom sizes. Defaults to ["landscape", "vertical"].
  component: ComponentType;
  audio?: AudioSettings; // Music, beat grid and sound effects.
  thumbnails?: Record<string, ComponentType>; // Thumbnail variants by name, e.g. `{ product: ThumbProduct }`: static layouts exported in every format by `fastmotion thumbnail` and `render` (see references/thumbnail.md).
}
```

#### type `FormatSpec`

```ts
interface FormatSpec {
  width: number;
  height: number;
}
```

#### type `BuiltinFormat`

```ts
export type BuiltinFormat = keyof typeof Formats;
```

#### type `Time`

Turn a time into frames. Accepts frames (number) or seconds as a string ("1.5s"), which is
easier for agents and people to read in a storyboard.

```ts
export type Time = number | `${number}s`;
```

### context

#### `<Sequence>`

Shifts time for its children and only mounts them while active.

| Prop | Type | Default | Description |
|---|---|---|---|
| `from?` | `Time` | `0` | Start, relative to the parent sequence. |
| `duration?` | `Time` |  | Length. Defaults to the rest of the parent. |
| `children` | `ReactNode` |  |  |
| `layout?` | `"fill" \| "none"` | `"fill"` | Render as an absolutely-filled layer (default) or with no wrapper. |
| `style?` | `CSSProperties` |  |  |
| `name?` | `string` |  | Shows in the studio timeline and in lint output. |
| `kind?` | `"scene" \| "sequence"` | `"sequence"` | "scene" marks a top-level scene (set by Series); lint checks that scenes start on a beat. |

#### `<Fill>`

Absolutely-filled layer, the usual container for a scene.

| Prop | Type | Default | Description |
|---|---|---|---|
| `children?` | `ReactNode` |  |  |
| `style?` | `CSSProperties` |  |  |

#### `<At>`

Render children frozen at one moment of the video: `<At frame="8.2s"><Main /></At>`.
`frame` is absolute (from the start of the whole video). Use it in a thumbnail to reuse a
scene you already built (the product UI, a payoff) behind a big headline, or in the video
for a freeze-frame. Thumbnail lint treats text inside it as part of the picture (product UI),
not as the thumbnail's copy: it doesn't count toward the word limit or the text checks.

| Prop | Type | Default | Description |
|---|---|---|---|
| `frame` | `Time` |  |  |
| `children` | `ReactNode` |  |  |

#### `useFrame()`

Current frame, relative to the nearest <Sequence>.

```ts
useFrame() => number
```

#### `useAbsoluteFrame()`

Frame in the whole composition, ignoring sequences. Use with beat grids, which are absolute.

```ts
useAbsoluteFrame() => number
```

#### `useTime()`

Current time in seconds, relative to the nearest <Sequence>.

```ts
useTime() => number
```

#### `useFrames()`

Convert a Time ("0.4s" or frames) to frames using the composition fps.

```ts
useFrames() => (t: Time) => number
```

#### `useFormat()`

Layout info for the format being rendered. Components use it to rearrange, not just scale.

```ts
useFormat() => FormatInfo
```

#### `useVideoConfig()`

fps, width, height, durationInFrames and format name of the render.

```ts
useVideoConfig() => VideoConfig
```

#### `useSequenceDuration()`

Length of the nearest <Sequence> (or of the whole composition) in frames.

```ts
useSequenceDuration() => number
```

#### `collectSequences()`

Every sequence rendered so far in this page (read by lint).

```ts
collectSequences() => SequenceInfo[]
```

#### type `SequenceInfo`

```ts
interface SequenceInfo {
  name: string;
  kind: "scene" | "sequence";
  start: number; // Absolute start frame.
  duration: number;
}
```

#### type `VideoConfig`

```ts
interface VideoConfig {
  fps: number;
  width: number;
  height: number;
  durationInFrames: number;
  format: string; // Name of the format being rendered, e.g. "landscape" or "vertical".
}
```

#### type `FormatInfo`

```ts
interface FormatInfo {
  name: string;
  width: number;
  height: number;
  aspect: number;
  isVertical: boolean;
  isLandscape: boolean;
  unit: number; // Shorter side in px. Use it to size type so it reads the same in every format.
  pick: <T>(values: { [format: string]: T | undefined; default?: T | undefined; }) => T; // Choose a value per format: pick({ landscape: 0.5, vertical: 0.85 }).
}
```

### interpolate

#### `interpolate()`

Map `input` from `inputRange` to `outputRange` (piecewise linear, then eased per segment).
Clamps on both sides by default: motion design almost always wants that.

  interpolate(frame, [0, 12], [0, 1], { easing: Easing.out })

```ts
interpolate(input: number, inputRange: readonly number[], outputRange: readonly number[], options?: InterpolateOptions) => number
```

#### `mix()`

Linear blend between two numbers.

```ts
mix(a: number, b: number, t: number) => number
```

#### `clamp()`

Clamp v to [min, max] (default 0–1).

```ts
clamp(v: number, min?: number, max?: number) => number
```

#### type `InterpolateOptions`

```ts
interface InterpolateOptions {
  easing?: EasingFn;
  extrapolateLeft?: Extrapolate;
  extrapolateRight?: Extrapolate;
}
```

#### type `Extrapolate`

```ts
export type Extrapolate = "clamp" | "extend" | "identity";
```

### easing

#### `Easing`

Easing curves for interpolate(): standard (UI default), out (entrances), in (exits), inOut (moves), snap (whips), back (overshoot), linear, bezier(x1, y1, x2, y2).

```ts
Easing: { readonly linear: EasingFn; readonly standard: EasingFn; readonly out: EasingFn; readonly in: EasingFn; readonly inOut: EasingFn; readonly snap: EasingFn; readonly back: EasingFn; readonly bezier: (x1: number, y1: number, x2: number, y2: number) => EasingFn; }
```

#### `bezier()`

CSS-style cubic-bezier, solved with Newton-Raphson plus a bisection fallback.

```ts
bezier(x1: number, y1: number, x2: number, y2: number) => EasingFn
```

#### type `EasingFn`

Easing functions map progress t in [0, 1] to eased progress.
All are pure, so the same frame always produces the same value.

```ts
export type EasingFn = (t: number) => number;
```

### spring

#### `spring()`

Damped spring from `from` to `to` (default 0 → 1), starting `delay` frames into the sequence. Pure function of the frame. Use SpringPresets: snappy (UI, default), smooth (camera), bouncy (pops), heavy (devices).

```ts
spring({ frame, fps, delay, from, to, ...config }: SpringOptions) => number
```

#### `springDuration()`

Number of frames until the spring stays within `threshold` of its target.
Use this to size sequences so a scene never cuts while something is still moving.

```ts
springDuration(fps: number, config?: SpringConfig, threshold?: number) => number
```

#### `SpringPresets`

```ts
SpringPresets: { snappy: { stiffness: number; damping: number; mass: number; }; smooth: { stiffness: number; damping: number; mass: number; }; bouncy: { stiffness: number; damping: number; mass: number; }; heavy: { stiffness: number; damping: number; mass: number; }; }
```

#### type `SpringConfig`

Frame-deterministic damped spring. It is solved in closed form, so seeking straight to any
frame gives the same value as playing through to it.

```ts
interface SpringConfig {
  stiffness?: number; // Stiffness k. Higher means faster.
  damping?: number; // Damping c. Lower means more bounce.
  mass?: number;
  velocity?: number; // Initial velocity in units per second (the spring travels 0 → 1).
}
```

#### type `SpringOptions`

```ts
interface SpringOptions {
  frame: number;
  fps: number;
  delay?: number; // Delay in frames before the spring starts.
  from?: number;
  to?: number;
  stiffness?: number; // Stiffness k. Higher means faster.
  damping?: number; // Damping c. Lower means more bounce.
  mass?: number;
  velocity?: number; // Initial velocity in units per second (the spring travels 0 → 1).
}
```

### random

#### `random()`

Deterministic value in [0, 1) for a seed (mulberry32 over a string hash).

```ts
random(seed: string | number) => number
```

#### `randomRange()`

Deterministic value in [min, max).

```ts
randomRange(seed: string | number, min: number, max: number) => number
```

### delay

#### `delayRender()`

Hold the renderer until async work finishes: `const done = delayRender("logo"); img.decode().then(done)`. loadFont already does this.

```ts
delayRender(label?: string) => () => void
```

### audio

#### `beatGrid()`

Build a beat grid in frames. `offset` is the audio offset in seconds (see AudioSettings.offset).

```ts
beatGrid(data: BeatsData, fps: number, offset?: number) => BeatGrid
```

#### `useBeats()`

The composition's beat grid, or null when it has no beats.

```ts
useBeats() => BeatGrid | null
```

#### `useBeat()`

Where the playhead is on the beat grid. Returns null without beats.

```ts
useBeat() => BeatState | null
```

#### `useCue()`

Returns a function that schedules a sound effect at a time relative to the current
sequence. `at` is the *moment* the sound meets: the click, the landing, the peak of a move.
Library sounds start early by their sync point, so a riser cued on the reveal frame builds
up to it. Cues outside the sequence are dropped (a clipped scene doesn't play its sounds).

  const cue = useCue();
  cue("click", arriveFrame);
  cue("riser", revealFrame);
  cue("typing", typeStart, { length: typeEnd - typeStart, volume: 0.6 });

```ts
useCue() => (name: SfxName, at: number, opts?: { volume?: number | undefined; rate?: number | undefined; length?: number | undefined; } | undefined) => void
```

#### `collectCues()`

All cues registered so far in this page (read by the renderer).

```ts
collectCues() => Cue[]
```

#### type `BeatsData`

```ts
interface BeatsData {
  bpm: number; // Estimated tempo.
  beats: number[]; // Beat times in seconds from the start of the track.
  downbeats: number[]; // Bar starts (beat 1 of each bar) in seconds.
  duration: number; // Track length in seconds.
}
```

#### type `BeatGrid`

```ts
interface BeatGrid {
  bpm: number;
  beat: (i: number) => number; // Frame of beat i (0-based; fractions like 1.5 work). Extends past the detected beats at the tempo.
  bar: (i: number) => number; // Frame of bar i (0-based), assuming 4/4.
  span: (a: number, b: number) => number; // Frames from beat a to beat b. Use for Scene durations.
  seconds: (a: number, b: number) => number; // Seconds from beat a to beat b. Use for the composition duration.
  snap: (frame: number) => number; // Nearest beat frame to a frame.
  indexAt: (frame: number) => number; // Index of the beat at or before a frame.
  inBar: (i: number) => number; // Position of beat i within its bar (0 = downbeat), assuming 4/4.
}
```

#### type `BeatState`

```ts
interface BeatState {
  index: number; // Index of the current beat (−1 before the first).
  inBar: number; // Index within the bar, 0–3 in 4/4.
  since: number; // Frames since the current beat started.
  progress: number; // 0 → 1 across the current beat.
  hit: (decay?: number | undefined) => number; // 1 on the beat, decaying to 0: drive pulses with it. `decay` is in frames.
}
```

#### type `AudioSettings`

```ts
interface AudioSettings {
  src?: string; // Music track URL. Use new URL("./track.mp3", import.meta.url).href.
  beats?: BeatsData;
  volume?: number; // Music gain 0–1. Default 0.8.
  offset?: number; // Seconds into the track where the video starts. Beat times are shifted to match.
  fadeOut?: number; // Fade the music out over the last N seconds. Default 1.2.
  loudness?: number | false; // Master loudness in LUFS (integrated), with a −1.5 dBTP ceiling. Default −14, the usual
  sfx?: boolean | SfxSettings; // Sound effects. `false` mutes every cue (voice clips still play). Default on.
  voice?: VoiceSettings; // Spoken lines: narration, a user talking to the product, an assistant's reply.
}
```

#### type `SfxSettings`

```ts
interface SfxSettings {
  volume?: number; // Master SFX volume (0–1). Default 0.7.
  sounds?: Record<string, string | CustomSound>; // Override or add sounds: { click: new URL("./click.wav", import.meta.url).href }. A plain URL
}
```

#### type `CustomSound`

A custom sound with its sync point.

```ts
interface CustomSound {
  src: string; // File URL: new URL("./assets/sfx/thump.wav", import.meta.url).href.
  sync?: number; // Second in the file that should land on the cue's frame (its hit or peak). Default 0.
}
```

#### type `VoiceSettings`

```ts
interface VoiceSettings {
  sounds: Record<string, string>; // Voice clips by name: { lena: new URL("./assets/lena.wav", import.meta.url).href }. Play one
  volume?: number; // Voice gain (0–1, not affected by the SFX volume). Default 1.
  duck?: number; // How far the music dips while a clip plays (0–1). Default 0.75, about −12 dB.
}
```

#### type `SfxName`

A sound to cue: a short name (`SfxAlias`), any of the 320 library ids (`SfxId`, listed in the
skill's references/sounds.md), or a name you added in `audio.sfx.sounds`.

```ts
export type SfxName = SfxAlias | SfxId | (string & {});
```

#### type `SfxAlias`

Short names for the most used library sounds:

- `click` mouse click · `tap` touchscreen tap · `toggle` / `tick` switch on, checkbox
- `key` one short, dry keypress (synthesized; `Typewriter` plays one per character)
- `typing` / `typing-quick` a typing bed; give the cue a `length` and it picks and trims one to fit
- `pop` something appearing · `success` a task done · `swipe` finger across glass
- `swish` quick move · `whoosh` scene transition · `reverse` air pulled into a cut
- `riser` build into a reveal · `boom` a title or logo landing · `sub` deep drop after a build
- `shimmer` a highlight lighting up · `sting` logo ending

```ts
export type SfxAlias = | "click" | "tap" | "key" | "typing" | "typing-quick" | "pop" | "toggle" | "tick" | "success" | "whoosh" | "swish" | "swipe" | "riser" | "reverse" | "boom" | "sub" | "shimmer" | "sting";
```

#### type `Cue`

```ts
interface Cue {
  name: SfxName;
  frame: number; // Absolute frame of the moment the sound meets (its sync point lands here).
  length?: number; // Cut the sound off (with a short fade) this many frames after `frame`.
  volume: number; // 0–1, multiplied with the master SFX volume.
  rate: number; // Playback rate (pitch); 1 = original.
}
```

### sfx-ids

#### type `SfxId`

Every sound in the bundled library (@fastmotion/sfx), by id.

```ts
export type SfxId = | "whoosh-fast-hard" | "whoosh-fast-medium" | "whoosh-fast-soft" | "whoosh-medium-hard" | "whoosh-medium-medium" | "whoosh-medium-soft" | "whoosh-slow-hard" | "whoosh-slow-medium" | "whoosh-slow-soft" | "swish-hard" | "swish-medium" | "swish-soft" | "zip-in-hard" | "zip-in-medium" | "zip-in-soft" | "zip-out-hard" | "zip-out-medium" | "zip-out-soft" | "swipe-fast-firm" | "swipe-fast-soft" | "swipe-medium-firm" | "swipe-medium-soft" | "swipe-slow-firm" | "swipe-slow-soft" | "reverse-whoosh-long-soft" | "reverse-whoosh-long-strong" | "reverse-whoosh-medium-soft" | "reverse-whoosh-medium-strong" | "reverse-whoosh-short-soft" | "reverse-whoosh-short-strong" | "faller-1s-soft" | "faller-1s-strong" | "faller-2s-soft" | "faller-2s-strong" | "faller-4s-soft" | "faller-4s-strong" | "riser-1s-soft" | "riser-1s-strong" | "riser-2s-soft" | "riser-2s-strong" | "riser-4s-soft" | "riser-4s-strong" | "move-bounce" | "move-spin" | "move-spring" | "move-zoom-in" | "move-zoom-out" | "impact-deep-firm" | "impact-deep-hard" | "impact-deep-soft" | "impact-heavy-firm" | "impact-heavy-hard" | "impact-heavy-soft" | "impact-light-firm" | "impact-light-hard" | "impact-light-soft" | "impact-medium-firm" | "impact-medium-hard" | "impact-medium-soft" | "cinematic-drum-big" | "cinematic-drum-massive" | "cinematic-metal-big" | "cinematic-metal-massive" | "cinematic-slam-big" | "cinematic-slam-massive" | "cinematic-thunder-big" | "cinematic-thunder-massive" | "bass-808-long" | "bass-808-medium" | "bass-808-short" | "bass-rumble-long" | "bass-rumble-medium" | "bass-rumble-short" | "bass-sub-drop-long" | "bass-sub-drop-medium" | "bass-sub-drop-short" | "boom-drop-medium" | "boom-drop-soft" | "boom-drop-strong" | "boom-hit-medium" | "boom-hit-soft" | "boom-hit-strong" | "pop-large-bubble" | "pop-large-in" | "pop-large-out" | "pop-medium-bubble" | "pop-medium-in" | "pop-medium-out" | "pop-small-bubble" | "pop-small-in" | "pop-small-out" | "appear-burst" | "appear-dissolve" | "appear-flip-quick" | "appear-flip-slow" | "appear-materialise" | "appear-poof" | "transform-deflate" | "transform-empty" | "transform-fill" | "transform-grow" | "transform-inflate" | "transform-morph" | "transform-shrink" | "transform-stretch" | "click-button-firm" | "click-button-medium" | "click-button-soft" | "click-clap-firm" | "click-clap-medium" | "click-clap-soft" | "click-clip-firm" | "click-clip-medium" | "click-clip-soft" | "click-hover-firm" | "click-hover-medium" | "click-hover-soft" | "click-latch-firm" | "click-latch-medium" | "click-latch-soft" | "click-mouse-firm" | "click-mouse-medium" | "click-mouse-soft" | "click-rocker-firm" | "click-rocker-medium" | "click-rocker-soft" | "click-snap-firm" | "click-snap-medium" | "click-snap-soft" | "click-tap-firm" | "click-tap-medium" | "click-tap-soft" | "click-toggle-firm" | "click-toggle-medium" | "click-toggle-off-firm" | "click-toggle-off-medium" | "click-toggle-off-soft" | "click-toggle-on-firm" | "click-toggle-on-medium" | "click-toggle-on-soft" | "click-toggle-soft" | "keyboard-letter-firm" | "keyboard-letter-medium" | "keyboard-letter-soft" | "keyboard-return-firm" | "keyboard-return-medium" | "keyboard-return-soft" | "keyboard-space-firm" | "keyboard-space-medium" | "keyboard-space-soft" | "keyboard-typing-quick-long" | "keyboard-typing-quick-medium" | "keyboard-typing-quick-short" | "keyboard-typing-steady-long" | "keyboard-typing-steady-medium" | "keyboard-typing-steady-short" | "writing-chalk-draw" | "writing-chalk-tick" | "writing-chalk-write" | "writing-eraser" | "writing-highlighter" | "writing-marker-draw" | "writing-marker-tick" | "writing-marker-write" | "writing-pen-draw" | "writing-pen-tick" | "writing-pen-write" | "writing-pencil-draw" | "writing-pencil-tick" | "writing-pencil-write" | "writing-scribble" | "writing-wipe" | "phone-keypad" | "phone-ring-classic" | "phone-ring-modern" | "phone-vibrate-hand" | "phone-vibrate-table" | "mechanical-latch-heavy" | "mechanical-latch-light" | "mechanical-lock-heavy" | "mechanical-lock-light" | "mechanical-ratchet-heavy" | "mechanical-ratchet-light" | "mechanical-shutter-heavy" | "mechanical-shutter-light" | "mechanical-slider-heavy" | "mechanical-slider-light" | "mechanical-switch-heavy" | "mechanical-switch-light" | "foley-card-slide" | "foley-card-touch" | "foley-fabric-slide" | "foley-fabric-touch" | "foley-glass-slide" | "foley-glass-touch" | "foley-paper-slide" | "foley-paper-touch" | "foley-plastic-slide" | "foley-plastic-touch" | "foley-wood-slide" | "foley-wood-touch" | "props-book-close" | "props-box-open" | "props-doorbell" | "props-drip" | "props-page-turn" | "props-scissors" | "props-shop-bell" | "props-splash" | "props-tape" | "props-zip" | "notification-alert-clear" | "notification-alert-soft" | "notification-attention-clear" | "notification-attention-soft" | "notification-error-clear" | "notification-error-soft" | "notification-failure-deflate" | "notification-failure-fall" | "notification-failure-knock" | "notification-failure-low" | "notification-failure-minor" | "notification-failure-pluck" | "notification-failure-thud" | "notification-failure-wobble" | "notification-message-in-clear" | "notification-message-in-soft" | "notification-message-out-clear" | "notification-message-out-soft" | "notification-success-bubble" | "notification-success-chime" | "notification-success-clear" | "notification-success-ding-ding" | "notification-success-fanfare" | "notification-success-flourish" | "notification-success-pluck" | "notification-success-soft" | "notification-success-sparkle" | "notification-success-warm" | "tone-ding-high" | "tone-ding-low" | "tone-ding-mid" | "tone-step-1" | "tone-step-2" | "tone-step-3" | "tone-step-4" | "tone-step-5" | "shimmer-long-bright" | "shimmer-long-soft" | "shimmer-long-sparkle" | "shimmer-medium-bright" | "shimmer-medium-soft" | "shimmer-medium-sparkle" | "shimmer-short-bright" | "shimmer-short-soft" | "shimmer-short-sparkle" | "sting-airy-long" | "sting-airy-short" | "sting-bold-long" | "sting-bold-short" | "sting-bright-long" | "sting-bright-short" | "sting-minimal-long" | "sting-minimal-short" | "sting-playful-long" | "sting-playful-short" | "sting-tech-long" | "sting-tech-short" | "sting-warm-long" | "sting-warm-short" | "celebration-applause-big" | "celebration-applause-small" | "celebration-confetti" | "celebration-fireworks" | "celebration-popper" | "time-alarm" | "time-clock" | "time-clock-fast" | "time-countdown" | "time-stopwatch" | "time-timer" | "money-card-tap" | "money-coin-drop" | "money-coin-spin" | "money-coin-stack" | "money-coins-pour" | "money-notes" | "money-register" | "digital-blip-clear" | "digital-blip-subtle" | "digital-breach" | "digital-corrupt" | "digital-decrypt" | "digital-denied" | "digital-glitch-clear" | "digital-glitch-subtle" | "digital-hacker" | "digital-interference" | "digital-power-down" | "digital-power-up" | "digital-process-clear" | "digital-process-subtle" | "digital-radio" | "digital-scan-clear" | "digital-scan-subtle" | "digital-scramble" | "digital-signal-drop" | "digital-static" | "data-bar-grow" | "data-chart-reveal" | "data-countup-long" | "data-countup-medium" | "data-countup-short" | "data-decrease-long" | "data-decrease-medium" | "data-decrease-short" | "data-number-land" | "data-progress-long" | "data-progress-short" | "data-tick";
```

## Motion kit

### animate

#### `useEnter()`

Progress 0 → 1 (springs can overshoot slightly) starting at `delay`.

```ts
useEnter({ delay, spring: cfg, duration, easing }?: EnterOptions) => number
```

#### `useExit()`

Progress 0 → 1 of an exit that starts at `at`. Stays 0 when `at` is undefined.

```ts
useExit({ at, duration, easing }: { at?: Time | undefined; duration?: Time | undefined; easing?: EasingFn | undefined; }) => number
```

#### `usePress()`

Squash amount for a button press at `at`: 0 → 1 (pressed) → 0 over about 0.25s.
Use as `transform: scale(${1 - 0.06 * press})`.

```ts
usePress(at: Time | undefined, length?: Time) => number
```

#### `presetStyle()`

Style for preset motion at progress p (0 = hidden, 1 = in place).
`distance` is in px; the default scales with the format.

```ts
presetStyle(preset: Preset, p: number, distance?: number) => CSSProperties
```

#### `mergeMotion()`

Merge two style objects, concatenating transforms and filters instead of overwriting them.

```ts
mergeMotion(a: CSSProperties, b: CSSProperties) => CSSProperties
```

#### `<Animate>`

Wrap anything to give it an entrance (`in`, `delay`) and optionally an exit (`out`, `outAt`). The easiest way to animate custom components.

| Prop | Type | Default | Description |
|---|---|---|---|
| `in?` | `Preset` | `"up"` |  |
| `out?` | `Preset` | `"fade"` |  |
| `outAt?` | `Time` |  | When the exit starts. Omit to stay on screen. |
| `outDuration?` | `Time` | `"0.3s"` |  |
| `distance?` | `number` |  |  |
| `style?` | `CSSProperties` |  |  |
| `inline?` | `boolean` |  |  |
| `children?` | `ReactNode` |  |  |
| `delay?` | `Time` |  |  |
| `spring?` | `SpringConfig` |  | Spring physics (default: snappy). Ignored when `duration` is set. |
| `duration?` | `Time` |  | Use a fixed-length eased tween instead of a spring. |
| `easing?` | `EasingFn` |  |  |

#### `<Stagger>`

Animates each child in turn.

| Prop | Type | Default | Description |
|---|---|---|---|
| `each?` | `Time` | `"0.07s"` | Gap between children. |
| `delay?` | `Time` | `0` |  |
| `itemStyle?` | `CSSProperties` |  | Style for each wrapper (e.g. flex children). |
| `children?` | `ReactNode` |  |  |
| `in?` | `Preset` |  |  |
| `out?` | `Preset` |  |  |
| `outAt?` | `Time` |  | When the exit starts. Omit to stay on screen. |
| `outDuration?` | `Time` |  |  |
| `distance?` | `number` |  |  |
| `style?` | `CSSProperties` |  |  |
| `inline?` | `boolean` |  |  |
| `spring?` | `SpringConfig` |  | Spring physics (default: snappy). Ignored when `duration` is set. |
| `duration?` | `Time` |  | Use a fixed-length eased tween instead of a spring. |
| `easing?` | `EasingFn` |  |  |

#### `<Breathe>`

Slow, barely visible life for something that has finished arriving: a logo lockup on the
end card, a hero object between beats. Premium end cards keep breathing instead of
freezing. It isn't a beat: mid-video you still need something new every 0.75–1.5s.

| Prop | Type | Default | Description |
|---|---|---|---|
| `amount?` | `number` | `0.012` | Scale swing, as a fraction (0.012 = ±1.2%). Keep it small enough that nobody notices it directly. |
| `period?` | `Time` | `"3s"` | One full breath. |
| `float?` | `number` | `0.004` | Vertical float, as a fraction of the short side. |
| `delay?` | `Time` | `0` | When the breathing starts (fades in over one period, so it never jumps). |
| `style?` | `CSSProperties` |  |  |
| `inline?` | `boolean` |  |  |
| `children?` | `ReactNode` |  |  |

#### type `Preset`

```ts
export type Preset = "fade" | "up" | "down" | "left" | "right" | "pop" | "blur" | "scale" | "rise" | "none";
```

#### type `EnterOptions`

```ts
interface EnterOptions {
  delay?: Time;
  spring?: SpringConfig; // Spring physics (default: snappy). Ignored when `duration` is set.
  duration?: Time; // Use a fixed-length eased tween instead of a spring.
  easing?: EasingFn;
}
```

### theme

#### `<Theme>`

Provide brand tokens (fonts, colors, accents, radius) to everything inside. Nest a different Theme per scene for light/dark scenes.

| Prop | Type | Default | Description |
|---|---|---|---|
| `theme` | `ThemeTokens` |  |  |
| `children` | `ReactNode` |  |  |

#### `useTheme()`

Read the current brand tokens in your own components.

```ts
useTheme() => ThemeTokens
```

#### `useAccent()`

Accent for scene index i (cycles), for the one-accent-per-scene rhythm.

```ts
useAccent(i?: number) => string
```

#### `createTheme()`

Make a theme by overriding parts of a base (default: dark `defaultTheme`; `lightTheme` for light scenes).

```ts
createTheme(overrides: DeepPartial<ThemeTokens>, base?: ThemeTokens) => ThemeTokens
```

#### `defaultTheme`

```ts
defaultTheme: ThemeTokens
```

#### `lightTheme`

Light preset, in the style of the Notion, LangEase and Google Vids references.

```ts
lightTheme: ThemeTokens
```

#### type `ThemeTokens`

Brand tokens. Every kit component reads these, so one <Theme> restyles the whole video.
Use them in your own components too: `const t = useTheme()`.

```ts
interface ThemeTokens {
  fonts: { display: string; text: string; mono: string; };
  colors: { bg: string; fg: string; muted: string; surface: string; surfaceFg: string; surfaceMuted: string; border: string; accents: string[]; success: string; };
  radius: number; // Corner radius in px at a 1080 unit; components scale it with the format.
  displayTracking: number; // Text tracking for display type, in em.
}
```

### text

#### `<WordBuild>`

Headline that arrives word by word ("One → Endless → Endless creativity."), or letter by
letter with `split="char"`. Add `scatter` for words that gather from across the frame,
`flash` for an arrival color that settles, and `outStagger` to leave word by word.

| Prop | Type | Default | Description |
|---|---|---|---|
| `text` | `string` |  | Supports *accent*, "\n" for a line break, and a non-breaking space (U+00A0) to keep two words together. |
| `delay?` | `Time` | `0` |  |
| `stagger?` | `Time` | `"0.09s"` | Time between words (or letters, with `split="char"`). |
| `preset?` | `Preset` | `"rise"` |  |
| `split?` | `"word" \| "char"` | `"word"` | Animate word by word (default) or letter by letter. Letters suit wordmarks and one-word reveals. |
| `scatter?` | `number` | `0` | Words start scattered across the frame and fly into the line: 0 = off, 1 = spread over most of the frame. For an editorial hook: loose words gather into one sentence. |
| `gatherAt?` | `Time` |  | With `scatter`: words appear in their scattered spots, then all fly into the line at this time. Omit to let each word fly in as it appears. |
| `flash?` | `string` |  | Arrival color: each word (or letter) lands in this color and settles to its own color over `flashFor`. A fresh, warm accent without coloring the whole line. |
| `flashFor?` | `Time` | `"0.4s"` | How long the arrival color takes to settle. |
| `outAt?` | `Time` |  | Words leave at this time: all together, or one after another with `outStagger`. |
| `outPreset?` | `Preset` | `"blur"` |  |
| `outStagger?` | `Time` | `0` | Time between words leaving, in reading order. 0 = all together. |
| `seed?` | `string` | `"words"` |  |
| `size?` | `number` |  | Font size as a fraction of the format's short side (0.085 ≈ 92px at 1080). |
| `weight?` | `number` |  |  |
| `color?` | `string` |  |  |
| `accentColor?` | `string` |  | Color of `*accent*` words. Default: the scene accent. |
| `align?` | `"left" \| "right" \| "center"` |  |  |
| `font?` | `string` |  |  |
| `tracking?` | `number` |  |  |
| `lineHeight?` | `number` |  |  |
| `maxWidth?` | `string \| number` |  |  |
| `style?` | `CSSProperties` |  |  |

#### `<WordSwap>`

"One AI tool to [Ask → Find → Summarize → do it all.]" The slot's width eases between words.

| Prop | Type | Default | Description |
|---|---|---|---|
| `prefix?` | `string` |  | Fixed text before the swapping slot. Supports *accent*. |
| `words` | `ReactNode[]` |  | Words cycled through the slot; the last one stays. |
| `suffix?` | `string` |  |  |
| `each?` | `Time` | `"0.6s"` | How long each word stays. |
| `delay?` | `Time` | `0` |  |
| `size?` | `number` |  | Font size as a fraction of the format's short side (0.085 ≈ 92px at 1080). |
| `weight?` | `number` |  |  |
| `color?` | `string` |  |  |
| `accentColor?` | `string` |  | Color of `*accent*` words. Default: the scene accent. |
| `align?` | `"left" \| "right" \| "center"` |  |  |
| `font?` | `string` |  |  |
| `tracking?` | `number` |  |  |
| `lineHeight?` | `number` |  |  |
| `maxWidth?` | `string \| number` |  |  |
| `style?` | `CSSProperties` |  |  |

#### `<Typewriter>`

Types text with a human rhythm and a caret; plays a key click per character. Use for prompts, search boxes, chat input. Lasts about text.length / cps seconds.

| Prop | Type | Default | Description |
|---|---|---|---|
| `text` | `string` |  | Text to type. Supports *accent* spans. |
| `delay?` | `Time` | `0` |  |
| `cps?` | `number` | `20` | Characters per second (average; timing varies slightly per key, like a human). |
| `caret?` | `boolean` | `true` |  |
| `caretColor?` | `string` |  |  |
| `seed?` | `string` | `"type"` |  |
| `sfx?` | `boolean` | `true` | A soft key click per typed character. Default true. |
| `size?` | `number` |  | Font size as a fraction of the format's short side (0.085 ≈ 92px at 1080). |
| `weight?` | `number` |  |  |
| `color?` | `string` |  |  |
| `accentColor?` | `string` |  | Color of `*accent*` words. Default: the scene accent. |
| `align?` | `"left" \| "right" \| "center"` |  |  |
| `font?` | `string` |  |  |
| `tracking?` | `number` |  |  |
| `lineHeight?` | `number` |  |  |
| `maxWidth?` | `string \| number` |  |  |
| `style?` | `CSSProperties` |  |  |

#### `<BlurReveal>`

Characters sweep in left to right out of blur (the Peko look).

| Prop | Type | Default | Description |
|---|---|---|---|
| `text` | `string` |  |  |
| `delay?` | `Time` | `0` |  |
| `duration?` | `Time` | `"0.7s"` | Time for the sweep to cross the whole line. |
| `outAt?` | `Time` |  |  |
| `size?` | `number` |  | Font size as a fraction of the format's short side (0.085 ≈ 92px at 1080). |
| `weight?` | `number` |  |  |
| `color?` | `string` |  |  |
| `accentColor?` | `string` |  | Color of `*accent*` words. Default: the scene accent. |
| `align?` | `"left" \| "right" \| "center"` |  |  |
| `font?` | `string` |  |  |
| `tracking?` | `number` |  |  |
| `lineHeight?` | `number` |  |  |
| `maxWidth?` | `string \| number` |  |  |
| `style?` | `CSSProperties` |  |  |

#### `<Counter>`

Number that counts up with an ease-out ("1.0× → 1.4×", "93/100").

| Prop | Type | Default | Description |
|---|---|---|---|
| `from?` | `number` | `0` |  |
| `to` | `number` |  |  |
| `delay?` | `Time` | `0` |  |
| `duration?` | `Time` | `"0.9s"` |  |
| `decimals?` | `number` | `0` |  |
| `prefix?` | `string` | `""` |  |
| `suffix?` | `string` | `""` |  |
| `size?` | `number` |  | Font size as a fraction of the format's short side (0.085 ≈ 92px at 1080). |
| `weight?` | `number` |  |  |
| `color?` | `string` |  |  |
| `accentColor?` | `string` |  | Color of `*accent*` words. Default: the scene accent. |
| `align?` | `"left" \| "right" \| "center"` |  |  |
| `font?` | `string` |  |  |
| `tracking?` | `number` |  |  |
| `lineHeight?` | `number` |  |  |
| `maxWidth?` | `string \| number` |  |  |
| `style?` | `CSSProperties` |  |  |

#### `<Underline>`

Hand-drawn stroke that draws itself under inline content (Notion's "new").

| Prop | Type | Default | Description |
|---|---|---|---|
| `children` | `ReactNode` |  |  |
| `delay?` | `Time` | `0` |  |
| `duration?` | `Time` | `"0.45s"` |  |
| `color?` | `string` |  |  |
| `thickness?` | `number` | `0.09` |  |

#### `parseWords()`

Split text into words. `*word*` or `*several words*` marks accent words, "\n" forces a
line break, and a non-breaking space (\u00A0) keeps two words together on one line.

```ts
parseWords(text: string) => Token[]
```

#### `useTyped()`

Characters revealed per frame, with a human rhythm: small per-key jitter, pauses after punctuation.

```ts
useTyped(text: string, { delay, cps, seed }: { delay?: Time | undefined; cps?: number | undefined; seed?: string | undefined; }) => { chars: Token[]; count: number; done: boolean; typing: boolean; doneAt: number; t: number; charFrames: number[]; }
```

### camera

#### `<Camera>`

Moves over its children like a camera: each key starts a move at `at` toward `focus` (an <Anchor id>) with `fit` (anchor fills this fraction of the screen width) or `zoom`, plus 3D tilts. Put the cursor inside the same Camera.

| Prop | Type | Default | Description |
|---|---|---|---|
| `keys?` | `CameraKey[]` | `[]` |  |
| `children` | `ReactNode` |  |  |
| `perspective?` | `number` | `2200` | Perspective for 3D tilts, in px. |
| `style?` | `CSSProperties` |  |  |

#### `<Anchor>`

Marks an element the camera or cursor can target by id. Set protect to lint the entire box for cropping, including during zooms.

| Prop | Type | Default | Description |
|---|---|---|---|
| `id` | `string` |  |  |
| `protect?` | `boolean` |  |  |
| `children?` | `ReactNode` |  |  |
| `style?` | `CSSProperties` |  |  |
| `inline?` | `boolean` |  |  |

#### `useCameraZoom()`

Current camera zoom; use it to keep overlays (cursor, labels) a constant size on screen.

```ts
useCameraZoom() => number
```

#### `useAnchorRect()`

World-space rect of an anchor inside the nearest Camera (undefined until measured).

```ts
useAnchorRect(id: string) => AnchorRect | undefined
```

#### `useAnchors()`

All anchors measured by the nearest Camera, in world space.

```ts
useAnchors() => Record<string, AnchorRect>
```

#### type `CameraKey`

```ts
interface CameraKey {
  at: Time;
  focus?: string; // Center on an <Anchor id>. Overrides x/y.
  dx?: number; // Fraction of the anchor's size to offset the focus point, e.g. { dx: 0.3 }.
  dy?: number;
  fit?: number; // Zoom so the anchor fills this fraction of the screen's width (overrides zoom).
  arc?: number; // Bend the path perpendicular to travel. 0.15 bows by 15% of the distance at halfway.
  safeInset?: number; // Limit zoom to keep the focused box inside both axes at rest, before tilt. Fraction per edge, 0 to <0.5.
  duration?: Time;
  easing?: EasingFn;
  x?: number; // World point at screen center. Default: center of the stage.
  y?: number;
  zoom?: number;
  rotateX?: number;
  rotateY?: number;
  rotateZ?: number;
}
```

#### type `Pose`

```ts
interface Pose {
  x: number; // World point at screen center. Default: center of the stage.
  y: number;
  zoom: number;
  rotateX: number;
  rotateY: number;
  rotateZ: number;
}
```

#### type `AnchorRect`

```ts
interface AnchorRect {
  x: number;
  y: number;
  w: number;
  h: number;
}
```

### cursor

#### `<Cursor>`

Mouse cursor that glides along `path` (points or <Anchor> targets), presses on `click: true` with a ripple and click sound, and stays the same size while the Camera zooms. Pair with usePress(at) on the clicked element.

| Prop | Type | Default | Description |
|---|---|---|---|
| `path` | `CursorPoint[]` |  |  |
| `kind?` | `"arrow" \| "hand"` | `"arrow"` | "arrow" (macOS-like pointer) or "hand". |
| `size?` | `number` | `0.034` | Size as a fraction of the format's short side. |
| `color?` | `string` | `"#111"` |  |
| `fadeOutAt?` | `Time` |  | Fade in at the first point and out after the last. |
| `sfx?` | `boolean` | `true` | Click sound on each press. Default true. |

#### type `CursorPoint`

```ts
interface CursorPoint {
  at: Time;
  x?: number;
  y?: number;
  target?: string; // <Anchor id> to move to (its center, offset by dx/dy as a fraction of its size).
  dx?: number;
  dy?: number;
  click?: boolean; // Press when the cursor arrives.
  duration?: Time; // Travel time to this point. Default 0.55s.
}
```

### ai

#### `<Orb>`

Living gradient orb, for an assistant like Lena. Rotates slowly and breathes with `energy`.

| Prop | Type | Default | Description |
|---|---|---|---|
| `size?` | `number` | `0.12` | Diameter as a fraction of the format's short side. |
| `colors?` | `string[]` | `["#ff5f6d", "#ffc371", "#3ad59f", "#3b82f6", "#a855f7", "#ff5f6d"]` |  |
| `energy?` | `number` | `0` | 0–1: how much it pulses (e.g. while "speaking"). |
| `delay?` | `Time` | `0` |  |
| `style?` | `CSSProperties` |  |  |

#### `<ChatBubble>`

Chat message. role "user" = grey bubble on the right; "assistant" = plain text on the left. Enters with a pop.

| Prop | Type | Default | Description |
|---|---|---|---|
| `role?` | `"user" \| "assistant"` | `"user"` |  |
| `children` | `ReactNode` |  |  |
| `delay?` | `Time` | `0` |  |
| `size?` | `number` | `0.034` | Size of body text as a fraction of the short side. |
| `style?` | `CSSProperties` |  |  |

#### `<Thinking>`

"Thinking…" with a light shimmer sweeping across it.

| Prop | Type | Default | Description |
|---|---|---|---|
| `label?` | `string` | `"Thinking"` |  |
| `delay?` | `Time` | `0` |  |
| `size?` | `number` | `0.03` |  |
| `style?` | `CSSProperties` |  |  |

#### `<StatusCycle>`

Status line that swaps every `each` ("Scanning Notion… → Scanning Slack…").

| Prop | Type | Default | Description |
|---|---|---|---|
| `items` | `StatusItem[]` |  |  |
| `each?` | `Time` | `"0.6s"` |  |
| `delay?` | `Time` | `0` |  |
| `size?` | `number` | `0.03` |  |
| `style?` | `CSSProperties` |  |  |

#### `<StreamText>`

Answer that streams in word by word, each word fading up as it arrives.

| Prop | Type | Default | Description |
|---|---|---|---|
| `text` | `string` |  |  |
| `delay?` | `Time` | `0` |  |
| `wps?` | `number` | `14` |  |
| `size?` | `number` | `0.032` |  |
| `style?` | `CSSProperties` |  |  |

#### `<VoiceWave>`

Voice input bars driven by seeded noise; `level` 0–1 sets loudness.

| Prop | Type | Default | Description |
|---|---|---|---|
| `bars?` | `number` | `28` |  |
| `level?` | `number` | `1` |  |
| `delay?` | `Time` | `0` |  |
| `width?` | `number` | `0.32` |  |
| `height?` | `number` | `0.08` |  |
| `color?` | `string` |  |  |
| `style?` | `CSSProperties` |  |  |

#### type `StatusItem`

```ts
interface StatusItem {
  icon?: ReactNode;
  text: string;
}
```

### payoff

#### `<Checklist>`

Steps that tick off one by one ("Building backend ✓ → Designing frontend ✓ …").

| Prop | Type | Default | Description |
|---|---|---|---|
| `items` | `ChecklistItem[]` |  |  |
| `delay?` | `Time` | `0` |  |
| `size?` | `number` | `0.034` |  |
| `style?` | `CSSProperties` |  |  |

#### `<CheckCircle>`

Check mark that draws itself inside a filled circle.

| Prop | Type | Default | Description |
|---|---|---|---|
| `at?` | `Time` | `0` |  |
| `size?` | `number` | `0.03` |  |
| `color?` | `string` |  |  |
| `sfx?` | `boolean` | `true` |  |

#### `<Spinner>`

Spinner for work in progress (deterministic rotation).

| Prop | Type | Default | Description |
|---|---|---|---|
| `size?` | `number` | `0.026` |  |
| `color?` | `string` |  |  |

#### `<ProgressBar>`

Progress bar that fills from `from` to `to` (0–100) with an optional counting label.

| Prop | Type | Default | Description |
|---|---|---|---|
| `from?` | `number` | `0` |  |
| `to?` | `number` | `100` |  |
| `delay?` | `Time` | `0` |  |
| `duration?` | `Time` | `"1s"` |  |
| `width?` | `number` | `0.5` |  |
| `label?` | `boolean` | `true` |  |
| `color?` | `string` |  |  |
| `style?` | `CSSProperties` |  |  |

#### `<Toast>`

Notification-style toast that springs in ("Your app is ready!").

| Prop | Type | Default | Description |
|---|---|---|---|
| `children` | `ReactNode` |  |  |
| `icon?` | `ReactNode` |  |  |
| `delay?` | `Time` | `0` |  |
| `outAt?` | `Time` |  |  |
| `size?` | `number` | `0.034` |  |
| `style?` | `CSSProperties` |  |  |
| `sfx?` | `boolean` | `true` |  |

#### `<Confetti>`

Seeded confetti burst from a point (fraction of the stage). Pure physics per frame.

| Prop | Type | Default | Description |
|---|---|---|---|
| `at?` | `Time` | `0` |  |
| `count?` | `number` | `70` |  |
| `x?` | `number` | `0.5` |  |
| `y?` | `number` | `0.5` |  |
| `colors?` | `string[]` |  |  |
| `spread?` | `number` | `1` |  |
| `seed?` | `string` | `"confetti"` |  |
| `sfx?` | `boolean` | `true` |  |

#### type `ChecklistItem`

```ts
interface ChecklistItem {
  label: ReactNode;
  doneAt: Time; // When this item completes.
}
```

### layout

#### `<ScatterGather>`

Chaos → order. Items pop in at scattered spots (notifications, logos, tools), then all get
sucked into one point, where you put the product's mark. Items are measured, so the default
layout never overlaps them or cuts them off, in any format.

| Prop | Type | Default | Description |
|---|---|---|---|
| `children` | `ReactNode` |  |  |
| `delay?` | `Time` | `0` | When the first item appears; the rest follow every `each`. |
| `each?` | `Time` | `"0.18s"` |  |
| `positions?` | `[number, number][]` |  | Positions as fractions of the stage [x, y]. Default: seeded, spread across the frame. |
| `gatherAt?` | `Time` |  | When everything is pulled to the gather point. Omit to keep the chaos. |
| `gatherTo?` | `[number, number]` | `[0.5, 0.5]` | Gather point as fractions of the stage. |
| `gatherDuration?` | `Time` | `"0.6s"` |  |
| `tilt?` | `number` | `7` | Max random tilt in degrees. |
| `padding?` | `number` | `0.06` | Space kept free at the frame edges and between items, as a fraction of the short side. |
| `seed?` | `string` | `"scatter"` |  |
| `sfx?` | `boolean` | `true` | Pop per item and a whoosh on the gather. Default true. |

#### `scatterLayout()`

Default scatter layout in px: jittered grid points, then pushed apart until no two items
overlap and every item sits fully inside the frame. Deterministic (seeded, fixed iterations).

```ts
scatterLayout(sizes: Size[], W: number, H: number, pad: number, seed: string) => [number, number][]
```

#### `<Carousel3D>`

Cards on a 3D arc; the focused one faces the camera (the SaaS and Peko feature fans).

| Prop | Type | Default | Description |
|---|---|---|---|
| `children` | `ReactNode` |  |  |
| `focus?` | `{ at: Time; index: number; }[]` | `[{ at: 0, index: 0 }]` | Focused card over time: [{ at, index }]. The index can be fractional mid-move. |
| `spacing?` | `number` | `0.34` | Horizontal spacing as a fraction of the short side. |
| `angle?` | `number` | `32` |  |
| `depth?` | `number` | `0.22` |  |
| `delay?` | `Time` | `0` |  |
| `moveDuration?` | `Time` | `"0.6s"` |  |

#### `<SplitPanel>`

UI crop next to a solid-color panel (Notion's chat + mascot on blue). Stacks in vertical
formats instead of shrinking.

| Prop | Type | Default | Description |
|---|---|---|---|
| `main` | `ReactNode` |  | Main content (UI crop). |
| `side` | `ReactNode` |  | Side content (mascot, orb, big icon) on a solid color. |
| `sideColor?` | `string` | `"#1f6feb"` |  |
| `ratio?` | `number` | `0.38` | Fraction of the frame the side panel takes. |
| `sideAt?` | `"left" \| "right"` | `"right"` | Which side the panel is on in landscape. In vertical it always goes on top. |
| `delay?` | `Time` | `0` |  |
| `mainBg?` | `string` | `"transparent"` |  |

#### `<Isolate>`

One UI element, big, alone, in the middle of the frame (the SaaS "Generate" button and the
Google Vids prompt box). It scales up from `from` with a soft shadow.

| Prop | Type | Default | Description |
|---|---|---|---|
| `children` | `ReactNode` |  |  |
| `delay?` | `Time` | `0` |  |
| `from?` | `number` | `0.7` |  |
| `scale?` | `number` | `1` |  |
| `outAt?` | `Time` |  |  |
| `style?` | `CSSProperties` |  |  |

#### `<Center>`

Centers its children in the frame (a flex column with gap).

| Prop | Type | Default | Description |
|---|---|---|---|
| `children` | `ReactNode` |  |  |
| `gap?` | `number` | `0.03` |  |
| `style?` | `CSSProperties` |  |  |

#### `<FlashCuts>`

Rapid-fire montage: hard cuts through many full-frame shots, a few frames each (one mascot
in twelve styles in two seconds). Use it once per video, for range ("one character, twelve
looks", "every kind of team"), right after a line that sets it up. Keep the subject in the
same place in every shot.

| Prop | Type | Default | Description |
|---|---|---|---|
| `children` | `ReactNode` |  | One full-frame shot per child, shown in order. |
| `each?` | `Time` | `"0.15s"` | How long each shot stays. 4–5 frames (0.13–0.17s) reads as a rapid-fire montage. |
| `delay?` | `Time` | `0` |  |
| `hold?` | `boolean` | `true` | Keep the last shot on screen after the montage. Default true. |
| `sfx?` | `boolean` | `true` | A soft tick on every cut. Default true. |

### devices

#### `<Phone>`

Generic modern phone: 19.5:9 screen, thin bezel, camera pill. The screen's logical size is
393×852 pt and children lay out in those units, then everything is scaled to `size`.

| Prop | Type | Default | Description |
|---|---|---|---|
| `children?` | `ReactNode` |  |  |
| `media?` | `string` |  | Screenshot or video URL used as the screen when there are no children. |
| `size?` | `number` | `0.78` | Height as a fraction of the frame height (Phone) or width as a fraction of the frame width (Browser). |
| `style?` | `CSSProperties` |  |  |
| `screenStyle?` | `CSSProperties` |  |  |
| `dark?` | `boolean` | `false` |  |

#### `<Browser>`

Desktop browser window with a minimal toolbar. Children lay out at 1440×900 CSS px.

| Prop | Type | Default | Description |
|---|---|---|---|
| `children?` | `ReactNode` |  |  |
| `media?` | `string` |  | Screenshot or video URL used as the screen when there are no children. |
| `size?` | `number` | `0.72` | Height as a fraction of the frame height (Phone) or width as a fraction of the frame width (Browser). |
| `style?` | `CSSProperties` |  |  |
| `screenStyle?` | `CSSProperties` |  |  |
| `url?` | `string` | `""` |  |
| `dark?` | `boolean` | `false` |  |

#### `<StatusBar>`

Status bar for a Phone screen (time, signal, battery), drawn in screen units.

| Prop | Type | Default | Description |
|---|---|---|---|
| `time?` | `string` | `"9:41"` |  |
| `color?` | `string` | `"#000"` |  |

### backgrounds

#### `<MeshGradient>`

Slowly drifting color blobs. Uses round radial gradients sized in px, so blobs stay
circles in 9:16 instead of stretching. Cheap to render (no CSS blur filter).

| Prop | Type | Default | Description |
|---|---|---|---|
| `colors?` | `string[]` | `["#ff7a18", "#e0245e", "#3a5bff", "#18b46b"]` |  |
| `base?` | `string` | `"#07070b"` |  |
| `speed?` | `number` | `1` | Drift speed; 1 is a slow, calm drift. |
| `scale?` | `number` | `0.55` | Blob size relative to the frame's long side. |
| `seed?` | `string` | `"mesh"` |  |
| `style?` | `CSSProperties` |  |  |

#### `<Solid>`

Flat color fill.

| Prop | Type | Default | Description |
|---|---|---|---|
| `color` | `string` |  |  |
| `style?` | `CSSProperties` |  |  |

#### `<Spotlight>`

Soft spotlight vignette that keeps the eye on the center.

| Prop | Type | Default | Description |
|---|---|---|---|
| `color?` | `string` | `"rgba(255,255,255,0.10)"` |  |
| `style?` | `CSSProperties` |  |  |

#### `<Grain>`

Static paper grain over the whole frame: a tactile, printed feel for warm off-white
backgrounds. Put it last in a scene so it sits on top. It doesn't move,
so it never hides a dead hold from you or from lint.

| Prop | Type | Default | Description |
|---|---|---|---|
| `opacity?` | `number` | `0.07` | Strength, 0–1. 0.05–0.1 reads as paper; more looks dirty. |
| `size?` | `number` | `0.24` | Grain size: the noise tile's width as a fraction of the short side. |
| `blend?` | `MixBlendMode` | `"multiply"` | How the grain mixes with what's under it. "multiply" for light backgrounds, "screen" or "overlay" for dark ones. |
| `seed?` | `number` | `3` |  |

### sticker

#### `<Sticker>`

Die-cut sticker that slaps onto the frame: it drops in from slightly above the camera,
lands with a small overshoot and its shadow tightens as it sticks. Use several with
staggered delays for a collage ending; `flip` adds the peel-and-flip moment.

  <Sticker delay={beat(0)} rotate={-8}><Logo /></Sticker>
  <Sticker delay={beat(0.5)} rotate={6} flip><Badge /></Sticker>

| Prop | Type | Default | Description |
|---|---|---|---|
| `children` | `ReactNode` |  | The printed side: a logo, a badge, an illustration, a wordmark. Transparent PNG/SVG shapes get a die-cut outline that follows their shape. |
| `delay?` | `Time` | `0` | When the sticker starts flying in; it lands about 0.15s later. |
| `rotate?` | `number` | `0` | Resting tilt in degrees. Vary it per sticker (−12…12) so a collage looks hand-placed. |
| `border?` | `number` | `0.008` | Width of the die-cut border as a fraction of the short side. 0 for none. |
| `borderColor?` | `string` | `"#fff"` |  |
| `flip?` | `boolean` | `false` | Land with the blank back facing up, then flip to the printed side, like peeling a sticker off its sheet. |
| `shadow?` | `number` | `1` | Shadow strength 0–1. The shadow is big while the sticker is in the air and tight once it's stuck. |
| `sfx?` | `boolean` | `true` | A soft tap when it lands. Default true. |
| `style?` | `CSSProperties` |  |  |

### series

#### `<Series>`

Scenes back to back. Children: <Series.Scene duration> and <Series.Transition kind duration> between them. Transitions overlap the scenes around them. Use seriesDuration(timeline, fps) for the composition length.

| Prop | Type | Default | Description |
|---|---|---|---|
| `children` | `ReactNode` |  |  |

#### `planSeries()`

Compute scene start frames. In duration mode each transition overlaps the two scenes around
it. In beat mode each scene starts on its first beat and the outgoing scene is extended by
the transition, so cuts land exactly on the beat.

```ts
planSeries(children: ReactNode, fps: number, grid?: BeatGrid | null | undefined) => { scenes: Plan[]; total: number; }
```

#### `seriesDuration()`

Total length in seconds of a Series' children (use it for the composition duration). Pass the grid for beat-placed scenes.

```ts
seriesDuration(children: ReactNode, fps: number, grid?: BeatGrid | null | undefined) => number
```

#### `useSceneBeats()`

Beat timing inside a Series scene: `beat(k)` is the frame (relative to the scene start) of
the k-th beat of this scene. Fractions work (beat(1.5) is the "and" after beat 1). Without
music it assumes 120 BPM, so timings still feel musical.

  const beat = useSceneBeats();
  <WordBuild delay={beat(0)} stagger={beat(0.5)} />
  <Cursor path={[{ at: 0, … }, { at: beat(3), target: "buy", click: true }]} />

```ts
useSceneBeats() => (k: number) => number
```

#### type `TransitionKind`

```ts
export type TransitionKind = "shared" | "cut" | "crossfade" | "blurScale" | "push" | "pushUp" | "whip" | "zoom" | "reveal";
```

### endcard

#### `<EndCard>`

Closing card that builds up in about 1.5s: logo → title → chips → badges → URL.
Something new arrives every few frames, so it never reads as a static slide.

| Prop | Type | Default | Description |
|---|---|---|---|
| `logo?` | `ReactNode` |  |  |
| `title?` | `string` |  | Headline; supports *accent*. |
| `subtitle?` | `string` |  |  |
| `chips?` | `ReactNode[]` | `[]` |  |
| `badges?` | `ReactNode[]` | `[]` | Store badges or buttons (pass official badge images for your own app). |
| `url?` | `string` |  |  |
| `delay?` | `Time` | `0` |  |
| `accentColor?` | `string` |  | Color of *accent* words in the title. Default: dimmed foreground, readable on any background. |

#### `<Chip>`

Small rounded label ("iPhone", "Web", "ChatGPT").

| Prop | Type | Default | Description |
|---|---|---|---|
| `children` | `ReactNode` |  |  |
| `icon?` | `ReactNode` |  |  |
| `size?` | `number` | `0.028` |  |
| `style?` | `CSSProperties` |  |  |

### direction

#### `<MotionTheme>`

Set the timing, tracking and tilt of KineticText. Read the matching camera curve and arc with useMotionDirection().

| Prop | Type | Default | Description |
|---|---|---|---|
| `direction` | `"precision" \| "editorial" \| "spatial" \| "playful"` |  |  |
| `children` | `ReactNode` |  |  |

#### `useMotionDirection()`

Current motion preset. For a camera key use { easing: preset.move, arc: preset.arc }.

```ts
useMotionDirection() => { readonly duration: 0.52; readonly stagger: 0.026; readonly tracking: -0.045; readonly ease: EasingFn; readonly move: EasingFn; readonly arc: 0; readonly tilt: 0; } | { readonly duration: 0.76; readonly stagger: 0.045; readonly tracking: -0.065; readonly ease: EasingFn; readonly move: EasingFn; readonly arc: 0; readonly tilt: 0; } | { readonly duration: 0.68; readonly stagger: 0.032; readonly tracking: -0.05; readonly ease: EasingFn; readonly move: EasingFn; readonly arc: 0.13; readonly tilt: 7; } | { readonly duration: 0.6; readonly stagger: 0.04; readonly tracking: -0.035; readonly ease: EasingFn; readonly move: EasingFn; readonly arc: -0.18; readonly tilt: -9; }
```

#### `<KineticText>`

Short masked headlines. Words wrap as units. Character mode preserves grapheme clusters. For connected scripts use words.

| Prop | Type | Default | Description |
|---|---|---|---|
| `text` | `string` |  |  |
| `size?` | `number` | `.1` | Fraction of the short side. |
| `split?` | `"words" \| "characters"` | `"words"` |  |
| `delay?` | `Time` | `0` |  |
| `duration?` | `Time` |  | Per word or character. |
| `stagger?` | `Time` |  |  |
| `easing?` | `EasingFn` |  |  |
| `color?` | `string` |  |  |
| `tracking?` | `[number, number]` |  | Start and end values in em. |
| `weight?` | `number \| [number, number]` | `700` | A pair animates a variable font's weight. |

#### type `MotionDirection`

```ts
export type MotionDirection = keyof typeof directions;
```

### shared

#### `<SharedElement>`

Match one axis-aligned box per id in neighboring Series scenes with kind="shared". Set dimensions on style and animate inside the wrapper.

| Prop | Type | Default | Description |
|---|---|---|---|
| `id` | `string` |  |  |
| `style?` | `CSSProperties` |  |  |
| `children` | `ReactNode` |  |  |

## Fonts (import from "fastmotion/fonts")

### index

#### `loadFont()`

Load a bundled or custom font. Returns a CSS font-family value to use in styles.

```ts
loadFont(f: BundledFont | CustomFont | "inter" | "geist" | "geistMono" | "manrope" | "dmSans" | "plusJakartaSans" | "spaceGrotesk" | "instrumentSans" | "instrumentSerif" | "jetbrainsMono" | "figtree" | "outfit" | "bricolageGrotesque") => string
```

#### type `BundledFont`

```ts
interface BundledFont {
  family: string; // CSS family name the
  fallback: string; // Fallback stack appended after the family.
  load: () => Promise<unknown>; // Dynamic import of the font's CSS, so only the fonts you use are loaded.
  weights: number[]; // Weights to warm up, so the first frame using them is already correct.
  italic?: boolean; // Also warm up the italic of each weight.
}
```

#### type `CustomFont`

```ts
interface CustomFont {
  family: string;
  src: string; // URL of a .woff2/.woff/.ttf file. Use new URL("./file.woff2", import.meta.url).href.
  weight?: string; // A single weight ("700") or a variable range ("100 900"). Default "100 900".
  style?: "normal" | "italic";
  fallback?: string;
}
```

#### `fonts`

Curated, open-source (SIL OFL) fonts that suit product motion.

```ts
fonts: { inter: BundledFont; geist: BundledFont; geistMono: BundledFont; manrope: BundledFont; dmSans: BundledFont; plusJakartaSans: BundledFont; spaceGrotesk: BundledFont; instrumentSans: BundledFont; instrumentSerif: BundledFont; jetbrainsMono: BundledFont; figtree: BundledFont; outfit: BundledFont; bricolageGrotesque: BundledFont; }
```

#### type `FontName`

```ts
export type FontName = keyof typeof fonts;
```
