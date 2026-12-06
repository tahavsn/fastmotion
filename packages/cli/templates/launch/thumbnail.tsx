/**
 * The thumbnail (16:9, for YouTube) and cover (9:16, for Reels, TikTok and Shorts). A static
 * layout, not a frame of the video: a frozen moment of the product (`<At>`), cropped big,
 * and 2–5 words that add something the video's title doesn't say.
 *
 * Preview: `fastmotion dev composition.tsx`, then the ▣ buttons. Export and check:
 * `fastmotion thumbnail composition.tsx`, then look at out/thumbnails/feed-preview.png.
 * Make up to 3 variants that differ in idea (product / outcome / tension), not in color.
 */
import type { ComponentType } from "react";
import { At, Fill, Theme, useFormat, useTheme, type Time } from "fastmotion";
import { dark, brand } from "./theme.js";

/** The product at its payoff, framed as a big panel that bleeds off the edge, with a short headline. */
export function ProductThumbnail({ video: Video, at }: { video: ComponentType; at: Time }) {
  return (
    <Theme theme={dark}>
      <Layout video={Video} at={at} />
    </Theme>
  );
}

function Layout({ video: Video, at }: { video: ComponentType; at: Time }) {
  const { width, height, unit, isVertical } = useFormat();
  const t = useTheme();
  // The whole video frame, scaled down into a panel. 16:9: right side, bleeding off the right
  // edge. 9:16: lower half, bleeding off the bottom, so the headline sits clear above it.
  const k = isVertical ? 0.86 : 0.6;
  const panel = isVertical ? { left: (width * (1 - k)) / 2, top: height * 0.47 } : { left: width * 0.43, top: (height * (1 - k)) / 2 };
  return (
    <>
      <Fill style={{ background: `radial-gradient(70% 90% at ${isVertical ? "50% 85%" : "85% 50%"}, ${t.colors.accents[0]}55, transparent 70%), ${brand.ink}` }} />
      <div
        style={{
          position: "absolute",
          ...panel,
          width,
          height,
          transform: `scale(${k})`,
          transformOrigin: "0 0",
          borderRadius: unit * 0.04,
          overflow: "hidden",
          boxShadow: `0 ${unit * 0.04}px ${unit * 0.12}px rgba(0,0,0,0.55)`,
        }}
      >
        {/* The video's own UI, frozen: the picture, not the copy (lint ignores its text). */}
        <At frame={at}>
          <Video />
        </At>
      </div>
      <Fill style={{ display: "flex", alignItems: isVertical ? "flex-start" : "center", padding: isVertical ? `${height * 0.17}px ${unit * 0.08}px 0` : `0 ${unit * 0.07}px` }}>
        <div style={{ fontFamily: t.fonts.display, fontWeight: 800, fontSize: unit * (isVertical ? 0.17 : 0.15), lineHeight: 0.95, letterSpacing: "-0.045em", color: t.colors.fg, maxWidth: isVertical ? "100%" : "40%" }}>
          Inbox, <span style={{ color: t.colors.accents[0] }}>sorted.</span>
        </div>
      </Fill>
    </>
  );
}
