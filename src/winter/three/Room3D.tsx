// The living room (same room in both houses). Window wall at z = 0, room extends toward +z.
//   variant 'cold': old steel window rattling, curtain flying, rain water dripping onto a wet floor, blue.
//   variant 'warm': the workshop's PVC window shut tight, curtain still, dry floor, heater glow, orange.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {HeroWindow, ringGeo, WIN} from './HeroWindow';
import {OldWindow} from './House3D';
import {MAT, plaster, rng} from './materials';
import {Rain} from './Weather';
import {FogVolume} from './Atmos';

export const ROOM = {W: 5.2, D: 5.6, H: 3.0, SILL: 0.85};
export const WIN_Y = ROOM.SILL + WIN.H / 2;
export const HEATER_Z = 1.75;

const canvas = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

// Iraqi-style red rug (medallion + border)
const rugTex = () =>
  canvas(512, 768, (c) => {
    c.fillStyle = '#3e1214';
    c.fillRect(0, 0, 512, 768);
    c.strokeStyle = '#c99a4a';
    c.lineWidth = 10;
    c.strokeRect(24, 24, 464, 720);
    c.strokeStyle = '#1d2a48';
    c.lineWidth = 26;
    c.strokeRect(52, 52, 408, 664);
    c.fillStyle = '#5e1a1c';
    c.fillRect(78, 78, 356, 612);
    c.save();
    c.translate(256, 384);
    for (let i = 0; i < 3; i++) {
      c.rotate(Math.PI / 4);
      c.fillStyle = ['#c99a4a', '#1d2a48', '#e2c48a'][i];
      const s = 150 - i * 40;
      c.fillRect(-s / 2, -s / 2, s, s);
    }
    c.restore();
    const r = rng(3);
    for (let i = 0; i < 4000; i++) {
      c.fillStyle = `rgba(0,0,0,${r() * 0.12})`;
      c.fillRect(r() * 512, r() * 768, 2, 2);
    }
  });

const tileTex = (wet: boolean) =>
  canvas(512, 512, (c) => {
    c.fillStyle = '#b9b3a8';
    c.fillRect(0, 0, 512, 512);
    const r = rng(19);
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        const g = 175 + r() * 20;
        c.fillStyle = `rgb(${g},${g - 5},${g - 14})`;
        c.fillRect(x * 128 + 2, y * 128 + 2, 124, 124);
        // faint marble veins
        c.strokeStyle = 'rgba(120,115,108,0.25)';
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(x * 128 + r() * 128, y * 128);
        c.bezierCurveTo(x * 128 + r() * 128, y * 128 + 40, x * 128 + r() * 128, y * 128 + 90, x * 128 + r() * 128, y * 128 + 128);
        c.stroke();
      }
    void wet;
  });

// curtain: pleated cloth; `wind` lifts and ripples it (cold) — still when 0 (warm)
export const Curtain: React.FC<{w: number; h: number; frame: number; wind: number; color: string; side: -1 | 1; opacity?: number}> = ({w, h, frame, wind, color, side, opacity = 1}) => {
  const geo = useMemo(() => new THREE.PlaneGeometry(w, h, 48, 36), [w, h]);
  const base = useMemo(() => Float32Array.from(geo.attributes.position.array), [geo]);
  const p = geo.attributes.position as THREE.BufferAttribute;
  const t = frame / 30;
  for (let i = 0; i < p.count; i++) {
    const x = base[i * 3];
    const y = base[i * 3 + 1];
    const u = (x + w / 2) / w; // 0..1 across
    const down = (h / 2 - y) / h; // 0 at rail … 1 at hem
    const pleat = Math.sin(u * Math.PI * 9) * 0.045;
    const gust = wind * down * down;
    const billow = gust * (0.55 + 0.25 * Math.sin(t * 3.1 + u * 4) + 0.15 * Math.sin(t * 7.3 + y * 3));
    const flutter = wind * down * 0.06 * Math.sin(t * 11 + u * 13 + y * 5);
    p.setXYZ(i, x + side * gust * 0.25 * Math.sin(t * 2 + down * 2), y + gust * 0.12, pleat + billow + flutter);
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
  return (
    <mesh geometry={geo} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.95} side={THREE.DoubleSide} transparent={opacity < 1} opacity={opacity} />
    </mesh>
  );
};

