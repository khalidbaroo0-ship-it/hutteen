import React from 'react';
import {interpolate, spring, useCurrentFrame} from 'remotion';
import {ArText, Backdrop, SafeText, Sparks} from '../components/common';
import {COLORS, EASE, FONTS, FPS, SPRING, TIMING} from '../theme';

// Scene 6 — how we work: 4 numbered steps, each with its own animated icon.
const STEPS = ['نجيك للموقع وناخذ القياسات', 'تختار التصميم اللي يعجبك', 'نصنّع بالمعمل', 'نركّب بالموقع'];
const NUMS = ['١', '٢', '٣', '٤'];
const ROW0 = 450;
const ROW_H = 265;
const STEP_AT = (i: number) => TIMING.s06Steps[i];
const c = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

const steel = (
  <defs>
    <linearGradient id="ic-steel" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#CDD2D8" />
      <stop offset="0.5" stopColor="#8A9099" />
      <stop offset="1" stopColor="#3A3F45" />
    </linearGradient>
  </defs>
);

const TapeIcon: React.FC<{t: number}> = ({t}) => {
  const ext = interpolate(t, [4, 30], [0, 1], {...c, easing: EASE.out});
  const len = 110 * ext;
  return (
    <svg width={180} height={180} viewBox="0 0 180 180">
      {steel}
      <rect x={140 - len} y={98} width={len} height={18} fill={COLORS.pvc} />
      {Array.from({length: 12}).map((_, i) => (i * 10 < len ? <line key={i} x1={138 - i * 10} x2={138 - i * 10} y1={98} y2={i % 5 === 0 ? 112 : 106} stroke="#111" strokeWidth={2} /> : null))}
      <rect x={136 - len} y={92} width={8} height={30} fill={COLORS.spark} />
      <rect x={110} y={58} width={62} height={70} rx={14} fill="url(#ic-steel)" />
      <circle cx={141} cy={93} r={14} fill="#15171A" />
    </svg>
  );
};

const CardsIcon: React.FC<{t: number}> = ({t}) => (
  <svg width={180} height={180} viewBox="0 0 180 180">
    {steel}
    {[0, 1, 2].map((i) => {
      const flip = interpolate(t, [4 + i * 6, 18 + i * 6], [0, 1], {...c, easing: EASE.inOut});
      const sx = Math.abs(Math.cos(Math.PI * (1 - flip)));
      const front = flip > 0.5;
      const x = 30 + i * 50;
      const chosen = i === 1 && t > 34;
      return (
        <g key={i} transform={`translate(${x + 20} 90) scale(${sx} 1) translate(${-20} -45)`}>
          <rect width={40} height={90} rx={4} fill={front ? '#17191C' : '#3A3F45'} stroke={chosen ? COLORS.spark : COLORS.steelLight} strokeWidth={chosen ? 4 : 2} />
          {front ? (
            <g stroke={COLORS.pvc} strokeWidth={2.5} fill="none">
              {i === 0 ? <path d="M10 12 V78 M18 12 V78 M26 12 V78" /> : null}
              {i === 1 ? <path d="M8 20 H32 M8 35 H32 M8 50 H32 M8 65 H32" /> : null}
              {i === 2 ? <rect x={9} y={12} width={22} height={66} /> : null}
            </g>
          ) : null}
        </g>
      );
    })}
  </svg>
);

const WeldIcon: React.FC<{t: number}> = ({t}) => (
  <svg width={180} height={180} viewBox="0 0 180 180" overflow="visible">
    {steel}
    <rect x={20} y={118} width={140} height={16} fill="url(#ic-steel)" />
    <rect x={20} y={134} width={140} height={6} fill="#2A2E33" />
    <g transform={`translate(${96 + Math.sin(t / 3) * 6} 116) rotate(-35)`}>
      <rect x={-6} y={-90} width={12} height={78} rx={4} fill="url(#ic-steel)" />
      <rect x={-10} y={-104} width={20} height={20} rx={4} fill="#3A3F45" />
    </g>
    {t > 2 ? <Sparks x={96} y={116} at={0} seed={'w' + Math.floor(t / 9)} count={18} spread={160} dir={-90} speed={6} life={12} scale={0.7} /> : null}
    {t > 11 ? <Sparks x={98} y={116} at={0} seed={'v' + Math.floor((t - 4) / 9)} count={14} spread={140} dir={-70} speed={5} life={11} scale={0.7} /> : null}
  </svg>
);

