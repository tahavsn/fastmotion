/**
 * Kit gallery: every primitive in one ~29s reel. It's also the visual regression reference
 * for @fastmotion/kit.
 */
import { defineComposition, useFormat } from "@fastmotion/core";
import { fonts, loadFont } from "@fastmotion/fonts";
import {
  Theme,
  createTheme,
  Series,
  seriesDuration,
  MeshGradient,
  Solid,
  Center,
  WordBuild,
  WordSwap,
  Typewriter,
  BlurReveal,
  Counter,
  Camera,
  Anchor,
  Cursor,
  ScatterGather,
  SplitPanel,
  Orb,
  ChatBubble,
  StatusCycle,
  StreamText,
  VoiceWave,
  Checklist,
  ProgressBar,
  Toast,
  Confetti,
  Carousel3D,
  Phone,
  StatusBar,
  EndCard,
  Animate,
  Stagger,
  Grain,
  Sticker,
  Breathe,
  FlashCuts,
  useTheme,
} from "@fastmotion/kit";
import { Notification, PillButton } from "./components/Notification.js";

const geist = loadFont(fonts.geist);
const theme = createTheme({ fonts: { display: geist, text: geist } });
const light = createTheme({ colors: { bg: "#f5f5f3", fg: "#111", muted: "rgba(17,17,17,0.55)" } }, theme);

const accent = theme.colors.accents;

/* ---------------------------------------------------------------- scenes */

function PromptScene() {
  const { unit, pick } = useFormat();
  const t = useTheme();
  return (
    <Camera
      keys={[
        // fit = fraction of the screen width the anchor fills; pick() tunes it per format.
        { at: 0, focus: "prompt", fit: pick({ landscape: 0.5, vertical: 0.86 }) },
        { at: "1.55s", focus: "gen", fit: pick({ landscape: 0.3, vertical: 0.5 }), duration: "0.5s" },
        { at: "2.35s", focus: "prompt", fit: pick({ landscape: 0.42, vertical: 0.8 }), duration: "0.6s" },
      ]}
    >
      <Center gap={0.03}>
        <Anchor id="prompt">
          <div style={{ width: unit * 0.62, padding: unit * 0.03, borderRadius: unit * 0.03, background: "#fff", boxShadow: "0 30px 80px rgba(20,30,60,0.12), 0 0 0 1px rgba(0,0,0,0.05)" }}>
            <Typewriter text="Plan my week around the *dentist* at ten" size={0.032} weight={500} color={t.colors.surfaceFg} delay="0.15s" cps={26} />
          </div>
        </Anchor>
        <Anchor id="gen">
          <PillButton label="Plan it" pressAt="2.05s" color={accent[0]!} />
        </Anchor>
      </Center>
      <Cursor
        kind="arrow"
        path={[
          { at: 0, x: 1500, y: 950 },
          { at: "1.5s", target: "gen", dx: 0.15, dy: 0.1, click: true, duration: "0.5s" },
        ]}
      />
    </Camera>
  );
}

function ChaosScene() {
  const { unit } = useFormat();
  const people = [
    ["Mum", "Can you pick up my prescription today?", "#e0245e"],
    ["Dad", "The car needs checking before the trip", "#ff6a2b"],
    ["Prof. Weber", "Reminder: essay due Friday 23:59", "#7c5cff"],
    ["Team", "Slides by tomorrow morning?", "#2f7bff"],
    ["Gym", "Your class starts in 30 min", "#18b46b"],
    ["Lisa", "Call me about Saturday!", "#e0245e"],
    ["Bank", "Your card bill is due", "#6b7280"],
    ["Dentist", "Appointment tomorrow 10:00", "#0ea5e9"],
  ] as const;
  return (
    <>
      <ScatterGather each="0.14s" gatherAt="1.7s" gatherTo={[0.5, 0.5]}>
        {people.map(([f, t, c]) => (
          <Notification key={f} from={f} text={t} color={c} />
        ))}
      </ScatterGather>
      <Center>
        <Animate in="pop" delay="2.1s">
          <svg width={unit * 0.14} height={unit * 0.14} viewBox="0 0 24 24">
            <path d="M13 2 L4 14 H11 L10 22 L20 9 H13 Z" fill="#fff" />
          </svg>
        </Animate>
      </Center>
    </>
  );
}

function AssistantScene() {
  const { unit } = useFormat();
  const t = useTheme();
  const main = (
    <div style={{ position: "absolute", inset: 0, background: "#fff", padding: unit * 0.06, display: "flex", flexDirection: "column", justifyContent: "center", gap: unit * 0.025 }}>
      <ChatBubble role="user" delay="0.3s">
        Tomorrow I've got the dentist at ten, chapter four for an hour, and I need to call Lisa
      </ChatBubble>
      <StatusCycle
        delay="0.9s"
        each="0.45s"
        items={[{ text: "Reading your calendar…" }, { text: "Checking your areas…" }, { text: "Finding free time…" }]}
      />
      <StreamText delay="2.3s" wps={16} text="Three items for tomorrow, starting with the dentist at ten. Chapter four fits at 11:30, and I put the call to Lisa after lunch." />
    </div>
  );
  return (
    <SplitPanel
      main={main}
      sideColor={accent[0]}
      delay={0}
      side={
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: unit * 0.04 }}>
          <Orb size={0.2} energy={1} />
          <VoiceWave bars={22} width={0.22} height={0.06} color="#fff" level={0.9} />
          <span style={{ fontFamily: t.fonts.text, color: "#fff", fontSize: unit * 0.026, fontWeight: 600 }}>Lena</span>
        </div>
      }
    />
  );
}

