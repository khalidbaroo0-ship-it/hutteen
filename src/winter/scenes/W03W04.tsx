// W03 — lightning, then everything goes silent: the logo lands.
// W04 — hero: dark studio, slow orbit around the window; the PVC door glides in beside it.
import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame} from 'remotion';
import {Backdrop, LogoLockup} from '../../components/common';
import {SPRING} from '../../theme';
import T from '../data/wtiming.json';
import {add3, breathe, clamp, easeOut, lerp, prog, V3} from '../cam';
import {Door3D, DOOR} from '../three/Door3D';
import {HeroWindow, WIN} from '../three/HeroWindow';
import {PvcColor} from '../three/materials';
import {CamRig, Post, SoftboxEnv} from '../three/Post';
import {Cyclorama, Dust, LightShaft, Spot, Stage} from '../three/Stage';
import {flashAt} from '../three/Weather';
import {Flash, Title} from '../ui';
import * as THREE from 'three';

export const W03: React.FC = () => {
  const f = useCurrentFrame();
  const land = T.w03.land;
  const s = spring({frame: f - land, fps: 30, config: SPRING.soft});
  const sweep = interpolate(f, [land + 8, land + 40], [0, 1], clamp);
  const glow = interpolate(f, [land - 4, land + 30], [0, 1], clamp);
  return (
    <AbsoluteFill>
      <Backdrop glow="#3a2a1c" glowY={44} intensity={glow} />
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', paddingBottom: 140}}>
        <div style={{opacity: Math.min(1, s * 1.4), transform: `translateY(${(1 - s) * 40}px)`, filter: s < 0.98 ? `blur(${(1 - s) * 10}px)` : undefined}}>
          <LogoLockup scale={0.82 + 0.18 * s} sweep={f > land + 6 ? sweep : -1} />
        </div>
      </AbsoluteFill>
      <Flash v={flashAt(f) * 0.95} />
    </AbsoluteFill>
  );
};

// ───────── the studio (shared with the colours scene) ─────────
export const FLOOR_Y = -WIN.H / 2 - 0.22;
type Item = {kind: 'window' | 'door'; pos: V3; rotY?: number; color?: PvcColor; mat?: THREE.Material};
const ItemNode: React.FC<{it: Item}> = ({it}) =>
  it.kind === 'window' ? <HeroWindow color={it.color} colorMat={it.mat} /> : <Door3D color={it.color} colorMat={it.mat} />;

export const Showroom: React.FC<{frame: number; items: Item[]; key2?: number; rim?: number}> = ({frame, items, key2 = 1, rim = 1}) => (
  <>
    <SoftboxEnv kind="studio" />
    <ambientLight intensity={0.04} />
    <Spot pos={[-2.8, 3.8, 4.8]} at={[0, -0.1, 0]} intensity={110 * key2} angle={0.42} penumbra={1} color="#fff3e4" shadow />
    <Spot pos={[3.6, 2.2, -2.6]} at={[0.3, 0, 0]} intensity={60 * rim} angle={0.55} penumbra={0.8} color="#ffa463" />
    <Spot pos={[-3.8, 1.4, -2.8]} at={[-0.3, 0.2, 0]} intensity={60 * rim} angle={0.55} penumbra={0.8} color="#86b2ff" />
    <Spot pos={[0, 2.8, 1.8]} at={[0.5, 0.6, -4.2]} intensity={220} angle={0.34} penumbra={1} color="#b9c6d6" />
    <Spot pos={[0.5, 5.2, 0.8]} at={[0, FLOOR_Y, 0.3]} intensity={36} angle={0.6} penumbra={1} color="#ffffff" />
    {items.map((it, i) => (
      <group key={i} position={it.pos} rotation={[0, it.rotY ?? 0, 0]}>
        <ItemNode it={it} />
      </group>
    ))}
    {/* product reflection in the glossy floor */}
    <group position={[0, FLOOR_Y * 2, 0]} scale={[1, -1, 1]}>
      {items.map((it, i) => (
        <group key={i} position={it.pos} rotation={[0, it.rotY ?? 0, 0]}>
          <ItemNode it={it} />
        </group>
      ))}
    </group>
    <Cyclorama y={FLOOR_Y - 0.001} z0={-3.4} color="#3a3e44" />
    <mesh rotation-x={-Math.PI / 2} position={[0, FLOOR_Y, 3.4]} receiveShadow>
      <planeGeometry args={[40, 13.6]} />
      <meshPhysicalMaterial color="#0c0d0f" roughness={0.3} clearcoat={0.8} clearcoatRoughness={0.15} transparent opacity={0.86} />
    </mesh>
    <LightShaft from={[-2.8, 3.8, 4.8]} to={[0.1, FLOOR_Y, -0.2]} r0={0.04} r1={1.4} intensity={0.035} />
    <Dust frame={frame} count={260} box={[5, 3.2, 3]} center={[0, 0.4, 0.6]} size={0.01} />
  </>
);

export const W04: React.FC = () => {
  const f = useCurrentFrame();
  const {door, b} = T.w04;
  const dur = (T.scenes as Record<string, number>).W04;
  const k = prog(f, 0, dur, (x) => x);
  const d = prog(f, door, door + 30, easeOut);
  const winX = lerp(0, -0.62, prog(f, door - 4, door + 30));
  const doorPos: V3 = [lerp(3.6, 0.78, d), FLOOR_Y + DOOR.H / 2 + 0.005, lerp(-0.6, 0.05, d)];
  // orbit: the camera circles slowly around the pair (spline on a ring)
  const a = lerp(-0.62, 0.12, k);
  const R = lerp(11, 15.5, prog(f, door - 6, door + 34));
  const cam = add3([Math.sin(a) * R, lerp(-0.1, 0.25, k), Math.cos(a) * R], breathe(f, 0.01));
  return (
    <AbsoluteFill style={{background: '#07080a'}}>
      <Stage bg="#07080a" fog={['#07080a', 0.035]}>
        <Showroom
          frame={f}
          items={[
            {kind: 'window', pos: [winX, 0, 0], rotY: lerp(0.25, -0.05, k)},
            {kind: 'door', pos: doorPos, rotY: lerp(-0.4, -0.08, d)},
          ]}
        />
        <CamRig pos={cam} target={[lerp(0, 0.08, d), 0.05, 0]} fov={24} />
        <Post frame={f} bloom={[0.28, 0.5, 0.92]} grade={{contrast: 0.32, vignette: 0.65, shadowTint: [-0.012, 0, 0.022], highTint: [0.028, 0.012, -0.018]}} />
      </Stage>
      <Title text="شبابيك وأبواب بلاستيك" start={8} y={290} size={88} out={b - 8} />
      <Title text="تصميم أنيق، صناعة متقنة" start={b} y={290} size={74} accent={['متقنة']} />
    </AbsoluteFill>
  );
};
