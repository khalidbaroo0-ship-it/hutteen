import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';
import {Backdrop, LogoLockup, Phone} from '../components/common';
import {BRAND, COLORS, EASE, FONTS} from '../theme';

// Scene 10 — static end card (logo + number + closing line), held still for screenshots.
export const S10Outro: React.FC = () => {
  const f = useCurrentFrame();
  const p = interpolate(f, [0, 14], [0, 1], {extrapolateRight: 'clamp', easing: EASE.out});
  return (
    <>
      <Backdrop glow="#2E2A26" glowY={50} />
      <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 380, opacity: p, transform: `scale(${0.97 + 0.03 * p})`}}>
        <LogoLockup scale={0.9} />
        <div style={{width: 640, height: 4, margin: '56px 0 46px', background: `linear-gradient(90deg, transparent, ${COLORS.spark}, transparent)`}} />
        <Phone size={118} />
        <div style={{direction: 'rtl', fontFamily: FONTS.body, fontWeight: 800, fontSize: 64, color: COLORS.pvc, marginTop: 50}}>{BRAND.closing}</div>
      </div>
    </>
  );
};
