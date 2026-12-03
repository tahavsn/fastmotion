/** REVEAL (2s): name the product and its promise. One line, word by word, on the beat. */
import { MeshGradient, Center, WordBuild, useSceneBeats, useTheme } from "fastmotion";
import { brand } from "../theme.js";

export function Reveal() {
  const beat = useSceneBeats();
  const t = useTheme();
  return (
    <>
      <MeshGradient colors={[brand.primary, "#1b2a6b", "#ff7a45", "#0f1a3d"]} base={t.colors.bg} seed="reveal" />
      <Center gap={0.025}>
        <WordBuild text={`Meet *${brand.name}.*`} delay={beat(0)} stagger={beat(0.5)} accentColor="#ffffff" size={0.12} />
        <WordBuild text="The inbox that sorts itself." delay={beat(1.5)} stagger={beat(0.25)} size={0.045} weight={500} color={t.colors.muted} />
      </Center>
    </>
  );
}
