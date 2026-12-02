// W06 — colours, in this exact order: ساج → أبيض → كلاسيك → رصاصي → أسود.
// The window turns slowly; each word sends a light sweep across it that leaves it in the new colour.
// Then the PVC door runs through the same five colours, quickly.
import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {COLORS, FONTS} from '../../theme';
import T from '../data/wtiming.json';
import {add3, breathe, clamp, easeOut, lerp, prog} from '../cam';
import {DOOR} from '../three/Door3D';
import {COLOR_ORDER, PVC_COLORS} from '../three/materials';
import {CamRig, Post} from '../three/Post';
import {Stage} from '../three/Stage';
import {Title} from '../ui';
import {FLOOR_Y, Showroom} from './W03W04';

const SWATCH: Record<string, string> = {
  saj: 'linear-gradient(135deg, #5A3219 0%, #9A6436 35%, #6E3F20 55%, #A56E3E 80%, #5A3219 100%)',
  white: '#F2F2EE',
  classic: '#7E848B',
  grey: '#3E4247',
  black: '#17181A',
};

const Sweep: React.FC<{f: number; at: number; len?: number}> = ({f, at, len = 14}) => {
  const p = (f - at + len / 2) / len; // 0..1 across the switch frame
  if (p < 0 || p > 1) return null;
  const x = lerp(-60, 160, p);
  return (
    <AbsoluteFill
      style={{
        mixBlendMode: 'screen',
        background: `linear-gradient(110deg, rgba(255,255,255,0) ${x - 22}%, rgba(255,236,210,0.55) ${x - 4}%, rgba(255,255,255,0.9) ${x}%, rgba(255,236,210,0.55) ${x + 4}%, rgba(255,255,255,0) ${x + 22}%)`,
      }}
    />
  );
};

export const W06: React.FC = () => {
  const f = useCurrentFrame();
  const {colors, doorRun} = T.w06;
  const dur = (T.scenes as Record<string, number>).W06;
  const doorMode = f >= doorRun;
  const doorStep = 7;
  const idx = doorMode ? Math.min(4, Math.floor((f - doorRun) / doorStep)) : colors.reduce((a, c, i) => (f >= c ? i : a), 0);
  const col = COLOR_ORDER[idx];
  const lit = doorMode ? 1 : prog(f, colors[0] - 10, colors[0] + 4); // before «ساج»: only rim light
  const k = prog(f, 0, doorRun, (x) => x);
  const kd = prog(f, doorRun, dur, (x) => x);
  const winRot = lerp(-0.75, 0.6, k);
  const doorIn = prog(f, doorRun - 2, doorRun + 10, easeOut);
  const cam = add3(doorMode ? [0.4, 0.05, 11.2] : [0.3, -0.05, lerp(9.0, 8.2, k)], breathe(f, 0.008));
  const nameAt = doorMode ? doorRun + idx * doorStep : colors[idx];
  const nameP = interpolate(f, [nameAt, nameAt + 8], [0, 1], {...clamp, easing: easeOut});
  const sweeps = doorMode ? [0, 1, 2, 3, 4].map((i) => doorRun + i * doorStep) : colors;
  return (
    <AbsoluteFill style={{background: '#07080a'}}>
      <Stage bg="#07080a" fog={['#07080a', 0.035]}>
        <Showroom
          frame={f}
          key2={0.08 + 0.92 * lit}
          items={
            doorMode
              ? [{kind: 'door', color: col, pos: [lerp(3.2, 0, doorIn), FLOOR_Y + DOOR.H / 2 + 0.005, 0], rotY: lerp(-0.9, 0.5, kd)}]
              : [{kind: 'window', color: col, pos: [0, 0.05, 0], rotY: winRot}]
          }
        />
        <CamRig pos={cam} target={[0, doorMode ? -0.45 : -0.55, 0]} fov={24} />
        <Post frame={f} bloom={[0.3, 0.5, 0.9]} exposure={lerp(0.75, 1, lit)} grade={{contrast: 0.32, vignette: 0.66, shadowTint: [-0.012, 0, 0.022], highTint: [0.028, 0.012, -0.018]}} />
      </Stage>
      {sweeps.map((s, i) => (
        <Sweep key={i} f={f} at={s} len={doorMode ? 8 : 14} />
      ))}
      <Title text="وتختار لونك" start={6} y={290} size={92} out={colors[0] - 6} />
      {/* colour name + the five swatches (current one ringed) */}
      {f >= colors[0] ? (
        <>
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 1250,
              textAlign: 'center',
              direction: 'rtl',
              fontFamily: FONTS.title,
              fontWeight: 900,
              fontSize: 120,
              color: COLORS.pvc,
              textShadow: '0 8px 30px rgba(0,0,0,0.8)',
              opacity: nameP,
              transform: `translateY(${(1 - nameP) * 26}px) scale(${0.94 + 0.06 * nameP})`,
            }}
          >
            {PVC_COLORS[col].label}
          </div>
          <div style={{position: 'absolute', left: 0, right: 0, top: 1430, display: 'flex', justifyContent: 'center', gap: 34, direction: 'rtl'}}>
            {COLOR_ORDER.map((c, i) => {
              const on = i === idx;
              const shown = doorMode || f >= colors[i];
              return (
                <div
                  key={c}
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: 32,
                    background: SWATCH[c],
                    boxShadow: on ? `0 0 0 6px #07080a, 0 0 0 11px ${COLORS.spark}, 0 0 30px ${COLORS.spark}` : '0 0 0 2px rgba(255,255,255,0.35)',
                    transform: `scale(${on ? 1.18 : 1})`,
                    opacity: shown ? 1 : 0.25,
                  }}
                />
              );
            })}
          </div>
        </>
      ) : null}
    </AbsoluteFill>
  );
};
