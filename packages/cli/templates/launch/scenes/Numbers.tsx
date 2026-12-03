/** MOMENT 3 (4s): the payoff as one number, counted up on the beat. */
import { Center, Counter, WordBuild, MeshGradient, useSceneBeats, useTheme } from "fastmotion";
import { brand } from "../theme.js";

export function Numbers() {
  const beat = useSceneBeats();
  const t = useTheme();
  return (
    <>
      <MeshGradient colors={["#1fb57a", "#0d2b22", brand.primary, "#0b1a33"]} base={t.colors.bg} seed="numbers" />
      <Center gap={0.01}>
        <Counter from={0} to={3.2} decimals={1} suffix="h" size={0.24} delay={beat(0)} duration={beat(2)} />
        <WordBuild text="back every week. *On average.*" size={0.045} weight={500} delay={beat(1)} stagger={beat(0.5)} accentColor={t.colors.muted} />
      </Center>
    </>
  );
}