// kerosene heater (صوبة) — glowing chimney
export const Heater: React.FC<{frame: number; on: number}> = ({frame, on}) => {
  const fl = 0.9 + 0.06 * Math.sin(frame * 0.9) + 0.04 * Math.sin(frame * 2.3);
  const glow = new THREE.Color('#ff6a1a').multiplyScalar(2.4 * on * fl);
  return (
    <group>
      <mesh position={[0, 0.28, 0]} castShadow>
        <cylinderGeometry args={[0.26, 0.28, 0.56, 32]} />
        <meshStandardMaterial color="#2c3e4a" metalness={0.6} roughness={0.35} />
      </mesh>
      {/* the glowing mesh chimney */}
      <mesh position={[0, 0.72, 0]}>
        <cylinderGeometry args={[0.17, 0.17, 0.34, 24, 1, true]} />
        <meshBasicMaterial color={glow} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.92, 0]}>
        <cylinderGeometry args={[0.22, 0.2, 0.06, 24]} />
        <meshStandardMaterial color="#9aa0a6" metalness={1} roughness={0.3} />
      </mesh>
      <pointLight position={[0, 0.8, 0]} color="#ff8a3a" intensity={7 * on * fl} distance={7} decay={2} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.002} />
    </group>
  );
};

// seated figure silhouette — a lathed robe/abaya shape (cross-legged base → shoulders → neck) + head.
// Deliberately abstract: reads as "a family member", never as a specific person.
const lathe = (prof: [number, number][]) => {
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 44);
  g.scale(1, 1, 0.7);
  return g;
};
// broad shoulders + separate head
const FIG_MAN = lathe([
  [0, 0],
  [0.42, 0],
  [0.43, 0.07],
  [0.34, 0.18],
  [0.23, 0.32],
  [0.22, 0.48],
  [0.25, 0.6],
  [0.2, 0.67],
  [0.09, 0.71],
  [0.06, 0.74],
  [0, 0.74],
]);
// one continuous abaya silhouette, head included
const FIG_ABAYA = lathe([
  [0, 0],
  [0.44, 0],
  [0.45, 0.06],
  [0.37, 0.17],
  [0.25, 0.32],
  [0.235, 0.52],
  [0.22, 0.62],
  [0.15, 0.7],
  [0.12, 0.76],
  [0.125, 0.85],
  [0.1, 0.93],
  [0.05, 0.965],
  [0, 0.97],
]);
export const Figure: React.FC<{pos: [number, number, number]; rotY?: number; s?: number; huddle?: number; frame: number; seed?: number; abaya?: boolean}> = ({pos, rotY = 0, s = 1, huddle = 0, frame, seed = 0, abaya = false}) => {
  const breathe = Math.sin(frame / 22 + seed) * 0.008;
  const shiver = huddle * Math.sin(frame * 1.9 + seed * 3) * 0.006;
  const mat = useMemo(() => new THREE.MeshStandardMaterial({color: '#191615', roughness: 0.92}), []);
  return (
    <group position={pos} rotation={[0, rotY, 0]} scale={s}>
      <group rotation={[huddle * 0.18, 0, shiver]} scale={[1, 1 + breathe - huddle * 0.05, 1]}>
        <mesh geometry={abaya ? FIG_ABAYA : FIG_MAN} material={mat} castShadow receiveShadow />
        {abaya ? null : (
          <mesh material={mat} position={[0, 0.83, 0.025]} scale={[0.9, 1.08, 0.95]} rotation={[0.15, 0, 0]} castShadow>
            <sphereGeometry args={[0.1, 28, 20]} />
          </mesh>
        )}
      </group>
      {/* blanket draped over the shoulders when cold */}
      {huddle > 0 ? (
        <mesh position={[0, 0.42, 0]} scale={[1, 1, 0.8]} castShadow>
          <cylinderGeometry args={[0.24, 0.43, 0.5, 28, 1, true]} />
          <meshStandardMaterial color="#363a42" roughness={1} side={THREE.DoubleSide} />
        </mesh>
      ) : null}
    </group>
  );
};

