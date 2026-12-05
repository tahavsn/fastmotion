# Scene recipes

Each recipe is a complete scene module. They're extracted, rendered and linted in fastmotion's tests, so they work as written. Copy one into `scenes/`, then change the content, colors and timing to fit your story. Inside a Series scene, `useSceneBeats()` gives frames relative to the scene start: `beat(1)` is the scene's second beat.

Contents:
1. Chaos → order hook
2. Headline on the beat
3. Name reveal
4. Type and click
5. Product UI, cropped big, with a push-in
6. Device per format (browser in 16:9, phone in 9:16)
7. AI assistant answer
8. Number payoff
9. One word swaps
10. Work getting done
11. Feature carousel
12. Blur-reveal line with an underline
13. End card
14. Pulse on the beat (custom component)
15. Custom component skeleton
16. Screenshot fallback
17. Words gather into a line (editorial hook)
18. Logo build: dot → mark → wordmark
19. Working state after a click
20. Flash-cut montage
21. Sticker collage

## 1. Chaos → order hook

Items pop in on half beats until the frame is full, then everything is pulled into the product mark.

```tsx
// Scene length: 3s (6 beats)
import { ScatterGather, Center, Animate, Solid, useSceneBeats, useFormat, useTheme } from "fastmotion";

const items = ["Slack", "Email", "Calendar", "Jira", "Docs", "Sheets", "Notes", "Zoom"];

export function ChaosHook() {
  const beat = useSceneBeats();
  const t = useTheme();
  const { unit } = useFormat();
  return (
    <>
      <Solid color={t.colors.bg} />
      <ScatterGather each={beat(0.5)} gatherAt={beat(4.2)} gatherDuration={beat(0.8)}>
        {items.map((name) => (
          <div key={name} style={{ padding: `${unit * 0.018}px ${unit * 0.034}px`, borderRadius: unit * 0.04, background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)", color: "#fff", fontFamily: t.fonts.text, fontSize: unit * 0.034, fontWeight: 600 }}>
            {name}
          </div>
        ))}
      </ScatterGather>
      <Center>
        <Animate in="pop" delay={beat(5)} spring={{ stiffness: 320, damping: 15 }}>
          <div style={{ width: unit * 0.14, height: unit * 0.14, borderRadius: unit * 0.04, background: t.colors.accents[0] }} />
        </Animate>
      </Center>
    </>
  );
}
```

Swap the square for the real logo mark. Notification cards, logos or price tags work as items too. Keep it to 6–10 items.

## 2. Headline on the beat

```tsx
// Scene length: 3s (6 beats)
import { Center, Solid, WordBuild, useSceneBeats, useTheme } from "fastmotion";

export function Headline() {
  const beat = useSceneBeats();
  const t = useTheme();
  return (
    <>
      <Solid color={t.colors.bg} />
      <Center>
        {/* One word per beat for weight; use stagger={beat(0.5)} for a quicker line. */}
        <WordBuild text="Plans that *move* with you." delay={beat(0)} stagger={beat(1)} size={0.085} />
      </Center>
    </>
  );
}
```

## 3. Name reveal

```tsx
// Scene length: 2s (4 beats)
import { MeshGradient, Center, WordBuild, useSceneBeats, useTheme } from "fastmotion";

export function NameReveal() {
  const beat = useSceneBeats();
  const t = useTheme();
  return (
    <>
      <MeshGradient colors={[t.colors.accents[0]!, "#14204d", t.colors.accents[1]!, "#0c1020"]} base={t.colors.bg} />
      <Center gap={0.025}>
        <WordBuild text="Meet *Relay.*" delay={beat(0)} stagger={beat(0.5)} size={0.12} accentColor="#ffffff" />
        <WordBuild text="The inbox that sorts itself." delay={beat(1.5)} stagger={beat(0.25)} size={0.045} weight={500} color={t.colors.muted} />
      </Center>
    </>
  );
}
```

## 4. Type and click

One element isolated and big: it types, the camera leans in on the button, the cursor clicks it (with a squash and a click sound), and a toast pays it off.

