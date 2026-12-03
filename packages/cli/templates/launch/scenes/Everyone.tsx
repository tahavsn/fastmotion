/** WIDEN (3s): who it's for, as one sentence where a single word keeps changing on the beat. */
import { Center, Solid, WordSwap, useSceneBeats, useFormat, useTheme } from "fastmotion";

export function Everyone() {
  const beat = useSceneBeats();
  const t = useTheme();
  const { pick } = useFormat();
  return (
    <>
      <Solid color={t.colors.bg} />
      <Center>
        <WordSwap prefix="Built for" words={["sales.", "support.", "founders.", <b key="all">everyone.</b>]} each={beat(1.25)} delay={beat(0)} size={pick({ landscape: 0.085, vertical: 0.075 })} weight={600} />
      </Center>
    </>
  );
}
