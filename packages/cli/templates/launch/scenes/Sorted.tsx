/**
 * MOMENT 2 (4s): the result, in the real product. The camera starts already cropped into the
 * inbox list (never the whole window at thumbnail size), tags land on the beat row by row,
 * then the camera pushes into the row that matters. In 9:16 the same story plays on the
 * phone app instead of a shrunken desktop window.
 */
import { Camera, Center, Browser, Phone, StatusBar, Solid, useSceneBeats, useFormat, useTheme } from "fastmotion";
import { InboxApp, InboxList } from "../ui/Inbox.js";
import { brand } from "../theme.js";

export function Sorted() {
  const beat = useSceneBeats();
  const { isVertical, pick } = useFormat();
  const t = useTheme();
  // Tags start on beat 1 and land every half beat.
  const tagsFrom = beat(1);
  const tagEvery = beat(0.5);

  const device = isVertical ? (
    <Phone size={0.8}>
      <StatusBar />
      <div style={{ padding: "8px 24px 14px", fontFamily: t.fonts.display, fontSize: 38, fontWeight: 700, letterSpacing: "-0.03em", color: "#101114" }}>Inbox</div>
      <InboxList size={21} tagsFrom={tagsFrom} tagEvery={tagEvery} count={5} />
    </Phone>
  ) : (
    <Browser size={0.84} url={brand.url}>
      <InboxApp tagsFrom={tagsFrom} tagEvery={tagEvery} />
    </Browser>
  );

  return (
    <>
      <Solid color="#eceef3" />
      <Camera
        keys={[
          // Start cropped into the list so every row is readable…
          { at: 0, focus: "inbox-list", dy: -0.04, fit: pick({ landscape: 0.86, vertical: 1.02 }) },
          // …drift in slightly while tags land, then push into the row that matters.
          { at: beat(1), focus: "inbox-list", dy: -0.04, fit: pick({ landscape: 0.9, vertical: 1.06 }), duration: beat(3.5) },
          // Push onto the first row, leaning a little toward its tag (dx shifts the aim right).
          // Keep the whole row in frame: cropping words mid-way looks like a mistake.
          { at: beat(5), focus: "first-row", dx: 0.08, fit: pick({ landscape: 1.15, vertical: 1.25 }), duration: beat(1.5) },
        ]}
      >
        <Center>{device}</Center>
      </Camera>
    </>
  );
}