```tsx
// Scene length: 3.5s (7 beats)
import { Camera, Anchor, Cursor, Center, Solid, Toast, Typewriter, usePress, useSceneBeats, useFormat, useTheme, type Time } from "fastmotion";

function CommandBox({ typeAt, pressAt }: { typeAt: Time; pressAt: Time }) {
  const t = useTheme();
  const { unit, pick } = useFormat();
  const press = usePress(pressAt);
  const size = pick({ landscape: 0.034, vertical: 0.042 });
  const fs = unit * size;
  return (
    <Anchor id="box">
      <div style={{ width: unit * pick({ landscape: 0.9, vertical: 0.86 }), padding: fs * 0.9, borderRadius: fs * 0.9, background: "#fff", boxShadow: "0 30px 80px rgba(20,30,60,0.14)", display: "flex", flexDirection: "column", gap: fs * 0.8 }}>
        <Typewriter text="Plan my week around the *dentist*" delay={typeAt} cps={24} size={size} weight={500} color="#101114" maxWidth="100%" />
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <Anchor id="go">
            <div style={{ padding: `${fs * 0.45}px ${fs * 1.1}px`, borderRadius: fs * 2, background: t.colors.accents[0], color: "#fff", fontFamily: t.fonts.text, fontWeight: 600, fontSize: fs * 0.85, transform: `scale(${1 - 0.07 * press})` }}>Plan it</div>
          </Anchor>
        </div>
      </div>
    </Anchor>
  );
}

export function TypeAndClick() {
  const beat = useSceneBeats();
  const { pick, width, height } = useFormat();
  return (
    <>
      <Solid color="#eef1f8" />
      <Camera
        keys={[
          { at: 0, focus: "box", fit: pick({ landscape: 0.6, vertical: 0.92 }) },
          { at: beat(4), focus: "go", fit: pick({ landscape: 0.3, vertical: 0.5 }), duration: beat(1) },
          { at: beat(6), focus: "box", fit: pick({ landscape: 0.56, vertical: 0.9 }), duration: beat(1) },
        ]}
      >
        <Center>
          <CommandBox typeAt={beat(0.5)} pressAt={beat(5)} />
        </Center>
        <Cursor path={[{ at: beat(3), x: width * 0.8, y: height * 0.85 }, { at: beat(4), target: "go", dx: 0.1, dy: 0.15, click: true, duration: beat(1) }]} />
      </Camera>
      <Center style={{ justifyContent: "flex-start", paddingTop: height * 0.08 }}>
        <Toast delay={beat(5.5)}>Week planned</Toast>
      </Center>
    </>
  );
}
```

The cursor's `click` happens when it arrives (`at + duration`). Set `usePress(pressAt)` on the button to that same time.

## 5. Product UI, cropped big, with a push-in

Start already cropped so the rows are readable. Items land on half beats, then the camera pushes onto the one that matters.

```tsx
// Scene length: 3.5s (7 beats)
import { Camera, Anchor, Center, Solid, Stagger, useEnter, presetStyle, useSceneBeats, useFormat, useTheme } from "fastmotion";

const rows = [
  ["Priya", "Contract redlines, need sign-off", "Reply"],
  ["Stripe", "Payout of $4,210 is on its way", "Receipt"],
  ["Dan", "Move Thursday's demo to 3pm?", "Reply"],
  ["Linear", "3 issues assigned to you", "FYI"],
];

function Tag({ label, at }: { label: string; at: number }) {
  const p = useEnter({ delay: at, spring: { stiffness: 300, damping: 16 } });
  return <span style={{ ...presetStyle("pop", p), padding: "4px 14px", borderRadius: 20, background: "#3d6bff22", color: "#3d6bff", fontWeight: 600, fontSize: 22 }}>{label}</span>;
}

export function ListPushIn() {
  const beat = useSceneBeats();
  const t = useTheme();
  const { pick } = useFormat();
  return (
    <>
      <Solid color="#eceef3" />
      <Camera
        keys={[
          { at: 0, focus: "list", fit: pick({ landscape: 0.75, vertical: 0.95 }) },
          { at: beat(4), focus: "row-0", dx: 0.1, fit: pick({ landscape: 1.15, vertical: 1.3 }), duration: beat(1.5) },
        ]}
      >
        <Center>
          <Anchor id="list" style={{ width: 900, background: "#fff", borderRadius: 24, overflow: "hidden", boxShadow: "0 30px 80px rgba(0,0,0,0.12)", fontFamily: t.fonts.text }}>
            <Stagger each="0.05s" in="up">
              {rows.map(([from, subject, tag], i) => (
                <Anchor key={from} id={`row-${i}`}>
                  <div style={{ display: "flex", alignItems: "center", gap: 20, padding: "22px 28px", borderBottom: "1px solid #eee" }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 28, fontWeight: 600, color: "#101114" }}>{from}</div>
                      <div style={{ fontSize: 24, color: "#5d626d" }}>{subject}</div>
                    </div>
                    <Tag label={tag!} at={beat(1 + i * 0.5)} />
                  </div>
                </Anchor>
              ))}
            </Stagger>
          </Anchor>
        </Center>
      </Camera>
    </>
  );
}
```