// floor cushion (دوشك)
const Cushion: React.FC<{pos: [number, number, number]; rotY?: number; color?: string}> = ({pos, rotY = 0, color = '#6b2a22'}) => (
  <mesh position={pos} rotation={[0, rotY, 0]} castShadow receiveShadow>
    <boxGeometry args={[1.8, 0.12, 0.7]} />
    <meshStandardMaterial color={color} roughness={0.9} />
  </mesh>
);

// tea tray with istikan glasses
const TeaTray: React.FC<{pos: [number, number, number]; warm: boolean}> = ({pos, warm}) => (
  <group position={pos}>
    <mesh receiveShadow castShadow>
      <cylinderGeometry args={[0.26, 0.26, 0.02, 32]} />
      <meshStandardMaterial color="#b9a06a" metalness={0.9} roughness={0.3} />
    </mesh>
    {[0, 1, 2, 3].map((i) => (
      <group key={i} position={[Math.cos(i * 1.57 + 0.4) * 0.15, 0.05, Math.sin(i * 1.57 + 0.4) * 0.15]}>
        <mesh>
          <cylinderGeometry args={[0.028, 0.022, 0.08, 16]} />
          <meshPhysicalMaterial color={warm ? '#b2471b' : '#6b3a22'} roughness={0.1} transmission={0.5} thickness={0.02} />
        </mesh>
      </group>
    ))}
  </group>
);

// drips + spreading puddle under the leaking window (cold only)
const Leak: React.FC<{frame: number; x: number}> = ({frame, x}) => {
  const drops = [0, 11, 23];
  return (
    <group>
      {drops.map((o, i) => {
        const t = ((frame + o) % 34) / 34;
        const y = ROOM.SILL - t * t * ROOM.SILL;
        return (
          <mesh key={i} position={[x + (i - 1) * 0.35, y, 0.16 + i * 0.03]}>
            <sphereGeometry args={[0.014, 10, 8]} />
            <meshPhysicalMaterial color="#cfe0ff" roughness={0} transmission={1} thickness={0.02} />
          </mesh>
        );
      })}
      {/* water streaks running down the wall under the sill */}
      <mesh position={[x, ROOM.SILL / 2, 0.012]}>
        <planeGeometry args={[1.2, ROOM.SILL]} />
        <meshPhysicalMaterial color="#58606a" roughness={0.05} clearcoat={1} transparent opacity={0.35} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[x, 0.004, 0.75]}>
        <circleGeometry args={[0.85, 48]} />
        <meshPhysicalMaterial color="#20262e" roughness={0.02} clearcoat={1} clearcoatRoughness={0} transparent opacity={0.75} />
      </mesh>
    </group>
  );
};

export type RoomProps = {variant: 'cold' | 'warm'; frame: number; flash?: number; windowNode?: React.ReactNode};