function Row({ time, title, done }: { time: string; title: string; done?: boolean }) {
  return (
    <div style={{ display: "flex", gap: 14, alignItems: "center", padding: "14px 20px", borderBottom: "1px solid #eee", fontFamily: geist }}>
      <span style={{ fontSize: 15, color: "#888", width: 48, fontVariantNumeric: "tabular-nums" }}>{time}</span>
      <span style={{ fontSize: 18, fontWeight: 500, flex: 1, color: done ? "#aaa" : "#111", textDecoration: done ? "line-through" : undefined }}>{title}</span>
      <span style={{ width: 22, height: 22, borderRadius: "50%", border: "2px solid #ddd" }} />
    </div>
  );
}

function PhoneScene() {
  return (
    <>
      <Camera
        keys={[
          { at: 0, zoom: 0.92 },
          { at: "0.7s", focus: "row", fit: 0.55, duration: "0.7s" },
          { at: "2.2s", zoom: 1, x: 960, y: 540, rotateX: 6, duration: "0.6s" },
        ]}
      >
        <Center>
          <Animate in="up" spring={{ stiffness: 140, damping: 26, mass: 1.6 }}>
            <Phone size={0.82}>
              <StatusBar />
              <div style={{ padding: "8px 20px 16px", fontFamily: geist, fontSize: 34, fontWeight: 700, letterSpacing: "-0.02em" }}>Today</div>
              <Stagger each="0.06s" in="up" delay="0.25s" distance={24}>
                <Row time="08:30" title="Gym — upper body" done />
                <Anchor id="row">
                  <Row time="10:00" title="Dentist" />
                </Anchor>
                <Row time="11:30" title="Read chapter four" />
                <Row time="14:00" title="Call Lisa about Saturday" />
                <Row time="18:00" title="Pick up mum's prescription" />
              </Stagger>
            </Phone>
          </Animate>
        </Center>
      </Camera>
      <Center style={{ justifyContent: "flex-start", paddingTop: 60 }}>
        <Toast delay="1.5s">Planned around your day</Toast>
      </Center>
      <Confetti at="1.6s" x={0.5} y={0.15} count={60} />
    </>
  );
}

function Card({ title, color }: { title: string; color: string }) {
  const { unit } = useFormat();
  return (
    <div style={{ width: unit * 0.3, height: unit * 0.38, borderRadius: unit * 0.03, background: "#fff", boxShadow: "0 30px 70px rgba(0,0,0,0.25)", padding: unit * 0.03, display: "flex", flexDirection: "column", justifyContent: "flex-end", fontFamily: geist }}>
      <div style={{ width: unit * 0.06, height: unit * 0.06, borderRadius: unit * 0.018, background: color, marginBottom: "auto" }} />
      <div style={{ fontSize: unit * 0.032, fontWeight: 650, letterSpacing: "-0.02em", color: "#111" }}>{title}</div>
    </div>
  );
}