UI laid out in fixed px, like `width: 900` and `fontSize: 28`, is fine inside a `Camera`: the camera's `fit` sets the on-screen size, and lint measures the real result.

## 6. Device per format

The same moment shown on the device that fits the frame. Rows arrive on half beats, and the camera eases in so the text stays readable.

```tsx
// Scene length: 3s (6 beats)
import { Browser, Phone, StatusBar, Center, Solid, Animate, Stagger, Camera, Anchor, useFormat, useSceneBeats } from "fastmotion";

const tasks = ["Dentist · 10:00", "Read chapter four · 11:30", "Call Lisa · 14:00"];

function AppScreen({ compact, at }: { compact: boolean; at: number }) {
  const fs = compact ? 26 : 32;
  return (
    <Anchor id="screen" style={{ padding: compact ? 24 : 48, color: "#101114" }}>
      <div style={{ fontSize: fs * 1.5, fontWeight: 700, marginBottom: 16 }}>Today</div>
      <Stagger each={8} delay={at} in="up" distance={20}>
        {tasks.map((t) => (
          <div key={t} style={{ fontSize: fs, padding: "14px 0", borderBottom: "1px solid #eee" }}>{t}</div>
        ))}
      </Stagger>
    </Anchor>
  );
}

export function DevicePerFormat() {
  const beat = useSceneBeats();
  const { isVertical, pick } = useFormat();
  return (
    <>
      <Solid color="#eceef3" />
      <Camera keys={[{ at: 0, zoom: 1 }, { at: beat(1), focus: "screen", fit: pick({ landscape: 0.75, vertical: 1.1 }), duration: beat(3) }]}>
        <Center>
          <Animate in="up" spring={{ stiffness: 140, damping: 24, mass: 1.4 }}>
            {isVertical ? (
              <Phone size={0.78}>
                <StatusBar />
                <AppScreen compact at={beat(1)} />
              </Phone>
            ) : (
              <Browser size={0.7} url="app.example.com">
                <AppScreen compact={false} at={beat(1)} />
              </Browser>
            )}
          </Animate>
        </Center>
      </Camera>
    </>
  );
}
```

`Phone` lays out at 393×852 and `Browser` at 1440×900, both in their own px. `size` is the share of the frame height (Phone) or width (Browser). A whole device in frame makes small UI text, so push the `Camera` onto the part being read.

## 7. AI assistant answer

Chat on the left, the assistant's presence on a color panel. In 9:16 it stacks automatically.

```tsx
// Scene length: 4s (8 beats)
import { SplitPanel, ChatBubble, StatusCycle, StreamText, Orb, VoiceWave, useSceneBeats, useFormat, useTheme } from "fastmotion";

export function AssistantAnswer() {
  const beat = useSceneBeats();
  const t = useTheme();
  const { unit } = useFormat();
  return (
    <SplitPanel
      sideColor={t.colors.accents[0]}
      main={
        <div style={{ position: "absolute", inset: 0, background: "#fff", padding: unit * 0.06, display: "flex", flexDirection: "column", justifyContent: "center", gap: unit * 0.03 }}>
          <ChatBubble role="user" delay={beat(0.5)}>Tomorrow: dentist at ten, call Lisa, read chapter four</ChatBubble>
          <StatusCycle delay={beat(1.5)} each={beat(1)} items={[{ text: "Reading your calendar…" }, { text: "Finding free time…" }]} />
          <StreamText delay={beat(3.5)} wps={14} text="Three items for tomorrow. Dentist at 10:00, chapter four at 11:30, and Lisa after lunch." />
        </div>
      }
      side={
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: unit * 0.04 }}>
          <Orb size={0.2} energy={1} />
          <VoiceWave bars={22} width={0.22} height={0.06} color="#fff" />
        </div>
      }
    />
  );
}
```

## 8. Number payoff

```tsx
// Scene length: 2.5s (5 beats)
import { Center, Counter, WordBuild, MeshGradient, useSceneBeats, useTheme } from "fastmotion";

export function NumberPayoff() {
  const beat = useSceneBeats();
  const t = useTheme();
  return (
    <>
      <MeshGradient colors={["#1fb57a", "#0d2b22", "#3d6bff", "#0b1a33"]} base={t.colors.bg} />
      <Center gap={0.01}>
        <Counter from={1} to={1.4} decimals={1} suffix="×" size={0.24} delay={beat(0)} duration={beat(2)} />
        <WordBuild text="It learns how long things *really* take." size={0.045} weight={500} delay={beat(1)} stagger={beat(0.5)} accentColor={t.colors.muted} />
      </Center>
    </>
  );
}
```

