// «نفس العاصفة... بيتين» — winter 3D ad for معمل حطّين. Scene lengths come from the real voiceover
// (src/winter/data/wtiming.json, written by scripts/sync_winter.py).
import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile} from 'remotion';
import '../fonts';
import T from './data/wtiming.json';
import {W01, W02} from './scenes/W01W02';
import {W03, W04} from './scenes/W03W04';
import {W05} from './scenes/W05';
import {W06} from './scenes/W06';
import {W07} from './scenes/W07';
import {W08} from './scenes/W08';
import {W09} from './scenes/W09';
import {W10} from './scenes/W10';

const ORDER: [string, React.FC][] = [
  ['W01', W01],
  ['W02', W02],
  ['W03', W03],
  ['W04', W04],
  ['W05', W05],
  ['W06', W06],
  ['W07', W07],
  ['W08', W08],
  ['W09', W09],
  ['W10', W10],
];
const DUR = T.scenes as Record<string, number>;
export const WINTER_TOTAL = T.total;
export const winterStart = (id: string) => {
  let t = 0;
  for (const [k] of ORDER) {
    if (k === id) return t;
    t += DUR[k];
  }
  throw new Error(id);
};

export const WinterAd: React.FC<{muted?: boolean}> = ({muted}) => (
  <AbsoluteFill style={{background: '#000'}}>
    {ORDER.map(([id, C]) => (
      <Sequence key={id} from={winterStart(id)} durationInFrames={DUR[id]} name={id}>
        <C />
      </Sequence>
    ))}
    {muted ? null : <Audio src={staticFile(T.audio)} />}
  </AbsoluteFill>
);
