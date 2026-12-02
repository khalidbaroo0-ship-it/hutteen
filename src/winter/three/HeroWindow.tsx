// The hero window — modelled on the workshop's real window (public/photos/pvc-windows/pvc-window-porch.jpg):
//   • slightly taller than wide (≈ 0.81 : 1)
//   • two continuous vertical mullions → three columns (wide fixed | narrow sash | wide fixed)
//   • one transom at ≈ 63 % of the height → upper row tall, lower row short
//   • the centre column carries two opening sashes (tall upper, short lower) with their own sash frames
//   • SINGLE glass sheet in every opening, held by a rubber rubber gasket (ربل) + glazing bead
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {MAT, PvcColor, pvcMaterial} from './materials';

export const WIN = {W: 1.5, H: 1.85, FW: 0.068, FD: 0.07, MW: 0.078, COLS: [0.37, 0.26, 0.37], TOP: 0.63};
const GLASS_T = 0.006;

const geoCache = new Map<string, THREE.BufferGeometry>();
const cached = (key: string, make: () => THREE.BufferGeometry) => {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key)!;
};

// rectangular ring (frame / sash / bead / gasket) with mitred, softly bevelled corners
export const ringGeo = (w: number, h: number, face: number, depth: number, bevel = 0.004) =>
  cached(`ring${w.toFixed(4)}_${h.toFixed(4)}_${face}_${depth}_${bevel}`, () => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, -h / 2);
    s.lineTo(w / 2, -h / 2);
    s.lineTo(w / 2, h / 2);
    s.lineTo(-w / 2, h / 2);
    s.closePath();
    const hole = new THREE.Path();
    const iw = w / 2 - face;
    const ih = h / 2 - face;
    hole.moveTo(-iw, -ih);
    hole.lineTo(-iw, ih);
    hole.lineTo(iw, ih);
    hole.lineTo(iw, -ih);
    hole.closePath();
    s.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(s, {depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 1});
    g.translate(0, 0, -(depth - bevel * 2) / 2);
    g.computeVertexNormals();
    return g;
  });

const boxGeo = (w: number, h: number, d: number, r = 0.004) => cached(`box${w.toFixed(4)}_${h.toFixed(4)}_${d}_${r}`, () => new RoundedBoxGeometry(w, h, d, 3, r));
const planeGeo = (w: number, h: number) => cached(`glass${w.toFixed(4)}_${h.toFixed(4)}`, () => new THREE.BoxGeometry(w, h, GLASS_T));

// one glazed opening: glass + gasket both sides + bead on the room side
export const Glazing: React.FC<{w: number; h: number; mat: THREE.Material; z?: number; wet?: boolean}> = ({w, h, mat, z = 0}) => {
  const lip = 0.012; // glass edge sits in the rebate
  return (
    <group position={[0, 0, z]}>
      <mesh geometry={planeGeo(w + lip, h + lip)} material={MAT.glass} />
      {/* rubber gasket — a thin black line hugging the glass on both faces */}
      <mesh geometry={ringGeo(w + 0.002, h + 0.002, 0.007, 0.004, 0)} material={MAT.gasket} position={[0, 0, GLASS_T / 2 + 0.002]} castShadow />
      <mesh geometry={ringGeo(w + 0.002, h + 0.002, 0.007, 0.004, 0)} material={MAT.gasket} position={[0, 0, -GLASS_T / 2 - 0.002]} />
      {/* glazing bead — room side, clips the glass in */}
      <mesh geometry={ringGeo(w + 0.04, h + 0.04, 0.026, 0.024, 0.005)} material={mat} position={[0, 0, GLASS_T / 2 + 0.014]} castShadow receiveShadow />
    </group>
  );
};