`ProgressBar` (from → to, with an optional counting label) works for "93/100" payoffs.

## 9. One word swaps

```tsx
// Scene length: 3s (6 beats)
import { Center, Solid, WordSwap, useSceneBeats, useFormat, useTheme } from "fastmotion";

export function WordSwapLine() {
  const beat = useSceneBeats();
  const t = useTheme();
  const { pick } = useFormat();
  return (
    <>
      <Solid color={t.colors.bg} />
      <Center>
        <WordSwap prefix="One planner to" words={["sort.", "schedule.", "track.", <b key="all">run your life.</b>]} each={beat(1.25)} size={pick({ landscape: 0.08, vertical: 0.068 })} weight={600} />
      </Center>
    </>
  );
}
```

The last word stays. Bold or accent it as the payoff. In 9:16, keep the whole line short enough to fit at the chosen size.

## 10. Work getting done

```tsx
// Scene length: 3s (6 beats)
import { Center, Solid, BlurReveal, Checklist, Confetti, useSceneBeats, useTheme } from "fastmotion";

export function GettingDone() {
  const beat = useSceneBeats();
  const t = useTheme();
  return (
    <>
      <Solid color={t.colors.bg} />
      <Center gap={0.04}>
        <BlurReveal text="Done before *you* are." size={0.07} duration={beat(1.5)} />
        <Checklist delay={beat(0.5)} items={[{ label: "Reading your week", doneAt: beat(1.5) }, { label: "Finding free time", doneAt: beat(2.5) }, { label: "Planning tomorrow", doneAt: beat(3.5) }]} />
      </Center>
      <Confetti at={beat(4)} y={0.35} />
    </>
  );
}
```

## 11. Feature carousel

```tsx
// Scene length: 3s (6 beats)
import { Carousel3D, MeshGradient, useSceneBeats, useFormat, useTheme } from "fastmotion";

function FeatureCard({ title, color }: { title: string; color: string }) {
  const { unit } = useFormat();
  const t = useTheme();
  return (
    <div style={{ width: unit * 0.32, height: unit * 0.4, borderRadius: unit * 0.03, background: "#fff", padding: unit * 0.03, display: "flex", flexDirection: "column", justifyContent: "space-between", boxShadow: "0 30px 70px rgba(0,0,0,0.3)", fontFamily: t.fonts.display }}>
      <div style={{ width: unit * 0.07, height: unit * 0.07, borderRadius: unit * 0.02, background: color }} />
      <div style={{ fontSize: unit * 0.04, fontWeight: 650, color: "#111", letterSpacing: "-0.02em" }}>{title}</div>
    </div>
  );
}

export function FeatureCarousel() {
  const beat = useSceneBeats();
  const t = useTheme();
  const a = t.colors.accents;
  return (
    <>
      <MeshGradient base={t.colors.bg} />
      <Carousel3D focus={[{ at: 0, index: 0 }, { at: beat(1.5), index: 1 }, { at: beat(3), index: 2 }]} moveDuration={beat(1)}>
        <FeatureCard title="Sort" color={a[0]!} />
        <FeatureCard title="Schedule" color={a[1]!} />
        <FeatureCard title="Track" color={a[2]!} />
        <FeatureCard title="Reflect" color={a[3]!} />
      </Carousel3D>
    </>
  );
}
```

## 12. Blur-reveal line with an underline

```tsx
// Scene length: 2.5s (5 beats)
import { Center, Solid, BlurReveal, Underline, useSceneBeats, useFormat, useTheme } from "fastmotion";

export function UnderlinedLine() {
  const beat = useSceneBeats();
  const t = useTheme();
  const { unit } = useFormat();
  return (
    <>
      <Solid color={t.colors.bg} />
      <Center gap={0.03}>
        <BlurReveal text="Millions of businesses" size={0.08} duration={beat(1.5)} />
        <p style={{ margin: 0, fontFamily: t.fonts.display, fontSize: unit * 0.06, fontWeight: 600, color: t.colors.fg }}>
          meet the <Underline delay={beat(2)}>new</Underline> way to plan
        </p>
      </Center>
    </>
  );
}
```

## 13. End card

