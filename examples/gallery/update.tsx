/** A 30-second Fastmotion release film. All distances scale from the short side. */
import { Anchor, Camera, Center, createTheme, defineComposition, Easing, interpolate, KineticText, MotionTheme,
  Series, SharedElement, Theme, useCue, useFormat, useAbsoluteFrame, useFrame, useMotionDirection, type MotionDirection } from "fastmotion";
import { fonts, loadFont } from "fastmotion/fonts";
import type { ReactNode } from "react";

const display = loadFont(fonts.geist), mono = loadFont(fonts.geistMono);
const paper = "#fff6e6", ink = "#181512", orange = "#ff5525";
const theme = createTheme({ fonts: { display, mono }, colors: { fg: ink, bg: paper } });
const fps = 60;
const ramp = (f: number, a: number, b: number) => interpolate(f, [a * fps, b * fps], [0, 1], { easing: Easing.inOut });

function Plate({ children, bg = paper, label }: { children: ReactNode; bg?: string; label: string }) {
  const { unit: u } = useFormat();
  const f = useFrame();
  const progress = useAbsoluteFrame() / (fps * 30);
  return <div style={{ position: "absolute", inset: 0, background: bg, fontFamily: display, color: bg === ink ? paper : ink }}>
    {children}
    <div style={{ position: "absolute", inset: "5% 6% auto", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: u * .029, fontFamily: mono }}>
      <b style={{ letterSpacing: "-.05em" }}>fastmotion</b><span style={{ opacity: label === "RELEASE NOTES" ? 1 - ramp(f, 3.6, 4) : ramp(f, .2, .65) }}>{label}</span>
    </div>
    <div style={{ position: "absolute", bottom: "5%", left: "6%", width: "88%", height: 3, background: "currentColor", opacity: .25 }} />
    <div style={{ position: "absolute", bottom: "5%", left: "6%", width: (88 * progress) + "%", height: 3, background: "currentColor" }} />
  </div>;
}

// The same radial mark passes from scene to scene.
function Mark({ color = orange }: { color?: string }) {
  const f = useAbsoluteFrame();
  return <svg viewBox="-100 -100 200 200" width="100%" height="100%" style={{ display: "block" }}>
    {Array.from({ length: 16 }, (_, i) => <rect key={i} x={-8} y={-97} width={16} height={73 + 5 * Math.sin(f / 24 + i * .78)}
      rx={8} fill={color} transform={`rotate(${i * 22.5 + f * .75 + 60 * ramp(f, 0, 1) + 60 * ramp(f, 2.45, 3.55) + 65 * ramp(f, 6.25, 7.6)})`} />)}
  </svg>;
}

function Opening({ second = false }: { second?: boolean }) {
  const { unit: u, isVertical: v } = useFormat();
  const f = useFrame();
  const size = u * (second ? .55 : .22);
  return <Plate label={second ? "01 / SHARED ELEMENTS" : "RELEASE NOTES"} bg={second ? ink : paper}>
    <SharedElement id="sun" style={{ position: "absolute", left: second && !v ? "73%" : "50%", top: second ? v ? "34%" : "50%" : "31%", margin: -size / 2, width: size, height: size }}>
      <Mark />
    </SharedElement>
    <div style={{ position: "absolute", left: second && !v ? "5%" : "4%", opacity: second ? 1 : 1 - ramp(f, 3.55, 4.1), width: second && !v ? "45%" : "92%", top: second ? v ? "56%" : "36%" : "47%" }}>
      {second ? <KineticText text="One shape." color={paper} size={v ? .121 : .14} split="characters" delay="0.72s" /> :
        v ? <>
          <KineticText text="Hi, I’m" size={.085} split="characters" delay="0.35s" />
          <KineticText text="GPT-6.3 Astra." size={.123} split="characters" delay="0.55s" />
        </> : <KineticText text="Hi, I’m GPT-6.3 Astra." size={.14} split="characters" delay="0.35s" />}
      {second ? <KineticText text="Two scenes." color={orange} size={v ? .12 : .133} delay="1.65s" /> :
        <div style={{ marginTop: u * .035 }}>
          <KineticText text="Here’s what I added to Fastmotion." delay="1.25s" size={.043} weight={500} stagger="0.14s" duration="0.52s" />
        </div>}
    </div>
  </Plate>;
}

function Flight() {
  const { width, height, unit: u, isVertical: v } = useFormat();
  const { arc, move } = useMotionDirection();
  const f = useFrame();
  const cue = useCue();
  cue("swish", 93); cue("swish", 203);
  const pts = [[.24, .68], [.5, .34], [.76, .64]] as const;
  const d = u * (v ? .19 : .25);
  return <Plate label="02 / CURVED CAMERA">
    <div style={{ position: "absolute", inset: 0, clipPath: "inset(12% 0 10%)" }}>
    <Camera keys={[
      { at: 0, zoom: .95 },
      ...pts.map((_, i) => ({ at: 60 + i * 105, focus: "point" + i, zoom: v ? 2 : 1.95, arc, easing: move, duration: 75 })),
      { at: 318, zoom: .95, x: width / 2, y: height / 2, duration: 40 },
    ]}>
      <div style={{ position: "absolute", inset: "-100%", background: "radial-gradient(#d5c9b9 2px, transparent 2.5px) 0 0/42px 42px" }} />
      <svg width={width} height={height} style={{ position: "absolute" }}>
        <path d={`M${width*.24} ${height*.68} Q${width*.3} ${height*.34} ${width*.5} ${height*.34} T${width*.76} ${height*.64}`} fill="none" stroke={ink} strokeWidth={5} strokeDasharray="12 12" />
      </svg>
      {pts.map(([x, y], i) => <Anchor key={i} id={"point"+i} style={{ position: "absolute", left: width*x-d/2, top: height*y-d/2, width: d, height: d }}>
        <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", borderRadius: i === 1 ? "20%" : "50%", background: [ink, orange, "#f7d34d"][i], color: i === 0 ? paper : ink, fontWeight: 700, fontSize: d*.21, letterSpacing: "-.06em", transform: `rotate(${6*Math.sin(f/45+i)}deg)` }}>
          {["Pan", "Arc", "Land"][i]}
        </div>
      </Anchor>)}
    </Camera>
    </div>
  </Plate>;
}

