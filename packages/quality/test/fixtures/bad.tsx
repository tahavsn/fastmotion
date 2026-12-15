// Deliberately breaks every lint rule: tiny text, a CSS animation, a long hold, an off-beat cut.
import { defineComposition, Fill, useFrame } from "@fastmotion/core";
import { Anchor, KineticText, Series } from "@fastmotion/kit";

const beats = { bpm: 120, beats: Array.from({ length: 16 }, (_, i) => i * 0.5), downbeats: [0, 2, 4, 6], duration: 8 };

function Moving() {
  const f = useFrame();
  return <Fill style={{ background: "#222" }}><div style={{ position: "absolute", left: 100 + f * 20, top: 400, width: 200, height: 200, background: "#4af" }} /></Fill>;
}

function Tiny() {
  return (
    <Fill style={{ background: "#fff", display: "grid", placeItems: "center" }}>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } } .spin { animation: spin 1s linear infinite; animation-play-state: paused; }`}</style>
      <Anchor id="offstage" protect style={{ position: "absolute", left: -200, width: 60, height: 60, transform: "scale(2)" }} />
      <div style={{ position: "absolute", bottom: 20 }}>
        <KineticText text="Masked" delay="4s" />
      </div>
      <p style={{ fontSize: 5, color: "#111" }}>Fine print nobody can read</p>
      <div className="spin" style={{ width: 40, height: 40, background: "#f40" }} />
    </Fill>
  );
}

function Edge() {
  return <Fill style={{ background: "#111" }}><p style={{ position: "absolute", left: -40, top: 150, margin: 0, fontSize: 40, color: "#fff" }}>Cut off headline</p></Fill>;
}

export default defineComposition({
  id: "bad",
  fps: 30,
  durationInFrames: 30 + 103 + 40,
  formats: { landscape: { width: 640, height: 360 } },
  audio: { beats, sfx: false },
  component: () => (
    <Series>
      {[
        <Series.Scene key="a" duration={30}><Moving /></Series.Scene>,
        // Starts at frame 30 (on the beat at 1.0s). Static for 103 frames → a 3.4s hold.
        <Series.Scene key="b" duration={103}><Tiny /></Series.Scene>,
        // Starts at frame 133 (4.43s), 2 frames before the beat at 4.5s → off-beat.
        <Series.Scene key="c" duration={40}><Edge /></Series.Scene>,
      ]}
    </Series>
  ),
});
