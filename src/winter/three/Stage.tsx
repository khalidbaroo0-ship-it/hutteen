import React, {useMemo} from 'react';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {useVideoConfig} from 'remotion';
import {rng} from './materials';

// ThreeCanvas with the shared renderer setup (soft shadows, physically-correct colour)
export const Stage: React.FC<{children: React.ReactNode; bg?: string; fog?: [string, number]}> = ({children, bg = '#060708', fog}) => {
  const {width, height} = useVideoConfig();
  return (
    <ThreeCanvas
      width={width}
      height={height}
      shadows
      dpr={1}
      gl={{antialias: true, powerPreference: 'high-performance'}}
      camera={{fov: 28, near: 0.02, far: 200, position: [0, 0, 6]}}
      onCreated={({gl}) => {
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
        gl.outputColorSpace = THREE.SRGBColorSpace;
      }}
      style={{background: bg}}
    >
      <SceneBits bg={bg} fog={fog} />
      {children}
    </ThreeCanvas>
  );
};

const SceneBits: React.FC<{bg: string; fog?: [string, number]}> = ({bg, fog}) => {
  const {scene} = useThree();
  scene.background = new THREE.Color(bg);
  scene.fog = fog ? new THREE.FogExp2(fog[0], fog[1]) : null;
  return null;
};

// soft volumetric light shaft (additive cone, fades along its length and toward the rim)
export const LightShaft: React.FC<{from: [number, number, number]; to: [number, number, number]; r0?: number; r1?: number; color?: string; intensity?: number}> = ({
  from,
  to,
  r0 = 0.1,
  r1 = 1.4,
  color = '#ffe8cc',
  intensity = 0.25,
}) => {
  const {geo, mat, quat, mid, len} = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const len = a.distanceTo(b);
    const geo = new THREE.CylinderGeometry(r0, r1, len, 64, 1, true);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {color: {value: new THREE.Color(color)}, k: {value: intensity}},
      vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform vec3 color; uniform float k; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){ float rim = pow(abs(dot(vN, vV)), 2.2); float along = smoothstep(0.0, 0.25, vUv.y) * pow(vUv.y, 0.6);
          gl_FragColor = vec4(color * k * rim * along, 1.0); }`,
    });
    const dir = b.clone().sub(a).normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    return {geo, mat, quat, mid, len};
  }, [from.join(), to.join(), r0, r1, color, intensity]);
  void len;
  return <mesh geometry={geo} material={mat} position={mid} quaternion={quat} renderOrder={10} />;
};

// floating dust motes (deterministic drift)
export const Dust: React.FC<{frame: number; count?: number; box?: [number, number, number]; center?: [number, number, number]; color?: string; size?: number}> = ({
  frame,
  count = 400,
  box = [3, 3, 3],
  center = [0, 0, 0],
  color = '#ffe2c0',
  size = 0.012,
}) => {
  const base = useMemo(() => {
    const r = rng(77);
    return Array.from({length: count}, () => [r() - 0.5, r() - 0.5, r() - 0.5, r() * 6.28, 0.3 + r()]);
  }, [count]);
  const geo = useMemo(() => new THREE.BufferGeometry(), []);
  const pos = new Float32Array(count * 3);
  base.forEach(([x, y, z, ph, sp], i) => {
    const t = frame / 30;
    pos[i * 3] = center[0] + x * box[0] + Math.sin(t * 0.3 * sp + ph) * 0.06;
    pos[i * 3 + 1] = center[1] + ((((y + 0.5 + t * 0.012 * sp) % 1) + 1) % 1 - 0.5) * box[1];
    pos[i * 3 + 2] = center[2] + z * box[2] + Math.cos(t * 0.25 * sp + ph) * 0.06;
  });
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return (
    <points geometry={geo}>
      <pointsMaterial color={color} size={size} sizeAttenuation transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
};

// spot light with an explicit aim point
export const Spot: React.FC<{
  pos: [number, number, number];
  at: [number, number, number];
  color?: string;
  intensity?: number;
  angle?: number;
  penumbra?: number;
  shadow?: boolean;
  mapSize?: number;
  distance?: number;
}> = ({pos, at, color = '#ffffff', intensity = 50, angle = 0.5, penumbra = 0.8, shadow = false, mapSize = 2048, distance = 0}) => {
  const target = useMemo(() => new THREE.Object3D(), []);
  target.position.set(...at);
  target.updateMatrixWorld();
  return (
    <>
      <primitive object={target} />
      <spotLight
        position={pos}
        target={target}
        color={color}
        intensity={intensity}
        angle={angle}
        penumbra={penumbra}
        decay={2}
        distance={distance}
        castShadow={shadow}
        shadow-mapSize={[mapSize, mapSize]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={6}
      />
    </>
  );
};

// seamless photo-studio cyclorama: floor bending up into the back wall (no horizon line)
export const Cyclorama: React.FC<{y: number; z0?: number; R?: number; color?: string}> = ({y, z0 = -1.6, R = 2.2, color = '#2a2d32'}) => {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(40, 30, 1, 120);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const d = p.getY(i) + 15; // 0..30 metres "back" from z0
      const a = Math.min(d / R, Math.PI / 2);
      const extra = Math.max(0, d - (R * Math.PI) / 2);
      p.setXYZ(i, p.getX(i), y + R * (1 - Math.cos(a)) + extra, z0 - R * Math.sin(a));
    }
    g.computeVertexNormals();
    // normals face the camera (+z / +y)
    const n = g.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < n.count; i++) if (n.getZ(i) + n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
    return g;
  }, [y, z0, R]);
  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial color={color} roughness={0.95} side={THREE.DoubleSide} />
    </mesh>
  );
};
