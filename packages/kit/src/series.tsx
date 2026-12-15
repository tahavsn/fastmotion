/**
 * Scenes back to back, with transitions that overlap neighbors:
 *
 *   <Series>
 *     <Series.Scene duration="2s" name="hook"><Hook /></Series.Scene>
 *     <Series.Transition kind="blurScale" duration="0.35s" />
 *     <Series.Scene duration="2.5s" name="demo"><Demo /></Series.Scene>
 *   </Series>
 *
 * Or place scenes on the music's beat grid (the composition needs audio.beats):
 *
 *     <Series.Scene beats={[0, 8]}>…</Series.Scene>      // beat 0 up to beat 8
 *     <Series.Transition kind="whip" duration="0.3s" />  // starts on beat 8
 *     <Series.Scene beats={[8, 16]}>…</Series.Scene>     // starts exactly on beat 8
 *
 *   Each scene starts exactly on its first beat; a transition runs from that beat into the
 *   next scene while the previous one is still visible. Swap the track, re-run
 *   `fastmotion beats`, and the whole video re-times itself.
 *
 * Inside a scene, useFrame() starts at 0 when the scene starts (including its incoming
 * transition), so scenes are written and previewed in isolation.
 */
import { matchBoxes } from "./shared.js";
import { useLayoutEffect, useRef, Children, createContext, isValidElement, useContext, type CSSProperties, type ReactElement, type ReactNode } from "react";
import { Sequence, useFrame, useVideoConfig, useBeats, toFrames, interpolate, Easing, useCue, type Time, type EasingFn, type SfxName, type BeatGrid } from "@fastmotion/core";

export type TransitionKind = "shared" | "cut" | "crossfade" | "blurScale" | "push" | "pushUp" | "whip" | "zoom" | "reveal";

interface SceneProps {
  /** Length of the scene. Use this or `beats`. */
  duration?: Time;
  /** [first beat, end beat] on the composition's beat grid (needs audio.beats). */
  beats?: [number, number];
  name?: string;
  children?: ReactNode;
  style?: CSSProperties;
}
interface TransitionProps {
  kind?: TransitionKind;
  duration?: Time;
  easing?: EasingFn;
  /** Reveal: origin of the circle as fractions of the stage. */
  origin?: [number, number];
  /** Reveal: color of the leading wipe. */
  color?: string;
  /** Sound for this transition: a name, or false for silence. Default depends on the kind. */
  sfx?: SfxName | false;
}

/** Default transition sounds: movement gets air, soft dissolves stay silent. */
const TRANSITION_SFX: Partial<Record<TransitionKind, SfxName>> = { whip: "whoosh", reveal: "whoosh", push: "swish", pushUp: "swish", zoom: "swish" };

function Scene(_: SceneProps): null {
  return null;
}
function Transition(_: TransitionProps): null {
  return null;
}

interface Plan {
  start: number;
  length: number;
  props: SceneProps;
  enter?: { len: number; t: TransitionProps };
  exit?: { len: number; t: TransitionProps };
}

/**
 * Compute scene start frames. In duration mode each transition overlaps the two scenes around
 * it. In beat mode each scene starts on its first beat and the outgoing scene is extended by
 * the transition, so cuts land exactly on the beat.
 */
