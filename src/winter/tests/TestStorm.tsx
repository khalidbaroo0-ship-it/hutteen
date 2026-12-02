import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useCurrentFrame} from 'remotion';
import {HOUSE, House3D} from '../three/House3D';
import {rng} from '../three/materials';
import {CamRig, Post, SoftboxEnv} from '../three/Post';
import {Spot, Stage} from '../three/Stage';
import {Bolt, PowerLine, Rain, StormSky, Tree} from '../three/Weather';

export const HOUSE_X = HOUSE.W / 2 + 1.3; // two identical houses either side of x = 0
const LAMP: [number, number, number] = [-12.6, 6.4, 6.0];

export const WetGround: React.FC = () => {
  const mat = useMemo(() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 512;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#f0f0f0';
    c.fillRect(0, 0, 512, 512);
    const r = rng(41);
    for (let i = 0; i < 70; i++) {
      // dark blobs = smooth standing water
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, 'rgba(120,120,120,0.95)');
      g.addColorStop(1, 'rgba(10,10,10,0)');
      c.save();
      c.translate(r() * 512, r() * 512);
      c.scale(20 + r() * 70, 10 + r() * 30);
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, 1, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 4);
    // colour map whose ALPHA is the puddle mask: puddles let the mirrored street show through, asphalt only a little
    const cv2 = document.createElement('canvas');
    cv2.width = cv2.height = 512;
    const c2 = cv2.getContext('2d')!;
    const src = c.getImageData(0, 0, 512, 512);
    const out = c2.createImageData(512, 512);
    for (let i = 0; i < 512 * 512; i++) {
      const v = src.data[i * 4] / 255; // 0.94 dry … ~0.5 puddle
      out.data[i * 4] = 255;
      out.data[i * 4 + 1] = 255;
      out.data[i * 4 + 2] = 255;
      out.data[i * 4 + 3] = Math.round(255 * Math.min(1, 0.72 + (v - 0.45) * 0.55));
    }
    c2.putImageData(out, 0, 0);
    const am = new THREE.CanvasTexture(cv2);
    am.wrapS = am.wrapT = THREE.RepeatWrapping;
    am.repeat.set(4, 4);
    am.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshPhysicalMaterial({color: '#15181b', map: am, roughness: 1, roughnessMap: t, transparent: true, opacity: 1, clearcoat: 1, clearcoatRoughness: 0.08, metalness: 0, depthWrite: true});
  }, []);
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0]} material={mat} receiveShadow>
      <planeGeometry args={[120, 120]} />
    </mesh>
  );
};

export const Lamp: React.FC = () => (
  <>
    <mesh position={LAMP}>
      <boxGeometry args={[0.55, 0.08, 0.22]} />
      <meshBasicMaterial color={new THREE.Color('#e6f0ff').multiplyScalar(5)} toneMapped={false} />
    </mesh>
    <mesh position={[LAMP[0] - 0.9, LAMP[1] / 2, LAMP[2]]}>
      <cylinderGeometry args={[0.07, 0.09, LAMP[1] + 0.2, 8]} />
      <meshStandardMaterial color="#202226" metalness={0.6} roughness={0.5} />
    </mesh>
    <mesh position={[LAMP[0] - 0.45, LAMP[1] + 0.05, LAMP[2]]}>
      <boxGeometry args={[0.95, 0.06, 0.06]} />
      <meshStandardMaterial color="#202226" metalness={0.6} roughness={0.5} />
    </mesh>
  </>
);

