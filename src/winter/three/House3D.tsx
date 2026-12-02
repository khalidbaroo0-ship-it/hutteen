// Iraqi two-storey house (white render, black reveal bands, flat roof + parapet) — styled after the
// workshop's own job photos. `variant` decides what sits in the openings: the old rattling steel
// window ("before") or the workshop's PVC window ("after").
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {HeroWindow, ringGeo, WIN} from './HeroWindow';
import {brick, MAT, plaster, plasterBand} from './materials';
import {Curtain} from './Room3D';

export const HOUSE = {W: 7.6, D: 8, GF: 3.3, SLAB: 0.32, FF: 3.1, PARAPET: 0.75, WALL: 0.24};
const SILL = 0.95;
// opening centres on the front facade (x, y-centre)
export const OPENINGS = {
  gfWindow: {x: -1.7, y: SILL + WIN.H / 2, w: WIN.W, h: WIN.H},
  door: {x: 1.75, y: 1.15, w: 1.05, h: 2.3},
  ffWindow: {x: -1.7, y: HOUSE.GF + HOUSE.SLAB + SILL + WIN.H / 2 - 0.1, w: WIN.W, h: WIN.H},
  ffWindow2: {x: 1.75, y: HOUSE.GF + HOUSE.SLAB + SILL + WIN.H / 2 - 0.1, w: WIN.W, h: WIN.H},
};

// what you see through a window at night: a lit room — bright ceiling-lamp pool, darker floor & corners,
// a door frame and a picture on the far wall (soft, out of focus)
let _room: THREE.CanvasTexture | null = null;
const interiorTex = () => {
  if (_room) return _room;
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(150, 70, 10, 150, 90, 220);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, '#bdbdbd');
  g.addColorStop(1, '#2c2c2c');
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
  c.fillStyle = 'rgba(0,0,0,0.45)';
  c.fillRect(0, 175, 256, 81); // floor
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.fillRect(30, 60, 46, 115); // door opening
  c.fillStyle = 'rgba(0,0,0,0.25)';
  c.fillRect(170, 95, 50, 34); // picture
  c.filter = 'blur(6px)';
  c.drawImage(cv, 0, 0);
  _room = new THREE.CanvasTexture(cv);
  _room.colorSpace = THREE.SRGBColorSpace;
  return _room;
};

// a wall panel (in XY, thickness toward -z) with rectangular holes
const wallGeo = (w: number, h: number, t: number, holes: {x: number; y: number; w: number; h: number}[]) => {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, h);
  s.lineTo(-w / 2, h);
  s.closePath();
  holes.forEach((o) => {
    const p = new THREE.Path();
    p.moveTo(o.x - o.w / 2, o.y - o.h / 2);
    p.lineTo(o.x - o.w / 2, o.y + o.h / 2);
    p.lineTo(o.x + o.w / 2, o.y + o.h / 2);
    p.lineTo(o.x + o.w / 2, o.y - o.h / 2);
    p.closePath();
    s.holes.push(p);
  });
  const g = new THREE.ExtrudeGeometry(s, {depth: t, bevelEnabled: false});
  g.translate(0, 0, -t);
  // world-scaled UVs for the plaster bump
  return g;
};

// ── the "before": thin rusty steel casements, small panes, one cracked — they rattle in the wind
export const OldWindow: React.FC<{shake?: number; frame?: number; open?: number}> = ({shake = 0, frame = 0, open = 0}) => {
  const {W, H} = WIN;
  const bar = 0.032;
  const t = frame;
  const casementW = (W - bar * 3) / 2;
  const casementH = H * 0.74;
  const transH = H - casementH - bar * 3;
  const Casement: React.FC<{side: -1 | 1; k: number}> = ({side, k}) => {
    const rattle = shake * (Math.sin(t * 2.1 + k * 1.7) * 0.03 + Math.sin(t * 5.3 + k) * 0.015);
    const swing = side * (open * 0.35 + rattle);
    return (
      <group position={[side * (W / 2 - bar), -H / 2 + bar + casementH / 2, 0.01]} rotation={[0, swing, 0]}>
        <group position={[-side * (casementW / 2), 0, 0]}>
          <mesh geometry={ringGeo(casementW, casementH, bar, 0.03, 0)} material={MAT.rust} castShadow />
          {[1, 2].map((r) => (
            <mesh key={r} position={[0, -casementH / 2 + (casementH * r) / 3, 0]} material={MAT.rust}>
              <boxGeometry args={[casementW, 0.018, 0.02]} />
            </mesh>
          ))}
          <mesh position={[0, 0, 0]} material={MAT.rust}>
            <boxGeometry args={[0.018, casementH, 0.02]} />
          </mesh>
          <mesh material={MAT.oldGlass}>
            <boxGeometry args={[casementW - bar, casementH - bar, 0.003]} />
          </mesh>
        </group>
      </group>
    );
  };
  return (
    <group>
      <mesh geometry={ringGeo(W, H, bar, 0.04, 0)} material={MAT.rust} castShadow />
      <mesh position={[0, H / 2 - bar - transH - bar / 2, 0]} material={MAT.rust}>
        <boxGeometry args={[W, bar, 0.04]} />
      </mesh>
      <mesh position={[0, H / 2 - bar - transH / 2, 0]} material={MAT.oldGlass}>
        <boxGeometry args={[W - bar * 2, transH, 0.003]} />
      </mesh>
      <Casement side={-1} k={0} />
      <Casement side={1} k={1} />
    </group>
  );
};

