// Spline camera helpers: smooth Catmull-Rom paths for position + target, sampled by eased progress.
import * as THREE from 'three';
import {Easing, interpolate} from 'remotion';

export type V3 = [number, number, number];
export const ease = Easing.bezier(0.45, 0, 0.25, 1); // cinematic: gentle start, long settle
export const easeOut = Easing.bezier(0.22, 1, 0.36, 1);
export const easeIn = Easing.bezier(0.55, 0, 1, 0.45);
export const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

const cache = new Map<string, THREE.CatmullRomCurve3>();
const curve = (pts: V3[]) => {
  const k = pts.map((p) => p.join(',')).join('|');
  if (!cache.has(k)) cache.set(k, new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'));
  return cache.get(k)!;
};
export const along = (pts: V3[], t: number): V3 => {
  if (pts.length === 1) return pts[0];
  if (pts.length === 2) {
    const u = Math.min(1, Math.max(0, t));
    return pts[0].map((v, i) => v + (pts[1][i] - v) * u) as V3;
  }
  const v = curve(pts).getPoint(Math.min(1, Math.max(0, t)));
  return [v.x, v.y, v.z];
};

// progress of frame f over [a, b] with an easing curve
export const prog = (f: number, a: number, b: number, e = ease) => interpolate(f, [a, b], [0, 1], {...clamp, easing: e});
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
// handheld-ish breathing (tiny, deterministic) so even "locked" shots live
export const breathe = (f: number, amp = 0.01, seed = 0): V3 => [
  Math.sin(f * 0.031 + seed) * amp + Math.sin(f * 0.077 + seed * 2) * amp * 0.4,
  Math.sin(f * 0.023 + seed * 3) * amp * 0.8,
  0,
];
export const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// project a world point to 1080×1920 screen px for a camera (used for HTML labels pinned to 3D)
const _cam = new THREE.PerspectiveCamera();
export const project = (p: V3, camPos: V3, target: V3, fov: number, w = 1080, h = 1920): [number, number, boolean] => {
  _cam.fov = fov;
  _cam.aspect = w / h;
  _cam.near = 0.02;
  _cam.far = 500;
  _cam.position.set(...camPos);
  _cam.up.set(0, 1, 0);
  _cam.lookAt(...target);
  _cam.updateMatrixWorld();
  _cam.updateProjectionMatrix();
  const v = new THREE.Vector3(...p).project(_cam);
  return [(v.x * 0.5 + 0.5) * w, (-v.y * 0.5 + 0.5) * h, v.z < 1];
};
