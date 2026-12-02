import React from 'react';
import {interpolate} from 'remotion';
import {COLORS, EASE, FONTS} from '../theme';

const ITEMS = ['الهيكل', 'السقف', 'الكهرباء', 'اللبخ', 'السيراميك'];

// Construction checklist, top-right (RTL start), inside the safe zone.
export const Checklist: React.FC<{frame: number; starts: number[]; stage: number}> = ({frame, starts, stage}) => {
  const inP = interpolate(frame, [0, 14], [0, 1], {extrapolateRight: 'clamp', easing: EASE.out});
  return (
    <div style={{position: 'absolute', top: 270, right: 70, direction: 'rtl', opacity: inP, transform: `translateX(${(1 - inP) * 40}px)`}}>
      {ITEMS.map((label, i) => {
        const start = starts[i];
        const active = frame >= start && (i === starts.length - 1 || frame < starts[i + 1]);
        const done = frame >= start + stage - 8;
        const tick = interpolate(frame, [start + stage - 10, start + stage - 2], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE.out});
        const glow = active ? 1 : 0;
        return (
          <div key={label} style={{display: 'flex', alignItems: 'center', gap: 22, height: 84, opacity: active || done ? 1 : 0.38}}>
            <svg width={52} height={52} viewBox="0 0 52 52">
              <rect x={3} y={3} width={46} height={46} rx={8} fill={done ? COLORS.spark : 'none'} stroke={active || done ? COLORS.spark : COLORS.steelLight} strokeWidth={3} opacity={done ? 0.25 + 0.75 * tick : 1} />
              <path d="M13 27 L22 36 L39 17" fill="none" stroke={COLORS.pvc} strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - tick} />
            </svg>
            <div
              style={{
                fontFamily: FONTS.body,
                fontWeight: active ? 800 : 700,
                fontSize: 56,
                color: active ? COLORS.pvc : done ? COLORS.steelLight : COLORS.steelLight,
                textShadow: glow ? `0 0 24px ${COLORS.spark}55` : undefined,
              }}
            >
              {label}
            </div>
          </div>
        );
      })}
    </div>
  );
};
