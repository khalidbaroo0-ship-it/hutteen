import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';
import {Backdrop, IsoStage, Sparks} from '../components/common';
import {House} from '../components/House';
import {Checklist} from '../components/Checklist';
import {iso} from '../iso';
import {EASE, TIMING} from '../theme';
import {HOUSE_CAM} from './S01Land';

// Scene 2 — construction montage. Each stage starts on its spoken verb (TIMING.s02Stages) and takes STAGE frames.
export const STAGE = 36;
const ST = TIMING.s02Stages;
const r = (f: number, a: number, b: number, e = EASE.inOut) =>
  interpolate(f, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: e});

export const S02Build: React.FC = () => {
  const f = useCurrentFrame();
  const columns = r(f, ST[0] + 2, ST[0] + STAGE, EASE.out);
  const slabs = r(f, ST[1], ST[1] + 30, EASE.in);
  const walls = r(f, ST[1] + 24, ST[1] + STAGE + 6, EASE.out);
  const wires = r(f, ST[2], ST[2] + STAGE, EASE.soft);
  const plaster = r(f, ST[3], ST[3] + STAGE, EASE.inOut);
  const tiles = r(f, ST[4], ST[4] + STAGE, EASE.soft);
  // landing impacts → tiny camera shake
  const impact = (at: number) => Math.max(0, 1 - Math.abs(f - at) / 6) * Math.sin(f * 2.1);
  const shake = 5 * (impact(ST[1] + 18) + impact(ST[1] + 30));
  const push = interpolate(f, [0, ST[4] + STAGE], [1, 1.05], {extrapolateRight: 'clamp'});
  const cam = {...HOUSE_CAM, zoom: push, sy: HOUSE_CAM.sy! + shake};
  const landA = iso(10, 10.15, 3.2);
  const landB = iso(10, 10.15, 6.8);
  return (
    <>
      <Backdrop glowY={58} />
      <IsoStage cam={cam}>
        <House id="s2" t={f} stakes={1} columns={columns} slabs={slabs} walls={walls} wires={wires} plaster={plaster} tiles={tiles} />
        <Sparks x={landA[0]} y={landA[1]} at={ST[1] + 17} seed="slab1" count={14} spread={70} dir={-90} speed={6} life={14} />
        <Sparks x={landB[0]} y={landB[1]} at={ST[1] + 29} seed="slab2" count={14} spread={70} dir={-90} speed={6} life={14} />
      </IsoStage>
      <Checklist frame={f} starts={ST} stage={STAGE} />
    </>
  );
};
