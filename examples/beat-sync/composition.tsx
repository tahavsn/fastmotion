/**
 * Beat-sync example: scene cuts on downbeats, words on beats, pulses on every hit.
 *
 *   fastmotion demo-track track.m4a --bpm 118 --bars 8   (placeholder music)
 *   fastmotion beats track.m4a                            (→ track.beats.json)
 */
import { defineComposition, beatGrid, useBeat, useFormat, interpolate, type BeatsData } from "@fastmotion/core";
import { fonts, loadFont } from "@fastmotion/fonts";
import { Theme, createTheme, Series, MeshGradient, Solid, Center, WordBuild, ScatterGather, Orb, EndCard, Chip, useTheme } from "@fastmotion/kit";
import beatsJson from "./track.beats.json";

const beats = beatsJson as BeatsData;
const FPS = 30;
const grid = beatGrid(beats, FPS);
const geist = loadFont(fonts.geist);
const theme = createTheme({ fonts: { display: geist, text: geist } });

/** Four dots; the current beat of the bar lights up and kicks on every hit. */
function BeatMeter() {
  const b = useBeat();
  const { unit } = useFormat();
  const t = useTheme();
  const hit = b?.hit(10) ?? 0;
  return (
    <Center gap={0.05}>
      <Orb size={0.16} energy={hit * 2} style={{ transform: `scale(${1 + hit * 0.12})` }} />
      <div style={{ display: "flex", gap: unit * 0.03 }}>
        {[0, 1, 2, 3].map((i) => {
          const on = b && b.index >= 0 && b.inBar === i;
          const s = on ? 1 + hit * 0.5 : 1;
          return <div key={i} style={{ width: unit * 0.035, height: unit * 0.035, borderRadius: "50%", background: on ? t.colors.accents[i % 4] : "rgba(255,255,255,0.18)", transform: `scale(${s})` }} />;
        })}
      </div>
      <WordBuild text="Pulses follow *every* hit." size={0.05} weight={600} />
    </Center>
  );
}

/** Flash of light on each downbeat, for punch on the cut. */
function DownbeatFlash() {
  const b = useBeat();
  if (!b || b.inBar !== 0) return null;
  return <Solid color="#fff" style={{ opacity: interpolate(b.since, [0, 6], [0.18, 0]), mixBlendMode: "overlay" }} />;
}

const tools = ["Calendar", "Notes", "Reminders", "Email", "Chat", "Docs"];
const halfBeat = Math.round(grid.span(0, 1) / 2);

// Each scene's length is measured on the grid, so every cut falls on a bar line.
const timeline = [
  <Series.Scene key="1" duration={grid.bar(2)}>
    <MeshGradient seed="b1" />
    <Center>
      <WordBuild text="Every *cut* lands on the beat." delay={grid.beat(0)} stagger={grid.span(0, 1)} />
    </Center>
  </Series.Scene>,
  <Series.Transition key="t1" kind="cut" />,
  <Series.Scene key="2" duration={grid.bar(4) - grid.bar(2)}>
    <Solid color="#0b0b10" />
    <BeatMeter />
  </Series.Scene>,
  <Series.Transition key="t2" kind="cut" />,
  <Series.Scene key="3" duration={grid.bar(6) - grid.bar(4)}>
    <Solid color="#09090c" />
    <ScatterGather each={halfBeat} gatherAt={grid.bar(6) - grid.bar(4) - 16} gatherDuration={14}>
      {tools.map((name) => (
        <Chip key={name} size={0.04}>
          {name}
        </Chip>
      ))}
    </ScatterGather>
  </Series.Scene>,
  <Series.Transition key="t3" kind="cut" />,
  <Series.Scene key="4" duration={grid.beat(32) - grid.bar(6)}>
    <MeshGradient seed="b4" />
    <EndCard title="One app. *On the beat.*" chips={["iPhone", "Android", "Web"]} url="fastmotion.dev" />
  </Series.Scene>,
];

function BeatSync() {
  return (
    <Theme theme={theme}>
      <Series>{timeline}</Series>
      <DownbeatFlash />
    </Theme>
  );
}

export default defineComposition({
  id: "beat-sync",
  fps: FPS,
  durationInFrames: grid.beat(32),
  formats: ["landscape", "vertical"],
  audio: { src: new URL("./track.m4a", import.meta.url).href, beats },
  component: BeatSync,
});