// simple panel door (PVC-like for the new house, weathered for the old)
const Door: React.FC<{old?: boolean}> = ({old}) => (
  <group>
    <mesh castShadow>
      <boxGeometry args={[OPENINGS.door.w - 0.04, OPENINGS.door.h - 0.02, 0.06]} />
      <meshStandardMaterial color={old ? '#3d342c' : '#EDEDEA'} roughness={old ? 0.8 : 0.35} />
    </mesh>
    <mesh position={[-0.36, 0, 0.04]}>
      <boxGeometry args={[0.04, 0.16, 0.03]} />
      <meshStandardMaterial color="#c9ccd0" metalness={1} roughness={0.25} />
    </mesh>
  </group>
);

export type HouseProps = {
  variant: 'old' | 'new';
  frame: number;
  shake?: number;
  interior?: number; // 0..1 warm interior glow (new) / cold dim (old)
  windowNode?: React.ReactNode; // override what sits in the ground-floor window opening
};

export const House3D: React.FC<HouseProps> = ({variant, frame, shake = 0, interior = 1, windowNode}) => {
  const {W, D, GF, SLAB, FF, PARAPET, WALL} = HOUSE;
  const geos = useMemo(() => {
    const o = OPENINGS;
    return {
      gfFront: wallGeo(W, GF, WALL, [o.gfWindow, o.door]),
      ffFront: wallGeo(W, FF, WALL, [
        {...o.ffWindow, y: o.ffWindow.y - GF - SLAB},
        {...o.ffWindow2, y: o.ffWindow2.y - GF - SLAB},
      ]),
    };
  }, [W, GF, FF, WALL, SLAB]);
  const pl = plaster();
  const warm = variant === 'new';
  const glowCol = warm ? new THREE.Color('#ffb062').multiplyScalar(1.5 * interior) : new THREE.Color('#5a7aa8').multiplyScalar(0.55 * interior);
  const roomTex = interiorTex();
  const windows = [OPENINGS.gfWindow, OPENINGS.ffWindow, OPENINGS.ffWindow2];
  return (
    <group>
      {/* ground floor */}
      <mesh geometry={geos.gfFront} material={pl} castShadow receiveShadow />
      <mesh position={[0, GF / 2, -D]} material={pl} receiveShadow>
        <boxGeometry args={[W, GF, WALL]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * (W - WALL)) / 2, (GF + SLAB + FF) / 2, -D / 2]} material={pl} castShadow receiveShadow>
          <boxGeometry args={[WALL, GF + SLAB + FF, D]} />
        </mesh>
      ))}
      {/* slab with black fascia band (signature of the photos) */}
      <mesh position={[0, GF + SLAB / 2, -D / 2 + 0.12]} material={pl} castShadow receiveShadow>
        <boxGeometry args={[W + 0.3, SLAB, D + 0.24]} />
      </mesh>
      <mesh position={[0, GF + SLAB / 2, 0.245]} material={plasterBand}>
        <boxGeometry args={[W + 0.32, SLAB * 0.55, 0.02]} />
      </mesh>
      {/* first floor */}
      <mesh geometry={geos.ffFront} material={pl} position={[0, GF + SLAB, 0]} castShadow receiveShadow />
      <mesh position={[0, GF + SLAB + FF / 2, -D]} material={pl}>
        <boxGeometry args={[W, FF, WALL]} />
      </mesh>
      {/* roof + parapet with black cap */}
      <mesh position={[0, GF + SLAB + FF + 0.12, -D / 2]} material={pl} castShadow receiveShadow>
        <boxGeometry args={[W, 0.24, D]} />
      </mesh>
      <mesh position={[0, GF + SLAB + FF + PARAPET / 2, -0.1]} material={pl} castShadow>
        <boxGeometry args={[W + 0.1, PARAPET, 0.22]} />
      </mesh>
      <mesh position={[0, GF + SLAB + FF + PARAPET - 0.07, 0.02]} material={plasterBand}>
        <boxGeometry args={[W + 0.14, 0.14, 0.04]} />
      </mesh>
      {/* black reveal bands around every opening */}
      {[...windows, OPENINGS.door].map((o, i) => (
        <mesh key={i} geometry={ringGeo(o.w + 0.34, o.h + 0.34, 0.15, 0.03, 0)} material={plasterBand} position={[o.x, o.y, 0.015]} />
      ))}
      {/* reveals (wall depth inside each opening) */}
      {windows.map((o, i) => (
        <mesh key={'rv' + i} geometry={ringGeo(o.w + 0.02, o.h + 0.02, 0.012, WALL, 0)} material={pl} position={[o.x, o.y, -WALL / 2]} />
      ))}
      {/* windows */}
      {windows.map((o, i) => (
        <group key={'w' + i} position={[o.x, o.y, -0.08]}>
          {i === 0 && windowNode ? windowNode : variant === 'new' ? <HeroWindow /> : <OldWindow shake={shake} frame={frame + i * 7} />}
          {/* the room behind: warm lived-in glow vs cold dark */}
          <mesh position={[0, 0, -1.6]}>
            <planeGeometry args={[o.w * 2.2, o.h * 1.6]} />
            <meshBasicMaterial color={glowCol} map={roomTex} toneMapped />
          </mesh>
          {/* soft curtain silhouettes at the edges of the lit room */}
          {[-1, 1].map((s) =>
            warm ? (
              <mesh key={s} position={[s * (o.w / 2 - 0.12), 0, -0.6]}>
                <planeGeometry args={[0.36, o.h + 0.1]} />
                <meshBasicMaterial color="#5a2f17" />
              </mesh>
            ) : (
              // the old house: curtains thrown about by the wind coming through the casements
              <group key={s} position={[s * (o.w / 2 - 0.2), 0.05, -0.45]} rotation={[0, Math.PI, 0]}>
                <Curtain w={0.6} h={o.h + 0.1} frame={frame + i * 11} wind={1.5 * Math.min(1.5, shake)} color="#3a4350" side={(-s) as -1 | 1} />
              </group>
            ),
          )}
        </group>
      ))}
      <group position={[OPENINGS.door.x, OPENINGS.door.y, -0.1]}>
        <Door old={!warm} />
      </group>
      {/* warm light spilling out of the new house */}
      {warm && interior > 0 ? (
        <>
          <pointLight position={[OPENINGS.gfWindow.x, OPENINGS.gfWindow.y, -0.9]} color="#ffa654" intensity={9 * interior} distance={9} decay={2} />
          <pointLight position={[OPENINGS.ffWindow.x + 1.7, OPENINGS.ffWindow.y, -0.9]} color="#ffa654" intensity={9 * interior} distance={9} decay={2} />
        </>
      ) : null}
      {/* roof life: plastic water tank on a steel stand, satellite dish, split-AC outdoor units */}
      <group position={[-W / 2 + 1.4, GF + SLAB + FF + 0.24, -D + 1.6]}>
        {[[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.45, z]}>
            <boxGeometry args={[0.06, 0.9, 0.06]} />
            <meshStandardMaterial color="#2a2c30" metalness={0.6} roughness={0.5} />
          </mesh>
        ))}
        <mesh position={[0, 1.55, 0]} castShadow>
          <cylinderGeometry args={[0.62, 0.62, 1.3, 28]} />
          <meshStandardMaterial color="#c9ccc6" roughness={0.55} />
        </mesh>
      </group>
      <group position={[W / 2 - 1.2, GF + SLAB + FF + 0.9, -1.2]} rotation={[0.5, -0.6, 0]}>
        <mesh>
          <sphereGeometry args={[0.45, 24, 12, 0, Math.PI * 2, 0, 0.6]} />
          <meshStandardMaterial color="#b8bbbe" roughness={0.5} side={THREE.DoubleSide} />
        </mesh>
      </group>
      {[[OPENINGS.ffWindow2.x + 0.2, OPENINGS.ffWindow2.y - 1.45], [OPENINGS.gfWindow.x - 1.25, 2.95]].map(([x, y], i) => (
        <group key={'ac' + i} position={[x, y, 0.25]}>
          <mesh castShadow>
            <boxGeometry args={[0.8, 0.55, 0.28]} />
            <meshStandardMaterial color="#d8d8d4" roughness={0.5} />
          </mesh>
          <mesh position={[0.12, 0, 0.145]}>
            <circleGeometry args={[0.2, 24]} />
            <meshStandardMaterial color="#2b2d30" roughness={0.6} />
          </mesh>
        </group>
      ))}
      {/* roof spout (مزراب) */}
      <mesh position={[W / 2 - 0.5, GF + SLAB + FF + 0.25, 0.25]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 0.6, 10]} />
        <meshStandardMaterial color="#4a4d52" roughness={0.6} />
      </mesh>
      {/* brick garden walls on the plot sides (طابوق) */}
      {[-1, 1].map((s) => (
        <mesh key={'bw' + s} position={[s * (W / 2 + 0.6), 0.8, 2.2]} material={brick()} castShadow receiveShadow>
          <boxGeometry args={[0.24, 1.6, 4.4]} />
        </mesh>
      ))}
    </group>
  );
};
