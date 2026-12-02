// Storm kit: rain (instanced streaks), sky dome with clouds + lightning flash, lightning bolt, wind helpers.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {rng} from './materials';

// lightning envelope: a double flicker (bright – dip – bright – long decay). t in frames since strike.
export const flashAt = (t: number) => {
  if (t < 0 || t > 26) return 0;
  const k = [1, 0.35, 0.15, 0.85, 0.6, 0.4];
  if (t < k.length) return k[Math.floor(t)];
  return 0.4 * Math.exp(-(t - k.length) / 5);
};
export const flashSum = (frame: number, strikes: number[]) => Math.min(1.2, strikes.reduce((a, s) => a + flashAt(frame - s), 0));

export const Rain: React.FC<{
  frame: number;
  count?: number;
  center: [number, number, number];
  size: [number, number, number];
  speed?: number;
  len?: number;
  wind?: number;
  opacity?: number;
  color?: string;
  seed?: number;
}> = ({frame, count = 5000, center, size, speed = 0.55, len = 0.42, wind = 0.12, opacity = 0.35, color = '#b8c8dc', seed = 3}) => {
  const {mesh, base} = useMemo(() => {
    const geo = new THREE.BoxGeometry(0.0035, len, 0.0035);
    const mat = new THREE.MeshBasicMaterial({color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: true});
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false;
    const r = rng(seed);
    const base = Array.from({length: count}, () => [r() - 0.5, r(), r() - 0.5, 0.8 + r() * 0.4]);
    return {mesh, base};
  }, [count, len, opacity, color, seed]);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -wind);
  const s = new THREE.Vector3(1, 1, 1);
  const p = new THREE.Vector3();
  base.forEach(([x, y, z, sp], i) => {
    const fall = ((y - (frame * speed * sp) / size[1]) % 1 + 1) % 1; // 0..1, wraps
    const h = fall * size[1];
    p.set(center[0] + x * size[0] + (h - size[1] / 2) * wind, center[1] - size[1] / 2 + h, center[2] + z * size[2]);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
  });
  mesh.instanceMatrix.needsUpdate = true;
  return <primitive object={mesh} />;
};

// sky dome: deep storm gradient + slow fbm clouds, lit from inside by lightning
export const StormSky: React.FC<{frame: number; flash: number; tint?: string; top?: string; bottom?: string; flashPos?: [number, number]}> = ({
  frame,
  flash,
  top = '#03060b',
  bottom = '#14202e',
  flashPos = [0.3, 0.75],
}) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {t: {value: 0}, flash: {value: 0}, top: {value: new THREE.Color(top)}, bottom: {value: new THREE.Color(bottom)}, fp: {value: new THREE.Vector2(...flashPos)}},
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `
          uniform float t, flash; uniform vec3 top, bottom; uniform vec2 fp; varying vec3 vDir;
          float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
          float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
            return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
          float fbm(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<5;i++){ s+=a*n(p); p*=2.03; a*=0.5; } return s; }
          void main(){
            float y = clamp(vDir.y, -0.1, 1.0);
            vec2 uv = vec2(atan(vDir.x, -vDir.z), y) * vec2(1.6, 3.0);
            float c = fbm(uv*1.6 + vec2(t*0.004, 0.0));
            float c2 = fbm(uv*3.2 - vec2(t*0.006, 0.0));
            float cloud = smoothstep(0.35, 0.85, c*0.7 + c2*0.45);
            vec3 col = mix(bottom, top, pow(max(y,0.0), 0.55));
            col += vec3(0.05,0.07,0.1) * cloud * (1.0 - y*0.6);
            // lightning lights the cloud undersides around the strike
            float d = length(vec2(atan(vDir.x,-vDir.z), y) - fp);
            col += vec3(0.55,0.65,0.9) * flash * (0.25 + cloud) * exp(-d*1.6);
            col += vec3(0.08,0.1,0.14) * flash;
            gl_FragColor = vec4(col, 1.0);
          }`,
      }),
    [top, bottom, flashPos[0], flashPos[1]],
  );
  mat.uniforms.t.value = frame;
  mat.uniforms.flash.value = flash;
  return (
    <mesh material={mat} renderOrder={-10}>
      <sphereGeometry args={[150, 48, 24]} />
    </mesh>
  );
};

