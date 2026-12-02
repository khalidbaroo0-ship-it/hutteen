import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile} from 'remotion';
import './fonts';
import {SceneWrap} from './components/common';
import {SCENE_COMPONENTS} from './scenes';
import {COLORS, SCENES, TIMING, TRANSITION_FRAMES} from './theme';

// Each scene runs TRANSITION_FRAMES longer than its slot when the next scene wipes over it.
export const Ad: React.FC = () => {
  let from = 0;
  return (
    <AbsoluteFill style={{backgroundColor: COLORS.iron}}>
      {TIMING.audio ? <Audio src={staticFile(TIMING.audio as string)} /> : null}
      {SCENES.map((s, i) => {
        const next = SCENES[i + 1];
        const tail = next && next.enter !== 'none' ? TRANSITION_FRAMES : 0;
        const C = SCENE_COMPONENTS[s.id];
        const el = (
          <Sequence key={s.id} name={s.id} from={from} durationInFrames={s.dur + tail}>
            <SceneWrap enter={s.enter}>
              <C />
            </SceneWrap>
          </Sequence>
        );
        from += s.dur;
        return el;
      })}
    </AbsoluteFill>
  );
};