const looks: MotionDirection[] = ["precision", "editorial", "spatial", "playful"];
function TypeScene({ presets = false }: { presets?: boolean }) {
  const f = useFrame();
  const cue = useCue();
  const i = Math.min(3, Math.floor(f / fps));
  if (presets) for (let j = 0; j < 4; j++) cue("pop", j * fps, { volume: .45 });
  const { isVertical: v, unit: u } = useFormat();
  const look = looks[i]!;
  return <Plate label={presets ? "04 / MOTION PRESETS" : "03 / KINETIC TYPE"} bg={presets ? [paper, "#f7d34d", ink, "#f6b6d5"][i] : orange}>
    <Center style={{ transform: `scale(${1 + (presets ? .055 : .09) * ramp(f, 1.85, 3.95)})` }}>
      {presets ? <MotionTheme direction={look}>
        <div style={{ width: u*.27, height: u*.27, marginBottom: u*.055 }}><Mark color={i === 2 ? orange : ink}/></div>
        <KineticText text={look} split="characters" size={v ? .16 : .26} delay={i * fps} color={i === 2 ? paper : ink} />
      </MotionTheme> : <>
        <KineticText text="Type" size={v ? .32 : .26} split="characters" weight={[300, 850]} duration="1.1s" />
        <KineticText text="in motion." size={v ? .176 : .24} color={paper} tracking={[.012, -.05]} split="characters" stagger="0.105s" delay="1s" duration="1.15s" />
      </>}
    </Center>
  </Plate>;
}

function Framing() {
  const f = useFrame();
  const { unit: u, isVertical: v } = useFormat();
  const size = u * (v ? .68 : 1);
  const cue = useCue();
  cue("pop", 120);
  return <Plate label="05 / FRAMING CHECKS" bg={ink}>
    <Camera keys={[{ at: 0, zoom: .8 }, { at: 35, focus: "headline", fit: 1.45, safeInset: .12, duration: 85 }]}>
      <Center>
        <Anchor id="headline" protect style={{ width: size, paddingBlock: u*.08, position: "relative" }}>
          {[0,1,2,3].map(i => <div key={i} style={{ position: "absolute", top: i < 2 ? 0 : undefined, bottom: i >= 2 ? 0 : undefined, left: i%2 ? undefined : 0, right: i%2 ? 0 : undefined, width: 50, height: 50, borderTop: "6px solid", borderLeft: "6px solid", transform: `rotate(${[0,90,270,180][i]}deg)`, color: f >= 120 ? "#aef590" : orange }}/>)}
          <KineticText text="Keep it in frame." color={paper} size={v ? .073 : .104} />
        </Anchor>
      </Center>
    </Camera>
    <div style={{ position: "absolute", top: "72%", width: "100%", textAlign: "center", color: "#aef590", fontFamily: mono, fontSize: u*.035, opacity: ramp(f, 2, 2.4) }}>
      <div style={{ margin: "0 auto", width: u*.51, height: 8, background: "#ffffff33" }}>
        <div style={{ width: 100*ramp(f, 2, 3) + "%", height: "100%", background: "#aef590" }} />
      </div>
      <div style={{ marginTop: 16 }}>{f < 175 ? "Checking bounds…" : "✓ Subject visible"}</div>
    </div>
  </Plate>;
}

function End() {
  const f = useFrame();
  const { unit: u, isVertical: v } = useFormat();
  return <Plate label="OPEN SOURCE">
    <Center gap={.035}>
      <div style={{ width: u*.24, height: u*.24 }}><Mark /></div>
      <KineticText text="fastmotion" split="characters" size={v ? .16 : .24} delay="0.3s" />
      <div style={{ fontFamily: mono, fontSize: u*.042, opacity: ramp(f, 1.2, 1.7) }}>npx fastmotion</div>
    </Center>
  </Plate>;
}

function Update() {
  return <Theme theme={theme}><MotionTheme direction="spatial"><Series>
    <Series.Scene name="intro" duration="4.8s"><Opening /></Series.Scene>
    <Series.Transition kind="shared" duration="0.8s" sfx="swish"/>
    <Series.Scene name="continuity" duration="4.3s"><Opening second /></Series.Scene>
    <Series.Transition kind="pushUp" duration="0.3s"/>
    <Series.Scene name="camera" duration="6s"><Flight /></Series.Scene>
    <Series.Transition kind="cut"/>
    <Series.Scene name="type" duration="4s"><TypeScene /></Series.Scene>
    <Series.Transition kind="cut"/>
    <Series.Scene name="directions" duration="4.3s"><TypeScene presets /></Series.Scene>
    <Series.Transition kind="whip" duration="0.3s"/>
    <Series.Scene name="framing" duration="4.4s"><Framing /></Series.Scene>
    <Series.Transition kind="reveal" duration="0.4s" color={orange}/>
    <Series.Scene name="end" duration="4s"><End /></Series.Scene>
  </Series></MotionTheme></Theme>;
}

export default defineComposition({ id: "fastmotion-update", fps, durationInFrames: fps*30, formats: ["landscape", "vertical"],
  audio: { src: new URL("./clementine.m4a", import.meta.url).href, volume: .65 }, component: Update });
