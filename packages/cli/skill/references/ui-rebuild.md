# Turning a real product into video UI

> With `init --from`, start from `source.md`: it lists the color tokens (with file and line), fonts, logos and screens. Open the files it points to instead of searching the repo.

The reference films don't screen-record their products. They rebuild the moments they show as clean, simplified UI, sized for video, with every element able to move. Do the same. Use screenshots only for screens too complex to rebuild.

## 1. Find the source of truth

Look in this order, and stop as soon as you have what you need:

1. **The codebase**, if it's in the workspace or the user points to it.
   - Tokens: CSS variables (`:root { --primary: … }`), `tailwind.config.*` (`theme.extend.colors`, `fontFamily`), design-token JSON, theme files (`theme.ts`, `colors.ts`).
   - Fonts: `@font-face` rules, `next/font` calls, the font files in `public/` or `assets/`. Copy the `.woff2` into `assets/` and use `loadFont({ family, src: new URL("./assets/x.woff2", import.meta.url).href })`.
   - Copy: real strings from the components (button labels, empty states, onboarding text) and realistic seed or demo data.
   - Structure: the components that render the screens you'll show (list rows, cards, chat bubbles, nav). Read them for layout, spacing and radius. **Don't import app code into the video.** Rebuild a lean version.
2. **The website or App Store page:** hero copy, screenshots, colors, the logo SVG (look for `<svg>` in the header, or `/logo.svg`, `/favicon.svg`).
3. **Screenshots** the user gives you. Measure colors and proportions from them.
4. **Ask** for the logo (SVG), font names and brand colors if none of the above has them.

Write the tokens into `theme.ts` (`createTheme({ fonts, colors: { bg, fg, muted, surface, accents: [primary, …] }, radius })`).

## 2. Rebuild only what the story shows

For each moment in the storyboard, build the smallest UI that tells it:

- **One screen region, not the whole app.** For "tags land on emails", build the list, maybe the sidebar, but not settings, nav and footers.
- **Fewer, bigger items.** 4–6 rows, not 30. Video needs about 1.5× the app's font sizes.
- **Real-looking content.** Real names, real amounts and real times beat lorem ipsum. If it shows a person, use a believable full name, not "John Doe".
- **Simplify chrome.** Drop scrollbars, tooltips, settings icons and dense toolbars.
- **States as props.** If the moment shows a change (unsorted → sorted, typing → sent), make it a prop driven by time: `tagsFrom={beat(1)}`, `typeAt={…}`, `pressAt={…}`.

## 3. Build it for video

```tsx
// ui/TaskRow.tsx: an example rebuilt component
import { Anchor, useEnter, presetStyle, useTheme, type Time } from "fastmotion";

export function TaskRow({ title, time, doneAt, id }: { title: string; time: string; doneAt?: Time; id?: string }) {
  const t = useTheme();
  const done = useEnter({ delay: doneAt ?? 1e9 });   // 0 → 1 when it gets checked
  const row = (
    <div style={{ display: "flex", alignItems: "center", gap: 18, padding: "20px 26px", fontFamily: t.fonts.text, fontSize: 28 }}>
      <span style={{ width: 30, height: 30, borderRadius: "50%", border: "2.5px solid #c9ccd3", background: done > 0.5 ? t.colors.success : "transparent" }} />
      <span style={{ flex: 1, opacity: 1 - 0.45 * done }}>{title}</span>
      <span style={{ color: "#8b8f98", fontVariantNumeric: "tabular-nums" }}>{time}</span>
    </div>
  );
  return id ? <Anchor id={id}>{row}</Anchor> : row;
}
```

- **Lay out in the device's own pixels.** Inside `<Browser>` you're in a 1440×900 page; inside `<Phone>`, a 393×852 screen. Fixed px are fine there, and the device and camera scale them. Outside devices, size from `useFormat().unit`.
- **Anchor what the camera or cursor targets:** `<Anchor id="send-button">…</Anchor>`. Ids are global to the Camera, so keep them unique.
- **Fonts:** set `fontFamily` from the theme on the root of every rebuilt screen. Device screens default to the system sans-serif, not your brand font.
- **No CSS hover, transition or animation.** Every state change comes from the frame.
- **Icons:** inline SVG paths (copy them from the product's icon set, or use simple geometric shapes). Never emoji.

## 4. Responsive: the same moment in 9:16

Decide per moment which version tells it in vertical:

| 16:9 | 9:16 |
|---|---|
| Browser window with a sidebar | Phone app screen (most products have one), or the main panel only, with the camera cropped in |
| Three cards side by side | One card at a time (`Carousel3D`), or stacked |
| Chat beside a mascot (`SplitPanel` side by side) | Stacked, which `SplitPanel` does automatically |
| Wide list with 5 columns | 2 columns: name and the one value that matters |

Give components a `compact` prop, or pick the structure with `useFormat().isVertical`.

## 5. Screenshots and recordings as fallback

- `<Browser media={url}>` / `<Phone media={url}>` fills the screen with an image. Capture at 2× (Retina), because pushes beyond 1× blur pixels.
- Put invisible `<Anchor>`s over regions you want to push into (see `patterns.md`, recipe 16).
- Video files in `media` currently show their first frame. Frame-accurate video layers aren't supported yet, so rebuild animated moments instead.

## 6. Logos and third-party marks

- Use the product's own logo as an inline SVG component (`ui/Logo.tsx`) so it scales cleanly.
- Integration logos (Slack, Gmail, …) and store badges belong to their owners. Use the official assets and follow their brand guidelines, or use neutral labels instead.
