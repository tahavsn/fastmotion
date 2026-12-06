# Thumbnails and covers

The thumbnail decides whether anyone watches the video. People meet it as a 168px-wide tile in a sidebar or a ~360px card in a mobile feed, next to a title, under a duration badge. Design for that size, not for the 1920×1080 file.

Every video you hand off gets thumbnails: a 16:9 thumbnail (YouTube and any landscape player) and a 9:16 cover (Reels, TikTok, Shorts), from the same variant components.

## How it works

```tsx
// composition.tsx
import { ProductThumbnail } from "./thumbnail.js";

export default defineComposition({
  // …
  component: Video,
  thumbnails: {
    product: () => <ProductThumbnail video={Video} at={grid.beat(24)} />,
    outcome: OutcomeThumbnail,
  },
});
```

- Each variant is a **static layout**, not a frame of the video. It gets its own 2-second timeline and is captured on its last frame, so kit entrances (`WordBuild`, `Sticker`, `Animate`…) with their default delays have settled. Don't delay anything past ~1.5s.
- `<At frame={…}>` renders the video frozen at that moment. Use it to reuse what you already built: the product UI at its payoff, a result, the logo. Text inside `<At>` counts as picture, not as copy: lint ignores it. So crop it big enough to read anyway.
- Lay out per format with `useFormat()`, like scenes: side by side in 16:9, stacked in 9:16.

## Rules

1. **2–5 words.** The title carries the details. The thumbnail adds one idea the title doesn't say: the outcome, the tension, the surprise. Never repeat the title.
2. **One subject, big.** One product moment cropped tight, one number, one face. At most 3 elements in total (headline, subject, maybe a logo or sticker).
3. **Headline ≥ 0.1 × unit** (≥ 108px at 1080). It must be readable in the 168px tile.
4. **Contrast.** Solid backgrounds or a scrim behind text; 4.5:1 or more. Busy UI behind text never works at feed size.
5. **Keep the bottom-right corner clear** in 16:9: the duration badge covers it.
6. **9:16 covers:** keep the headline inside the centered 3:4 area (y 240–1680 at 1080×1920). Profile grids crop to it.
7. **Brand, not template:** use the theme's fonts and colors so the thumbnail and the video look like one thing.
8. **No fake UI chrome around the thumbnail itself** (play buttons, progress bars, arrows pointing at nothing).

## Variants