const InstallIcon: React.FC<{t: number}> = ({t}) => {
  const s = spring({frame: t - 4, fps: FPS, config: SPRING.snap});
  const tick = interpolate(t, [22, 32], [0, 1], {...c, easing: EASE.out});
  return (
    <svg width={180} height={180} viewBox="0 0 180 180">
      {steel}
      <rect x={45} y={20} width={90} height={150} fill="#0A0B0C" stroke="url(#ic-steel)" strokeWidth={8} />
      <g transform={`translate(0 ${(1 - s) * -60})`} opacity={Math.min(1, s * 2)}>
        <rect x={53} y={28} width={74} height={142} fill="#17191C" />
        <rect x={62} y={38} width={56} height={124} fill="none" stroke={COLORS.pvc} strokeWidth={3} />
        <rect x={96} y={80} width={5} height={36} fill={COLORS.pvc} />
      </g>
      <circle cx={140} cy={40} r={26} fill={COLORS.spark} opacity={tick} />
      <path d="M128 40 L137 49 L153 31" stroke={COLORS.pvc} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - tick} />
    </svg>
  );
};

const ICONS = [TapeIcon, CardsIcon, WeldIcon, InstallIcon];

export const S06Process: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <>
      <Backdrop glowY={50} />
      <SafeText y={290}>
        <ArText text="طريقة شغلنا" start={4} size={84} weight={900} stagger={5} />
      </SafeText>
      {/* vertical connector */}
      <div
        style={{
          position: 'absolute',
          right: 70 + 48 - 2,
          top: ROW0 + 90,
          width: 4,
          height: interpolate(f, [STEP_AT(0), STEP_AT(3)], [0, ROW_H * 3], c),
          background: `linear-gradient(${COLORS.spark}, ${COLORS.steel})`,
          opacity: 0.6,
        }}
      />
      {STEPS.map((label, i) => {
        const at = STEP_AT(i);
        const t = f - at;
        const p = interpolate(t, [0, 14], [0, 1], {...c, easing: EASE.out});
        const active = t >= 0 && (i === 3 || f < STEP_AT(i + 1));
        // only the current step shows its words (≤ 7 words on screen)
        const textOn = i === 3 ? p : p * interpolate(f, [STEP_AT(i + 1), STEP_AT(i + 1) + 8], [1, 0], c);
        const Icon = ICONS[i];
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              right: 70,
              left: 70,
              top: ROW0 + i * ROW_H,
              height: 220,
              display: 'flex',
              flexDirection: 'row-reverse',
              alignItems: 'center',
              gap: 24,
              opacity: p * (active ? 1 : 0.6),
              transform: `translateX(${(1 - p) * 60}px)`,
            }}
          >
            <div
              style={{
                width: 96,
                height: 96,
                flex: '0 0 96px',
                borderRadius: 48,
                border: `4px solid ${active ? COLORS.spark : COLORS.steel}`,
                background: active ? COLORS.spark : '#15171A',
                color: COLORS.pvc,
                fontFamily: FONTS.title,
                fontWeight: 900,
                fontSize: 60,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: active ? `0 0 30px ${COLORS.spark}66` : undefined,
              }}
            >
              {NUMS[i]}
            </div>
            <div style={{flex: '0 0 210px', height: 210, borderRadius: 24, background: '#15171A', border: `2px solid ${COLORS.steel}`, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
              <Icon t={Math.max(0, t)} />
            </div>
            <div style={{direction: 'rtl', fontFamily: FONTS.body, fontWeight: 800, fontSize: 64, color: COLORS.pvc, lineHeight: 1.25, flex: 1, textAlign: 'right', opacity: textOn}}>{label}</div>
          </div>
        );
      })}
    </>
  );
};
