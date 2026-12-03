/**
 * MOMENT 1 (5s): the core action, shown big. One element isolated (the command box), typed
 * like a person would, the camera leans in on the button, the cursor clicks, a toast pays off.
 */
import { Camera, Cursor, Center, Solid, Toast, WordBuild, useSceneBeats, useFormat } from "fastmotion";
import { PromptBox } from "../ui/Prompt.js";

export function Ask() {
  const beat = useSceneBeats();
  const { pick, width, height } = useFormat();
  return (
    <>
      <Solid color="#eef1f8" />
      <Camera
        keys={[
          { at: 0, focus: "prompt", fit: pick({ landscape: 0.62, vertical: 0.92 }) },
          { at: beat(4.5), focus: "sort-button", fit: pick({ landscape: 0.32, vertical: 0.55 }), duration: beat(1) },
          { at: beat(6.5), focus: "prompt", fit: pick({ landscape: 0.58, vertical: 0.9 }), duration: beat(1) },
        ]}
      >
        <Center gap={0.05}>
          <WordBuild text="Just *ask.*" size={0.06} delay={beat(0)} stagger={beat(0.5)} color="#101114" />
          <PromptBox text="Sort everything from this week" typeAt={beat(1)} pressAt={beat(5.5)} />
        </Center>
        <Cursor
          path={[
            { at: beat(3.5), x: width * 0.8, y: height * 0.85 },
            { at: beat(4.5), target: "sort-button", dx: 0.1, dy: 0.15, click: true, duration: beat(1) },
          ]}
        />
      </Camera>
      <Center style={{ justifyContent: "flex-start", paddingTop: height * 0.08 }}>
        <Toast delay={beat(6)}>142 emails sorted</Toast>
      </Center>
    </>
  );
}
