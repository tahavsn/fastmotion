# Music, beats and sound effects

## Choosing music

- **Tempo** sets the cutting rhythm. 110–128 BPM suits most launches (one beat ≈ 0.5s, so cuts every 2–3 beats feel brisk). 85–100 BPM feels calm and premium. Above 140, cut on every other beat.
- **Shape:** a track that builds, with a clear downbeat. Avoid long ambient intros. If the energy starts late, use `audio.offset` to start later in the track.
- **Rights:** use music the user owns or has licensed. fastmotion bundles no music. `npx fastmotion demo-track assets/track.m4a --bpm 120 --bars 16` makes a synthesized placeholder beat for drafts. Tell the user it's a placeholder.

## Beats

```bash
npx fastmotion beats assets/track.mp3          # → assets/track.beats.json  (BPM, beats, downbeats)
npx fastmotion beats assets/track.mp3 --check  # also writes track.beats-check.wav: clicks on every beat, high tick on bar starts
```

```tsx
import beatsJson from "./assets/track.beats.json";
import trackUrl from "./assets/track.mp3";
import { beatGrid, type BeatsData } from "fastmotion";

const beats = beatsJson as BeatsData;
const grid = beatGrid(beats, 30);      // beat(i), bar(i), span(a, b), seconds(a, b), snap(frame), inBar(i)

defineComposition({
  …,
  durationInFrames: grid.beat(48),     // exactly 48 beats
  audio: { src: trackUrl, beats, volume: 0.8, offset: 0, fadeOut: 1.2 },
});
```

- **Scenes on the grid:** `<Series.Scene beats={[10, 20]}>` starts exactly on beat 10.
- **Inside a scene:** `const beat = useSceneBeats(); beat(1.5)` is the frame of the "and" after beat 1, relative to the scene.
- **Reactive pulses:** `useBeat()` returns `{ index, inBar, since, progress, hit(decay) }`; `hit()` is 1 on the beat and decays.
- **Bars:** 4 beats each, and `grid.bar(n)` gives its frame. Big story turns (reveal, end card) feel best on a bar start.
- **If the detected BPM is double or half the feel** (it happens with busy hi-hats), it's still a valid grid. Use every other beat, or scale the scene beat counts.

**Changing the track:** copy it in, run `beats`, update the two imports. Scenes keep their beat ranges, so they re-time automatically. Review again afterwards, because a slower track makes every scene longer.

## Sound effects

They're on by default and come from the kit, synthesized and subtle:

| Sound | Emitted by |
|---|---|
| `click` | `Cursor` when a point has `click: true` |
| `key` | `Typewriter`, per character |
| `pop` | `Toast`, each `ScatterGather` item |
| `tick` | `CheckCircle` (and `Checklist` items) |
| `whoosh` | `ScatterGather` gather, `whip` and `reveal` transitions |
| `swish` | `push`, `pushUp` and `zoom` transitions |
| `success` | `Confetti` |

- **Mute one:** pass `sfx={false}` to the component (on a transition: `<Series.Transition sfx={false} />`, or `sfx="pop"` to change its sound).
- **Mute all:** `audio: { sfx: false }`. **Level:** `audio: { sfx: { volume: 0.5 } }` (default 0.7).
- **Your own sound:** `audio: { sfx: { sounds: { click: new URL("./assets/click.wav", import.meta.url).href } } }`. This overrides the built-in, or adds a new name.
- **From your own components:** `const cue = useCue(); cue("pop", frameRelativeToScene, { volume: 0.6, rate: 1.1 })`.
- The mix ducks the music about 3 dB under effects and fades it out over the last `fadeOut` seconds.
- **Loudness:** the final mix is mastered to −14 LUFS (the usual web and social target) with a −3 dBFS limiter, so videos aren't quiet next to others. Set `audio.loudness` to another LUFS value, or `false` to skip mastering.

Taste: effects should be felt, not noticed. Keep them on cause-and-effect moments (click, done, arrival) and transitions. For quiet, premium pieces, try `sfx: { volume: 0.4 }` or mute the typing.
