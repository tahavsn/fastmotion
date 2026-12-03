// Fixture: two cues at known frames inside a sequence, plus one outside its sequence (dropped).
import { defineComposition, Sequence, Fill, useCue } from "@fastmotion/core";

function Cues({ at }: { at: number[] }) {
  const cue = useCue();
  at.forEach((f) => cue("click", f));
  return <Fill style={{ background: "#123" }} />;
}

export default defineComposition({
  id: "sfx-fixture",
  fps: 30,
  durationInFrames: 60,
  formats: { small: { width: 320, height: 180 } },
  component: () => (
    <>
      <Cues at={[15]} />
      <Sequence from={30} duration={20}>
        {/* 10 → absolute 40. 25 is past this sequence's end, so it must not play. */}
        <Cues at={[10, 25]} />
      </Sequence>
    </>
  ),
});
