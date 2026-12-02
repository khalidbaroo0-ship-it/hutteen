import React from 'react';
import './fonts';
import {Backdrop, IsoStage, LogoLockup, Phone} from './components/common';
import {House} from './components/House';
import {COLORS} from './theme';

const DONE = 200; // all products long settled
export const Thumbnail: React.FC = () => (
  <>
    <Backdrop glow="#3A3024" glowY={58} />
    <IsoStage cam={{focus: [11, 9, 2.6], zoom: 1.02, sy: 1080}}>
      <House
        id="th"
        stakes={1}
        columns={1}
        slabs={1}
        walls={1}
        wires={1}
        plaster={1}
        tiles={1}
        lights={1}
        products={{intDoors: DONE, ironDoor: DONE, windows: DONE, pvcDoor: DONE, gate: DONE, wallFence: DONE, stairRail: DONE}}
      />
    </IsoStage>
    <div style={{position: 'absolute', left: 0, right: 0, top: 270, display: 'flex', justifyContent: 'center'}}>
      <LogoLockup scale={0.72} />
    </div>
    <div style={{position: 'absolute', left: 0, right: 0, top: 1500, display: 'flex', justifyContent: 'center'}}>
      <div style={{background: COLORS.spark, padding: '6px 40px 10px', borderRadius: 14, boxShadow: `0 0 40px ${COLORS.spark}66`}}>
        <Phone size={92} />
      </div>
    </div>
  </>
);
