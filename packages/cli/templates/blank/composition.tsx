/**
 * A blank fastmotion project: one scene on the beat grid. Follow the fastmotion skill
 * (.claude/skills/fastmotion/SKILL.md): brief → storyboard → scenes → review → render.
 */
import { defineComposition, beatGrid, Series, Theme, type BeatsData } from "fastmotion";
import { theme } from "./theme.js";
import beatsJson from "./assets/track.beats.json";
import trackUrl from "./assets/track.m4a";
import { Title } from "./scenes/Title.js";

const FPS = 30;
const beats = beatsJson as BeatsData;
const grid = beatGrid(beats, FPS);
const LAST_BEAT = 6;

export default defineComposition({
  id: "video",
  fps: FPS,
  durationInFrames: grid.beat(LAST_BEAT),
  formats: ["landscape", "vertical"],
  audio: { src: trackUrl, beats },
  component: () => (
    <Theme theme={theme}>
      <Series>
        {[
          <Series.Scene key="title" name="title" beats={[0, LAST_BEAT]}>
            <Title />
          </Series.Scene>,
        ]}
      </Series>
    </Theme>
  ),
});
