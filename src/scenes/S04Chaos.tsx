import React from 'react';
import {interpolate, random, useCurrentFrame} from 'remotion';
import {ArText, Backdrop, SafeText} from '../components/common';
import {COLORS, EASE, FONTS, TIMING} from '../theme';

// Scene 4 — the run-around: shops everywhere, clock spinning, phone ringing… then a sudden freeze.
const FREEZE = TIMING.s04Freeze;

const Shop: React.FC<{label: string; f: number; at: number; x: number; y: number; seed: string}> = ({label, f, at, x, y, seed}) => {
  const p = interpolate(f - at, [0, 14], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE.out});
  const wob = Math.sin(f / 4 + random(seed) * 6) * 5;
  return (
    <div style={{position: 'absolute', left: x - 150, top: y + (1 - p) * 60 + wob, width: 300, opacity: p, direction: 'rtl'}}>
      <svg width={300} height={190} viewBox="0 0 300 190">
        <rect x={20} y={50} width={260} height={130} fill="#1A1C20" stroke={COLORS.steel} strokeWidth={4} />
        {Array.from({length: 7}).map((_, i) => (
          <path key={i} d={`M${20 + i * 37.1} 50 l18.5 -36 l18.5 36 z`} fill={i % 2 ? COLORS.steel : COLORS.steelLight} />
        ))}
        <rect x={10} y={10} width={280} height={8} fill={COLORS.steelLight} />
        <rect x={50} y={85} width={90} height={95} fill="#0B0C0E" stroke={COLORS.steel} strokeWidth={3} />
        <rect x={165} y={85} width={90} height={60} fill="#2B3440" opacity={0.7} />
      </svg>
      <div style={{fontFamily: FONTS.body, fontWeight: 800, fontSize: 56, color: COLORS.pvc, textAlign: 'center', marginTop: -6}}>{label}</div>
    </div>
  );
};