```tsx
// Scene length: 3.5s (7 beats), as the last scene
import { EndCard, MeshGradient, useFormat, useTheme } from "fastmotion";

export function Closing() {
  const t = useTheme();
  const { unit } = useFormat();
  const logo = <div style={{ width: unit * 0.1, height: unit * 0.1, borderRadius: unit * 0.028, background: t.colors.accents[0] }} />;
  return (
    <>
      <MeshGradient base={t.colors.bg} seed="end" />
      <EndCard logo={logo} title="Tell Lena. *She plans it.*" chips={["iPhone", "Android", "Web"]} url="example.com" />
    </>
  );
}
```

For store badges, pass `badges={[<img src={appStoreBadgeUrl} …/>]}` using the official badge artwork (from Apple's and Google's marketing sites). Don't redraw them.

## 14. Pulse on the beat (custom component)

```tsx
// Scene length: 2s (4 beats)
import { Center, Solid, useBeat, useFormat, useTheme } from "fastmotion";

function PulseDot() {
  const b = useBeat(); // null when the composition has no beats
  const { unit } = useFormat();
  const t = useTheme();
  const hit = b?.hit(10) ?? 0; // 1 on the beat, decaying over ~10 frames
  return <div style={{ width: unit * 0.12, height: unit * 0.12, borderRadius: "50%", background: t.colors.accents[b?.inBar ?? 0], transform: `scale(${1 + 0.25 * hit})` }} />;
}

export function BeatPulse() {
  const t = useTheme();
  return (
    <>
      <Solid color={t.colors.bg} />
      <Center>
        <PulseDot />
      </Center>
    </>
  );
}
```

## 15. Custom component skeleton

Your own components animate like the kit's. Time comes in through `useFrame` or the helpers, sizes come from `unit`, and colors and fonts come from the theme.

```tsx
// Scene length: 2.5s (5 beats)
import { Anchor, Center, Solid, useEnter, useExit, usePress, presetStyle, mergeMotion, useFormat, useTheme, useSceneBeats, type Time } from "fastmotion";

function PlanButton({ enterAt, pressAt, exitAt }: { enterAt: Time; pressAt: Time; exitAt: Time }) {
  const t = useTheme();
  const { unit } = useFormat();
  const p = useEnter({ delay: enterAt });       // 0 → 1 spring
  const x = useExit({ at: exitAt });            // 0 → 1 after exitAt
  const press = usePress(pressAt);             // 0 → 1 → 0 around a click
  const motion = mergeMotion(presetStyle("pop", p), presetStyle("blur", 1 - x));
  return (
    <Anchor id="plan">
      <div style={{ ...motion, padding: `${unit * 0.02}px ${unit * 0.05}px`, borderRadius: unit * 0.05, background: t.colors.accents[0], color: "#fff", fontFamily: t.fonts.text, fontWeight: 600, fontSize: unit * 0.04, scale: `${1 - 0.06 * press}` }}>
        Plan it
      </div>
    </Anchor>
  );
}

export function CustomButtonScene() {
  const beat = useSceneBeats();
  const t = useTheme();
  return (
    <>
      <Solid color={t.colors.bg} />
      <Center>
        <PlanButton enterAt={beat(0)} pressAt={beat(2)} exitAt={beat(3.5)} />
      </Center>
    </>
  );
}
```

`presetStyle` returns `opacity`/`transform`/`filter`. Put an extra transform in the separate `scale`/`translate` CSS properties (as above), or combine with `mergeMotion`, so you don't overwrite it.

## 16. Screenshot fallback

When a screen is too complex to rebuild, use the real screenshot and move the camera over it.

```tsx
// Scene length: 2.5s (5 beats)
import { Camera, Anchor, Center, Solid, Browser, useSceneBeats, useFormat } from "fastmotion";

// In a real scene: import shot from "../assets/dashboard.png";
const shot = "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='1440' height='900'><rect width='1440' height='900' fill='#f4f5f7'/><rect x='60' y='60' width='600' height='80' rx='16' fill='#3d6bff'/><text x='90' y='115' font-family='sans-serif' font-size='40' fill='white'>Revenue +18%</text></svg>`);

export function ScreenshotPan() {
  const beat = useSceneBeats();
  const { pick } = useFormat();
  return (
    <>
      <Solid color="#eceef3" />
      <Camera keys={[{ at: 0, zoom: 1 }, { at: beat(1), focus: "kpi", fit: pick({ landscape: 0.7, vertical: 0.9 }), duration: beat(2) }]}>
        <Center>
          <div style={{ position: "relative" }}>
            <Browser size={0.7} media={shot} />
            {/* An invisible anchor over the region you want to push into (Browser coordinates scaled). */}
            <Anchor id="kpi" style={{ position: "absolute", left: "4%", top: "10%", width: "42%", height: "12%" }} />
          </div>
        </Center>
      </Camera>
    </>
  );
}
```

Screenshots blur when you zoom past 1×, because they're pixels. Capture them at 2× (Retina) and keep pushes moderate, or rebuild the part you zoom into.

## 17. Words gather into a line (editorial hook)

Loose words appear scattered over a quiet paper background, gather into one sentence, leave word by word, and the punchline lands. Each word arrives in a warm accent and settles to ink. Small type on a lot of empty space reads as confident and editorial. This is the opposite of a shouted headline.

```tsx
// Scene length: 4s (8 beats)
import { Center, Solid, Grain, WordBuild, useSceneBeats } from "fastmotion";

