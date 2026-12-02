// W10 — call to action: the number big (each group underlined as it is read), the closing line, logo;
// the last 2 seconds are a fully still end card.
import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame} from 'remotion';
import {LogoLockup} from '../../components/common';
import {BRAND, COLORS, FONTS, SPRING} from '../../theme';
import T from '../data/wtiming.json';
import {add3, along, breathe, clamp, easeOut, prog, V3} from '../cam';
import {OPENINGS} from '../three/House3D';
import {CamRig, Post} from '../three/Post';
import {Stage} from '../three/Stage';
import {HOUSE_X, StormSet} from '../tests/TestStorm';
import {Title} from '../ui';

export const W10: React.FC = () => {
  const real = useCurrentFrame();
  const {groups, close, still} = T.w10;
  const f = Math.min(real, still); // freeze everything for the final still
  const k = prog(f, 0, still, (x) => x);
  const win: V3 = [HOUSE_X + OPENINGS.gfWindow.x, OPENINGS.gfWindow.y, 0];
  const cam = add3(along([[HOUSE_X + 2.6, 1.3, 13], [HOUSE_X + 1.6, 1.5, 10.5]], k), breathe(f, 0.006));
  const target: V3 = [HOUSE_X - 0.2, 3.3, 0];
  const inP = interpolate(f, [4, 22], [0, 1], {...clamp, easing: easeOut});
  const closeP = spring({frame: f - close, fps: 30, config: SPRING.soft});
  const logoP = interpolate(f, [close + 20, close + 40], [0, 1], {...clamp, easing: easeOut});
  const parts = BRAND.phone.split(' ');
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <Stage bg="#02040a" fog={['#0a121c', 0.02]}>
        <StormSet frame={f + 600} flash={0} rain={0} camPos={cam} newInterior={1.3} bolt={false} />
        <CamRig pos={cam} target={target} fov={40} />
        <Post frame={f} bloom={[0.65, 0.75, 0.72]} exposure={1.15} grade={{contrast: 0.34, saturation: 0.95, vignette: 0.8, shadowTint: [-0.01, 0, 0.03], highTint: [0.07, 0.028, -0.035], grain: 0.03}} />
      </Stage>
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.45) 45%, rgba(0,0,0,0.8) 100%)'}} />
      <Title text="اتصل هسّه" start={8} y={300} size={100} accent={['هسّه']} />
      {/* the number — LTR, isolated; each group underlined when it is spoken */}
      <div style={{position: 'absolute', left: 0, right: 0, top: 560, display: 'flex', justifyContent: 'center', opacity: inP, transform: `translateY(${(1 - inP) * 30}px)`}}>
        <div style={{direction: 'ltr', unicodeBidi: 'isolate', display: 'flex', gap: 34, fontFamily: FONTS.title, fontWeight: 900, fontSize: 138, color: COLORS.pvc, fontVariantNumeric: 'tabular-nums', textShadow: '0 10px 40px rgba(0,0,0,0.8)'}}>
          {parts.map((g, i) => {
            const on = interpolate(f, [groups[i], groups[i] + 10], [0, 1], {...clamp, easing: easeOut});
            return (
              <div key={i} style={{position: 'relative', whiteSpace: 'nowrap'}}>
                <span style={{color: on > 0.5 ? '#FFFFFF' : '#D9DEE4'}}>{g}</span>
                <div style={{position: 'absolute', left: 0, bottom: 2, height: 10, borderRadius: 5, width: `${on * 100}%`, background: COLORS.spark, boxShadow: `0 0 22px ${COLORS.spark}`}} />
              </div>
            );
          })}
        </div>
      </div>
      {/* closing line */}
      <div style={{position: 'absolute', left: 60, right: 60, top: 900, textAlign: 'center', direction: 'rtl', fontFamily: FONTS.title, fontWeight: 900, fontSize: 76, lineHeight: 1.3, whiteSpace: 'nowrap', color: COLORS.pvc, opacity: Math.min(1, closeP * 1.3), transform: `translateY(${(1 - closeP) * 30}px)`, textShadow: '0 8px 30px rgba(0,0,0,0.85)'}}>
        هالشتا... خلّي بيتك <span style={{color: COLORS.warmLight}}>محكم</span>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 1110, display: 'flex', justifyContent: 'center', opacity: logoP, transform: `scale(${0.9 + 0.1 * logoP})`}}>
        <LogoLockup scale={0.62} sweep={-1} />
      </div>
    </AbsoluteFill>
  );
};
