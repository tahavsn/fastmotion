/** END CARD (4s): logo → promise → where to get it. Builds in stages, then rests. */
import { EndCard, MeshGradient, useTheme } from "fastmotion";
import { Wordmark } from "../ui/Logo.js";
import { brand } from "../theme.js";

export function End() {
  const t = useTheme();
  return (
    <>
      <MeshGradient colors={[brand.primary, "#1b2a6b", "#ff7a45", "#0f1a3d"]} base={t.colors.bg} seed="end" />
      <EndCard logo={<Wordmark size={0.075} />} title="Your inbox, *sorted.*" chips={["Mac", "Windows", "iPhone", "Android"]} url={brand.url} />
    </>
  );
}
