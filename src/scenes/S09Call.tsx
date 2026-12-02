import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';
import {ArText, Backdrop, Phone, SafeText} from '../components/common';
import {COLORS, EASE, FONTS, TIMING} from '../theme';

// Scene 9 — the number, huge. Each digit group gets an accent underline as the voice reads it.
const GROUP_AT = TIMING.s09Groups; // each group underlined as it is spoken
const GROUP_X: [number, number][] = [
  [0, 0.355],
  [0.415, 0.64],
  [0.7, 1],
];

export const S09Call: React.FC = () => {
  const f = useCurrentFrame();
  const inP = interpolate(f, [4, 22], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE.out});
  const shake = Math.sin(f * 2.4) * 10 * (Math.floor(f / 20) % 2 ? 1 : 0.2);
  const g = GROUP_AT.reduce((acc, at, i) => (f >= at ? i : acc), -1);
  const ul = g < 0 ? null : GROUP_X[g];
  const ulP = g < 0 ? 0 : interpolate(f - GROUP_AT[g], [0, 10], [0, 1], {extrapolateRight: 'clamp', easing: EASE.out});
  const NUM_W = 900;
  return (
    <>
      <Backdrop glow="#2F2620" glowY={45} />
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <g transform={`translate(540 560) rotate(${shake}) scale(${inP})`}>
          <circle r={130} fill="none" stroke={COLORS.spark} strokeWidth={4} opacity={0.35} />
          {[0, 1, 2].map((k) => {
            const w = ((f + k * 14) % 42) / 42;
            return <circle key={k} r={130 + w * 110} fill="none" stroke={COLORS.spark} strokeWidth={4} opacity={(1 - w) * 0.5} />;
          })}
          <circle r={110} fill={COLORS.spark} />
          <path
            d="M-38 -52 c8 -6 18 -4 22 4 l12 26 c3 7 1 14 -5 18 l-10 7 c8 18 22 32 40 40 l7 -10 c4 -6 11 -8 18 -5 l26 12 c8 4 10 14 4 22 l-12 14 c-8 9 -21 12 -33 7 c-48 -19 -86 -57 -105 -105 c-5 -12 -2 -25 7 -33 z"
            fill={COLORS.pvc}
            transform="translate(4 4)"
          />
        </g>
      </svg>
      <div style={{position: 'absolute', left: 0, right: 0, top: 830, display: 'flex', justifyContent: 'center', opacity: inP, transform: `translateY(${(1 - inP) * 30}px)`}}>
        <div style={{position: 'relative', width: NUM_W, display: 'flex', justifyContent: 'center'}}>
          <Phone size={124} />
          {ul ? (
            <div
              style={{
                position: 'absolute',
                left: NUM_W * ul[0],
                width: NUM_W * (ul[1] - ul[0]) * ulP,
                bottom: -8,
                height: 8,
                borderRadius: 4,
                background: COLORS.spark,
                boxShadow: `0 0 18px ${COLORS.spark}`,
              }}
            />
          ) : null}
        </div>
      </div>
      <SafeText y={1110}>
        <ArText text="اتصل هسه — نجيك لحد البيت" start={14} size={66} weight={900} stagger={5} accentWords={['هسه']} style={{whiteSpace: 'nowrap'}} />
      </SafeText>
      <div style={{position: 'absolute', left: 0, right: 0, top: 1260, textAlign: 'center', fontFamily: FONTS.body, fontWeight: 700, fontSize: 56, color: COLORS.steelLight, opacity: interpolate(f, [40, 56], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}), direction: 'rtl'}}>
        معمل حطّين
      </div>
    </>
  );
};
