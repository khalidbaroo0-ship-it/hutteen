// Isometric projection helpers. World units: x → right-down, y → left-down, z → up.
export const U = 28;
const C = Math.cos(Math.PI / 6);
const S = 0.5;
export type P3 = [number, number, number];

export const iso = (x: number, y: number, z: number): [number, number] => [
  (x - y) * C * U,
  (x + y) * S * U - z * U,
];
export const pts = (...p: P3[]) => p.map((q) => iso(...q).map((n) => n.toFixed(2)).join(',')).join(' ');

// Face-local coordinate systems: local x = along the face, local y = -z (down is +).
export const faceY = (Y: number) => `matrix(${C * U},${S * U},0,${U},${-Y * C * U},${Y * S * U})`;
export const faceX = (X: number) => `matrix(${-C * U},${S * U},0,${U},${X * C * U},${X * S * U})`;
export const faceZ = (Z: number) => `matrix(${C * U},${S * U},${-C * U},${S * U},0,${-Z * U})`;

export type BoxSpec = {x0: number; x1: number; y0: number; y1: number; z0: number; z1: number};
export const boxFaces = (b: BoxSpec) => ({
  top: pts([b.x0, b.y0, b.z1], [b.x1, b.y0, b.z1], [b.x1, b.y1, b.z1], [b.x0, b.y1, b.z1]),
  fy: pts([b.x0, b.y1, b.z0], [b.x1, b.y1, b.z0], [b.x1, b.y1, b.z1], [b.x0, b.y1, b.z1]),
  fx: pts([b.x1, b.y0, b.z0], [b.x1, b.y1, b.z0], [b.x1, b.y1, b.z1], [b.x1, b.y0, b.z1]),
});

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));

// point along a polyline at t∈[0,1] (by length)
export const pointAt = (p: [number, number][], t: number): [number, number] => {
  const lens = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1]));
  const total = lens.reduce((a, b) => a + b, 0);
  let d = clamp01(t) * total;
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) {
      const k = lens[i] ? Math.min(1, d / lens[i]) : 0;
      return [p[i][0] + (p[i + 1][0] - p[i][0]) * k, p[i][1] + (p[i + 1][1] - p[i][1]) * k];
    }
    d -= lens[i];
  }
  return p[p.length - 1];
};
export const polyLen = (p: [number, number][]) =>
  p.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
