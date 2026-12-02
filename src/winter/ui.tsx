// 2D overlays for the winter ad (Arabic RTL, word-by-word reveals so letters stay joined; ≥ 56 px; inside safe zones)
import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {ArText} from '../components/common';
import {COLORS, FONTS} from '../theme';
import {clamp, easeOut} from './cam';

export const SAFE_TOP = 250;
export const SAFE_BOTTOM = 1920 - 380;

// cinematic title with soft glow, inside the safe zone
export const Title: React.FC<{text: string; start: number; y?: number; size?: number; out?: number; accent?: string[]; color?: string; glow?: string}> = ({
  text,
  start,
  y = 300,
  size = 92,
  out,
  accent = [],
  color = COLORS.pvc,
  glow = 'rgba(0,0,0,0.85)',
}) => (
  <div style={{position: 'absolute', left: 60, right: 60, top: y, display: 'flex', justifyContent: 'center'}}>
    <ArText text={text} start={start} size={size} weight={900} stagger={5} out={out} accentWords={accent} color={color} style={{textShadow: `0 6px 30px ${glow}, 0 0 4px ${glow}`, whiteSpace: 'nowrap'}} />
  </div>
);

// label chip with a leader line to a 3D point (screen coords)
export const Callout: React.FC<{text: string; at: number; x: number; y: number; px?: number; py?: number; out?: number; accent?: string}> = ({text, at, x, y, px, py, out, accent = COLORS.spark}) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [at, at + 14], [0, 1], {...clamp, easing: easeOut});
  const o = out === undefined ? 1 : interpolate(f, [out, out + 10], [1, 0], clamp);
  const line = interpolate(f, [at, at + 10], [0, 1], {...clamp, easing: easeOut});
  return (
    <AbsoluteFill style={{opacity: o}}>
      {px === undefined || py === undefined ? null : <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <circle cx={px} cy={py} r={10 * p} fill={accent} />
        <circle cx={px} cy={py} r={10 + ((f - at) % 30) * 1.2} fill="none" stroke={accent} strokeWidth={3} opacity={p * (1 - ((f - at) % 30) / 30)} />
        <line x1={px} y1={py} x2={px + (x - px) * line} y2={py + (y - py) * line} stroke={accent} strokeWidth={4} />
      </svg>}
      <div
        style={{
          position: 'absolute',
          left: x - 360,
          width: 720,
          top: y - 62,
          display: 'flex',
          justifyContent: 'center',
          opacity: p,
          transform: `translateY(${(1 - p) * 20}px)`,
        }}
      >
        <div
          style={{
            direction: 'rtl',
            fontFamily: FONTS.title,
            fontWeight: 900,
            fontSize: 76,
            color: COLORS.pvc,
            padding: '6px 34px 12px',
            background: 'rgba(12,14,17,0.78)',
            borderBottom: `6px solid ${accent}`,
            borderRadius: 10,
            boxShadow: '0 18px 50px rgba(0,0,0,0.55)',
            whiteSpace: 'nowrap',
          }}
        >
          {text}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// full-frame flash (lightning) + black fades
export const Flash: React.FC<{v: number; color?: string}> = ({v, color = '#dbe7ff'}) => (v > 0.001 ? <AbsoluteFill style={{background: color, opacity: Math.min(1, v), mixBlendMode: 'screen'}} /> : null);
export const Black: React.FC<{v: number}> = ({v}) => (v > 0.001 ? <AbsoluteFill style={{background: '#000', opacity: Math.min(1, v)}} /> : null);

// letterbox-free cinematic edge darkening for 2D layers on top of 3D
export const TopShade: React.FC<{h?: number; o?: number}> = ({h = 620, o = 0.6}) => (
  <AbsoluteFill style={{background: `linear-gradient(180deg, rgba(0,0,0,${o}) 0px, rgba(0,0,0,0) ${h}px)`}} />
);
export const BottomShade: React.FC<{h?: number; o?: number}> = ({h = 700, o = 0.65}) => (
  <AbsoluteFill style={{background: `linear-gradient(0deg, rgba(0,0,0,${o}) 0px, rgba(0,0,0,0) ${h}px)`}} />
);
