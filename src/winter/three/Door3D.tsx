// The workshop's PVC door, modelled on public/photos/pvc-doors/pvc-door-and-window.jpg:
//   • outer frame with a glazed transom (fixed glass) across the top
//   • door leaf with a moulded panel: half-moon glass with a gold ornament at the top,
//     two tall raised octagons, a centre band (hexagon + two side "arrow" panels), two tall raised octagons
//   • lever handle + key cylinder on the LEFT
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {ringGeo} from './HeroWindow';
import {MAT, PvcColor, pvcMaterial} from './materials';

export const DOOR = {W: 1.0, H: 2.36, FW: 0.07, FD: 0.07, TRANSOM: 0.2};
const gold = new THREE.MeshStandardMaterial({color: '#C9A04A', metalness: 1, roughness: 0.28});

const geoCache = new Map<string, THREE.BufferGeometry>();
const cached = (k: string, make: () => THREE.BufferGeometry) => {
  if (!geoCache.has(k)) geoCache.set(k, make());
  return geoCache.get(k)!;
};

// raised moulding following a closed polygon: outer outline minus an inset outline, bevelled
const polyRing = (key: string, pts: [number, number][], inset: number, depth: number) =>
  cached('pr' + key, () => {
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    // inset by scaling toward the centroid (shapes here are convex)
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
    const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    const sx = (Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0]))) / 2;
    const sy = (Math.max(...pts.map((p) => p[1])) - Math.min(...pts.map((p) => p[1]))) / 2;
    const kx = (sx - inset) / sx;
    const ky = (sy - inset) / sy;
    const hole = new THREE.Path(
      [...pts].reverse().map(([x, y]) => new THREE.Vector2(cx + (x - cx) * kx, cy + (y - cy) * ky)),
    );
    s.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(s, {depth, bevelEnabled: true, bevelThickness: depth * 0.6, bevelSize: 0.006, bevelSegments: 3, curveSegments: 1});
    g.computeVertexNormals();
    return g;
  });
const polyFill = (key: string, pts: [number, number][], depth: number) =>
  cached('pf' + key, () => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), {depth, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 1});
    return g;
  });

const octagon = (w: number, h: number, c: number): [number, number][] => [
  [-w / 2 + c, -h / 2],
  [w / 2 - c, -h / 2],
  [w / 2, -h / 2 + c],
  [w / 2, h / 2 - c],
  [w / 2 - c, h / 2],
  [-w / 2 + c, h / 2],
  [-w / 2, h / 2 - c],
  [-w / 2, -h / 2 + c],
];
const hexagon = (w: number, h: number): [number, number][] => [
  [-w / 2, 0],
  [-w / 2 + h / 2, -h / 2],
  [w / 2 - h / 2, -h / 2],
  [w / 2, 0],
  [w / 2 - h / 2, h / 2],
  [-w / 2 + h / 2, h / 2],
];
// side "arrow" panel (pointing toward the centre hexagon), side = -1 left / +1 right
const arrow = (w: number, h: number, side: number): [number, number][] => {
  const p: [number, number][] = [
    [-w / 2, -h / 2],
    [w / 2 - h * 0.45, -h / 2],
    [w / 2, 0],
    [w / 2 - h * 0.45, h / 2],
    [-w / 2, h / 2],
    [-w / 2 + h * 0.3, 0],
  ];
  return side > 0 ? p.map(([x, y]) => [-x, y] as [number, number]).reverse() : p;
};

const box = (w: number, h: number, d: number, r = 0.005) => cached(`b${w}_${h}_${d}_${r}`, () => new RoundedBoxGeometry(w, h, d, 3, r));

