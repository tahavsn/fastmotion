/** A first scene to replace: one headline, word by word on the beat. */
import { Center, Solid, WordBuild, useSceneBeats, useTheme } from "fastmotion";

export function Title() {
  const beat = useSceneBeats();
  const t = useTheme();
  return (
    <>
      <Solid color={t.colors.bg} />
      <Center>
        <WordBuild text="Your story *starts here.*" delay={beat(0)} stagger={beat(0.5)} />
      </Center>
    </>
  );
}
