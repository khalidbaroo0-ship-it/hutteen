// Macro cut through the real build-up: frame profile → closing seal → sash → glazing gaskets → ONE glass sheet → glazing bead (unnamed, not featured).
// Units: 1 unit = 10 cm (so the 7 cm frame reads at a comfortable macro scale). u = across the face, v = depth (0 = outside).
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {MAT, PvcColor, pvcMaterial} from './materials';

type P = [number, number][];
const K = 0.1; // cm → units
const shape = (outline: P, holes: P[] = []) => {
  const s = new THREE.Shape(outline.map(([u, v]) => new THREE.Vector2(u * K, v * K)));
  holes.forEach((h) => s.holes.push(new THREE.Path(h.map(([u, v]) => new THREE.Vector2(u * K, v * K)))));
  return s;
};
const rect = (u0: number, v0: number, u1: number, v1: number): P => [
  [u0, v0],
  [u1, v0],
  [u1, v1],
  [u0, v1],
];
// soft rubber fin profile (bulb + lip) — compress: 0 open … 1 squeezed
const finGasket = (u0: number, v0: number, w: number, h: number, compress = 0): P => {
  const hh = h * (1 - 0.45 * compress);
  const bulge = w * 0.18 * compress;
  return [
    [u0, v0],
    [u0 + w, v0],
    [u0 + w + bulge, v0 + hh * 0.45],
    [u0 + w * 0.82, v0 + hh],
    [u0 + w * 0.5, v0 + hh * 0.86],
    [u0 + w * 0.18, v0 + hh],
    [u0 - bulge, v0 + hh * 0.45],
  ];
};

export const SECTION_LEN = 3.2; // extrusion length (units)

const Ex: React.FC<{s: THREE.Shape; mat: THREE.Material; cap?: THREE.Material; bevel?: number}> = ({s, mat, cap, bevel = 0.004}) => {
  const g = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(s, {depth: SECTION_LEN, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 4});
    g.computeVertexNormals();
    return g;
  }, [s, bevel]);
  return <mesh geometry={g} material={cap ? [cap, mat] : mat} castShadow receiveShadow />;
};

export const CrossSection: React.FC<{color?: PvcColor; close?: number; showGlass?: boolean}> = ({color = 'white', close = 1}) => {
  const mat = pvcMaterial(color);
  const capMat = useMemo(() => {
    const m = (mat as THREE.MeshPhysicalMaterial).clone();
    m.roughness = 0.55;
    m.clearcoat = 0;
    return m;
  }, [mat]);
  // the glass' cut edge: the green-tinted 6 mm line that proves it's a single sheet
  const glassCap = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#cde8de', roughness: 0.1, transmission: 0.45, thickness: 0.05, ior: 1.5, emissive: '#16352d', emissiveIntensity: 0.5}), []);
  const gasketCap = useMemo(() => new THREE.MeshStandardMaterial({color: '#1a1a1c', roughness: 0.7}), []);
  // sash travels 1.4 cm outward→in as it closes; the closing seal squeezes when it lands
  const travel = (1 - close) * 1.4;
  const squeeze = Math.max(0, Math.min(1, (close - 0.75) / 0.25));
  const shapes = useMemo(() => {
    const frame = shape(
      [
        [0, 0],
        [6.8, 0],
        [6.8, 2.2],
        [5.0, 2.2],
        [5.0, 7.0],
        [0, 7.0],
      ],
      [rect(0.45, 0.45, 2.35, 3.2), rect(0.45, 3.6, 2.35, 6.55), rect(2.75, 0.6, 4.55, 6.55), rect(5.2, 0.45, 6.4, 1.8)],
    );
    const sash = shape(
      [
        [5.3, 0],
        [9.8, 0],
        [9.8, 1.4],
        [8.4, 1.4],
        [8.4, 5.0],
        [5.3, 5.0],
      ],
      [rect(5.7, 0.4, 7.9, 2.3), rect(5.7, 2.7, 7.9, 4.6), rect(8.2, 0.35, 9.45, 1.05)],
    );
    const bead = shape(
      [
        [8.5, 3.15],
        [10.6, 3.15],
        [10.6, 3.5],
        [9.0, 5.0],
        [8.5, 5.0],
      ],
      [rect(8.7, 3.5, 9.3, 4.6)],
    );
    return {frame, sash, bead};
  }, []);
  const gaskets = useMemo(() => {
    // closing seal sits on the frame lip and is squeezed by the sash's outer face
    const seal = shape(finGasket(5.5, 2.2, 1.0, 0.75, squeeze));
    return {seal};
  }, [squeeze]);
  // glazing gaskets (fixed): outer one between sash lip and glass, inner one between glass and bead
  const glazing = useMemo(
    () => ({
      outer: shape(finGasket(9.0, 1.4, 0.7, 0.75, 1)),
      inner: shape(finGasket(9.2, 2.55, 0.7, 0.82, 1).map(([u, v]) => [u, 2.55 + 3.15 - v] as [number, number])),
      glass: shape(rect(9.0, 1.95, 17, 2.55)), // ONE 6 mm sheet
    }),
    [],
  );
  return (
    <group>
      <Ex s={shapes.frame} mat={mat} cap={capMat} />
      <group position={[0, (2.2 + 0.75 * (1 - 0.45 * squeeze)) * K + travel * K, 0]}>
        {/* sash + its glazing move together as one unit */}
        <Ex s={shapes.sash} mat={mat} cap={capMat} />
        <Ex s={shapes.bead} mat={mat} cap={capMat} />
        <Ex s={glazing.outer} mat={MAT.gasket} cap={gasketCap} bevel={0.002} />
        <Ex s={glazing.inner} mat={MAT.gasket} cap={gasketCap} bevel={0.002} />
        <Ex s={glazing.glass} mat={MAT.glass} cap={glassCap} bevel={0.001} />
      </group>
      <Ex s={gaskets.seal} mat={MAT.gasket} cap={gasketCap} bevel={0.002} />
    </group>
  );
};