// jagged lightning bolt (bright HDR emissive → blooms)
export const Bolt: React.FC<{from: [number, number, number]; to: [number, number, number]; seed?: number; intensity: number}> = ({from, to, seed = 1, intensity}) => {
  const geo = useMemo(() => {
    const r = rng(seed);
    const pts: THREE.Vector3[] = [];
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const N = 22;
    for (let i = 0; i <= N; i++) {
      const p = a.clone().lerp(b, i / N);
      if (i > 0 && i < N) {
        p.x += (r() - 0.5) * 2.2;
        p.z += (r() - 0.5) * 1.2;
      }
      pts.push(p);
    }
    // one fork
    const fork: THREE.Vector3[] = [pts[9].clone()];
    for (let i = 1; i <= 7; i++) fork.push(pts[9].clone().add(new THREE.Vector3(i * 0.7 + (r() - 0.5), -i * 1.1, (r() - 0.5) * 0.6)));
    const g1 = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.0), 120, 0.09, 6);
    const g2 = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fork, false, 'catmullrom', 0.0), 60, 0.05, 6);
    return [g1, g2];
  }, [from.join(), to.join(), seed]);
  if (intensity <= 0.01) return null;
  const c = new THREE.Color('#cfe0ff').multiplyScalar(6 * intensity);
  return (
    <>
      {geo.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshBasicMaterial color={c} toneMapped={false} fog={false} />
        </mesh>
      ))}
    </>
  );
};

// simple stylised tree (trunk + leaf masses) that bends in the wind
export const Tree: React.FC<{pos: [number, number, number]; h?: number; frame: number; wind?: number; seed?: number}> = ({pos, h = 5, frame, wind = 1, seed = 1}) => {
  const parts = useMemo(() => {
    const r = rng(seed);
    return Array.from({length: 9}, () => [(r() - 0.5) * 2.2, h * (0.62 + r() * 0.35), (r() - 0.5) * 2.2, 0.8 + r() * 0.7, r() * 6.28]);
  }, [h, seed]);
  const t = frame / 30;
  const sway = (Math.sin(t * 1.7 + seed) * 0.05 + Math.sin(t * 4.3 + seed * 2) * 0.02) * wind;
  return (
    <group position={pos} rotation={[0, 0, sway]}>
      <mesh position={[0, h * 0.35, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.2, h * 0.7, 8]} />
        <meshStandardMaterial color="#2a211b" roughness={0.9} />
      </mesh>
      {parts.map(([x, y, z, s, ph], i) => (
        <mesh key={i} position={[x + Math.sin(t * 3 + ph) * 0.06 * wind, y, z]} scale={s} rotation={[ph, ph * 2, 0]} castShadow>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color="#17241b" roughness={0.85} flatShading />
        </mesh>
      ))}
    </group>
  );
};

// power pole + sagging cables (very Iraqi street) — cables also sway
export const PowerLine: React.FC<{a: [number, number, number]; b: [number, number, number]; frame: number}> = ({a, b, frame}) => {
  const t = frame / 30;
  const cables = [0, 1, 2].map((k) => {
    const p0 = new THREE.Vector3(a[0], a[1] - k * 0.35, a[2]);
    const p1 = new THREE.Vector3(b[0], b[1] - k * 0.35, b[2]);
    const pts = Array.from({length: 24}, (_, i) => {
      const u = i / 23;
      const p = p0.clone().lerp(p1, u);
      p.y -= Math.sin(Math.PI * u) * 1.1;
      p.z += Math.sin(Math.PI * u) * Math.sin(t * 2 + k) * 0.15;
      return p;
    });
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.012, 4);
  });
  return (
    <>
      {[a, b].map((p, i) => (
        <group key={i} position={[p[0], 0, p[2]]}>
          <mesh position={[0, p[1] / 2, 0]}>
            <cylinderGeometry args={[0.07, 0.1, p[1] + 0.4, 8]} />
            <meshStandardMaterial color="#1b1d20" roughness={0.7} metalness={0.4} />
          </mesh>
          <mesh position={[0, p[1] + 0.05, 0]}>
            <boxGeometry args={[1.2, 0.06, 0.06]} />
            <meshStandardMaterial color="#1b1d20" />
          </mesh>
        </group>
      ))}
      {cables.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color="#050506" roughness={0.6} />
        </mesh>
      ))}
    </>
  );
};