export function planSeries(children: ReactNode, fps: number, grid?: BeatGrid | null): { scenes: Plan[]; total: number } {
  const items = Children.toArray(children).filter(isValidElement) as ReactElement[];
  const scenes: Plan[] = [];
  let cursor = 0;
  let pending: { len: number; t: TransitionProps } | undefined;
  let mode: "duration" | "beats" | undefined;
  for (const el of items) {
    if (el.type === Transition) {
      const t = el.props as TransitionProps;
      const len = t.kind === "cut" ? 0 : toFrames(t.duration ?? "0.4s", fps);
      const prev = scenes.at(-1);
      if (!prev) throw new Error("<Series.Transition> must come after a <Series.Scene>");
      if (mode === "duration" && len > prev.length) throw new Error(`Transition (${len}f) is longer than the scene before it (${prev.length}f)`);
      prev.exit = { len, t };
      if (mode === "beats") prev.length += len;
      else cursor -= len;
      pending = { len, t };
    } else if (el.type === Scene) {
      const props = el.props as SceneProps;
      const sceneMode = props.beats ? "beats" : "duration";
      if (mode && mode !== sceneMode) throw new Error("<Series>: give every scene `beats` or every scene `duration`, not a mix");
      mode = sceneMode;
      if (props.beats) {
        if (!grid) throw new Error("<Series.Scene beats> needs a beat grid: add `audio: { src, beats }` to defineComposition (run `fastmotion beats track.mp3`)");
        const [a, b] = props.beats;
        if (!(b > a)) throw new Error(`<Series.Scene beats={[${a}, ${b}]}>: the end beat must be after the start beat`);
        const start = grid.beat(a);
        const length = grid.beat(b) - start;
        scenes.push({ start, length, props, enter: pending });
        cursor = start + length;
      } else {
        if (props.duration === undefined) throw new Error("<Series.Scene> needs `duration` or `beats`");
        const length = toFrames(props.duration, fps);
        scenes.push({ start: cursor, length, props, enter: pending });
        cursor += length;
      }
      pending = undefined;
    } else {
      throw new Error("<Series> children must be <Series.Scene> or <Series.Transition>");
    }
  }
  const total = scenes.reduce((m, s) => Math.max(m, s.start + s.length), 0);
  return { scenes, total };
}

function transitionStyle(kind: TransitionKind, p: number, dir: "in" | "out", t: TransitionProps): CSSProperties {
  const q = dir === "in" ? p : 1 - p; // q: 0 = fully hidden, 1 = fully shown
  switch (kind) {
    case "cut":
      return {};
    case "shared":
    case "crossfade":
      return dir === "in" ? { opacity: q } : {};
    case "blurScale":
      return dir === "in"
        ? { opacity: q, transform: `scale(${1.06 - 0.06 * q})`, filter: `blur(${(1 - q) * 18}px)` }
        : { opacity: q, transform: `scale(${0.96 + 0.04 * q})`, filter: `blur(${(1 - q) * 18}px)` };
    case "push":
      return { transform: `translateX(${dir === "in" ? (1 - q) * 100 : -(1 - q) * 100}%)` };
    case "pushUp":
      return { transform: `translateY(${dir === "in" ? (1 - q) * 100 : -(1 - q) * 100}%)` };
    case "whip":
      return { transform: `translateX(${dir === "in" ? (1 - q) * 100 : -(1 - q) * 100}%)`, filter: `blur(${Math.sin((1 - q) * Math.PI) * 24}px)` };
    case "zoom":
      return dir === "in"
        ? { opacity: q, transform: `scale(${0.85 + 0.15 * q})` }
        : { opacity: Math.min(1, q * 1.5), transform: `scale(${1 + (1 - q) * 0.6})`, filter: `blur(${(1 - q) * 10}px)` };
    case "reveal": {
      if (dir === "out") return {};
      const [ox, oy] = t.origin ?? [0.5, 0.5];
      const r = Math.hypot(Math.max(ox, 1 - ox), Math.max(oy, 1 - oy)) * 100 * 1.05;
      return { clipPath: `circle(${q * r}% at ${ox * 100}% ${oy * 100}%)` };
    }
  }
}

const SceneStart = createContext<number | null>(null);

/**
 * Beat timing inside a Series scene: `beat(k)` is the frame (relative to the scene start) of
 * the k-th beat of this scene. Fractions work (beat(1.5) is the "and" after beat 1). Without
 * music it assumes 120 BPM, so timings still feel musical.
 *
 *   const beat = useSceneBeats();
 *   <WordBuild delay={beat(0)} stagger={beat(0.5)} />
 *   <Cursor path={[{ at: 0, … }, { at: beat(3), target: "buy", click: true }]} />
 */
export function useSceneBeats(): (k: number) => number {
  const start = useContext(SceneStart) ?? 0;
  const grid = useBeats();
  const { fps } = useVideoConfig();
  if (!grid) return (k) => Math.round(k * 0.5 * fps);
  // First beat at (or within a frame of) the scene start.
  let first = Math.max(0, grid.indexAt(start + 1));
  if (grid.beat(first) < start - 1) first += 1;
  return (k) => {
    const i = Math.floor(k);
    const f = grid.beat(first + i) + (k - i) * grid.span(first + i, first + i + 1);
    return Math.round(f - start);
  };
}