function NumbersScene() {
  const { unit, isVertical } = useFormat();
  return (
    <Center gap={0.05} style={{ flexDirection: isVertical ? "column" : "row" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <Counter from={1} to={1.4} decimals={1} suffix="×" size={0.2} delay="0.1s" duration="1.1s" />
        <WordBuild text="It learns how long things *really* take." size={0.035} weight={600} delay="0.3s" maxWidth={unit * 0.6} />
      </div>
      <ProgressBar from={12} to={93} delay="0.3s" duration="1.3s" width={0.42} />
    </Center>
  );
}

function PaperScene() {
  const { unit } = useFormat();
  const blob = (c: string) => <div style={{ width: unit * 0.16, height: unit * 0.16, borderRadius: "50%", background: c }} />;
  return (
    <>
      <Solid color="#f8f4ee" />
      <FlashCuts delay="1.5s" each="0.13s">
        {["#f59e6b", "#e86aa6", "#a07be8", "#f8f4ee"].map((c) => (
          <Solid key={c} color={c} />
        ))}
      </FlashCuts>
      <Center gap={0.05}>
        <WordBuild text="Small type, *big* taste" size={0.05} weight={500} color="#1b1b1b" accentColor="#e0663a" scatter={0.8} gatherAt="0.5s" stagger="0.05s" flash="#f0a020" />
        <div style={{ display: "flex", gap: unit * 0.05 }}>
          <Sticker delay="0.9s" rotate={-8}>{blob("#f7c548")}</Sticker>
          <Sticker delay="1.05s" rotate={6} flip>
            <div style={{ padding: `${unit * 0.02}px ${unit * 0.04}px`, borderRadius: unit * 0.05, background: "#e2621b", color: "#fff", fontFamily: geist, fontWeight: 800, fontSize: unit * 0.06 }}>pulp</div>
          </Sticker>
          <Breathe delay="1.2s" amount={0.03}>
            <Sticker delay="1.2s" rotate={-3}>{blob("#a07be8")}</Sticker>
          </Breathe>
        </div>
      </Center>
      <Grain />
    </>
  );
}

function EndScene() {
  const { unit } = useFormat();
  return (
    <EndCard
      logo={
        <svg width={unit * 0.1} height={unit * 0.1} viewBox="0 0 24 24">
          <path d="M13 2 L4 14 H11 L10 22 L20 9 H13 Z" fill="#fff" />
        </svg>
      }
      title="Tell Lena. *She plans it.*"
      chips={["iPhone", "Android", "Web", "ChatGPT"]}
      url="fastmotion.dev"
    />
  );
}

/* ---------------------------------------------------------------- timeline */

const darkBg = (seed: string) => <MeshGradient seed={seed} />;

const timeline = [
  <Series.Scene key="1" duration="1.9s" name="headline">
    {darkBg("a")}
    <Center>
      <WordBuild text="Fast, *smooth* motion." />
    </Center>
  </Series.Scene>,
  <Series.Transition key="t1" kind="blurScale" duration="0.35s" />,
  <Series.Scene key="2" duration="2.9s" name="word swap">
    <Theme theme={light}>
      <Solid color={light.colors.bg} />
      <Center>
        <WordSwap prefix="One planner to" words={["sort", "schedule", "track", <b key="a">run your life.</b>]} each="0.55s" size={0.065} weight={600} delay="0.15s" />
      </Center>
    </Theme>
  </Series.Scene>,
  <Series.Transition key="t2" kind="crossfade" duration="0.25s" />,
  <Series.Scene key="3" duration="3.2s" name="prompt + cursor">
    <Theme theme={light}>
      <Solid color="#eef2fb" />
      <PromptScene />
    </Theme>
  </Series.Scene>,
  <Series.Transition key="t3" kind="zoom" duration="0.35s" />,
  <Series.Scene key="4" duration="3s" name="chaos → order">
    <Solid color="#09090c" />
    <ChaosScene />
  </Series.Scene>,
  <Series.Transition key="t4" kind="reveal" duration="0.5s" color={accent[0]} origin={[0.5, 0.5]} />,
  <Series.Scene key="5" duration="4.4s" name="assistant">
    <Theme theme={light}>
      <AssistantScene />
    </Theme>
  </Series.Scene>,
  <Series.Transition key="t5" kind="push" duration="0.4s" />,
  <Series.Scene key="6" duration="3s" name="phone push-in">
    <Theme theme={light}>
      <Solid color="#f1efe9" />
      <PhoneScene />
    </Theme>
  </Series.Scene>,
  <Series.Transition key="t6" kind="whip" duration="0.3s" />,
  <Series.Scene key="7" duration="2.6s" name="carousel">
    {darkBg("c")}
    <Carousel3D focus={[{ at: 0, index: 0 }, { at: "0.7s", index: 1 }, { at: "1.4s", index: 2 }]}>
      <Card title="Sort" color={accent[0]!} />
      <Card title="Schedule" color={accent[1]!} />
      <Card title="Track" color={accent[2]!} />
      <Card title="Reflect" color={accent[3]!} />
    </Carousel3D>
  </Series.Scene>,
  <Series.Transition key="t7" kind="blurScale" duration="0.3s" />,
  <Series.Scene key="8" duration="2.6s" name="numbers">
    <Theme theme={light}>
      <Solid color={light.colors.bg} />
      <NumbersScene />
    </Theme>
  </Series.Scene>,
  <Series.Transition key="t8" kind="pushUp" duration="0.35s" />,
  <Series.Scene key="9" duration="2s" name="checklist">
    <Theme theme={light}>
      <Solid color="#eef2fb" />
      <Center gap={0.04}>
        <BlurReveal text="Done before *you* are." size={0.07} duration="0.6s" />
        <Checklist
          delay="0.2s"
          items={[
            { label: "Reading your week", doneAt: "0.5s" },
            { label: "Finding free time", doneAt: "0.9s" },
            { label: "Planning tomorrow", doneAt: "1.3s" },
          ]}
        />
      </Center>
    </Theme>
  </Series.Scene>,
  <Series.Transition key="t9" kind="reveal" duration="0.35s" origin={[0.7, 0.4]} color="#8a8a8a" />,
  <Series.Scene key="9b" duration="2.4s" name="paper + stickers">
    <PaperScene />
  </Series.Scene>,
  <Series.Transition key="t9b" kind="blurScale" duration="0.35s" />,
  <Series.Scene key="10" duration="2.6s" name="end card">
    {darkBg("e")}
    <EndScene />
  </Series.Scene>,
];

function Gallery() {
  return (
    <Theme theme={theme}>
      <Series>{timeline}</Series>
    </Theme>
  );
}

export default defineComposition({
  id: "gallery",
  fps: 30,
  duration: seriesDuration(timeline, 30),
  formats: ["landscape", "vertical"],
  component: Gallery,
});
