import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';
import {ArText, Backdrop, IsoStage, lerpCam, SafeText} from '../components/common';
import {House, HOUSE_FOCUS} from '../components/House';
import {EASE} from '../theme';
import {HOUSE_CAM} from './S01Land';

// Scene 3 — the house is "finished"… but every opening is an empty black hole.
export const S03Problem: React.FC = () => {
  const f = useCurrentFrame();
  const z = interpolate(f, [16, 130], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE.inOut});
  const cam = lerpCam({...HOUSE_CAM, zoom: 1.05}, {focus: HOUSE_FOCUS.front, zoom: 1.55, sy: 1080}, z);
  const hl = interpolate(f, [40, 60], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const dim = interpolate(f, [150, 180], [1, 0.7], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <>
      <Backdrop glowY={58} />
      <div style={{position: 'absolute', inset: 0, opacity: dim}}>
        <IsoStage cam={cam}>
          <House id="s3" t={f} stakes={1} columns={1} slabs={1} walls={1} wires={1} plaster={1} tiles={1} holesHL={hl} />
        </IsoStage>
      </div>
      <SafeText y={290}>
        <ArText text="بس... وين الأبواب والشبابيك؟" start={10} size={86} weight={900} stagger={6} accentWords={['الأبواب', 'والشبابيك؟']} />
      </SafeText>
    </>
  );
};
