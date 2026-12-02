// W09 — the 3D map. Real OpenStreetMap roads (src/data/mapGeo.json), tilted perspective, winter night.
// The camera flies in from the Mosul side along the Mosul–Sinjar road while a glowing orange line travels with it;
// at the Hutteen junction it descends, the factory appears and the pin drops exactly on «مفرق مجمع حطّين».
// Factory: 36.4593499 N, 41.7561304 E (from the shared Google Maps link).
import React, {useMemo} from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame} from 'remotion';
import * as THREE from 'three';
import geo from '../../data/mapGeo.json';
import {COLORS, FONTS, SPRING} from '../../theme';
import T from '../data/wtiming.json';
import {add3, along, breathe, clamp, easeOut, lerp, prog, project, V3} from '../cam';
import {FogVolume} from '../three/Atmos';
import {rng} from '../three/materials';
import {CamRig, Post, SoftboxEnv} from '../three/Post';
import {Stage} from '../three/Stage';
import {Rain} from '../three/Weather';
import {Title} from '../ui';

export const FACTORY = {lat: 36.4593499, lon: 41.7561304};
const JUNCTION = {lat: 36.4555, lon: 41.7558};
const HUTTEEN = {lat: 36.4754, lon: 41.7445};
const SINUNI = {lat: 36.4636, lon: 41.7055};
// local km frame centred on the factory: +x east, −z north
const KX = 111.32 * Math.cos((FACTORY.lat * Math.PI) / 180);
const KZ = 110.57;
const P = (lon: number, lat: number, y = 0): V3 => [(lon - FACTORY.lon) * KX, y, -(lat - FACTORY.lat) * KZ];

const G = geo as Record<string, number[][]>;
const MAIN = [...[...G.mainWest].reverse(), ...[...G.mainCore].reverse(), ...[...G.mainEast].reverse()]; // west → east
const SINUNI_ROAD = [...G.sinuniNorth, [41.7115, 36.4605], ...[...G.sinuniSouth].reverse()];
const HUTTEEN_ROAD = [[JUNCTION.lon, JUNCTION.lat], [FACTORY.lon, FACTORY.lat], [41.7497, 36.4807], ...G.hutteenNorth.slice(1)];
// the route the orange line travels: from the Mosul (east) end along the main road to the junction, then up to the factory
const ROUTE = (() => {
  const east = [...MAIN].reverse();
  let best = 0;
  east.forEach((p, i) => {
    if (Math.hypot(p[0] - JUNCTION.lon, p[1] - JUNCTION.lat) < Math.hypot(east[best][0] - JUNCTION.lon, east[best][1] - JUNCTION.lat)) best = i;
  });
  return [...east.slice(0, best + 1), [JUNCTION.lon, JUNCTION.lat], [FACTORY.lon, FACTORY.lat]];
})();

// flat ribbon along a polyline (km), non-indexed so drawRange can grow it segment by segment
const ribbon = (pts: number[][], w: number, y: number) => {
  const v: number[] = [];
  const P3 = pts.map(([lon, lat]) => P(lon, lat, y));
  // densify long segments so the travelling head advances smoothly
  const dense: V3[] = [];
  for (let i = 0; i < P3.length - 1; i++) {
    const a = P3[i];
    const b = P3[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.08));
    for (let k = 0; k < n; k++) dense.push([a[0] + ((b[0] - a[0]) * k) / n, y, a[2] + ((b[2] - a[2]) * k) / n]);
  }
  dense.push(P3[P3.length - 1]);
  for (let i = 0; i < dense.length - 1; i++) {
    const a = dense[i];
    const b = dense[i + 1];
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    const L = Math.hypot(dx, dz) || 1;
    const nx = (-dz / L) * (w / 2);
    const nz = (dx / L) * (w / 2);
    // counter-clockwise seen from above (+y) → faces the camera
    v.push(a[0] - nx, y, a[2] - nz, a[0] + nx, y, a[2] + nz, b[0] + nx, y, b[2] + nz);
    v.push(a[0] - nx, y, a[2] - nz, b[0] + nx, y, b[2] + nz, b[0] - nx, y, b[2] - nz);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return {g, dense};
};

