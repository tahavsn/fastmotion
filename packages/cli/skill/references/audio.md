# Music, beats and sound effects

## Choosing music

- **Tempo** sets the cutting rhythm. 110–128 BPM suits most launches (one beat ≈ 0.5s, so cuts every 2–3 beats feel brisk). 85–100 BPM feels calm and premium. Above 140, cut on every other beat.
- **Shape:** a track that builds, with a clear downbeat. Avoid long ambient intros. If the energy starts late, use `audio.offset` to start later in the track.
- **Rights:** use music the user owns or has licensed, or openly licensed music from Openverse (below). fastmotion bundles no music. `npx fastmotion demo-track assets/track.m4a --bpm 120 --bars 16` makes a synthesized placeholder beat for drafts. Tell the user it's a placeholder.

### Openly licensed music (Openverse)

[Openverse](https://openverse.org) searches openly licensed audio from Freesound, Jamendo, Wikimedia Commons and others. fastmotion searches it for licences a video can use with no strings beyond credit: CC0, public domain and CC BY. Non-commercial (NC), no-derivatives (ND) and share-alike (SA) works are left out, because a cut, mixed launch video is a commercial derivative.

```bash
npx fastmotion find-audio "upbeat electronic 120 bpm"        # id, length, licence, title, creator, tags
npx fastmotion get-audio <id>                                # → assets/music/<title>.mp3 + .beats.json + CREDITS.md
npx fastmotion get-audio <id> --name launch                  # → assets/music/launch.mp3
```

- Search with mood, genre and tempo words ("calm piano", "lofi 90 bpm", "corporate uplifting"). Many hits are loops of 30–60 s, fine for a short social cut; for 30 s and up, check the length column.
- You can't hear it. Give the user the top 2–3 picks with their source pages and let them choose, or say which one you picked and why.
- `get-audio` detects the beats; run `npx fastmotion beats <file> --check` if the grid sounds off.
- **Credit is required for CC BY and always given.** Every download is added to `CREDITS.md` (title, creator, licence, source, via Openverse). At hand-off, give the user those lines for the video's description.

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

fastmotion bundles 320 sound effects ([SFX Kit](https://github.com/wyzowl/sfx-kit) by Wyzowl, CC0). `references/sounds.md` lists every one with what it's for and what to avoid. Use them first. When none of them is the sound a moment needs (a card landing on wood, a camera shutter, footsteps, rain), make one or find one:

```bash
npx fastmotion make-sound "a soft thump when a card lands" --name land   # earshot renders it → assets/sfx/land.wav
npx fastmotion make-sound "a breath of air rising" --name rise --dur 2
npx fastmotion find-audio "paper slide" --sfx                            # or a real recording from Openverse
npx fastmotion get-audio <id> --name paper                               # → assets/sfx/paper.mp3
```

- **`make-sound`** runs [earshot](https://github.com/Leonxlnx/earshot) (MIT, by Leonxlnx): it reads the words, picks the best of its 922 sound designs (most learned from public-domain recordings) and renders a new take in code. It prints the design it chose, alternatives and the words it didn't follow; ask again with other words ("softer", "drier", "heavier") rather than guessing ids. It needs Python and [uv](https://docs.astral.sh/uv/) (or `pip install earshot`); the first run takes about 30 s to set up.
- Name the thing and the job first ("a door falling shut when the panel appears"), then feelings and material. earshot's film sounds are small real actions, not instruments: they suit the low, soft sound design premium films use.
- It prints the line to register the sound, with its **sync point** (the peak), so `cue("land", frame)` lands the thump on that frame:

```tsx
audio: { sfx: { sounds: {
  land: { src: new URL("./assets/sfx/land.wav", import.meta.url).href, sync: 0.01 },
} } },
```

- A downloaded recording plays from its first sample unless you give it a `sync` (the second of its hit). Trim long recordings with ffmpeg first.
- Both commands add the credit to `CREDITS.md`.

### How premium films use sound

Apple, Google and Notion launch films are **music-first**. The score carries the energy; sound effects sit quietly under it and mark only cause and effect: a click that makes something happen, a thing landing, a task done, the one big reveal. Viewers should feel them, not notice them. A sound on every element is what makes a video sound cheap. (Typing is the exception: soft, dry key clicks in sync with the letters read as the product working.)

- **Per scene:** at most 2–3 sounds, on the actions that matter.
- **Per video:** one build-and-land moment (a `riser` or `reverse` into the reveal, then `boom` or `sub`), and one `sting` on the logo or end card. Not on every scene.
- **Calm or premium brands:** use the `soft` variants (the short names already are). Save `hard`, `strong`, `cinematic-*` and `bass-808-*` for loud, energetic edits.

### What plays by default

| Moment | Short name → sound | Emitted by |
|---|---|---|
| Cursor click | `click` → `click-mouse-soft` | `Cursor` points with `click: true` |
| Typing | `key` → a short, dry synthesized keypress | `Typewriter`, one per character |
| Something appears | `pop` → `pop-small-in` | `Toast`, each `ScatterGather` item |
| Check mark | `tick` → `click-toggle-on-soft` | `CheckCircle`, `Checklist` items |
| Scene transition | `whoosh` → `whoosh-medium-soft`, `swish` → `whoosh-fast-soft` | `whip`/`reveal`, and `push`/`pushUp`/`zoom` transitions; `ScatterGather` gather |
| Celebration | `success` → `notification-success-soft` | `Confetti` |

Other short names: `typing` / `typing-quick` (a typing bed; give the cue a `length` to trim it), `tap`, `toggle`, `swipe`, `riser`, `reverse`, `boom`, `sub`, `shimmer`, `sting`. Any library id works too: `cue("sting-tech-short", f)`.

### Placing sounds: cue the moment

A cue's frame is **the moment the sound meets**: the click, the landing, the peak of a move, the reveal. Every library sound knows its sync point and starts early by it. So a 2s riser cued on the reveal frame starts 2s before and lands on it:

```tsx
const cue = useCue();
const beat = useSceneBeats();
cue("riser", beat(4));                       // builds into the downbeat of the reveal
cue("boom", beat(4), { volume: 0.7 });       // the reveal lands
cue("typing", beat(1), { length: beat(3) - beat(1) });   // a typing bed cut to fit
cue("shimmer", beat(5), { volume: 0.5 });
```

- **Moves:** put whooshes at the middle of the move (the fastest point). Transitions do this for you.
- **Rate:** `rate` changes speed and pitch together; stay within about 0.85–1.2 so it still sounds natural.
- **On the beat:** big moments (reveal, logo) belong on a bar start, where the music already lands.

### Voice

A spoken line (a user talking to the product, an assistant's reply, narration) goes on the voice bus: register the clips, then cue them where they start. The music glides down about 12 dB for as long as each clip plays, and SFX volume doesn't touch them.

```tsx
audio: {
  src: trackUrl, beats,
  voice: { sounds: { user: new URL("./assets/voice/user.wav", import.meta.url).href,
                     lena: new URL("./assets/voice/lena.wav", import.meta.url).href } },
},
// in the scene
cue("user", beat(1.5));
cue("lena", beat(15.5));
```

- **Level** every clip to about −18 LUFS first (`ffmpeg -af loudnorm=I=-18:TP=-2`), or the lines won't match.
- **Scene length follows the voice.** A spoken line takes far longer than the same words streaming on screen; measure the clip and give the scene the beats it needs.
- **Make visuals follow the voice:** `npx fastmotion envelope assets/voice/lena.wav` writes `lena.envelope.json` (`levels`: one 0–1 value per frame). Import it and drive an orb, a waveform or a speaker highlight with `env.levels[frame - lineStart] ?? 0`.
- Pace streamed text to the recording: words ÷ speaking seconds = `wps`.

### Controls

- **Mute one:** pass `sfx={false}` to the component (on a transition: `<Series.Transition sfx={false} />`, or `sfx="pop"` to change its sound).
- **Mute all:** `audio: { sfx: false }` (voice clips still play). **Level:** `audio: { sfx: { volume: 0.5 } }` (default 0.7).
- **Your own sound:** `audio: { sfx: { sounds: { click: new URL("./assets/click.wav", import.meta.url).href } } }`. This overrides the library sound with that name, or adds a new name. A plain URL plays from its first sample; `{ src, sync: 0.12 }` starts it 0.12 s early so that moment lands on the cue frame.
- The mix ducks the music about 3 dB under effects (about 12 dB under voice) and fades it out over the last `fadeOut` seconds.
- **Balance:** effects should be heard. If a busy track buries them, lower `audio.volume` (try 0.35–0.5) rather than raising each cue; mastering brings the overall level back.
- **Loudness:** the final mix is mastered to −14 LUFS (the usual web and social target) with a −3 dBFS limiter, so videos aren't quiet next to others. Set `audio.loudness` to another LUFS value, or `false` to skip mastering.
- The studio preview plays the music only; sound effects are mixed in at render.
