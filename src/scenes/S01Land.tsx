import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';
import {ArText, Backdrop, Cam, IsoStage, lerpCam, SafeText} from '../components/common';
import {House} from '../components/House';
import {EASE} from '../theme';

export const HOUSE_CAM: Cam = {focus: [11, 9, 2], zoom: 1, sy: 1080};

// Scene 1 — the empty plot. Camera descends slowly while stakes and strings mark it out.
export const S01Land: React.FC = () => {
  const f = useCurrentFrame();
  const t = interpolate(f, [0, 110], [0, 1], {extrapolateRight: 'clamp', easing: EASE.inOut});
  const cam = lerpCam({focus: [11, 9, 0], zoom: 1.75, sy: 640}, HOUSE_CAM, t);
  const stakes = interpolate(f, [12, 95], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE.soft});
  return (
    <>
      <Backdrop glowY={58} />
      <IsoStage cam={cam}>
        <House id="s1" t={f} stakes={stakes} />
      </IsoStage>
      <SafeText y={300}>
        <ArText text="اشتريت قطعة أرض؟" start={14} size={92} weight={900} stagger={5} out={104} />
      </SafeText>
    </>
  );
};
