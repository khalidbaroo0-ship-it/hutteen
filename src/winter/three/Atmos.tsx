// Atmosphere kit: volumetric fog (stacked noise slabs facing the camera), rain drops that bead and slide on glass,
// and hot workshop sparks. Everything is a pure function of `frame`.
import React, {useMemo} from 'react';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {MAT, rng} from './materials';

// ───────── volumetric fog: N soft fbm slabs, each turned to the camera, parallax as the camera moves ─────────
const fogVS = /* glsl */ `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const fogFS = /* glsl */ `
  uniform vec3 color; uniform float alpha, t, seed;
  varying vec2 vUv; varying vec3 vW;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))+seed)*43758.5453); }
  float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s; }
  void main(){
    vec2 q = vW.xz*0.12 + vec2(vW.y*0.05, 0.0);
    float d = fbm(vec2(vUv.x*2.2 + t*0.05 + seed, vUv.y*1.4 - t*0.012) + q);
    d = smoothstep(0.35, 0.85, d);
    float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x) * smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.6, vUv.y);
    gl_FragColor = vec4(color, d * edge * alpha);
  }`;

export const FogVolume: React.FC<{frame: number; center: [number, number, number]; size: [number, number, number]; color?: string; opacity?: number; layers?: number; seed?: number; additive?: boolean}> = ({
  frame,
  center,
  size,
  color = '#5b6f8c',
  opacity = 0.25,
  layers = 7,
  seed = 1,
  additive = false,
}) => {
  const {camera} = useThree();
  const slabs = useMemo(() => {
    const r = rng(seed * 31 + 7);
    return Array.from({length: layers}, (_, i) => {
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        side: THREE.DoubleSide,
        uniforms: {color: {value: new THREE.Color(color)}, alpha: {value: opacity}, t: {value: 0}, seed: {value: r() * 50 + i}},
        vertexShader: fogVS,
        fragmentShader: fogFS,
      });
      const off = [(r() - 0.5) * size[0] * 0.4, (r() - 0.5) * size[1] * 0.3, (i / Math.max(1, layers - 1) - 0.5) * size[2]] as const;
      return {mat, off};
    });
  }, [layers, seed, color, additive, size[0], size[1], size[2]]);
  const geo = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  return (
    <group>
      {slabs.map(({mat, off}, i) => {
        mat.uniforms.t.value = frame / 30;
        mat.uniforms.alpha.value = opacity;
        const pos = new THREE.Vector3(center[0] + off[0], center[1] + off[1], center[2] + off[2]);
        const q = new THREE.Quaternion();
        const m4 = new THREE.Matrix4().lookAt(camera.position, pos, new THREE.Vector3(0, 1, 0));
        q.setFromRotationMatrix(m4);
        // yaw only (keeps slabs upright like real ground fog)
        const e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
        return <mesh key={i} geometry={geo} material={mat} position={pos} rotation={[0, e.y, 0]} scale={[size[0], size[1], 1]} renderOrder={5} />;
      })}
    </group>
  );
};

// ───────── rain on glass: static beads + drops that hang, then run down leaving a wet trail ─────────
// lies in the XY plane at z = 0 (put it a hair in front of the pane, on the side that is wet)
const dropMat = new THREE.MeshPhysicalMaterial({color: '#000', roughness: 0.02, metalness: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: 5, clearcoat: 1, clearcoatRoughness: 0});
const shadowMat = new THREE.MeshBasicMaterial({color: '#000', transparent: true, opacity: 0.28, depthWrite: false});
const trailMat = new THREE.MeshPhysicalMaterial({color: '#000', roughness: 0.05, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: 2.2, opacity: 1});

export const GlassDrops: React.FC<{frame: number; w: number; h: number; beads?: number; runners?: number; seed?: number; scale?: number}> = ({frame, w, h, beads = 220, runners = 14, seed = 5, scale = 1}) => {
  dropMat.envMap = MAT.glass.envMap;
  trailMat.envMap = MAT.glass.envMap;
  const data = useMemo(() => {
    const r = rng(seed);
    const bead = Array.from({length: beads}, () => ({x: (r() - 0.5) * w, y: (r() - 0.5) * h, s: 0.002 + r() * r() * 0.006, birth: r() * 240 - 60}));
    const run = Array.from({length: runners}, () => ({x: (r() - 0.5) * w * 0.94, y0: h / 2 - r() * h * 0.5, start: r() * 120, speed: 0.006 + r() * 0.012, s: 0.005 + r() * 0.004, wob: r() * 6}));
    return {bead, run};
  }, [beads, runners, seed, w, h]);
  const {beadMesh, beadShadow, runMesh, trailMesh} = useMemo(() => {
    const sph = new THREE.SphereGeometry(1, 12, 8);
    sph.scale(1, 1, 0.45);
    const disk = new THREE.CircleGeometry(1, 14);
    const bm = new THREE.InstancedMesh(sph, dropMat, data.bead.length);
    const bs = new THREE.InstancedMesh(disk, shadowMat, data.bead.length);
    const rm = new THREE.InstancedMesh(sph, dropMat, data.run.length);
    const tm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), trailMat, data.run.length);
    [bm, bs, rm, tm].forEach((m) => (m.frustumCulled = false));
    return {beadMesh: bm, beadShadow: bs, runMesh: rm, trailMesh: tm};
  }, [data]);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  data.bead.forEach((b, i) => {
    const grow = Math.min(1, Math.max(0, (frame - b.birth) / 10));
    const k = b.s * grow * scale + 1e-5;
    p.set(b.x, b.y, 0.001);
    s.set(k, k * 1.1, k);
    m.compose(p, q, s);
    beadMesh.setMatrixAt(i, m);
    p.set(b.x + k * 0.25, b.y - k * 0.3, 0.0005);
    s.set(k * 1.05, k * 1.15, 1);
    m.compose(p, q, s);
    beadShadow.setMatrixAt(i, m);
  });
  data.run.forEach((d, i) => {
    // stick–slip: hangs, then slides fast, hangs again (like real drops)
    const t = Math.max(0, frame - d.start);
    const stepT = t * d.speed * 30;
    const slip = Math.floor(stepT) + THREE.MathUtils.smootherstep(stepT % 1, 0.55, 1);
    const y = d.y0 - slip * 0.06 * scale;
    const yy = ((((y + h / 2) % h) + h) % h) - h / 2;
    const x = d.x + Math.sin(slip * 1.3 + d.wob) * 0.006;
    const k = d.s * scale;
    p.set(x, yy, 0.002);
    s.set(k, k * 1.35, k);
    m.compose(p, q, s);
    runMesh.setMatrixAt(i, m);
    const len = Math.min(slip * 0.06 * scale, 0.35, h / 2 - yy);
    p.set(x, yy + len / 2, 0.0008);
    s.set(k * 0.55, Math.max(1e-4, len), 1);
    m.compose(p, q, s);
    trailMesh.setMatrixAt(i, m);
  });
  [beadMesh, beadShadow, runMesh, trailMesh].forEach((mm) => (mm.instanceMatrix.needsUpdate = true));
  return (
    <group>
      <primitive object={beadShadow} />
      <primitive object={beadMesh} />
      <primitive object={trailMesh} />
      <primitive object={runMesh} />
    </group>
  );
};

// ───────── workshop sparks: HDR streaks thrown from a point, with gravity ─────────
export const Sparks3D: React.FC<{frame: number; at: number; origin: [number, number, number]; count?: number; seed?: number; life?: number; dir?: [number, number, number]}> = ({
  frame,
  at,
  origin,
  count = 140,
  seed = 3,
  life = 26,
  dir = [0, 0.6, 1],
}) => {
  const {mesh, base} = useMemo(() => {
    const geo = new THREE.BoxGeometry(0.004, 0.004, 1);
    geo.translate(0, 0, -0.5);
    const mat = new THREE.MeshBasicMaterial({color: new THREE.Color('#ffb25a').multiplyScalar(2.4), toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false});
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false;
    const r = rng(seed);
    const base = Array.from({length: count}, () => ({
      v: new THREE.Vector3(dir[0] + (r() - 0.5) * 1.8, dir[1] + (r() - 0.3) * 1.4, dir[2] + (r() - 0.5) * 1.6).normalize().multiplyScalar(0.05 + r() * 0.09),
      d: Math.floor(r() * 18),
      L: life * (0.4 + r() * 0.8),
    }));
    return {mesh, base};
  }, [count, seed, life, dir[0], dir[1], dir[2]]);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const fwd = new THREE.Vector3(0, 0, 1);
  base.forEach((b, i) => {
    // sparks emitted in waves (each spark loops every ~life frames while grinding)
    const t0 = frame - at - b.d;
    const t = t0 >= 0 ? t0 % (b.L + 6) : -1;
    if (t < 0 || t > b.L || frame < at) {
      s.set(0, 0, 0);
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
      return;
    }
    const g = 0.0042;
    p.set(origin[0] + b.v.x * t, origin[1] + b.v.y * t - 0.5 * g * t * t, origin[2] + b.v.z * t);
    const vel = new THREE.Vector3(b.v.x, b.v.y - g * t, b.v.z);
    q.setFromUnitVectors(fwd, vel.clone().normalize());
    const k = 1 - t / b.L;
    s.set(k + 0.2, k + 0.2, vel.length() * 2.2);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
  });
  mesh.instanceMatrix.needsUpdate = true;
  return <primitive object={mesh} />;
};
