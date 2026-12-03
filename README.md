# fastmotion

Fast, smooth product motion videos for demos and launches, written by your coding agent.

Use the Claude or ChatGPT subscription you already have: Claude Code or Codex writes the video as a React composition, and fastmotion renders it deterministically to MP4. You don't need an API key.

> **Status: early (M0).** The engine works: frame-driven timeline, springs and easing, multi-format rendering, and parallel capture. The motion kit, beat-synced audio, pacing lint and agent skill are next.

## Quick start

```bash
pnpm install
pnpm --filter @fastmotion/renderer exec playwright install chromium   # once

cd examples/hello
pnpm exec fastmotion dev composition.tsx                 # live preview
pnpm exec fastmotion render composition.tsx              # all formats → out/
pnpm exec fastmotion render composition.tsx --draft      # half-res, fast
pnpm exec fastmotion still composition.tsx --frame 45    # one PNG
```

Requires Node 20+ and ffmpeg on your PATH.

## A composition

```tsx
import { defineComposition, Sequence, useFrame, useVideoConfig, spring, useFormat } from "@fastmotion/core";

function Title() {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const { unit } = useFormat();             // shorter side, so type reads the same in 16:9 and 9:16
  const p = spring({ frame, fps });
  return <h1 style={{ fontSize: unit * 0.09, transform: `translateY(${(1 - p) * 40}px)`, opacity: p }}>Hello</h1>;
}

export default defineComposition({
  id: "hello",
  duration: 3,                               // seconds
  formats: ["landscape", "vertical"],        // one composition, every format
  component: () => (
    <Sequence from="0.2s" duration="2s">
      <Title />
    </Sequence>
  ),
});
```

### Rules that keep renders deterministic

- Every style is a function of the frame (`useFrame`, `interpolate`, `spring`). Don't use CSS transitions, CSS animations or timers.
- Use `random(seed)`, never `Math.random()`. Frames are rendered out of order by parallel workers.
- Wrap async work (images, data) in `delayRender()` so the renderer waits for it.

## Packages

| Package | What it does |
|---|---|
| `@fastmotion/core` | Timeline, `Sequence`, `interpolate`, `spring`, `Easing`, formats, seeded `random` |
| `@fastmotion/renderer` | Vite + headless Chromium frame capture → ffmpeg (BT.709), parallel workers |
| `fastmotion` | CLI |

## License

MIT
