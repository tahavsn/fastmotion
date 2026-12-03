/**
 * Scenes back to back, with transitions that overlap neighbors:
 *
 *   <Series>
 *     <Series.Scene duration="2s" name="hook"><Hook /></Series.Scene>
 *     <Series.Transition kind="blurScale" duration="0.35s" />
 *     <Series.Scene duration="2.5s" name="demo"><Demo /></Series.Scene>
 *   </Series>
 *
 * Inside a scene, useFrame() starts at 0 when the scene starts (including its incoming
 * transition), so scenes are written and previewed in isolation.
 */
import { Children, isValidElement, type CSSProperties, type ReactElement, type ReactNode } from "react";
import { Sequence, useFrame, useVideoConfig, toFrames, interpolate, Easing, useCue, type Time, type EasingFn, type SfxName } from "@fastmotion/core";

export type TransitionKind = "cut" | "crossfade" | "blurScale" | "push" | "pushUp" | "whip" | "zoom" | "reveal";

interface SceneProps {
  duration: Time;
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

/** Compute scene start frames. Each transition overlaps the two scenes around it. */
export function planSeries(children: ReactNode, fps: number): { scenes: Plan[]; total: number } {
  const items = Children.toArray(children).filter(isValidElement) as ReactElement[];
  const scenes: Plan[] = [];
  let cursor = 0;
  let pending: { len: number; t: TransitionProps } | undefined;
  for (const el of items) {
    if (el.type === Transition) {
      const t = el.props as TransitionProps;
      const len = t.kind === "cut" ? 0 : toFrames(t.duration ?? "0.4s", fps);
      const prev = scenes.at(-1);
      if (!prev) throw new Error("<Series.Transition> must come after a <Series.Scene>");
      if (len > prev.length) throw new Error(`Transition (${len}f) is longer than the scene before it (${prev.length}f)`);
      prev.exit = { len, t };
      cursor -= len;
      pending = { len, t };
    } else if (el.type === Scene) {
      const props = el.props as SceneProps;
      const length = toFrames(props.duration, fps);
      scenes.push({ start: cursor, length, props, enter: pending });
      cursor += length;
      pending = undefined;
    } else {
      throw new Error("<Series> children must be <Series.Scene> or <Series.Transition>");
    }
  }
  return { scenes, total: cursor };
}

function transitionStyle(kind: TransitionKind, p: number, dir: "in" | "out", t: TransitionProps): CSSProperties {
  const q = dir === "in" ? p : 1 - p; // q: 0 = fully hidden, 1 = fully shown
  switch (kind) {
    case "cut":
      return {};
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

function SceneWrap({ plan }: { plan: Plan }) {
  const frame = useFrame();
  const cue = useCue();
  if (plan.enter) {
    const t = plan.enter.t;
    const name = t.sfx === undefined ? TRANSITION_SFX[t.kind ?? "blurScale"] : t.sfx;
    if (name) cue(name, 0, { volume: 0.8 });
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
    <>
      {wipe}
      <div style={{ position: "absolute", inset: 0, overflow: "hidden", ...plan.props.style, ...style }}>{plan.props.children}</div>
    </>
  );
}

export function Series({ children }: { children: ReactNode }) {
  const { fps } = useVideoConfig();
  const { scenes } = planSeries(children, fps);
  return (
    <>
      {scenes.map((s, i) => (
        <Sequence key={i} from={s.start} duration={s.length} name={s.props.name ?? `scene ${i + 1}`} kind="scene" style={{ zIndex: i }}>
          <SceneWrap plan={s} />
        </Sequence>
      ))}
    </>
  );
}

Series.Scene = Scene;
Series.Transition = Transition;

/** Total length in seconds of a Series' children (use it for the composition duration). */
export function seriesDuration(children: ReactNode, fps: number): number {
  return planSeries(children, fps).total / fps;
}