const paper = "#f8f4ee";
const ink = "#1b1b1b";
const amber = "#f0a020";

export function GatherHook() {
  const beat = useSceneBeats();
  return (
    <>
      <Solid color={paper} />
      <Center>
        <WordBuild text="Your plan was never the problem" size={0.05} weight={500} color={ink} tracking={-0.01} scatter={0.8} stagger={beat(0.1)} gatherAt={beat(1)} flash={amber} outAt={beat(3.5)} outStagger={beat(0.12)} outPreset="fade" />
      </Center>
      <Center>
        <WordBuild text="The busywork *is.*" size={0.05} weight={500} color={ink} accentColor={amber} tracking={-0.01} delay={beat(4.5)} stagger={beat(0.25)} flash={amber} />
      </Center>
      <Grain />
    </>
  );
}
```

The two lines make a reframe: name what people blame, then the real enemy. Keep both lines under 7 words. `gatherAt` is the beat the sentence snaps together; without it each word flies in as it appears.

## 18. Logo build: dot → mark → wordmark

A dot grows into the mark, the mark's details unfold one by one, then the wordmark drops in letter by letter, each letter landing in a brand color and settling to ink. Once built, the lockup keeps breathing instead of freezing.

```tsx
// Scene length: 4s (8 beats)
import { Center, Solid, Grain, Breathe, WordBuild, useEnter, useSceneBeats, useFormat, interpolate, useFrame, Easing } from "fastmotion";

const paper = "#f8f4ee";
const ink = "#141414";
const wedges = ["#f7c548", "#f59e6b", "#ee6f6f", "#e86aa6", "#a07be8"];

/** The mark: a dot grows into a disc, then wedges unfold one by one around its right half. */
function Mark({ at, size }: { at: number; size: number }) {
  const frame = useFrame();
  const grow = useEnter({ delay: at, spring: { stiffness: 220, damping: 16 } });
  const r = 48;
  return (
    <svg width={size} height={size} viewBox="-50 -50 100 100" style={{ overflow: "visible", transform: `scale(${0.15 + 0.85 * grow})` }}>
      <circle r={r} fill={ink} />
      {wedges.map((c, i) => {
        // Each wedge sweeps open from the top, clockwise, one after another.
        const t = interpolate(frame, [at + 10 + i * 3, at + 18 + i * 3], [0, 1], { easing: Easing.out });
        if (t <= 0) return null;
        const a0 = -90 + i * 36;
        const a1 = a0 + 34 * t;
        const p = (a: number, rr: number) => `${Math.cos((a * Math.PI) / 180) * rr} ${Math.sin((a * Math.PI) / 180) * rr}`;
        return <path key={c} d={`M ${p(a0, 8)} L ${p(a0, 40)} A 40 40 0 0 1 ${p(a1, 40)} L ${p(a1, 8)} Z`} fill={c} />;
      })}
    </svg>
  );
}

export function LogoBuild() {
  const beat = useSceneBeats();
  const { unit } = useFormat();
  return (
    <>
      <Solid color={paper} />
      <Center>
        <Breathe delay={beat(4)}>
          <div style={{ display: "flex", alignItems: "center", gap: unit * 0.025 }}>
            <Mark at={beat(0)} size={unit * 0.16} />
            <WordBuild text="pulp" split="char" size={0.15} weight={800} color={ink} tracking={-0.04} delay={beat(2)} stagger={beat(0.2)} preset="down" flash={wedges[1]} flashFor={beat(1)} />
          </div>
        </Breathe>
      </Center>
      <Grain />
    </>
  );
}
```

Rebuild your real mark as SVG parts so each part can arrive on its own (segments, strokes, dots). Play the same build again as the end card: a bookend makes the ending feel designed.

## 19. Working state after a click

After the cursor clicks submit, open the next scene with a circular wipe from the click point. In it, a dark pill grows from a square into a wide status bar with a spinner and a soft colored glow under it.

```tsx
// Scene length: 3s (6 beats)
import { Center, Solid, Grain, Spinner, WordBuild, useSceneBeats, useFormat, useFrame, interpolate, spring, useVideoConfig, useTheme } from "fastmotion";