// opening sash (own frame + glazing); `open` 0..1 swings it inward on its left hinge
const Sash: React.FC<{w: number; h: number; mat: THREE.Material; open?: number; handle?: boolean}> = ({w, h, mat, open = 0, handle}) => {
  const SF = 0.058;
  return (
    <group position={[-w / 2, 0, 0.012]} rotation={[0, open * 1.2, 0]}>
      <group position={[w / 2, 0, 0]}>
        <mesh geometry={ringGeo(w, h, SF, 0.066, 0.006)} material={mat} castShadow receiveShadow />
        {/* thin shadow-gap groove around the sash */}
        <mesh geometry={ringGeo(w + 0.006, h + 0.006, 0.003, 0.05, 0)} material={MAT.gasket} />
        <Glazing w={w - SF * 2} h={h - SF * 2} mat={mat} z={0.004} />
        {handle ? (
          <group position={[w / 2 - SF / 2, 0, 0.045]}>
            <mesh geometry={boxGeo(0.034, 0.12, 0.014, 0.006)} material={mat} castShadow />
            <mesh geometry={boxGeo(0.026, 0.13, 0.02, 0.009)} material={mat} position={[0, -0.05, 0.022]} castShadow />
          </group>
        ) : null}
      </group>
    </group>
  );
};

export type HeroWindowProps = {color?: PvcColor; open?: number; openLower?: number; colorMat?: THREE.Material};

export const HeroWindow: React.FC<HeroWindowProps> = ({color = 'white', open = 0, openLower = 0, colorMat}) => {
  const mat = colorMat ?? pvcMaterial(color);
  const {W, H, FW, FD, MW, COLS, TOP} = WIN;
  const L = useMemo(() => {
    const iw = W - FW * 2;
    const ih = H - FW * 2;
    const cw = iw - MW * 2; // glass columns share what's left after two mullions
    const xs: [number, number][] = [];
    let x = -iw / 2;
    COLS.forEach((c, i) => {
      const w = cw * c;
      xs.push([x + w / 2, w]);
      x += w + (i < 2 ? MW : 0);
    });
    const rows = ih - MW;
    const hTop = rows * TOP;
    const hBot = rows - hTop;
    const yTop = ih / 2 - hTop / 2;
    const yBot = -ih / 2 + hBot / 2;
    const yTransom = ih / 2 - hTop - MW / 2;
    return {iw, ih, xs, hTop, hBot, yTop, yBot, yTransom, mullX: [xs[0][0] + xs[0][1] / 2 + MW / 2, xs[2][0] - xs[2][1] / 2 - MW / 2]};
  }, [W, H, FW, MW, COLS, TOP]);

  return (
    <group>
      {/* outer frame + stepped inner lip */}
      <mesh geometry={ringGeo(W, H, FW, FD, 0.007)} material={mat} castShadow receiveShadow />
      <mesh geometry={ringGeo(L.iw + 0.004, L.ih + 0.004, 0.016, FD * 0.72, 0.003)} material={mat} position={[0, 0, -0.004]} receiveShadow />
      {/* two vertical mullions (full height) + transom (left & right spans) */}
      {L.mullX.map((mx, i) => (
        <mesh key={i} geometry={boxGeo(MW, L.ih + 0.01, FD, 0.006)} material={mat} position={[mx, 0, 0]} castShadow receiveShadow />
      ))}
      {[0, 1, 2].map((c) => (
        <mesh key={c} geometry={boxGeo(L.xs[c][1] + 0.01, MW, FD * 0.96, 0.006)} material={mat} position={[L.xs[c][0], L.yTransom, 0]} castShadow receiveShadow />
      ))}
      {/* fixed side lights */}
      {[0, 2].map((c) => (
        <React.Fragment key={c}>
          <group position={[L.xs[c][0], L.yTop, 0]}>
            <Glazing w={L.xs[c][1]} h={L.hTop} mat={mat} />
          </group>
          <group position={[L.xs[c][0], L.yBot, 0]}>
            <Glazing w={L.xs[c][1]} h={L.hBot} mat={mat} />
          </group>
        </React.Fragment>
      ))}
      {/* centre column: tall upper sash + short lower sash */}
      <group position={[L.xs[1][0], L.yTop, 0]}>
        <Sash w={L.xs[1][1] - 0.006} h={L.hTop - 0.006} mat={mat} open={open} handle />
      </group>
      <group position={[L.xs[1][0], L.yBot, 0]}>
        <Sash w={L.xs[1][1] - 0.006} h={L.hBot - 0.006} mat={mat} open={openLower} />
      </group>
    </group>
  );
};