export const Door3D: React.FC<{color?: PvcColor; colorMat?: THREE.Material}> = ({color = 'white', colorMat}) => {
  const mat = colorMat ?? pvcMaterial(color);
  const {W, H, FW, FD, TRANSOM} = DOOR;
  const L = useMemo(() => {
    const iw = W - FW * 2;
    const leafH = H - FW * 2 - TRANSOM - 0.06;
    const leafY = -H / 2 + FW + leafH / 2;
    const trY = H / 2 - FW - TRANSOM / 2;
    return {iw, leafH, leafY, trY};
  }, [W, H, FW, TRANSOM]);
  const SF = 0.075; // leaf frame
  const pw = L.iw - SF * 2 - 0.01; // moulded panel
  const ph = L.leafH - SF * 2 - 0.01;
  const PZ = 0.012; // panel face
  const oct = octagon(0.25, 0.5, 0.05);
  const arch = useMemo(
    () =>
      cached('arch', () => {
        const s = new THREE.Shape();
        s.absarc(0, 0, 0.19, 0, Math.PI, false);
        s.lineTo(-0.19, -0.03);
        s.lineTo(-0.05, -0.03);
        s.lineTo(0, -0.07);
        s.lineTo(0.05, -0.03);
        s.lineTo(0.19, -0.03);
        s.closePath();
        const hole = new THREE.Path();
        hole.absarc(0, 0, 0.15, Math.PI, 0, true);
        hole.closePath();
        s.holes.push(hole);
        return new THREE.ExtrudeGeometry(s, {depth: 0.008, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 3, curveSegments: 24});
      }),
    [],
  );
  const halfMoon = useMemo(() => cached('moon', () => new THREE.CircleGeometry(0.15, 32, 0, Math.PI)), []);
  const topY = ph / 2 - 0.27;
  const midY = -0.12;
  return (
    <group>
      {/* outer frame + transom bar + transom glass (single pane) */}
      <mesh geometry={ringGeo(W, H, FW, FD, 0.007)} material={mat} castShadow receiveShadow />
      <mesh geometry={box(L.iw + 0.01, 0.06, FD * 0.96)} material={mat} position={[0, L.trY - TRANSOM / 2 - 0.03, 0]} castShadow />
      <group position={[0, L.trY, 0]}>
        <mesh material={MAT.glass}>
          <boxGeometry args={[L.iw + 0.01, TRANSOM + 0.01, 0.006]} />
        </mesh>
        <mesh geometry={ringGeo(L.iw - 0.002, TRANSOM - 0.002, 0.006, 0.004, 0)} material={MAT.gasket} position={[0, 0, 0.005]} />
        <mesh geometry={ringGeo(L.iw + 0.02, TRANSOM + 0.02, 0.022, 0.024, 0.004)} material={mat} position={[0, 0, 0.018]} />
      </group>
      {/* the leaf */}
      <group position={[0, L.leafY, 0.01]}>
        <mesh geometry={ringGeo(L.iw - 0.006, L.leafH, SF, 0.066, 0.006)} material={mat} castShadow receiveShadow />
        <mesh geometry={ringGeo(L.iw, L.leafH + 0.006, 0.003, 0.05, 0)} material={MAT.gasket} />
        {/* flat panel */}
        <mesh geometry={box(pw + 0.012, ph + 0.012, 0.024, 0.004)} material={mat} receiveShadow castShadow />
        {/* half-moon glass with its arched moulding + gold scroll ornament */}
        <group position={[0, topY, PZ]}>
          <mesh geometry={halfMoon} material={new THREE.MeshPhysicalMaterial({color: '#1a1712', roughness: 0.05, clearcoat: 1, envMapIntensity: 1.6})} position={[0, 0, -0.002]} />
          <mesh geometry={arch} material={mat} castShadow />
          <group position={[0, 0.06, 0.012]}>
            <mesh material={gold} rotation={[0, 0, Math.PI / 4]}>
              <boxGeometry args={[0.04, 0.04, 0.006]} />
            </mesh>
            {[-1, 1].map((sd) => (
              <group key={sd} scale={[sd, 1, 1]}>
                <mesh material={gold} position={[0.05, 0.015, 0]} rotation={[0, 0, 0.3]}>
                  <torusGeometry args={[0.028, 0.0035, 6, 20, Math.PI * 1.5]} />
                </mesh>
                <mesh material={gold} position={[0.085, -0.025, 0]} rotation={[0, 0, 2.6]}>
                  <torusGeometry args={[0.02, 0.003, 6, 16, Math.PI * 1.4]} />
                </mesh>
                <mesh material={gold} position={[0.045, -0.045, 0]} rotation={[0, 0, -0.2]}>
                  <boxGeometry args={[0.06, 0.004, 0.004]} />
                </mesh>
              </group>
            ))}
            <mesh material={gold} position={[0, -0.05, 0]}>
              <boxGeometry args={[0.004, 0.06, 0.004]} />
            </mesh>
          </group>
        </group>
        {/* tall raised octagons (upper pair, lower pair) */}
        {[
          [-0.15, topY - 0.52],
          [0.15, topY - 0.52],
          [-0.15, midY - 0.4],
          [0.15, midY - 0.4],
        ].map(([x, y], i) => (
          <group key={i} position={[x, y, PZ]}>
            <mesh geometry={polyRing('oct', oct, 0.035, 0.008)} material={mat} castShadow receiveShadow />
            <mesh geometry={polyFill('octIn', octagon(0.17, 0.42, 0.035), 0.004)} material={mat} receiveShadow />
          </group>
        ))}
        {/* centre band: hexagon + side arrows */}
        <group position={[0, midY, PZ]}>
          <mesh geometry={polyRing('hex', hexagon(0.2, 0.12), 0.026, 0.008)} material={mat} castShadow />
          {[-1, 1].map((sd) => (
            <mesh key={sd} geometry={polyRing('arr' + sd, arrow(0.17, 0.13, sd), 0.026, 0.008)} material={mat} position={[sd * 0.21, 0, 0]} castShadow />
          ))}
        </group>
        {/* lever handle + key cylinder on the left */}
        <group position={[-pw / 2 - SF / 2 + 0.005, -0.03, 0.045]}>
          <mesh geometry={box(0.03, 0.2, 0.012, 0.005)} material={mat} castShadow />
          <mesh material={MAT.chrome} position={[0, 0.05, 0.02]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.008, 0.008, 0.03, 12]} />
          </mesh>
          <mesh geometry={box(0.11, 0.018, 0.018, 0.008)} material={mat} position={[0.05, 0.05, 0.035]} castShadow />
          <mesh material={MAT.chrome} position={[0, -0.06, 0.008]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.008, 0.008, 0.006, 16]} />
          </mesh>
        </group>
      </group>
    </group>
  );
};