export const Room3D: React.FC<RoomProps> = ({variant, frame, flash = 0, windowNode}) => {
  const {W, D, H} = ROOM;
  const warm = variant === 'warm';
  const tex = useMemo(() => ({rug: rugTex(), tiles: tileTex(false)}), []);
  tex.tiles.repeat.set(W / 1.2, D / 1.2);
  const wallMat = useMemo(() => {
    const m = plaster().clone();
    m.color = new THREE.Color('#e2d7c6');
    return m;
  }, []);
  const back = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-W / 2, 0);
    s.lineTo(W / 2, 0);
    s.lineTo(W / 2, H);
    s.lineTo(-W / 2, H);
    s.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-WIN.W / 2, ROOM.SILL);
    hole.lineTo(-WIN.W / 2, ROOM.SILL + WIN.H);
    hole.lineTo(WIN.W / 2, ROOM.SILL + WIN.H);
    hole.lineTo(WIN.W / 2, ROOM.SILL);
    hole.closePath();
    s.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(s, {depth: 0.25, bevelEnabled: false});
    g.translate(0, 0, -0.25);
    return g;
  }, [W, H]);
  return (
    <group>
      {/* shell */}
      <mesh geometry={back} material={wallMat} receiveShadow castShadow />
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[(sd * W) / 2, H / 2, D / 2]} rotation={[0, (-sd * Math.PI) / 2, 0]} material={wallMat} receiveShadow>
          <planeGeometry args={[D, H]} />
        </mesh>
      ))}
      <mesh position={[0, H, D / 2]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial color="#d9d2c6" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, D / 2]} receiveShadow>
        <planeGeometry args={[W, D]} />
        <meshPhysicalMaterial map={tex.tiles} roughness={warm ? 0.35 : 0.2} clearcoat={0.4} />
      </mesh>
      {/* far wall (behind the family) with a doorway glow + framed picture */}
      <mesh position={[0, H / 2, D]} rotation={[0, Math.PI, 0]} material={wallMat} receiveShadow>
        <planeGeometry args={[W, H]} />
      </mesh>
      <mesh position={[-1.4, 1.05, D - 0.01]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.95, 2.1]} />
        <meshStandardMaterial color={warm ? '#3a2416' : '#141a22'} roughness={0.9} />
      </mesh>
      <mesh position={[0.9, 1.75, D - 0.02]} rotation={[0, Math.PI, 0]}>
        <boxGeometry args={[0.9, 0.62, 0.03]} />
        <meshStandardMaterial color="#5b3a22" roughness={0.6} />
      </mesh>
      <mesh position={[0.9, 1.75, D - 0.04]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.78, 0.5]} />
        <meshStandardMaterial color={warm ? '#8a6a48' : '#3d4552'} roughness={0.8} />
      </mesh>
      {/* skirting tiles (like the photos) */}
      <mesh position={[0, 0.06, 0.005]}>
        <boxGeometry args={[W, 0.12, 0.012]} />
        <meshStandardMaterial color="#c8c2b8" roughness={0.3} />
      </mesh>
      {/* window in the opening: inside reveal + sill */}
      <mesh geometry={ringGeo(WIN.W + 0.02, WIN.H + 0.02, 0.012, 0.25, 0)} material={wallMat} position={[0, WIN_Y, -0.125]} />
      <mesh position={[0, ROOM.SILL - 0.02, 0.03]} castShadow receiveShadow>
        <boxGeometry args={[WIN.W + 0.3, 0.04, 0.14]} />
        <meshStandardMaterial color="#cfc9bf" roughness={0.3} />
      </mesh>
      <group position={[0, WIN_Y, -0.12]}>{windowNode ?? (warm ? <HeroWindow /> : <OldWindow shake={2.2} frame={frame} open={0.12 + 0.06 * Math.sin(frame * 0.37)} />)}</group>
      {/* curtain rail + curtains */}
      <mesh position={[0, ROOM.SILL + WIN.H + 0.22, 0.14]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.015, 0.015, WIN.W + 1.2, 12]} />
        <meshStandardMaterial color="#b49a6a" metalness={1} roughness={0.3} />
      </mesh>
      {[-1, 1].map((sd) => (
        <group key={sd} position={[sd * (WIN.W / 2 + 0.38), ROOM.SILL + WIN.H / 2 - 0.12, 0.18]}>
          <Curtain w={0.8} h={WIN.H + 0.65} frame={frame} wind={warm ? 0 : 1.7} color={warm ? '#8c3b22' : '#5c6470'} side={sd as -1 | 1} />
        </group>
      ))}
      {/* family around the heater */}
      <group position={[0, 0, HEATER_Z]}>
        <group scale={0.8}>
          <Heater frame={frame} on={warm ? 1 : 0.55} />
        </group>
      </group>
      <Cushion pos={[-1.15, 0.06, HEATER_Z + 0.2]} rotY={Math.PI / 2} />
      <Cushion pos={[1.15, 0.06, HEATER_Z + 0.2]} rotY={Math.PI / 2} color="#2f3a52" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, HEATER_Z + 0.3]} receiveShadow>
        <planeGeometry args={[2.4, 3.4]} />
        <meshStandardMaterial map={tex.rug} roughness={1} />
      </mesh>
      {/* huddled closer to the heater in the cold room */}
      {/* two adults with their backs to us, a child across the heater — all silhouettes */}
      <Figure pos={[warm ? -0.95 : -0.7, 0.1, HEATER_Z + 1.05]} rotY={Math.PI - 0.5} frame={frame} seed={1} huddle={warm ? 0 : 1} abaya />
      <Figure pos={[warm ? 1.0 : 0.75, 0.1, HEATER_Z + 1.0]} rotY={Math.PI + 0.5} frame={frame} seed={3} huddle={warm ? 0 : 1} />
      <Figure pos={[warm ? 0.5 : 0.35, 0.1, HEATER_Z - 0.75]} rotY={-0.4} s={0.68} frame={frame} seed={2} huddle={warm ? 0 : 1} />
      <TeaTray pos={[-0.15, 0.02, HEATER_Z + 0.65]} warm={warm} />
      {!warm ? (
        <>
          <Leak frame={frame} x={0.1} />
          {/* rain blown in through the rattling casements + cold mist creeping across the floor */}
          <Rain frame={frame} count={900} center={[0, WIN_Y, 0.55]} size={[1.3, WIN.H, 1.1]} opacity={0.2} wind={-0.35} len={0.22} speed={0.45} seed={31} color="#cfdcf0" />
          <FogVolume frame={frame} center={[0, 0.45, 1.6]} size={[5, 1.1, 2.6]} color="#7d93b5" opacity={0.16} layers={5} seed={4} />
        </>
      ) : (
        <FogVolume frame={frame} center={[0, 1.6, 2.2]} size={[5, 2.6, 3]} color="#ffb070" opacity={0.045} layers={4} seed={8} additive />
      )}
      {/* warm floor lamp in the corner (on in the warm house) */}
      {warm ? (
        <group position={[W / 2 - 0.45, 0, 0.6]}>
          <mesh position={[0, 0.8, 0]}>
            <cylinderGeometry args={[0.015, 0.02, 1.6, 8]} />
            <meshStandardMaterial color="#3a3026" metalness={0.8} roughness={0.4} />
          </mesh>
          <mesh position={[0, 1.65, 0]}>
            <cylinderGeometry args={[0.16, 0.24, 0.3, 24, 1, true]} />
            <meshStandardMaterial color="#f3dcb4" emissive="#ffb35c" emissiveIntensity={0.9} side={THREE.DoubleSide} />
          </mesh>
          <pointLight position={[0, 1.6, 0]} color="#ffbe78" intensity={2.2} distance={6} decay={2} />
        </group>
      ) : (
        <pointLight position={[0, 2.6, 2.5]} color="#7d98c4" intensity={2.2} distance={8} decay={2} />
      )}
    </group>
  );
};

// what the window looks onto: night street, rain, sky + lightning
export const OutsideView: React.FC<{frame: number; flash: number}> = ({frame, flash}) => (
  <group>
    {/* opposite houses silhouette */}
    {[-6, -1.5, 3.5, 8].map((x, i) => (
      <mesh key={i} position={[x * 1.6, 0.6 + (i % 2) * 0.6, -28]}>
        <boxGeometry args={[6.5, 6 + (i % 2) * 1.6, 1]} />
        <meshStandardMaterial color="#1a222d" roughness={1} />
      </mesh>
    ))}
    {[-6.6, 9.2].map((x, i) => (
      <mesh key={'lw' + i} position={[x, 2.2, -27.4]}>
        <planeGeometry args={[0.7, 0.9]} />
        <meshBasicMaterial color={new THREE.Color('#ffb066').multiplyScalar(0.9)} />
      </mesh>
    ))}
    <Rain frame={frame} count={2500} center={[0, 2, -4]} size={[10, 7, 6]} opacity={0.22} wind={0.2} len={0.36} seed={21} />
    <directionalLight position={[2, 10, -12]} color="#cfe0ff" intensity={flash * 3} />
  </group>
);