export const S04Chaos: React.FC = () => {
  const real = useCurrentFrame();
  const f = Math.min(real, FREEZE); // everything stops dead at the freeze
  const frozen = real >= FREEZE;
  const chaos = interpolate(f, [10, FREEZE], [0.3, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const shakeX = frozen ? 0 : Math.sin(f * 1.7) * 6 * chaos;
  const shakeY = frozen ? 0 : Math.cos(f * 2.3) * 5 * chaos;
  const freezeFx = interpolate(real, [FREEZE, FREEZE + 4, FREEZE + 24], [0, 1, 0.6], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  const figIn = interpolate(f, [0, 16], [0, 1], {extrapolateRight: 'clamp', easing: EASE.out});
  const headTurn = Math.sin(f / 5) * 10 * chaos;

  const qs = [
    {x: 400, y: 900, at: 18, s: 150},
    {x: 700, y: 860, at: 30, s: 125},
    {x: 220, y: 1110, at: 46, s: 105},
    {x: 870, y: 1110, at: 58, s: 135},
  ];
  // clock
  const clockIn = interpolate(f, [40, 56], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE.out});
  const hand = f * 18 * chaos;
  // phone
  const phoneIn = interpolate(f, [62, 76], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE.out});
  const ring = frozen ? 0 : Math.sin(f * 2.6) * 12;

  // arrows ping-pong between the shops
  const arrowPhase = (f / 18) % 2;
  const arrowP = interpolate(arrowPhase % 1, [0, 0.6], [0, 1], {extrapolateRight: 'clamp', easing: EASE.inOut});
  const toRight = arrowPhase >= 1;

  return (
    <>
      <Backdrop glow="#2B2420" glowY={55} />
      <div style={{position: 'absolute', inset: 0, transform: `translate(${shakeX}px, ${shakeY}px)`, filter: frozen ? `saturate(${1 - freezeFx * 0.8}) brightness(${1 - freezeFx * 0.25})` : undefined}}>
        <Shop label="حداد" f={f} at={8} x={250} y={470} seed="a" />
        <Shop label="بلاستيك" f={f} at={20} x={830} y={470} seed="b" />

        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
          {f > 26 ? (
            <path
              d={toRight ? 'M330 760 Q540 600 760 760' : 'M760 760 Q540 600 330 760'}
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset={1 - arrowP}
              stroke={COLORS.spark}
              strokeWidth={6}
              fill="none"
              strokeLinecap="round"
              opacity={0.85}
            />
          ) : null}
          {/* figure */}
          <g transform={`translate(540 1150) scale(${0.9 + 0.1 * figIn})`} opacity={figIn}>
            <ellipse cx={0} cy={330} rx={150} ry={22} fill="#000" opacity={0.5} />
            <path d="M-120 330 C-120 170 -80 110 0 110 C80 110 120 170 120 330 Z" fill="#2A2E33" />
            <g transform={`rotate(${headTurn} 0 60)`}>
              <circle cx={0} cy={20} r={72} fill="#2A2E33" />
            </g>
            <path d="M-120 330 C-120 170 -80 110 0 110" stroke="rgba(255,255,255,0.35)" strokeWidth={3} fill="none" />
            <path d="M-60 -30 A72 72 0 0 1 60 -20" stroke="rgba(255,255,255,0.35)" strokeWidth={3} fill="none" transform={`rotate(${headTurn} 0 60)`} />
          </g>
          {/* clock */}
          <g transform={`translate(230 1420) scale(${clockIn})`}>
            <circle r={88} fill="#15171A" stroke={COLORS.steelLight} strokeWidth={6} />
            {Array.from({length: 12}).map((_, i) => (
              <line key={i} x1={0} y1={-72} x2={0} y2={-62} stroke={COLORS.steelLight} strokeWidth={4} transform={`rotate(${i * 30})`} />
            ))}
            <line x1={0} y1={0} x2={0} y2={-58} stroke={COLORS.pvc} strokeWidth={6} strokeLinecap="round" transform={`rotate(${hand})`} />
            <line x1={0} y1={0} x2={0} y2={-38} stroke={COLORS.spark} strokeWidth={8} strokeLinecap="round" transform={`rotate(${hand / 12})`} />
            <circle r={8} fill={COLORS.pvc} />
          </g>
          {/* phone */}
          <g transform={`translate(850 1420) rotate(${ring}) scale(${phoneIn})`}>
            <rect x={-55} y={-95} width={110} height={190} rx={18} fill="#15171A" stroke={COLORS.steelLight} strokeWidth={6} />
            <rect x={-40} y={-72} width={80} height={130} rx={6} fill="#22303D" />
            <circle cx={0} cy={76} r={7} fill={COLORS.steelLight} />
            {!frozen
              ? [0, 1].map((k) => {
                  const w = ((f + k * 9) % 18) / 18;
                  return <path key={k} d={`M${75 + w * 30} -50 Q${100 + w * 40} 0 ${75 + w * 30} 50`} stroke={COLORS.spark} strokeWidth={6} fill="none" opacity={1 - w} strokeLinecap="round" />;
                })
              : null}
          </g>
        </svg>

        {qs.map((q, i) => {
          const p = interpolate(f - q.at, [0, 12], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE.out});
          const bob = Math.sin(f / 6 + i * 2) * 14 * chaos;
          const rot = Math.sin(f / 7 + i) * 14 * chaos;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: q.x - q.s / 2,
                top: q.y - q.s / 2 + bob,
                width: q.s,
                textAlign: 'center',
                fontFamily: FONTS.title,
                fontWeight: 900,
                fontSize: q.s,
                lineHeight: 1,
                color: i % 2 ? COLORS.steelLight : COLORS.pvc,
                opacity: p * 0.9,
                transform: `scale(${0.4 + 0.6 * p}) rotate(${rot}deg)`,
              }}
            >
              ؟
            </div>
          );
        })}
      </div>
      <SafeText y={290}>
        <ArText text="وهنا تبدي الدوخة..." start={4} size={88} weight={900} stagger={5} />
      </SafeText>
    </>
  );
};
