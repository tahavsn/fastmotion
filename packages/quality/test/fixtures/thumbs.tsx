// Two thumbnail variants: "good" passes every thumbnail rule; "bad" breaks each one.
import { At, defineComposition, Fill, useFormat, useFrame } from "@fastmotion/core";

function Video() {
  const f = useFrame();
  return (
    <Fill style={{ background: "#14141c" }}>
      <p style={{ position: "absolute", left: 40, top: 40, margin: 0, fontSize: 14, color: "#aaa" }}>Settings · Account · Billing · f{f}</p>
    </Fill>
  );
}

function Good() {
  const { unit } = useFormat();
  return (
    <>
      <At frame={20}>
        <Video />
      </At>
      <Fill style={{ display: "grid", placeItems: "center" }}>
        <h1 style={{ margin: 0, fontSize: unit * 0.16, fontWeight: 800, color: "#fff", fontFamily: "sans-serif" }}>Ship faster</h1>
      </Fill>
    </>
  );
}

function Bad() {
  const { unit, isVertical } = useFormat();
  return (
    <Fill style={{ background: "#777" }}>
      {/* Small, low-contrast, and too many words. */}
      <p style={{ position: "absolute", left: "10%", top: isVertical ? "4%" : "40%", margin: 0, fontSize: unit * 0.06, color: "#888", fontFamily: "sans-serif" }}>
        How we rebuilt the whole billing page in a week
      </p>
      {/* Under the duration badge (16:9) / outside the 3:4 crop (9:16). */}
      <p style={{ position: "absolute", right: "6%", bottom: "6%", margin: 0, fontSize: unit * 0.055, color: "#fff", fontFamily: "sans-serif" }}>NEW</p>
    </Fill>
  );
}

export default defineComposition({
  id: "thumbs",
  fps: 30,
  duration: 1,
  formats: { landscape: { width: 640, height: 360 }, vertical: { width: 360, height: 640 } },
  component: Video,
  thumbnails: { good: Good, bad: Bad },
});
