# Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `Could not launch Chromium … Executable doesn't exist` | Playwright's browser isn't downloaded | `npx fastmotion doctor --fix` (once per machine) |
| `Could not start ffmpeg` | ffmpeg not installed | macOS `brew install ffmpeg`; Ubuntu `sudo apt install ffmpeg`; Windows `winget install ffmpeg` |
| `Composition did not mount within 60s` + an error | The composition throws on load | Read the error. Usually a wrong import path or name, a JSON or asset import that doesn't exist, or an exception in a component |
| `… must default-export defineComposition({...})` | Missing default export | `export default defineComposition({ … })` in the entry file |
| `delayRender timed out … waiting for: font X` | A font file didn't load | Check the `src` URL. Use `new URL("./assets/font.woff2", import.meta.url).href`; for bundled fonts use `fonts.<name>` |
| A font looks like Times / serif | No `fontFamily` set on that element (device screens default to sans-serif) | Set `fontFamily: t.fonts.text` from `useTheme()` |
| `<Series.Scene beats> needs a beat grid` | Scenes use `beats` but the composition has no `audio.beats` | Add `audio: { src, beats }` (run `npx fastmotion beats`), or use `duration` on every scene |
| `give every scene beats or every scene duration` | Mixed modes in one Series | Pick one mode per Series |
| `Transition … is longer than the scene before it` | The scene is too short for its outgoing transition | Lengthen the scene, or shorten the transition |
| The camera points at the wrong place | Anchor id typo, a duplicate id, or the anchor isn't inside that Camera | Ids must be unique and inside the same `<Camera>`; check with `strip` |
| The cursor misses the button | Target or offset wrong, or the cursor is outside the Camera | Put `<Cursor>` inside the same `<Camera>` as the targets; aim with `dx`/`dy` |
| The 9:16 framing is off | `fit`/`zoom` tuned for 16:9 only | Use `pick({ landscape, vertical })` for `fit`, and restructure the layout |
| Frames differ between renders / flicker | `Math.random`, `Date.now`, CSS animation, or an unawaited async load | Use `random(seed)`; drive everything from `useFrame`; wrap async work in `delayRender` |
| No sound | No `audio.src` and every component has `sfx={false}`, `--no-audio`, or the asset URL is wrong | Check `audio` in `defineComposition`; import the track (`import url from "./assets/track.mp3"`) |
| `no sound for cue(s): X` | `useCue()` with a name that isn't built in | Add it in `audio.sfx.sounds`, or use a built-in name (`click`, `key`, `whoosh`, `swish`, `pop`, `tick`, `success`) |
| TypeScript can't find `*.mp3` / `*.png` | Missing asset type declarations | Keep `fastmotion-env.d.ts` (from `init`) in the project |
| Review is slow | Long video, many formats | Iterate per scene with `strip`; run `review -f landscape` while working, and both formats before handing off |
