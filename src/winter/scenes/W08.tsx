// W08 — summary (no voice): the camera pulls back from house 2, the storm calms, the house glows warm;
// real job photos float in on elegant frames.
import React from 'react';
import {AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import T from '../data/wtiming.json';
import {add3, along, breathe, clamp, easeOut, prog, V3} from '../cam';
import {OPENINGS} from '../three/House3D';
import {CamRig, Post} from '../three/Post';
import {Stage} from '../three/Stage';
import {HOUSE_X, StormSet} from '../tests/TestStorm';

const PHOTOS = [
  {src: 'photos/pvc-windows/pvc-window-porch.jpg', x: 255, y: 560, rot: -5, at: 16},
  {src: 'photos/pvc-doors/pvc-door-and-window.jpg', x: 825, y: 700, rot: 4, at: 30},
];

const Framed: React.FC<{src: string; x: number; y: number; rot: number; at: number; f: number}> = ({src, x, y, rot, at, f}) => {
  const p = interpolate(f, [at, at + 20], [0, 1], {...clamp, easing: easeOut});
  const w = 380;
  const h = (w * 1800) / 1350;
  const float = Math.sin((f + at) * 0.07) * 8;
  return (
    <div
      style={{
        position: 'absolute',
        left: x - w / 2 - 14,
        top: y + float + (1 - p) * 90,
        padding: 14,
        background: 'linear-gradient(135deg, #F6E7C8 0%, #B8925A 30%, #F2DDB2 55%, #8C6A3A 80%, #E9D2A4 100%)',
        borderRadius: 6,
        boxShadow: '0 40px 80px rgba(0,0,0,0.7), 0 0 60px rgba(255,170,90,0.18)',
        opacity: p,
        transform: `perspective(1200px) rotateZ(${rot}deg) rotateY(${(1 - p) * -25 + Math.sin(f * 0.05) * 3}deg) scale(${0.9 + 0.1 * p})`,
      }}
    >
      <div style={{width: w, height: h, overflow: 'hidden', background: '#000'}}>
        <Img src={staticFile(src)} style={{width: w, height: h, objectFit: 'cover', transform: `scale(${1.04 + 0.04 * prog(f, at, 96, (t) => t)})`, filter: 'contrast(1.04) saturate(0.95) sepia(0.08)'}} />
      </div>
    </div>
  );
};

export const W08: React.FC = () => {
  const f = useCurrentFrame();
  const dur = (T.scenes as Record<string, number>).W08;
  const k = prog(f, 0, dur, (x) => 1 - Math.pow(1 - x, 2.2));
  const win: V3 = [HOUSE_X + OPENINGS.gfWindow.x, OPENINGS.gfWindow.y, 0];
  const cam = add3(along([[win[0] + 0.6, 1.95, 5.2], [win[0] + 1.8, 2.8, 12], [HOUSE_X - 0.6, 4.2, 24]], k), breathe(f, 0.01));
  const target = along([win, [HOUSE_X - 0.6, 3.0, 0], [HOUSE_X - 0.2, 3.4, 0]], k);
  const rain = 1 - prog(f, 0, dur * 0.85);
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <Stage bg="#02040a" fog={['#0a121c', 0.024 - 0.008 * k]}>
        <StormSet frame={f + 420} flash={0} rain={rain} camPos={cam} newInterior={1.25} bolt={false} />
        <CamRig pos={cam} target={target} fov={38} />
        <Post frame={f} bloom={[0.6, 0.7, 0.75]} exposure={1.1 + 0.1 * k} grade={{contrast: 0.34, saturation: 0.95, vignette: 0.72, shadowTint: [-0.012, 0, 0.035], highTint: [0.06, 0.024, -0.03], grain: 0.035}} />
      </Stage>
      {PHOTOS.map((p) => (
        <Framed key={p.src} {...p} f={f} />
      ))}
    </AbsoluteFill>
  );
};
