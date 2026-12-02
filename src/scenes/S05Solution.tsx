import React from 'react';
import {interpolate, spring, useCurrentFrame} from 'remotion';
import {ArText, Backdrop, LogoLockup, SafeText, Sparks} from '../components/common';
import {EASE, FPS, SPRING, TIMING} from '../theme';
const LAND = TIMING.s05Land;

// Scene 5 — silence, then the brand lands with a weld spark and a light sweep across the name.
export const S05Solution: React.FC = () => {
  const f = useCurrentFrame();
  const land = spring({frame: f - LAND, fps: FPS, config: SPRING.heavy});
  const sweep = interpolate(f, [LAND + 14, LAND + 54], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE.inOut});
  const glow = interpolate(f, [LAND, LAND + 14, LAND + 94], [0, 1, 0.55], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <>
      <Backdrop glow="#3A2A1E" glowY={52} intensity={glow} />
      <SafeText y={310}>
        <ArText text="لا تدوخ... خليها علينا" start={4} size={88} weight={900} stagger={7} accentWords={['علينا']} />
      </SafeText>
      <div style={{position: 'absolute', left: 0, right: 0, top: 640, display: 'flex', justifyContent: 'center', opacity: Math.min(1, land * 1.5), transform: `translateY(${(1 - land) * -70}px) scale(${0.9 + 0.1 * land})`, filter: land < 0.8 ? `blur(${(1 - land) * 10}px)` : undefined}}>
        <LogoLockup sweep={sweep} />
      </div>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <Sparks x={625} y={705} at={LAND + 4} seed="logo" count={40} spread={200} dir={-60} speed={16} life={26} />
      </svg>
    </>
  );
};