const Ground: React.FC = () => {
  const mat = useMemo(() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 1024;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#2c3a4c';
    c.fillRect(0, 0, 1024, 1024);
    const r = rng(8);
    // fields / terrain patches
    for (let i = 0; i < 260; i++) {
      c.fillStyle = `rgba(${40 + r() * 30},${52 + r() * 30},${66 + r() * 30},${0.3 + r() * 0.3})`;
      c.save();
      c.translate(r() * 1024, r() * 1024);
      c.rotate(r() * 3);
      c.fillRect(-40, -25, 30 + r() * 120, 20 + r() * 90);
      c.restore();
    }
    // faint survey grid
    c.strokeStyle = 'rgba(140,170,210,0.07)';
    c.lineWidth = 1.5;
    for (let i = 0; i <= 1024; i += 64) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i, 1024);
      c.moveTo(0, i);
      c.lineTo(1024, i);
      c.stroke();
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6, 6);
    return new THREE.MeshStandardMaterial({map: t, roughness: 0.85, metalness: 0.1, color: '#c8d4e4'});
  }, []);
  return (
    <mesh rotation-x={-Math.PI / 2} material={mat} receiveShadow>
      <planeGeometry args={[90, 90]} />
    </mesh>
  );
};

const Town: React.FC<{at: V3; r: number; frame: number; seed: number}> = ({at, r, frame, seed}) => {
  const pts = useMemo(() => {
    const q = rng(seed);
    return Array.from({length: 90}, () => {
      const a = q() * Math.PI * 2;
      const d = Math.sqrt(q()) * r;
      return [at[0] + Math.cos(a) * d, at[2] + Math.sin(a) * d, q()] as const;
    });
  }, [at[0], at[2], r, seed]);
  const geoP = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(([x, z]) => [x, 0.01, z]), 3));
    return g;
  }, [pts]);
  return (
    <group>
      <points geometry={geoP}>
        <pointsMaterial color={new THREE.Color('#ffc27a').multiplyScalar(2.5)} size={0.03} sizeAttenuation transparent opacity={0.6 + 0.1 * Math.sin(frame * 0.2 + seed)} depthWrite={false} toneMapped={false} />
      </points>
      <mesh position={[at[0], 0.005, at[2]]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[r * 1.6, 40]} />
        <meshBasicMaterial color="#ffa75a" transparent opacity={0.03} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
    </group>
  );
};

const Factory: React.FC<{grow: number}> = ({grow}) => (
  <group scale={[1, Math.max(0.001, grow), 1]}>
    {/* small workshop shed (scaled up to read on the map) with a gable roof and warm lit openings */}
    <mesh position={[0, 0.03, 0]} castShadow>
      <boxGeometry args={[0.12, 0.06, 0.08]} />
      <meshStandardMaterial color="#d8d6d0" roughness={0.6} />
    </mesh>
    <mesh position={[0, 0.07, 0]} rotation={[0, 0, Math.PI / 4]} scale={[1, 1, 1]}>
      <boxGeometry args={[0.065, 0.065, 0.084]} />
      <meshStandardMaterial color="#3a3f45" roughness={0.5} metalness={0.4} />
    </mesh>
    <mesh position={[0, 0.025, 0.0405]}>
      <planeGeometry args={[0.05, 0.04]} />
      <meshBasicMaterial color={new THREE.Color('#ffb062').multiplyScalar(3)} toneMapped={false} />
    </mesh>
    {[-0.04, 0.04].map((x) => (
      <mesh key={x} position={[x, 0.035, 0.0405]}>
        <planeGeometry args={[0.018, 0.014]} />
        <meshBasicMaterial color={new THREE.Color('#ffb062').multiplyScalar(2.2)} toneMapped={false} />
      </mesh>
    ))}
  </group>
);

const pinGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(-0.01, 0.022, -0.038, 0.044, -0.038, 0.072);
  s.absarc(0, 0.072, 0.038, Math.PI, 0, true);
  s.bezierCurveTo(0.038, 0.044, 0.01, 0.022, 0, 0);
  const g = new THREE.ExtrudeGeometry(s, {depth: 0.016, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 3, curveSegments: 24});
  g.translate(0, 0, -0.008);
  return g;
})();