function SceneWrap({ plan, index }: { plan: Plan; index: number }) {
  const frame = useFrame();
  const cue = useCue();
  if (plan.enter) {
    const t = plan.enter.t;
    const name = t.sfx === undefined ? TRANSITION_SFX[t.kind ?? "blurScale"] : t.sfx;
    // Movement sounds peak mid-transition.
    if (name) cue(name, Math.round(plan.enter.len / 2), { volume: 0.8 });
  }
  let style: CSSProperties = {};
  let wipe: ReactNode = null;
  if (plan.enter && plan.enter.len > 0 && frame < plan.enter.len) {
    const t = plan.enter.t;
    const p = interpolate(frame, [0, plan.enter.len], [0, 1], { easing: t.easing ?? Easing.inOut });
    style = transitionStyle(t.kind ?? "blurScale", p, "in", t);
    if (t.kind === "reveal" && t.color) {
      // A colored disc leads the reveal, like a paint wipe.
      const lead = interpolate(frame, [0, plan.enter.len * 0.7], [0, 1], { easing: Easing.out });
      const [ox, oy] = t.origin ?? [0.5, 0.5];
      const r = Math.hypot(Math.max(ox, 1 - ox), Math.max(oy, 1 - oy)) * 100 * 1.05;
      wipe = <div style={{ position: "absolute", inset: 0, background: t.color, clipPath: `circle(${lead * r}% at ${ox * 100}% ${oy * 100}%)`, zIndex: -1 }} />;
    }
  }
  const exitStart = plan.length - (plan.exit?.len ?? 0);
  if (plan.exit && plan.exit.len > 0 && frame >= exitStart) {
    const t = plan.exit.t;
    const p = interpolate(frame, [exitStart, plan.length], [0, 1], { easing: t.easing ?? Easing.inOut });
    style = { ...style, ...transitionStyle(t.kind ?? "blurScale", p, "out", t) };
  }
  return (
    <SceneStart.Provider value={plan.start}>
      {wipe}
      <div data-fm-scene={index} style={{ position: "absolute", inset: 0, overflow: "hidden", ...plan.props.style, ...style }}>{plan.props.children}</div>
    </SceneStart.Provider>
  );
}

/** Scenes back to back. Children: <Series.Scene duration> and <Series.Transition kind duration> between them. Transitions overlap the scenes around them. Use seriesDuration(timeline, fps) for the composition length. */
export function Series({ children }: { children: ReactNode }) {
  const { fps } = useVideoConfig();
  const grid = useBeats();
  const { scenes } = planSeries(children, fps, grid);
  const frame = useFrame();
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const i = scenes.findIndex(s => s.enter?.t.kind === "shared" && frame >= s.start && frame < s.start + s.enter.len);
    if (i < 1 || !root.current) return;
    const scene = scenes[i]!;
    const enter = scene.enter!;
    const layers = Array.from(root.current.querySelectorAll<HTMLElement>("[data-fm-scene]"))
      .filter(el => el.closest("[data-fm-series]") === root.current);
    const layer = (n: number) => layers.find(el => el.dataset.fmScene === String(n));
    const a = layer(i - 1), b = layer(i);
    if (a && b) return matchBoxes(a, b, (enter.t.easing ?? Easing.inOut)((frame - scene.start) / enter.len));
  });
  return (
    <div ref={root} data-fm-series="" style={{ display: "contents" }}>
      {scenes.map((s, i) => (
        <Sequence key={i} from={s.start} duration={s.length} name={s.props.name ?? `scene ${i + 1}`} kind="scene" style={{ zIndex: i }}>
          <SceneWrap plan={s} index={i} />
        </Sequence>
      ))}
    </div>
  );
}

Series.Scene = Scene;
Series.Transition = Transition;

/** Total length in seconds of a Series' children (use it for the composition duration). Pass the grid for beat-placed scenes. */
export function seriesDuration(children: ReactNode, fps: number, grid?: BeatGrid | null): number {
  return planSeries(children, fps, grid).total / fps;
}
