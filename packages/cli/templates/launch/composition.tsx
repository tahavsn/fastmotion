/**
 * The timeline. Each scene is placed on the music's beat grid (`beats={[from, to]}`), so cuts
 * land on the beat. Change the music, run `fastmotion beats assets/track.m4a`, and the whole
 * video re-times itself.
 *
 * Story: hook (problem) → reveal (name + promise) → 3 moments (show, don't tell) → end card.
 * See storyboard.md for the beat-by-beat plan.
 */
import { defineComposition, beatGrid, Series, Theme, type BeatsData } from "fastmotion";
import { dark, light } from "./theme.js";
import beatsJson from "./assets/track.beats.json";
import trackUrl from "./assets/track.m4a";
import { Hook } from "./scenes/Hook.js";
import { Reveal } from "./scenes/Reveal.js";
import { Ask } from "./scenes/Ask.js";
import { Sorted } from "./scenes/Sorted.js";
import { Numbers } from "./scenes/Numbers.js";
import { Everyone } from "./scenes/Everyone.js";
import { End } from "./scenes/End.js";
import { ProductThumbnail } from "./thumbnail.js";

const FPS = 30;
const beats = beatsJson as BeatsData;
const grid = beatGrid(beats, FPS);
const LAST_BEAT = 48;

function Video() {
  return (
    <Theme theme={dark}>
      <Series>
        {[
          <Series.Scene key="hook" name="hook" beats={[0, 6]}><Hook /></Series.Scene>,
          <Series.Transition key="t1" kind="cut" />,
          <Series.Scene key="reveal" name="reveal" beats={[6, 10]}><Reveal /></Series.Scene>,
          <Series.Transition key="t2" kind="blurScale" duration="0.3s" />,
          <Series.Scene key="ask" name="ask" beats={[10, 20]}><Theme theme={light}><Ask /></Theme></Series.Scene>,
          <Series.Transition key="t3" kind="whip" duration="0.3s" />,
          <Series.Scene key="sorted" name="sorted" beats={[20, 28]}><Theme theme={light}><Sorted /></Theme></Series.Scene>,
          <Series.Transition key="t4" kind="zoom" duration="0.35s" />,
          <Series.Scene key="numbers" name="numbers" beats={[28, 34]}><Numbers /></Series.Scene>,
          <Series.Transition key="t5" kind="pushUp" duration="0.35s" />,
          <Series.Scene key="everyone" name="everyone" beats={[34, 40]}><Everyone /></Series.Scene>,
          <Series.Transition key="t6" kind="blurScale" duration="0.35s" />,
          <Series.Scene key="end" name="end" beats={[40, LAST_BEAT]}><End /></Series.Scene>,
        ]}
      </Series>
    </Theme>
  );
}

export default defineComposition({
  id: "launch",
  fps: FPS,
  durationInFrames: grid.beat(LAST_BEAT),
  formats: ["landscape", "vertical"],
  audio: { src: trackUrl, beats, volume: 0.8 },
  component: Video,
  // The product payoff (every tag landed, before the push-in), framed next to a short headline. See thumbnail.tsx.
  thumbnails: { product: () => <ProductThumbnail video={Video} at={grid.beat(24)} /> },
});