Make up to 3 (YouTube's Test & Compare takes 3). They must differ in **idea**, not in color:

| Variant | Shows | Headline example |
|---|---|---|
| product | the product at its payoff, cropped big | "Inbox, sorted." |
| outcome | the result as a number or a before/after | "4h → 20 min" |
| tension | the problem, or a question the video answers | "Still sorting email?" |

## Workflow

1. Write the variants in `thumbnail.tsx` (the launch template has one to start from).
2. Preview: `npx fastmotion dev composition.tsx`, then the ▣ buttons next to the formats.
3. Export and check: `npx fastmotion thumbnail composition.tsx`. It writes `out/thumbnails/<id>-<variant>-<format>.jpg` (≤ 2 MB, at the format's size, e.g. 1920×1080) and `feed-preview.png`, and lints each one.
4. **Open `feed-preview.png` and look at it.** Answer: in the 168px tile, can you read the headline and tell what the video is about in one second? Do the variants differ in idea? Does the 9:16 cover still read in the 3:4 grid cell?
5. Fix and repeat until lint shows 0 errors. `fastmotion render` writes the thumbnails next to the videos, and `fastmotion review` adds them to the report.

## Lint rules

| Rule | Means | Fix |
|---|---|---|
| `thumb-text-size` | The headline (largest text) or other text is too small for feed size | Fewer words, bigger type; drop fine print; crop UI tighter |
| `thumb-words` | More than 6 words | Cut to 2–5; move the rest into the title |
| `thumb-contrast` | Text doesn't stand out from what's behind it | Solid panel, darker scrim, or move text onto a plain area |
| `thumb-badge` | Text in the bottom-right corner (16:9) | Move it; the duration badge covers that corner |
| `thumb-crop` | 9:16 text outside the centered 3:4 area | Move the headline toward the middle |
| `text-edge` | Text touching or past the edge | Keep it inside the safe area |
| `thumb-filesize` | Over 2 MB even at lower JPEG quality | Flatter backgrounds, less grain and fine texture |

## Recipes

Each recipe is one variant. They're exported and linted in fastmotion's tests (0 errors in both formats). Variants that show the video take `video` (the composition's component) and `at` (the moment); register them as `product: () => <ProductThumbnail video={Video} at={grid.beat(24)} />`.

### Product panel

The product at its payoff, framed as a big panel bleeding off the edge, headline beside it (stacked above it in 9:16).

```tsx
import type { ComponentType } from "react";
import { At, Fill, useFormat, useTheme, type Time } from "fastmotion";

export function ProductThumbnail({ video: Video, at }: { video: ComponentType; at: Time }) {
  const { width, height, unit, isVertical } = useFormat();
  const t = useTheme();
  const k = isVertical ? 0.86 : 0.6;
  const panel = isVertical ? { left: (width * (1 - k)) / 2, top: height * 0.47 } : { left: width * 0.43, top: (height * (1 - k)) / 2 };
  return (
    <>
      <Fill style={{ background: `radial-gradient(70% 90% at ${isVertical ? "50% 85%" : "85% 50%"}, ${t.colors.accents[0]}55, transparent 70%), #0b0d12` }} />
      <div style={{ position: "absolute", ...panel, width, height, transform: `scale(${k})`, transformOrigin: "0 0", borderRadius: unit * 0.04, overflow: "hidden", boxShadow: `0 ${unit * 0.04}px ${unit * 0.12}px rgba(0,0,0,0.55)` }}>
        <At frame={at}>
          <Video />
        </At>
      </div>
      <Fill style={{ display: "flex", alignItems: isVertical ? "flex-start" : "center", padding: isVertical ? `${height * 0.17}px ${unit * 0.08}px 0` : `0 ${unit * 0.07}px` }}>
        <div style={{ fontFamily: t.fonts.display, fontWeight: 800, fontSize: unit * (isVertical ? 0.17 : 0.15), lineHeight: 0.95, letterSpacing: "-0.045em", color: "#fff", maxWidth: isVertical ? "100%" : "40%" }}>
          Inbox, <span style={{ color: t.colors.accents[0] }}>sorted.</span>
        </div>
      </Fill>
    </>
  );
}
```

### Outcome number

One big before → after. No product UI: the number is the subject.

```tsx
import { Fill, useFormat, useTheme } from "fastmotion";

export function OutcomeThumbnail() {
  const { unit, isVertical } = useFormat();
  const t = useTheme();
  const big = unit * (isVertical ? 0.26 : 0.24);
  return (
    <Fill style={{ background: "#0b0d12", display: "flex", flexDirection: isVertical ? "column" : "row", alignItems: "center", justifyContent: "center", gap: unit * 0.05, fontFamily: t.fonts.display, fontWeight: 800, letterSpacing: "-0.05em" }}>
      <span style={{ fontSize: big * 0.62, color: "rgba(255,255,255,0.6)", textDecoration: "line-through", textDecorationThickness: unit * 0.012 }}>4 hours</span>
      <span style={{ fontSize: big * 0.5, color: "#fff" }}>→</span>
      <span style={{ fontSize: big, color: t.colors.accents[0] }}>20 min</span>
    </Fill>
  );
}
```

### Tension question

The problem as a question on a solid color, with one small cue (an unread count) to make it concrete.

```tsx
import { Fill, useFormat, useTheme } from "fastmotion";

export function TensionThumbnail() {
  const { unit, isVertical } = useFormat();
  const t = useTheme();
  // Explicit lines per format, so the badge always sits at the end of the first one.
  const rest = isVertical ? ["email by", "hand?"] : ["email by hand?"];
  return (
    <Fill style={{ background: "#f6f6f3", display: "flex", alignItems: "center", justifyContent: isVertical ? "center" : "flex-start", padding: `0 ${unit * 0.07}px` }}>
      <div style={{ fontFamily: t.fonts.display, fontWeight: 800, fontSize: unit * (isVertical ? 0.12 : 0.16), lineHeight: 1, letterSpacing: "-0.045em", color: "#101114" }}>
        <div style={{ whiteSpace: "nowrap" }}>
          Still sorting
          <span style={{ display: "inline-block", verticalAlign: "top", marginLeft: unit * 0.03, padding: `${unit * 0.012}px ${unit * 0.03}px`, borderRadius: unit, background: "#d92d20", color: "#fff", fontSize: unit * 0.06, fontWeight: 700, letterSpacing: 0 }}>
            99+
          </span>
        </div>
        {rest.map((line) => (
          <div key={line}>{line}</div>
        ))}
      </div>
    </Fill>
  );
}
```
