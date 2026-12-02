// W07 — service, one beat per phrase:
//   «نجيك لحد البيت» arrive at the house (empty opening) · «ناخذ القياسات» tape across the opening ·
//   «تختار» design cards · «ونصنّع» workshop sparks · «ونركّب» the window slides into the facade and seals.
import React, {useMemo} from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import * as THREE from 'three';
import {Backdrop} from '../../components/common';
import {COLORS} from '../../theme';
import T from '../data/wtiming.json';
import {add3, along, breathe, clamp, easeOut, lerp, prog, V3} from '../cam';
import {FogVolume, Sparks3D} from '../three/Atmos';
import {HeroWindow, WIN} from '../three/HeroWindow';
import {OPENINGS} from '../three/House3D';
import {CamRig, Post, SoftboxEnv} from '../three/Post';
import {Spot, Stage} from '../three/Stage';
import {HOUSE_X, StormSet} from '../tests/TestStorm';
import {Flash} from '../ui';

const OPEN: V3 = [HOUSE_X + OPENINGS.gfWindow.x, OPENINGS.gfWindow.y, 0];

let _tape: THREE.CanvasTexture | null = null;
const tapeTex = () => {
  if (_tape) return _tape;
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 64;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#F2C230';
  c.fillRect(0, 0, 1024, 64);
  c.fillStyle = '#151515';
  for (let i = 0; i < 1024; i += 8) {
    const big = i % 80 === 0;
    const mid = i % 40 === 0;
    c.fillRect(i, 0, big ? 3 : 2, big ? 34 : mid ? 24 : 12); // graduation ticks only — no numbers
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  _tape = t;
  return t;
};

const TapeMeasure: React.FC<{ext: number}> = ({ext}) => {
  const tex = tapeTex();
  const len = Math.max(0.001, ext);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({map: tex, roughness: 0.35, metalness: 0.3}), [tex]);
  tex.repeat.set(len / 0.9, 1);
  return (
    <group>
      {/* case at the left jamb */}
      <mesh position={[-0.06, 0, 0.03]} castShadow>
        <boxGeometry args={[0.12, 0.12, 0.05]} />
        <meshStandardMaterial color="#2a2a2a" roughness={0.5} />
      </mesh>
      <mesh position={[-0.06, 0, 0.056]}>
        <cylinderGeometry args={[0.045, 0.045, 0.004, 24]} />
        <meshStandardMaterial color="#F2C230" roughness={0.4} />
      </mesh>
      {/* blade */}
      <mesh position={[len / 2, -0.02, 0.03]} material={mat} rotation={[-0.25, 0, 0]}>
        <boxGeometry args={[len, 0.045, 0.003]} />
      </mesh>
      <mesh position={[len, -0.02, 0.03]}>
        <boxGeometry args={[0.006, 0.035, 0.012]} />
        <meshStandardMaterial color="#9a9a9a" metalness={1} roughness={0.3} />
      </mesh>
    </group>
  );
};

