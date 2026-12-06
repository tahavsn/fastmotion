import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { At, Sequence, defineComposition, useAbsoluteFrame, useFrame } from "../src/index.js";
import { TimelineContext, VideoConfigContext } from "../src/context.js";

const config = { fps: 30, width: 640, height: 360, durationInFrames: 90, format: "landscape" };

function Local() {
  return <b>local={useFrame()}</b>;
}

function Probe() {
  return (
    <>
      <i>abs={useAbsoluteFrame()}</i>
      <Sequence from={30} layout="none">
        <Local />
      </Sequence>
    </>
  );
}

const at = (frame: number, children: React.ReactNode) =>
  renderToStaticMarkup(
    <VideoConfigContext.Provider value={config}>
      {/* A thumbnail's own short timeline, captured on its last frame. */}
      <TimelineContext.Provider value={{ absolute: 59, offset: 0, duration: 60 }}>{children}</TimelineContext.Provider>
    </VideoConfigContext.Provider>,
  );

describe("<At>", () => {
  it("renders its children frozen at an absolute moment of the video", () => {
    const html = at(0, <At frame="1.5s"><Probe /></At>);
    expect(html).toContain("abs=45");
    expect(html).toContain("local=15");
    expect(html).toContain("data-fm-at");
  });
  it("rejects frames outside the video", () => {
    expect(() => at(0, <At frame={90}><Probe /></At>)).toThrow(/outside the video/);
  });
});

describe("defineComposition thumbnails", () => {
  const base = { id: "t", duration: 1, component: () => null };
  it("defaults to no thumbnails", () => {
    expect(defineComposition(base).thumbnails).toEqual({});
  });
  it("keeps named variants and rejects names that can't be file names", () => {
    const T = () => null;
    expect(Object.keys(defineComposition({ ...base, thumbnails: { product: T, "big-win": T } }).thumbnails)).toEqual(["product", "big-win"]);
    expect(() => defineComposition({ ...base, thumbnails: { "a/b": T } })).toThrow(/letters, digits and dashes/);
  });
});
