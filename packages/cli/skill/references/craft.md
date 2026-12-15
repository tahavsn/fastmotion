# Craft: rhythm, type, camera, transitions, color

The numbers here come from measuring the reference films and from tuning the kit. Treat them as defaults. Lint enforces the hard limits.

## Rhythm

| Thing | Default | Range | Note |
|---|---|---|---|
| New event (word, cut, move, click) | every ~1s | 0.75–1.5s | Lint warns above 1.5s, errors above 2.5s |
| Word stagger in a headline | ½ beat (0.25s) | ¼–1 beat | One word per beat for slow, heavy lines |
| Reading time before a cut | 0.25s × words + 0.5s | | A 4-word line needs about 1.5s on screen once fully in |
| Cursor travel | 1 beat | 0.4–0.7s | Ends in a click; the result appears 0.15–0.3s after |
| Camera move | 1–1.5 beats | 0.5–0.9s | `Easing.inOut` (the default); never two moves at once |
| Transition | 0.3s | 0.25–0.4s | Longer feels slow; shorter than 0.2s is a cut |
| Scene after its last action | 1–2 beats | | Then cut. Don't let a finished scene sit |
| End card | 6–8 beats | 3–4s | Builds over ~1.5s, rests ≤ 2.5s |

**The pulse.** At 120 BPM, a beat is 0.5s. Put important arrivals on whole beats (a headline's first word, a click, a cut) and secondary ones on half beats (the next words, tags, list items). `const beat = useSceneBeats()` gives frames for `beat(2)`, `beat(2.5)` and so on, relative to the scene.

**Holds that are allowed.** The end card. A beat or two after a big payoff, if something small still moves (a streaming answer, a cursor). Nothing else.

**The flash montage is the one exception to the tempo.** Once per video you may cut every 4–5 frames for 1–3 seconds (`FlashCuts`) to show range: one character in twelve styles, one product in many settings. Set it up with a line first ("Say hello."), keep the subject in the same place in every shot, and come out of it into something calm.

## Motion direction

Use one `MotionTheme` around related scenes. Choose precision for compact UI, editorial for slower headlines, spatial for camera-led demos and playful for overshooting reveals. Keep brand tokens in `Theme`. A direction sets the defaults for `KineticText`. Read `const motion = useMotionDirection()` inside a descendant component and pass `arc: motion.arc, easing: motion.move` to selected camera keys.

Use `<KineticText text="Ship today" split="characters" weight={[400, 750]} tracking={[0, -0.04]} />` for a short masked reveal. Choose a variable font for weight changes. Use word splits for connected scripts. Leave room for the widest tracking and check the frame where the final letter settles.

## Typography

Sizes are fractions of the short side (`unit`), so they look the same in 16:9 and 9:16.

| Role | `size` | px at 1080 | Weight | Tracking |
|---|---|---|---|---|
| Hero word / number | 0.12–0.24 | 130–260 | 700 | −0.045em |
| Headline | 0.065–0.09 | 70–97 | 600–700 | −0.035em (theme default) |
| Subline | 0.04–0.05 | 43–54 | 500 | −0.02em |
| UI body inside devices | ≥ 0.026 effective | ≥ 28 | 400–600 | 0 |
| Absolute minimum | 0.022 (lint warns), 0.0167 (lint errors) | 24 / 18 | | |

- In 9:16, keep the same `size` (unit is the width, 1080) but use **fewer words per line**. Bump headline sizes about 10% with `pick({ landscape: 0.08, vertical: 0.088 })` when the line is short.
- **Control line breaks** in 9:16 rather than letting a headline wrap awkwardly: `"Standups,\nwithout the meeting."` forces a break, and a non-breaking space (`\u00A0`) keeps two words together. Use `pick()` to break only in vertical.
- Two weights per video at most. Use the product's own typeface, or one bundled font (Geist, Inter, Manrope, Plus Jakarta Sans, DM Sans…).
- Center headlines by default. Left-align only next to UI in a split layout.
- **Quiet editorial type** is a deliberate alternative to big headlines: one line of 0.04–0.05 unit, weight 500, near-black on a warm paper background with a lot of empty space. It reads as calm and sure of itself. Use it for hooks and statements, never for UI you need people to read, and keep it ≥ 0.035.
- **One serif italic line** can carry the emotional turn ("Say hello."): `fonts.instrumentSerif` with `fontStyle: "italic"`, larger than the sans lines around it. Once per video.

## Layout and safe areas

- Keep text at least 6% from every edge. In 9:16 keep about 8% on the sides, and nothing important in the bottom 15% (the social UI covers it).
- **9:16 is not a shrunken 16:9.** Restructure it:
  - stack instead of side by side (`SplitPanel` does this already);
  - a phone instead of a browser;
  - one card instead of a row of three;
  - fewer list rows, bigger.
- Use `useFormat()`:
  - `isVertical` for a different structure;
  - `pick({ landscape, vertical })` for values;
  - `unit` for sizes.

## Camera

The camera is how you make UI readable and how you point at what matters.

- **Establish, push, release.** Start already cropped enough to read (`fit` 0.8–0.95 on the main panel), push onto the detail that matters (`fit` 1.3–2 on a row, a button, a number), then cut or pull back.
- **Target anchors, not coordinates.** Use `focus: "id"` plus `fit` (the share of the screen width the anchor fills). `dx`/`dy` shift the aim as a fraction of the anchor's size; `dx: 0.1` leans gently toward the right side of a row, where the tag is.
- **Never crop words mid-way.** When you push onto a row or line, keep the whole text in frame (`fit` ≤ ~1.2 for a full-width row). For a tighter shot, target a smaller anchor, such as the tag or the button itself.
- Use `pick()` for `fit`. The same element needs a bigger `fit` in 9:16, because the frame is narrower in proportion.
- Zoom interpolates in log space, so 1× → 4× feels even. Large zoom changes (> 3×) want 1.5–2 beats.
- 3D tilt (`rotateX` 6–12°, `rotateY` up to 15°) is for a "product on display" moment, sparingly. Never tilt text you need people to read.
- Never move the camera while someone is reading a long line. Move between reads.
- The cursor goes **inside** the same `<Camera>` as its targets. It keeps a constant on-screen size while the camera zooms.

For a subject that must stay visible, mark `<Anchor id="result" protect>` and focus on it with `{ at: beat(2), focus: "result", fit: 1, safeInset: 0.06 }`. The inset caps zoom at the destination before 3D tilt. Check the middle of curved moves too. Lint reports sustained frame-boundary crossings as `subject-crop`, including during zooms. It does not detect occlusion by other layers.

## Transitions

Use 3–4 kinds per video, and make them bigger at bigger story turns.

| Kind | Means | Use for |
|---|---|---|
| `shared` | a shape carries across a cut | matching `SharedElement` ids, about 0.6–0.8s |
| `cut` | the same thought continues | most scene changes, on the beat |
| `blurScale` | a soft change of topic | after the hook, into the end card |
| `crossfade` | calm continuity | slow, premium moments |
| `push` / `pushUp` | the next item in a sequence | moment 2 → moment 3, lists of features |
| `whip` | energy, a new section | out of a problem into the product |
| `zoom` | going deeper or into a detail | UI → a number / insight |
| `reveal` (+ `color`) | a chapter or brand moment | the color wipe from black into the product world |
| `reveal` from the click (`origin` at the cursor, neutral `color`) | the action opens what comes next | submit → the working state; a tap → the result |

- 0.25–0.4s each. Moving transitions (`whip`, `push`, `zoom`, `reveal`) play a swish or whoosh automatically.
- Beat-placed scenes start exactly on their beat, and the transition runs from the beat into the scene.

## Motion vocabulary

| Element | Entrance | Spring / ease |
|---|---|---|
| Headline words | `rise` (up + unblur), staggered | snappy (default) |
| Logo / badge / toast | `pop` | bouncy (`{ stiffness: 300, damping: 15 }`) |
| Devices and big cards | `up` | heavy (`{ stiffness: 140, damping: 24, mass: 1.4 }`) |
| List rows | `Stagger each="0.05s" in="up"` | snappy |
| Exits | `blur` or `fade`, 0.25–0.3s, `Easing.in` | |
| Numbers | `Counter` over 1.5–2 beats, `Easing.out` | |
| Wordmark / one-word reveal | `WordBuild split="char"` with `preset="down"`, `stagger` ⅕ beat | snappy |
| Scattered words → one line | `WordBuild scatter={0.8} gatherAt={…}` | snappy |
| Stickers, badges with character | `Sticker` (slap, tilt, optional `flip`) | its own slap spring |
| A finished lockup or hero object | `Breathe`, so it stays alive while it rests | slow sine |

**Arrival color.** Things that land in a warm accent and then settle to ink (`WordBuild flash`) feel fresh without coloring the whole line. Use the brand's warmest color, on words or letters, and settle over ~0.4s.

**Build the logo, don't fade it in.** A dot grows into the mark, its parts unfold one at a time, then the wordmark drops in letter by letter (recipe 18). Then **bookend**: play the same build again as the end card, so the film closes the way the brand opened. Once the lockup is built, let it `Breathe` instead of freezing.

Overshoot is seasoning: bouncy for small objects (badges, tags, toasts), never for text blocks or devices.

## Color and backgrounds

- **Take colors from the product.** One accent per scene, usually the brand primary. Rotate the secondary accents across scenes for rhythm, never several in one scene.
- Alternate dark scenes (hook, reveal, numbers, end) with light scenes (product UI). The contrast is a rhythm of its own.
- **Backgrounds:**
  - `Solid` behind UI;
  - `MeshGradient` with 3–4 brand colors on dark scenes;
  - `Spotlight` to focus.
  - Keep them calm: the content moves, the background drifts.
- **Contrast:** accent words on a busy gradient often get lost. On `MeshGradient`, pass `accentColor="#fff"` or the muted foreground.
- **Warm paper** is the light alternative to clinical white: an off-white like `#f8f4ee` with `<Grain />` on top (static, opacity 0.05–0.08) feels printed and tactile. Put the grain last in the scene so it covers everything, including the UI.
- **A color punch:** in a calm, light film, one full-frame burst of saturated color (a painted illustration, a brand mesh behind the product UI) for a beat or two resets attention. Use it once or twice, at turns in the story.

## Avoid (the AI-video look)

- Purple-to-pink gradients when the brand isn't purple; glowing orbs everywhere; glassmorphism on everything. A gradient that *is* the brand's palette is fine on one element at a time (the mark, one accent line, the background behind the product).
- Emoji as icons, ✨ sparkles, "New ✨" badges, rocket ships.
- Text paragraphs; a headline over a full-screen UI screenshot; a UI screenshot at thumbnail size.
- Everything fading in at the same time; everything bouncing.
- Stock-template copy ("Revolutionize", "Seamless", "Unlock").
- Uniform pacing. Vary scene lengths (4, 6, 8, 10 beats) the way the story needs.
- A logo in the first second (save it for the reveal), and a 6-second end card.

### Shared elements

Wrap each endpoint in `<SharedElement id="mark" style={{ width: 240, height: 240 }}>`. Each scene can set its own position and dimensions. Put `<Series.Transition kind="shared" duration="0.7s" />` between the scenes. Both boxes move to the same interpolated rectangle while the scenes dissolve. Unmatched elements dissolve in place.

Keep wrappers axis-aligned and free of transforms, with one instance per id per scene. Animate rotation inside the wrapper. Match aspect ratios to avoid stretching text. Use `useAbsoluteFrame()` for a rotation that spans the overlap. Fade other headlines away before the object crosses them.