const Street: React.FC<{frame: number; shake?: number; oldNode?: React.ReactNode; newNode?: React.ReactNode; newInterior?: number}> = ({frame, shake = 1, oldNode, newNode, newInterior = 1}) => (
  <>
    <group position={[-HOUSE_X, 0, 0]}>
      <House3D variant="old" frame={frame} shake={shake} interior={0.6} windowNode={oldNode} />
    </group>
    <group position={[HOUSE_X, 0, 0]}>
      <House3D variant="new" frame={frame} interior={newInterior} windowNode={newNode} />
    </group>
    <Tree pos={[-HOUSE_X * 2 - 1.4, 0, 3]} h={6} frame={frame} wind={2.2} seed={3} />
    <Tree pos={[HOUSE_X * 2 + 1.6, 0, 2]} h={5.5} frame={frame} wind={2.2} seed={7} />
    <PowerLine a={[-14, 8, 7.5]} b={[16, 8, 7.5]} frame={frame} />
    <Lamp />
  </>
);

export const StormSet: React.FC<{
  frame: number;
  flash: number;
  rain?: number;
  camPos: [number, number, number];
  shake?: number;
  oldNode?: React.ReactNode;
  newNode?: React.ReactNode;
  newInterior?: number;
  reflection?: boolean;
  bolt?: boolean;
}> = ({frame, flash, rain = 1, camPos, shake = 1, oldNode, newNode, newInterior = 1, reflection = true, bolt = true}) => (
  <>
    <SoftboxEnv kind="storm" intensity={0.35 + flash * 1.5} glass={0.8} />
    <StormSky frame={frame} flash={flash} flashPos={[0.03, 0.5]} />
    <hemisphereLight args={['#2b3a52', '#06080a', 0.12 + flash * 0.9]} />
    {/* cold moon/key + the lightning itself (hard, blue-white, from the strike direction) */}
    <directionalLight position={[-14, 16, 24]} color="#6884b0" intensity={0.55} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-20} shadow-camera-right={20} shadow-camera-top={20} shadow-camera-bottom={-20} />
    <directionalLight position={[-6, 26, 30]} color="#d4e2ff" intensity={flash * 3.2} />
    {/* LED street lamp: cool white pool on the wet street */}
    <Spot pos={LAMP} at={[LAMP[0] + 0.6, 0, LAMP[2] - 0.6]} intensity={120} angle={0.8} penumbra={0.9} color="#cfe0ff" />
    <Street frame={frame} shake={shake} oldNode={oldNode} newNode={newNode} newInterior={newInterior} />
    {/* wet-street reflection: the whole street mirrored under a semi-transparent ground (puddles = clearer) */}
    {reflection ? (
      <group scale={[1, -1, 1]}>
        <Street frame={frame} shake={shake} newInterior={newInterior} />
      </group>
    ) : null}
    <WetGround />
    {bolt ? <Bolt from={[-2, 70, -70]} to={[3, 3, -70]} seed={4} intensity={flash} /> : null}
    {rain > 0.01 ? (
      <>
        {/* general rain: barely-there grey streaks; dense bright rain only where the lamp catches it */}
        <Rain frame={frame} count={12000} center={[0, 8, 12]} size={[30, 18, 36]} wind={0.16} opacity={0.09 * rain} />
        <Rain frame={frame} count={2500} center={[LAMP[0] + 0.5, LAMP[1] / 2, LAMP[2] - 0.4]} size={[3.2, LAMP[1], 3.2]} wind={0.16} opacity={0.12 * rain} seed={5} color="#dde9ff" />
      </>
    ) : null}
  </>
);

export const TestStorm: React.FC = () => {
  const frame = useCurrentFrame() + 40;
  const cam: [number, number, number] = [-3.5, 1.7, 34];
  const flash = 0.6;
  return (
    <Stage bg="#02040a" fog={['#0a121c', 0.028]}>
      <StormSet frame={frame} flash={flash} camPos={cam} />
      <CamRig pos={cam} target={[0, 6.2, 0]} fov={40} />
      <Post frame={frame} bloom={[0.6, 0.7, 0.75]} exposure={1.1} grade={{contrast: 0.35, saturation: 0.9, vignette: 0.7, shadowTint: [-0.015, 0.0, 0.04], highTint: [0.0, 0.01, 0.03], grain: 0.04}} />
    </Stage>
  );
};
