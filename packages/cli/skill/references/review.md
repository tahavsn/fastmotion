# Review: from report to fixes

`npx fastmotion review composition.tsx` writes `out/review/report.md` with metrics per format, lint issues with hints, contact sheets (`out/review/sheets/*.png`, a timestamped tile every ~0.5s) and a checklist. Use `--json` for machine-readable output.

## The loop

1. Read the report.
2. **Open every sheet image.** Both formats. Look at each tile as a viewer would.
3. Write yourself a fix list:
   - lint errors (must fix);
   - lint warnings (fix, or accept on purpose and say why);
   - visual problems you see (use the table below);
   - taste (is each scene the strongest version of its idea?).
4. Fix with the fast tools: `npx fastmotion strip composition.tsx --scene <name> [-f vertical]` per scene.
5. Run `review` again. Stop at 0 errors, deliberate warnings only, and sheets you'd show the client. If you're still finding real problems after 4 rounds, list them for the user instead of looping.

## Lint rules → fixes

| Rule | Means | Fix |
|---|---|---|
| `hold` (warn > 1.5s, error > 2.5s) | Nothing meaningful changes on screen | End the scene 1–2 beats after its last action (shrink its `beats`), or add the next arrival: another word, a cursor move, a camera push, a tag. A slowly drifting background doesn't count. |
| `hold` (end card > 5s) | The ending drags | Shorten the end scene to 6–8 beats |
| `held-time` (> 20%) | Too much of the runtime is waiting | Shorten scenes overall; check the storyboard for scenes without actions |
| `text-size` | Visible text below 24px (warn) / 18px (error) at 1080p, measured on screen | Crop in with the `Camera` (`fit`), use `Isolate` for the one element, raise the `size`, or remove the text if nobody needs to read it. Brief states under 1s (mid push-in) are only warnings |
| `text-edge` | Text cut off by, or within 3% of, the frame edge | 9:16 especially: fewer words per line, a smaller `size` via `pick`, stacked layout, or move the camera's `focus`. Text the camera deliberately zooms past isn't flagged |
| `css-animation` | Real-time CSS animation or transition | Remove it. Drive the value from `useFrame()`/`interpolate()`/`spring()` |
| `off-beat` | A scene starts more than 1 frame from a beat | Use `beats={[a, b]}` on scenes, or size `duration` with `grid.span()` |

## What you see → fixes

| In the sheet | Fix |
|---|---|
| Whole app window, tiny text | Start the `Camera` cropped into the region (`focus`, `fit` 0.8–0.95), or use the phone/compact version in 9:16 |
| A headline and UI fight for space | Split into two scenes, or drop the headline. The UI and a toast can carry the moment |
| Everything arrives at once | Stagger: words ½ beat apart, list rows `Stagger each="0.05s"`, secondary elements 1 beat after primary |
| Text unreadable on a gradient | Pass `accentColor` (or the color) as `#fff`, a calmer `MeshGradient` (fewer, darker colors), or `Solid` |
| 9:16 looks like a shrunken 16:9 | Restructure with `isVertical`: stack, phone instead of browser, fewer items, bigger type |
| Same transition every time | Mostly `cut`; save `whip`/`zoom`/`reveal` for story turns |
| The camera crops words mid-way | Smaller `fit`, or target a smaller anchor (the tag or button rather than the row) |
| The scene feels empty | Add one supporting arrival (a toast, a counter, a cursor), or shorten it |
| Logo too early, or end card too long | The logo comes at the reveal (after the hook); the end card is 6–8 beats |
| Serif text inside devices | Set `fontFamily: t.fonts.text` on the rebuilt screen's root |
| Generic look | Re-read craft.md "Avoid". Use the product's real colors, fonts and copy |

## The checklist (answer per scene)

- Can every word be read in the 9:16 sheet?
- One idea per scene, obvious without sound?
- UI shown big, never as a tiny full screen?
- Something new every 0.75–1.5s?
- Do transitions vary, and do the big ones sit at the big story turns?
- One accent color per scene, on the word or element that matters?
- Problem → product → payoffs → end card, with at least one payoff moment (check, toast, number)?
- Does the end card build up in stages and finish within about 3s?