/** A dark status pill that grows from a square into a wide bar, with a soft colored glow under it. */
function WorkingPill({ at, label }: { at: number; label: string }) {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const { unit } = useFormat();
  const t = useTheme();
  const h = unit * 0.11;
  const pop = spring({ frame, fps, delay: at, stiffness: 300, damping: 20 });
  const widen = spring({ frame, fps, delay: at + 6, stiffness: 160, damping: 22 });
  const w = interpolate(widen, [0, 1], [h * 1.3, unit * 0.6]);
  return (
    <div style={{ position: "relative", width: w, height: h, transform: `scale(${0.6 + 0.4 * pop})`, opacity: Math.min(1, pop * 2) }}>
      <div style={{ position: "absolute", left: "12%", right: "12%", bottom: -h * 0.12, height: h * 0.5, borderRadius: h, background: "linear-gradient(90deg, #f59e6b, #e86aa6, #8f9bff)", filter: `blur(${h * 0.28}px)`, opacity: 0.8 * widen }} />
      <div style={{ position: "absolute", inset: 0, borderRadius: h * 0.32, background: "#150c0c", display: "flex", alignItems: "center", gap: h * 0.3, padding: `0 ${h * 0.32}px`, overflow: "hidden", boxShadow: "0 18px 40px rgba(0,0,0,0.25)" }}>
        <Spinner size={0.042} color="#f5b78f" />
        <div style={{ opacity: widen, whiteSpace: "nowrap" }}>
          <WordBuild text={label} size={0.042} weight={500} color="#fff" align="left" maxWidth="none" delay={at + 10} stagger={2} style={{ fontFamily: t.fonts.text }} />
        </div>
      </div>
    </div>
  );
}

export function WorkingState() {
  const beat = useSceneBeats();
  return (
    <>
      <Solid color="#f6f2ec" />
      <Center>
        <WorkingPill at={beat(0.25)} label="Reading your style…" />
      </Center>
      <Center style={{ justifyContent: "flex-end", paddingBottom: "24%" }}>
        <WordBuild text="Learning what *you* like." size={0.045} weight={500} color="#1b1b1b" accentColor="#e0663a" delay={beat(3)} />
      </Center>
      <Grain />
    </>
  );
}
```

The transition into this scene starts at the button. `origin` is the click point as a fraction of the stage, and a neutral `color` leads the wipe:

```
<Series.Transition kind="reveal" origin={[0.71, 0.42]} color="#8a8a8a" duration="0.35s" />
```

## 20. Flash-cut montage

A line sets it up ("Say hello."), then a burst of hard cuts shows one character, product or idea in many styles, about 4–5 frames each. The range is the message: nobody reads the shots one by one, they feel the variety.

```tsx
// Scene length: 3.5s (7 beats)
import { Center, Solid, Grain, FlashCuts, WordBuild, Animate, useSceneBeats, useFormat } from "fastmotion";
import { fonts, loadFont } from "fastmotion/fonts";

const serif = loadFont(fonts.instrumentSerif);

/** The same simple character, restyled per shot. Swap in your mascot, product or logo. */
function Character({ body, eye = "#141414", size }: { body: string; eye?: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      <rect x="10" y="14" width="80" height="72" rx="30" fill={body} stroke="#141414" strokeWidth="5" />
      <ellipse cx="42" cy="44" rx="5" ry="10" fill={eye} />
      <ellipse cx="60" cy="44" rx="5" ry="10" fill={eye} />
    </svg>
  );
}

// Each shot: a full-frame "material" and the character in it. Keep them bold and different.
const shots: Array<[bg: string, body: string, eye?: string]> = [
  ["radial-gradient(circle at 50% 45%, #b3122e, #3d0410)", "#d8263f"],
  ["linear-gradient(160deg, #ffb347, #e8670c)", "#ffd27a"],
  ["radial-gradient(circle at 50% 50%, #1f2a1d, #050805)", "#e9c46a"],
  ["linear-gradient(200deg, #ffe7a3, #f4b33d)", "#fff4d6"],
  ["radial-gradient(circle at 40% 40%, #2b2bff, #0b0b40)", "#a5b4ff", "#0b0b40"],
  ["linear-gradient(135deg, #f9d1e6, #e86aa6)", "#ffe3f0"],
  ["radial-gradient(circle at 50% 60%, #3a2410, #0d0804)", "#ffb703"],
  ["linear-gradient(180deg, #c8f7dc, #2fbf71)", "#effff5"],
];