// the three design options (the middle one = our window layout gets picked)
const Card: React.FC<{i: number; f: number; at: number; pick: number}> = ({i, f, at, pick}) => {
  const p = interpolate(f - at - i * 4, [0, 14], [0, 1], {...clamp, easing: easeOut});
  const sel = i === 1 ? interpolate(f, [pick, pick + 8], [0, 1], clamp) : 0;
  const dim = i !== 1 ? interpolate(f, [pick, pick + 8], [1, 0.45], clamp) : 1;
  const x = [-300, 0, 300][i];
  const layouts = [
    <g key="a" stroke="#E9ECEF" strokeWidth={7} fill="none">
      <rect x={20} y={20} width={180} height={230} />
      <line x1={110} y1={20} x2={110} y2={250} />
    </g>,
    <g key="b" stroke="#E9ECEF" strokeWidth={7} fill="none">
      <rect x={20} y={20} width={180} height={230} />
      <line x1={84} y1={20} x2={84} y2={250} />
      <line x1={136} y1={20} x2={136} y2={250} />
      <line x1={20} y1={160} x2={200} y2={160} />
      <rect x={92} y={28} width={36} height={124} stroke={COLORS.spark} strokeWidth={5} />
    </g>,
    <g key="c" stroke="#E9ECEF" strokeWidth={7} fill="none">
      <rect x={20} y={20} width={180} height={230} />
      <line x1={20} y1={90} x2={200} y2={90} />
      <line x1={110} y1={90} x2={110} y2={250} />
    </g>,
  ];
  return (
    <div
      style={{
        position: 'absolute',
        left: 540 + x * 1.08 - 150,
        top: 700 + (1 - p) * 120 - sel * 30,
        width: 300,
        height: 390,
        borderRadius: 22,
        background: 'linear-gradient(160deg, rgba(255,255,255,0.22), rgba(255,255,255,0.06))',
        border: `2px solid ${sel > 0.5 ? COLORS.spark : 'rgba(255,255,255,0.22)'}`,
        boxShadow: sel > 0 ? `0 0 ${50 * sel}px rgba(255,122,26,${0.6 * sel}), 0 30px 60px rgba(0,0,0,0.5)` : '0 30px 60px rgba(0,0,0,0.5)',
        opacity: p * dim,
        transform: `perspective(900px) rotateY(${(i - 1) * -14 * (1 - sel)}deg) scale(${1 + sel * 0.12})`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <svg width={250} height={300} viewBox="0 0 220 270">{layouts[i]}</svg>
    </div>
  );
};

export const W07: React.FC = () => {
  const f = useCurrentFrame();
  const {beats, snap} = T.w07;
  const dur = (T.scenes as Record<string, number>).W07;
  const beat = beats.reduce((a, b, i) => (f >= b ? i : a), 0);
  const cutFlash = beats.slice(1).reduce((a, b) => a + Math.max(0, 1 - Math.abs(f - b) / 3) * 0.25, 0);

  if (beat === 2) {
    // ── design cards
    return (
      <AbsoluteFill>
        <Backdrop glow="#3a2a1c" glowY={48} />
        {[0, 1, 2].map((i) => (
          <Card key={i} i={i} f={f} at={beats[2]} pick={beats[2] + 12} />
        ))}
        <Flash v={cutFlash} color="#ffffff" />
      </AbsoluteFill>
    );
  }
  if (beat === 3) {
    // ── workshop: the frame on the bench, sparks + smoke, orange flicker
    const g = f - beats[3];
    const flick = 0.75 + 0.25 * Math.sin(f * 2.7) * Math.sin(f * 1.3);
    const cam = add3(along([[1.9, 1.9, 3.0], [1.5, 1.7, 2.5]], prog(g, 0, beats[4] - beats[3], (x) => x)), breathe(f, 0.01));
    return (
      <AbsoluteFill style={{background: '#000'}}>
        <Stage bg="#050403" fog={['#0b0806', 0.12]}>
          <SoftboxEnv kind="warm" intensity={0.12} glass={0.6} />
          <ambientLight intensity={0.05} />
          <group position={[0, 0.82, 0]} rotation={[-Math.PI / 2 + 0.12, 0, 0.3]}>
            <HeroWindow color="white" />
          </group>
          <mesh position={[0, 0.4, 0]} receiveShadow castShadow>
            <boxGeometry args={[2.6, 0.8, 1.6]} />
            <meshStandardMaterial color="#26221f" roughness={0.7} metalness={0.4} />
          </mesh>
          <mesh rotation-x={-Math.PI / 2} receiveShadow>
            <planeGeometry args={[30, 30]} />
            <meshStandardMaterial color="#14110f" roughness={0.9} />
          </mesh>
          <Spot pos={[-2, 4, 2]} at={[0, 0.8, 0]} intensity={40} angle={0.5} penumbra={1} color="#ffe2c4" shadow />
          <pointLight position={[0.55, 1.0, 0.55]} color="#ff8a2a" intensity={6 * flick} distance={6} decay={2} />
          <Sparks3D frame={f} at={beats[3] - 6} origin={[0.55, 0.92, 0.55]} dir={[0.5, 0.7, 0.6]} count={90} seed={7} />
          <FogVolume frame={f} center={[0.2, 1.4, 0]} size={[4, 2, 2]} color="#ff9a52" opacity={0.06} layers={4} seed={11} additive />
          <CamRig pos={cam} target={[0.05, 0.85, 0.0]} fov={42} />
          <Post frame={f} bloom={[0.45, 0.5, 0.85]} exposure={0.95} grade={{contrast: 0.36, saturation: 1.1, vignette: 0.75, shadowTint: [0.01, -0.005, -0.015], highTint: [0.06, 0.02, -0.04], grain: 0.04}} />
        </Stage>
        <Flash v={cutFlash} color="#ffffff" />
      </AbsoluteFill>
    );
  }
  // ── at the house (arrive / measure / install)
  let cam: V3;
  let target: V3;
  let fov = 38;
  let node: React.ReactNode = <group />;
  let interior = 0.1;
  if (beat === 0) {
    const k = prog(f, 0, beats[1], (x) => x);
    cam = add3(along([[OPEN[0] + 3.5, 1.7, 17], [OPEN[0] + 1.8, 1.8, 11]], k), breathe(f, 0.02));
    target = [OPEN[0] + 1.6, 2.4, 0];
  } else if (beat === 1) {
    const k = prog(f, beats[1], beats[2], (x) => x);
    cam = add3([OPEN[0] + lerp(0.5, 0.25, k), OPEN[1] + 0.2, lerp(3.9, 3.5, k)], breathe(f, 0.004));
    target = [OPEN[0], OPEN[1] + 0.05, 0];
    fov = 34;
    const ext = interpolate(f, [beats[1] + 4, beats[1] + 26], [0.02, WIN.W - 0.12], {...clamp, easing: easeOut});
    node = (
      <group>
        <group position={[-WIN.W / 2 + 0.06, 0.12, 0.08]}>
          <TapeMeasure ext={ext} />
        </group>
        <pointLight position={[0.3, 0.6, 1.2]} color="#fff1dc" intensity={3} distance={4} decay={2} />
      </group>
    );
  } else {
    // install: window flies in, settles into the opening, seals on `snap`; the room lights up
    const k = prog(f, beats[4], dur, (x) => x);
    cam = add3(along([[OPEN[0] + 1.2, 1.75, 6.4], [OPEN[0] + 0.6, 1.85, 5.2]], k), breathe(f, 0.006));
    target = [OPEN[0], OPEN[1], 0];
    fov = 36;
    const s = prog(f, beats[4], snap, (x) => 1 - Math.pow(1 - x, 3));
    const settle = f >= snap ? Math.exp(-(f - snap) / 3) * Math.sin((f - snap) * 1.4) * 0.008 : 0;
    node = (
      <group position={[0, 0, lerp(1.6, 0, s) + settle]} rotation={[0, lerp(-0.5, 0, s), 0]}>
        <HeroWindow />
      </group>
    );
    interior = lerp(0.1, 0.85, prog(f, snap, snap + 18));
  }
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <Stage bg="#02040a" fog={['#0a121c', 0.02]}>
        <StormSet frame={f + 300} flash={0} rain={0.35} camPos={cam} newNode={node} newInterior={interior} reflection={beat === 0} bolt={false} />
        <CamRig pos={cam} target={target} fov={fov} />
        <Post frame={f} bloom={[0.55, 0.7, 0.78]} exposure={1.1} grade={{contrast: 0.34, saturation: 0.95, vignette: 0.72, shadowTint: [-0.015, 0, 0.04], highTint: [0.05, 0.02, -0.02], grain: 0.04}} />
      </Stage>
      <Flash v={cutFlash + (f >= snap ? Math.max(0, 1 - (f - snap) / 6) * 0.18 : 0)} color="#ffffff" />
    </AbsoluteFill>
  );
};