export const W09: React.FC = () => {
  const f = useCurrentFrame();
  const {main, pin} = T.w09;
  const dur = (T.scenes as Record<string, number>).W09;
  const roads = useMemo(
    () => ({
      main: ribbon(MAIN, 0.07, 0.004).g,
      sinuni: ribbon(SINUNI_ROAD, 0.045, 0.003).g,
      hutteen: ribbon(HUTTEEN_ROAD, 0.04, 0.003).g,
      minor: ribbon(G.factorySouth, 0.03, 0.002).g,
      route: ribbon(ROUTE, 0.05, 0.008),
    }),
    [],
  );
  // travelling head: reaches the junction just before «مفرق», the factory on it
  const head = prog(f, main - 6, pin + 2, (x) => (x < 1 ? 1 - Math.pow(1 - x, 1.6) : 1));
  const segs = roads.route.dense.length - 1;
  roads.route.g.setDrawRange(0, Math.max(0, Math.floor(head * segs)) * 6);
  const hp = roads.route.dense[Math.min(segs, Math.floor(head * segs))];
  // camera: high over the Mosul side → along the road behind the head → descend onto the junction → slow orbit
  const fly = prog(f, 0, pin + 8);
  const camFly = along([[19, 7.5, 3.6], [11, 5.2, 3.0], [4.6, 2.8, 2.4], [Math.sin(0.62) * 2.3, 1.25, Math.cos(0.62) * 2.3]], fly);
  const orbit = prog(f, pin + 8, dur, (x) => x);
  const a = lerp(0.62, 0.95, orbit);
  const camOrbit: V3 = [Math.sin(a) * lerp(2.3, 2.0, orbit), lerp(1.25, 1.05, orbit), Math.cos(a) * lerp(2.3, 2.0, orbit)];
  const cam = add3(f < pin + 8 ? camFly : camOrbit, breathe(f, 0.01));
  const target = f < pin + 8 ? along([[7, 0, 0.6], [2.5, 0, 0.3], [0.2, 0, 0.1]], prog(f, 0, pin + 8)) : ([0, 0.04, 0] as V3);
  const fov = 42;
  const drop = spring({frame: f - (pin - 4), fps: 30, config: SPRING.bounce});
  const grow = interpolate(f, [pin - 14, pin], [0, 1], {...clamp, easing: easeOut});
  const rain = 1 - prog(f, 0, pin);
  // HTML labels pinned to their real map positions
  const lbl = (text: string, p: V3, o: number, big = false, color = COLORS.pvc) => {
    const [x, y, vis] = project(p, cam, target, fov);
    if (!vis || o <= 0.01) return null;
    return (
      <div
        key={text}
        style={{
          position: 'absolute',
          left: x - 300,
          top: y - (big ? 110 : 96),
          width: 600,
          textAlign: 'center',
          direction: 'rtl',
          fontFamily: FONTS.title,
          fontWeight: 900,
          fontSize: big ? 72 : 60,
          color,
          opacity: o,
          textShadow: '0 4px 20px #000, 0 0 8px #000',
        }}
      >
        {text}
        <div style={{width: 4, height: 26, margin: '4px auto 0', background: color, opacity: 0.8}} />
      </div>
    );
  };
  const fade = (a0: number, a1: number, b0: number, b1: number) => interpolate(f, [a0, a1, b0, b1], [0, 1, 1, 0], clamp);
  const pulse = (k: number) => (((f - pin + 300 + k * 15) % 30) / 30);
  const card = interpolate(f, [pin + 14, pin + 30], [0, 1], {...clamp, easing: easeOut});
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <Stage bg="#060a10" fog={['#0a1018', lerp(0.045, 0.03, fly)]}>
        <SoftboxEnv kind="storm" intensity={0.25} glass={0.5} />
        <hemisphereLight args={['#4a6488', '#0a0d12', 0.9]} />
        <directionalLight position={[-6, 10, 8]} color="#9fb8dd" intensity={0.8} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-3} shadow-camera-right={3} shadow-camera-top={3} shadow-camera-bottom={-3} />
        <Ground />
        <mesh geometry={roads.minor}>
          <meshStandardMaterial color="#4a5260" roughness={0.6} />
        </mesh>
        <mesh geometry={roads.sinuni}>
          <meshStandardMaterial color="#7d8794" roughness={0.5} emissive="#2a3340" />
        </mesh>
        <mesh geometry={roads.hutteen}>
          <meshStandardMaterial color="#7d8794" roughness={0.5} emissive="#2a3340" />
        </mesh>
        <mesh geometry={roads.main}>
          <meshStandardMaterial color="#c9ced6" roughness={0.45} emissive="#3a4250" />
        </mesh>
        <mesh geometry={roads.route.g}>
          <meshBasicMaterial color={new THREE.Color('#ff7a1a').multiplyScalar(1.8)} toneMapped={false} />
        </mesh>
        {head > 0 && head < 0.97 ? (
          <mesh position={[hp[0], 0.03, hp[2]]}>
            <sphereGeometry args={[0.022, 20, 12]} />
            <meshBasicMaterial color={new THREE.Color('#ffd2a6').multiplyScalar(6)} toneMapped={false} />
          </mesh>
        ) : null}
        <Town at={P(SINUNI.lon, SINUNI.lat)} r={0.8} frame={f} seed={2} />
        <Town at={P(HUTTEEN.lon, HUTTEEN.lat)} r={0.55} frame={f} seed={5} />
        <group scale={1.6}>
          <Factory grow={grow} />
        </group>
        <pointLight position={[0, 0.15, 0.1]} color="#ffa04a" intensity={0.25 * grow} distance={1} decay={2} />
        {/* pin + pulsing rings */}
        {f >= pin - 4 ? (
          <group>
            <group position={[0, 0.085 + (1 - drop) * 0.9, 0]} rotation={[0, -0.6 + f * 0.02, 0]} scale={0.8}>
              <mesh geometry={pinGeo} position={[0, 0, 0]}>
                <meshStandardMaterial color="#ff7a1a" emissive="#ff6a10" emissiveIntensity={1.3} roughness={0.35} metalness={0.2} />
              </mesh>
              <mesh position={[0, 0.072, 0.016]}>
                <circleGeometry args={[0.014, 24]} />
                <meshBasicMaterial color="#fff6ea" />
              </mesh>
            </group>
            {[0, 1].map((k) => (
              <mesh key={k} rotation-x={-Math.PI / 2} position={[0, 0.006, 0]} scale={0.02 + pulse(k) * 0.14}>
                <ringGeometry args={[0.85, 1, 48]} />
                <meshBasicMaterial color={new THREE.Color('#ff7a1a').multiplyScalar(2.5)} transparent opacity={(1 - pulse(k)) * Math.min(1, drop)} toneMapped={false} depthWrite={false} />
              </mesh>
            ))}
          </group>
        ) : null}
        {rain > 0.01 ? <Rain frame={f} count={3000} center={[cam[0] - 2, cam[1] - 1, cam[2] - 1.5]} size={[6, 5, 6]} opacity={0.07 * rain} wind={0.1} len={0.35} seed={44} /> : null}
        <FogVolume frame={f} center={[3, 0.25, 0]} size={[16, 0.8, 6]} color="#5f7596" opacity={0.12 * (1 - orbit * 0.6)} layers={5} seed={9} />
        <CamRig pos={cam} target={target} fov={fov} />
        <Post frame={f} bloom={[0.75, 0.6, 0.72]} exposure={1.05} grade={{contrast: 0.34, saturation: 0.95, vignette: 0.7, shadowTint: [-0.015, 0, 0.04], highTint: [0.05, 0.02, -0.03], grain: 0.035}} />
      </Stage>
      {lbl('الموصل', P(41.885, 36.4545), fade(main, main + 10, main + 34, main + 44), true)}
      {lbl('سنجار', P(41.645, 36.465), fade(main + 4, main + 14, main + 46, main + 56), true)}
      {lbl('سنوني', P(SINUNI.lon, SINUNI.lat), fade(main + 30, main + 42, dur, dur + 1), false, '#C9D2DD')}
      {lbl('مجمع حطّين', P(HUTTEEN.lon, HUTTEEN.lat), fade(pin - 30, pin - 18, dur, dur + 1), false, '#C9D2DD')}
      <Title text="طريق موصل – سنجار" start={main} y={290} size={80} out={pin - 12} />
      {/* location card */}
      <div
        style={{
          position: 'absolute',
          left: 70,
          right: 70,
          top: 1250,
          padding: '22px 36px 26px',
          direction: 'rtl',
          background: 'rgba(14,16,20,0.88)',
          borderRight: `8px solid ${COLORS.spark}`,
          borderRadius: 8,
          boxShadow: '0 20px 60px rgba(0,0,0,0.6)',
          opacity: card,
          transform: `translateY(${(1 - card) * 40}px)`,
        }}
      >
        <div style={{fontFamily: FONTS.title, fontWeight: 900, fontSize: 78, color: COLORS.pvc, lineHeight: 1.2}}>معمل حطّين</div>
        <div style={{fontFamily: FONTS.body, fontWeight: 700, fontSize: 56, color: '#C9D0D8', lineHeight: 1.35, whiteSpace: 'nowrap', letterSpacing: -0.5}}>مفرق مجمع حطّين، شرق طريق سنوني</div>
      </div>
    </AbsoluteFill>
  );
};