export function StyleMontage() {
  const beat = useSceneBeats();
  const { unit } = useFormat();
  return (
    <>
      <Solid color="#f8f4ee" />
      <Center>
        <Animate in="rise" outAt={beat(1.25)} out="fade" outDuration="0.12s">
          <span style={{ fontFamily: serif, fontStyle: "italic", fontSize: unit * 0.11, background: "linear-gradient(90deg, #e86aa6, #f59e6b)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>Say hello.</span>
        </Animate>
      </Center>
      <FlashCuts delay={beat(1.5)} each="0.15s">
        {shots.map(([bg, body, eye], i) => (
          <div key={i} style={{ position: "absolute", inset: 0, background: bg, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Character body={body} eye={eye} size={unit * 0.36} />
          </div>
        ))}
      </FlashCuts>
      <Center style={{ justifyContent: "flex-end", paddingBottom: "12%" }}>
        <WordBuild text="One friend. *Every style.*" size={0.045} weight={600} color="#fff" accentColor="#fff" delay={beat(4.6)} />
      </Center>
      <Grain opacity={0.05} />
    </>
  );
}
```

Use a montage once per video, for 1–3 seconds. Every shot needs the subject in the same place and size, so the eye stays locked while the world around it changes. Make the styles bold and different from each other (material, color, light). Shots that are too similar read as flicker.

## 21. Sticker collage

Brand pieces slap onto the frame as die-cut stickers, each with its own tilt. One lands with its blank back up and flips to the print, like peeling it off the sheet. It's a tactile, playful send-off before the end card.

```tsx
// Scene length: 2.5s (5 beats)
import { Solid, Grain, Sticker, useSceneBeats, useFormat } from "fastmotion";

export function StickerCollage() {
  const beat = useSceneBeats();
  const { unit, pick } = useFormat();
  const place = (x: number, y: number) => ({ position: "absolute" as const, left: `${x * 100}%`, top: `${y * 100}%`, translate: "-50% -50%" });
  return (
    <>
      <Solid color="#f8f4ee" />
      <div style={place(pick({ landscape: 0.3, vertical: 0.3 }), pick({ landscape: 0.4, vertical: 0.34 }))}>
        <Sticker delay={beat(0)} rotate={-6}>
          <div style={{ width: unit * 0.26, height: unit * 0.26, borderRadius: "50%", background: "conic-gradient(#f59e6b, #e86aa6, #a07be8, #f7c548, #f59e6b)" }} />
        </Sticker>
      </div>
      <div style={place(pick({ landscape: 0.54, vertical: 0.68 }), pick({ landscape: 0.32, vertical: 0.4 }))}>
        <Sticker delay={beat(0.5)} rotate={10} flip>
          <div style={{ padding: `${unit * 0.03}px ${unit * 0.05}px`, borderRadius: unit * 0.08, background: "#f7d348", fontFamily: "system-ui", fontWeight: 900, fontSize: unit * 0.1, color: "#e2621b", letterSpacing: "-0.04em" }}>pulp</div>
        </Sticker>
      </div>
      <div style={place(pick({ landscape: 0.4, vertical: 0.36 }), pick({ landscape: 0.66, vertical: 0.5 }))}>
        <Sticker delay={beat(1)} rotate={-4}>
          <div style={{ fontFamily: "system-ui", fontWeight: 900, fontSize: unit * 0.15, color: "#e2621b", letterSpacing: "-0.05em", lineHeight: 1 }}>pulp</div>
        </Sticker>
      </div>
      <div style={place(pick({ landscape: 0.72, vertical: 0.62 }), pick({ landscape: 0.6, vertical: 0.64 }))}>
        <Sticker delay={beat(1.5)} rotate={7} border={0.012}>
          <div style={{ width: unit * 0.26, height: unit * 0.32, background: "repeating-linear-gradient(45deg, #a07be8 0 12px, #f59e6b 12px 24px)", display: "flex", alignItems: "flex-end", justifyContent: "center", padding: unit * 0.012 }}>
            <span style={{ background: "#fff", fontFamily: "system-ui", fontWeight: 600, fontSize: unit * 0.03, padding: "2px 8px", color: "#141414" }}>Pour it on.</span>
          </div>
        </Sticker>
      </div>
      <Grain />
    </>
  );
}
```

Put 3–5 stickers in a loose cluster that overlaps a little, with alternating tilts (−8…10°). Stagger them every ½ beat. Use real brand assets: the logo, the wordmark, a badge, an illustration.
