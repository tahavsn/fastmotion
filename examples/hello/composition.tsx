import {
  defineComposition,
  Sequence,
  Fill,
  At,
  useFrame,
  useVideoConfig,
  useFormat,
  interpolate,
  spring,
  Easing,
  SpringPresets,
} from "@fastmotion/core";

const font = `"Inter", -apple-system, "SF Pro Display", system-ui, sans-serif`;

/** Words arrive one at a time: rise, un-blur, settle. */
function WordBuild({ text, stagger = 4 }: { text: string; stagger?: number }) {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const { unit } = useFormat();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0 0.28em", fontSize: unit * 0.09, fontWeight: 700, letterSpacing: "-0.035em", color: "#fff", fontFamily: font, maxWidth: "86%" }}>
      {text.split(" ").map((w, i) => {
        const p = spring({ frame, fps, delay: i * stagger, ...SpringPresets.snappy });
        return (
          <span key={i} style={{ display: "inline-block", opacity: interpolate(p, [0, 0.6], [0, 1]), transform: `translateY(${(1 - p) * 0.45}em)`, filter: `blur(${(1 - Math.min(p, 1)) * 12}px)` }}>
            {w}
          </span>
        );
      })}
    </div>
  );
}

function Background() {
  const frame = useFrame();
  const { durationInFrames } = useVideoConfig();
  const t = frame / durationInFrames;
  const a = 30 + t * 40;
  return (
    <Fill
      style={{
        background: `radial-gradient(60% 60% at ${a}% 30%, #ff7a18 0%, transparent 60%),
                     radial-gradient(50% 50% at ${100 - a}% 80%, #3a5bff 0%, transparent 60%),
                     radial-gradient(40% 40% at 70% ${50 + t * 20}%, #e0245e 0%, transparent 60%), #08080c`,
      }}
    />
  );
}

function Card() {
  const frame = useFrame();
  const { fps } = useVideoConfig();
  const { unit, isVertical } = useFormat();
  const p = spring({ frame, fps, ...SpringPresets.bouncy });
  const tilt = interpolate(frame, [0, 40], [18, 0], { easing: Easing.out });
  return (
    <Fill style={{ display: "grid", placeItems: "center", perspective: 1600 }}>
      <div
        style={{
          width: unit * (isVertical ? 0.8 : 0.6),
          padding: unit * 0.04,
          borderRadius: unit * 0.03,
          background: "rgba(255,255,255,0.96)",
          boxShadow: "0 40px 120px rgba(0,0,0,0.45)",
          transform: `scale(${0.6 + 0.4 * p}) rotateX(${tilt}deg)`,
          opacity: interpolate(p, [0, 0.4], [0, 1]),
          fontFamily: font,
        }}
      >
        <div style={{ fontSize: unit * 0.035, fontWeight: 700, color: "#111", letterSpacing: "-0.02em" }}>Pick up mum's prescription</div>
        <div style={{ fontSize: unit * 0.022, color: "#666", marginTop: unit * 0.01 }}>Today · 10:00 · Family</div>
      </div>
    </Fill>
  );
}

function Hello() {
  return (
    <>
      <Background />
      <Sequence from={0} duration="1.6s" name="headline">
        <Fill style={{ display: "grid", placeItems: "center" }}>
          <WordBuild text="Fast, smooth motion." />
        </Fill>
      </Sequence>
      <Sequence from="1.6s" name="card">
        <Card />
      </Sequence>
    </>
  );
}

/**
 * Thumbnail: the video's last moment (the card), pushed in and shifted aside, with a headline
 * of three words on a dark scrim. The 9:16 cover stacks them instead.
 */
function Thumbnail() {
  const { unit, isVertical } = useFormat();
  return (
    <>
      <Fill style={{ transform: isVertical ? "translateY(16%) scale(1.15)" : "translateX(24%) scale(1.55)" }}>
        <At frame="2.9s">
          <Hello />
        </At>
      </Fill>
      <Fill style={{ background: isVertical ? "linear-gradient(180deg, rgba(8,8,12,0.9) 25%, transparent 55%)" : "linear-gradient(90deg, rgba(8,8,12,0.92) 30%, transparent 62%)" }} />
      <Fill style={{ display: "flex", alignItems: isVertical ? "flex-start" : "center", padding: isVertical ? `${unit * 0.42}px ${unit * 0.08}px` : `0 ${unit * 0.08}px` }}>
        <div style={{ fontFamily: font, fontWeight: 800, fontSize: unit * 0.15, lineHeight: 0.95, letterSpacing: "-0.04em", color: "#fff", maxWidth: isVertical ? "100%" : "50%" }}>
          Motion as <span style={{ color: "#ff7a18" }}>code</span>
        </div>
      </Fill>
    </>
  );
}

export default defineComposition({
  id: "hello",
  fps: 30,
  duration: 3,
  formats: ["landscape", "vertical"],
  component: Hello,
  thumbnails: { card: Thumbnail },
});
