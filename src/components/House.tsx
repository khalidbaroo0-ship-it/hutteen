import React from 'react';
import {boxFaces, BoxSpec, clamp01, faceX, faceY, iso, pointAt, pts, seg} from '../iso';
import {spring} from 'remotion';
import {COLORS, FPS, SPRING} from '../theme';

// ───────────────── geometry (world units) ─────────────────
const PLOT = {x: 22, y: 18};
const HOUSE = {x0: 4, x1: 16, y0: 2, y1: 10};
const FLOORS = [
  {z0: 0, z1: 3.2},
  {z0: 3.6, z1: 6.8},
];
const GATE = {u0: 14, u1: 18.5, h: 2.35};
const WALL_H = 2.2;

export type ProductKey = 'intDoors' | 'ironDoor' | 'windows' | 'pvcDoor' | 'gate' | 'wallFence' | 'stairRail';
// frames since the product's snap started (negative / missing = not placed yet)
export type ProductAnim = number;
const springAt = (f: number, cfg = SPRING.snap) => (f < 0 ? 0 : spring({frame: f, fps: FPS, config: cfg}));

type Opening = {
  id: string;
  face: 'front' | 'side';
  u0: number;
  u1: number;
  z0: number;
  z1: number;
  kind: 'ironDoor' | 'window' | 'pvcDoor';
  order?: number;
};
export const OPENINGS: Opening[] = [
  {id: 'mainDoor', face: 'front', u0: 9.2, u1: 10.8, z0: 0, z1: 2.6, kind: 'ironDoor'},
  {id: 'wg1', face: 'front', u0: 5.2, u1: 7.6, z0: 1, z1: 2.5, kind: 'window', order: 0},
  {id: 'wg2', face: 'front', u0: 12.4, u1: 14.8, z0: 1, z1: 2.5, kind: 'window', order: 1},
  {id: 'wf1', face: 'front', u0: 5.2, u1: 7.6, z0: 4.5, z1: 6, kind: 'window', order: 2},
  {id: 'wf2', face: 'front', u0: 9.1, u1: 10.9, z0: 4.5, z1: 6, kind: 'window', order: 3},
  {id: 'wf3', face: 'front', u0: 12.4, u1: 14.8, z0: 4.5, z1: 6, kind: 'window', order: 4},
  {id: 'sw1', face: 'side', u0: 5.6, u1: 8.0, z0: 4.5, z1: 6, kind: 'window', order: 5},
  {id: 'sideDoor', face: 'side', u0: 2.4, u1: 3.4, z0: 3.6, z1: 5.8, kind: 'pvcDoor'},
];
// world-space centre of an opening (for sparks / focus)
export const openingCenter = (o: Opening): [number, number, number] =>
  o.face === 'front'
    ? [(o.u0 + o.u1) / 2, HOUSE.y1, (o.z0 + o.z1) / 2]
    : [HOUSE.x1, (o.u0 + o.u1) / 2, (o.z0 + o.z1) / 2];
export const GATE_CENTER: [number, number, number] = [(GATE.u0 + GATE.u1) / 2, PLOT.y, 1.2];

export type HouseState = {
  id?: string;
  t?: number; // frame, for shimmer
  stakes?: number;
  columns?: number;
  slabs?: number;
  walls?: number;
  wires?: number;
  plaster?: number;
  tiles?: number;
  holesHL?: number;
  lights?: number;
  products?: Partial<Record<ProductKey, ProductAnim>>;
};

// ───────────────── palette ─────────────────
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a: string, b: string, t: number) => {
  const A = hex(a);
  const B = hex(b);
  const k = clamp01(t);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`;
};
const P = {
  soilTop: '#2C2824',
  concreteTop: '#9AA0A7',
  concreteY: '#7A8088',
  concreteX: '#5B6067',
  blockY: '#666B72',
  blockX: '#4E5359',
  mortar: '#3B3F45',
  plasterTop: '#F1EFEA',
  plasterY: '#DCD9D2',
  plasterX: '#A8A6A0',
  hole: '#050506',
  reveal: '#25272B',
  tileA: '#B8BBBF',
  tileB: '#A3A7AC',
  tileBack: '#4A4E54',
  wallTopOld: '#8D9198',
};

const Box: React.FC<{b: BoxSpec; top: string; fy: string; fx: string; opacity?: number; rim?: boolean}> = ({
  b,
  top,
  fy,
  fx,
  opacity = 1,
  rim,
}) => {
  if (b.z1 - b.z0 <= 0.001) return null;
  const f = boxFaces(b);
  const [ex, ey] = iso(b.x1, b.y1, b.z0);
  const [tx, ty] = iso(b.x1, b.y1, b.z1);
  return (
    <g opacity={opacity}>
      <polygon points={f.fy} fill={fy} />
      <polygon points={f.fx} fill={fx} />
      <polygon points={f.top} fill={top} />
      {rim ? <line x1={ex} y1={ey} x2={tx} y2={ty} stroke="rgba(255,255,255,0.55)" strokeWidth={1.2} /> : null}
    </g>
  );
};

// ───────────────── products (drawn in face-local units: x along face, y = -z) ─────────────────
const PvcWindow: React.FC<{x: number; y: number; w: number; h: number; lights: number; gid: string}> = ({
  x,
  y,
  w,
  h,
  lights,
  gid,
}) => {
  const t = 0.11;
  const split = w > 2;
  const panes = split
    ? [
        [x + t, y + t, w / 2 - t * 1.5, h - 2 * t],
        [x + w / 2 + t / 2, y + t, w / 2 - t * 1.5, h - 2 * t],
      ]
    : [[x + t, y + t, w - 2 * t, h - 2 * t]];
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={COLORS.pvc} />
      <rect x={x} y={y} width={w} height={h} fill="none" stroke="#C9C9C3" strokeWidth={0.03} />
      {panes.map(([px, py, pw, ph], i) => (
        <g key={i}>
          <rect x={px} y={py} width={pw} height={ph} fill={`url(#${gid}-glass)`} />
          <polygon
            points={`${px + pw * 0.15},${py} ${px + pw * 0.45},${py} ${px + pw * 0.05},${py + ph} ${px - pw * 0.25 < px ? px : px},${py + ph}`}
            fill="rgba(255,255,255,0.13)"
          />
          <rect x={px} y={py} width={pw} height={ph} fill={COLORS.warmLight} opacity={0.88 * lights} />
          <rect x={px} y={py} width={pw} height={ph} fill="none" stroke="#DADAD4" strokeWidth={0.04} />
        </g>
      ))}
    </g>
  );
};

const IronDoor: React.FC<{x: number; y: number; w: number; h: number}> = ({x, y, w, h}) => {
  const ix = x + 0.12;
  const iy = y + 0.12;
  const iw = w - 0.24;
  const ih = h - 0.12;
  const bars = [0.12, 0.22, 0.32];
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="#0A0B0C" />
      <rect x={ix} y={iy} width={iw} height={ih} fill="#17191C" />
      {Array.from({length: 7}).map((_, i) => (
        <line key={i} x1={ix + iw * 0.45} x2={ix + iw * 0.92} y1={iy + 0.3 + i * 0.32} y2={iy + 0.3 + i * 0.32} stroke="#24272B" strokeWidth={0.05} />
      ))}
      <rect x={ix + iw * 0.08} y={iy + 0.14} width={iw * 0.84} height={ih - 0.28} fill="none" stroke={COLORS.pvc} strokeWidth={0.06} />
      {bars.map((b) => (
        <line key={b} x1={ix + iw * b} x2={ix + iw * b} y1={iy + 0.14} y2={iy + ih - 0.14} stroke={COLORS.pvc} strokeWidth={0.05} />
      ))}
      <rect x={ix + iw * 0.36} y={iy + ih * 0.25} width={0.07} height={ih * 0.42} fill={COLORS.pvc} />
    </g>
  );
};

const PvcDoor: React.FC<{x: number; y: number; w: number; h: number; lights: number}> = ({x, y, w, h, lights}) => {
  const cx = x + w / 2;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={COLORS.pvc} />
      <rect x={x + 0.08} y={y + 0.08} width={w - 0.16} height={h - 0.08} fill="#ECEBE6" stroke="#CFCFC9" strokeWidth={0.03} />
      <path d={`M ${cx - w * 0.28} ${y + 0.55} A ${w * 0.28} ${w * 0.28} 0 0 1 ${cx + w * 0.28} ${y + 0.55} Z`} fill={COLORS.glassDeep} />
      <path d={`M ${cx - w * 0.28} ${y + 0.55} A ${w * 0.28} ${w * 0.28} 0 0 1 ${cx + w * 0.28} ${y + 0.55} Z`} fill={COLORS.warmLight} opacity={lights * 0.85} />
      <circle cx={cx} cy={y + 0.43} r={0.05} fill="#C9A24A" />
      {[0.75, 1.45].map((oy) => (
        <g key={oy}>
          <rect x={x + 0.2} y={y + oy} width={w / 2 - 0.27} height={0.58} fill="none" stroke="#C8C8C2" strokeWidth={0.035} />
          <rect x={cx + 0.07} y={y + oy} width={w / 2 - 0.27} height={0.58} fill="none" stroke="#C8C8C2" strokeWidth={0.035} />
        </g>
      ))}
      <rect x={x + w - 0.24} y={y + h * 0.5} width={0.12} height={0.04} fill="#BFBFB9" />
    </g>
  );
};

const Gate: React.FC<{x: number; y: number; w: number; h: number}> = ({x, y, w, h}) => {
  const slats = Math.floor((w - 0.2) / 0.14);
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="#0C0D0F" />
      {Array.from({length: slats}).map((_, i) => (
        <rect key={i} x={x + 0.1 + i * 0.14} y={y + 0.1} width={0.07} height={h - 0.2} fill={i % 2 ? '#1D2024' : '#2A2E33'} />
      ))}
      <rect x={x + 0.1} y={y + 0.1} width={w * 0.68} height={h - 0.2} fill="none" stroke={COLORS.pvc} strokeWidth={0.05} />
      <rect x={x + w * 0.72} y={y + 0.1} width={w * 0.28 - 0.1} height={h - 0.2} fill="none" stroke={COLORS.pvc} strokeWidth={0.05} />
      <rect x={x + w * 0.75} y={y + h * 0.48} width={0.16} height={0.05} fill="#C9A24A" />
    </g>
  );
};

// ───────────────── wires (face-local polylines) ─────────────────
const WIRES: Record<'front' | 'side', [number, number][][]> = {
  front: [
    [[4.3, -2.85], [15.7, -2.85]],
    [[6.4, -2.85], [6.4, -0.55]],
    [[10.0, -2.85], [8.7, -2.85], [8.7, -1.2]],
    [[13.6, -2.85], [13.6, -0.55]],
    [[4.3, -6.45], [15.7, -6.45]],
    [[8.2, -6.45], [8.2, -4.0]],
    [[11.7, -6.45], [11.7, -4.0]],
  ],
  side: [
    [[2.3, -6.45], [9.7, -6.45]],
    [[4.6, -6.45], [4.6, -4.1]],
    [[9.0, -6.45], [9.0, -4.1]],
  ],
};

// ───────────────── House ─────────────────
export const House: React.FC<HouseState & {children?: React.ReactNode}> = (st) => {
  const id = st.id ?? 'h';
  const t = st.t ?? 0;
  const stakes = st.stakes ?? 0;
  const columns = st.columns ?? 0;
  const slabs = st.slabs ?? 0;
  const walls = st.walls ?? 0;
  const wires = st.wires ?? 0;
  const plaster = st.plaster ?? 0;
  const tiles = st.tiles ?? 0;
  const lights = st.lights ?? 0;
  const holesHL = st.holesHL ?? 0;
  const prod = st.products ?? {};
  const pf = (k: ProductKey) => prod[k] ?? -1;
  const pv = (k: ProductKey) => springAt(pf(k));
  // linear 0→1 progress for draw-on products (fence / rail) over n frames
  const plin = (k: ProductKey, n: number) => clamp01(pf(k) / n);

  // plaster sweeps front face (u 4→16) then side (front corner → back)
  const plFront = seg(plaster, 0, 0.55);
  const plSide = seg(plaster, 0.45, 1);
  const pc = (cY: string, cX: string, cT: string) => ({
    fy: mix(cY, P.plasterY, plaster),
    fx: mix(cX, P.plasterX, plaster),
    top: mix(cT, P.plasterTop, plaster),
  });
  const conc = pc(P.concreteY, P.concreteX, P.concreteTop);

  // ── yard walls
  const yardWallsOn = seg(walls, 0, 0.4);
  const wallH = WALL_H * yardWallsOn;
  const wc = pc(P.blockY, P.blockX, P.wallTopOld);

  // ── columns
  const COLS: [number, number][] = [];
  for (const cy of [2.25, 6, 9.75]) for (const cx of [4.25, 10, 15.75]) COLS.push([cx, cy]);
  const colH = (i: number, floor: 0 | 1) => {
    const d = (i % 3) * 0.04 + Math.floor(i / 3) * 0.05;
    return floor === 0 ? seg(columns, d, d + 0.45) : seg(columns, 0.45 + d, 0.9 + d);
  };

  // ── slabs drop (slabs param drives a 0→1 settle; overshoot handled by caller)
  const s1 = seg(slabs, 0, 0.6);
  const s2 = seg(slabs, 0.35, 1);
  const drop = (s: number) => (1 - Math.min(1, s)) * 5;

  const gHg = clamp01(walls / 0.5) * 3.2;
  const gHu = clamp01((walls - 0.5) / 0.45) * 3.2;
  const parapet = 0.6 * seg(walls, 0.85, 1);

  const faceGroup = (face: 'front' | 'side') => (face === 'front' ? faceY(HOUSE.y1) : faceX(HOUSE.x1));
  const faceSpan = (face: 'front' | 'side') => (face === 'front' ? [HOUSE.x0, HOUSE.x1] : [HOUSE.y0, HOUSE.y1]);

  // draw one floor's visible wall faces (+ inner back faces while building)
  const floorWalls = (fi: 0 | 1) => {
    const F = FLOORS[fi];
    const h = fi === 0 ? gHg : gHu;
    if (h <= 0.001) return null;
    const yTop = -(F.z0 + h);
    const yBot = -F.z0;
    const faces: ('front' | 'side')[] = ['front', 'side'];
    return (
      <g>
        {/* inner back faces (visible until front closes) */}
        <g transform={faceY(HOUSE.y0)}>
          <rect x={HOUSE.x0} y={yTop} width={HOUSE.x1 - HOUSE.x0} height={h} fill="#3F4349" />
        </g>
        <g transform={faceX(HOUSE.x0)}>
          <rect x={HOUSE.y0} y={yTop} width={HOUSE.y1 - HOUSE.y0} height={h} fill="#34383D" />
        </g>
        {faces.map((face) => {
          const [a, b] = faceSpan(face);
          const blockFill = face === 'front' ? P.blockY : P.blockX;
          const plasterFill = face === 'front' ? P.plasterY : P.plasterX;
          const pl = face === 'front' ? plFront : plSide;
          // side plaster runs from the front corner (u = y1) back toward y0
          const plX = face === 'front' ? a : b - (b - a) * pl;
          const plW = (b - a) * pl;
          const ops = OPENINGS.filter((o) => o.face === face && o.z0 >= F.z0 - 0.01 && o.z1 <= F.z1 + 0.01);
          const clipId = `${id}-c-${fi}-${face}`;
          return (
            <g key={face} transform={faceGroup(face)}>
              <defs>
                <clipPath id={clipId}>
                  <rect x={a} y={yTop} width={b - a} height={h} />
                </clipPath>
              </defs>
              <g clipPath={`url(#${clipId})`}>
                <rect x={a} y={-F.z1} width={b - a} height={F.z1 - F.z0} fill={blockFill} />
                <rect x={a} y={-F.z1} width={b - a} height={F.z1 - F.z0} fill={`url(#${id}-blocks)`} />
                {/* wires (under plaster) */}
                {WIRES[face]
                  .filter((w) => w[0][1] <= -F.z0 && w[0][1] >= -F.z1 - 0.01)
                  .map((w, wi) => {
                    const p = seg(wires, wi * 0.08, 0.6 + wi * 0.05);
                    if (p <= 0) return null;
                    const d = 'M ' + w.map((q) => q.join(' ')).join(' L ');
                    const head = pointAt(w, p);
                    const glow = seg(wires, 0.8, 0.9) * (1 - seg(wires, 0.93, 1));
                    return (
                      <g key={wi}>
                        <path d={d} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} stroke={COLORS.spark} strokeWidth={0.07} fill="none" strokeLinecap="round" />
                        <path d={d} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} stroke={COLORS.sparkHot} strokeWidth={0.2} opacity={0.35 * glow} fill="none" filter={`url(#${id}-glow)`} />
                        {p < 1 ? <circle cx={head[0]} cy={head[1]} r={0.13} fill="#FFF2E0" filter={`url(#${id}-glow)`} /> : null}
                        <rect x={w[w.length - 1][0] - 0.1} y={w[w.length - 1][1] - 0.08} width={0.2} height={0.16} fill="#1B1D20" opacity={p >= 1 ? 1 : 0} />
                      </g>
                    );
                  })}
                {/* plaster wipe */}
                {pl > 0 ? <rect x={plX} y={-F.z1} width={plW} height={F.z1 - F.z0} fill={plasterFill} /> : null}
                {pl > 0 && pl < 1 ? (
                  <rect x={face === 'front' ? a + plW - 0.12 : plX} y={-F.z1} width={0.12} height={F.z1 - F.z0} fill="#FFFFFF" opacity={0.55} />
                ) : null}
                {/* openings */}
                {ops.map((o) => (
                  <g key={o.id}>
                    <rect x={o.u0} y={-o.z1} width={o.u1 - o.u0} height={o.z1 - o.z0} fill={P.hole} />
                    <rect x={o.u0} y={-o.z1} width={o.u1 - o.u0} height={0.16} fill={P.reveal} />
                    <rect x={o.u0} y={-o.z1} width={0.13} height={o.z1 - o.z0} fill="#1A1C1F" />
                  </g>
                ))}
              </g>
              {/* products */}
              {ops.map((o) => {
                const key: ProductKey = o.kind === 'window' ? 'windows' : o.kind;
                const f = pf(key) - (o.kind === 'window' ? (o.order ?? 0) * 3 : 0);
                const s = springAt(f);
                if (s <= 0.001) return null;
                const x = o.u0;
                const y = -o.z1;
                const w = o.u1 - o.u0;
                const hh = o.z1 - o.z0;
                const off = (1 - s) * -0.9;
                const sc = 1 + (1 - s) * 0.12;
                const flash = f < 0 ? 0 : Math.max(0, 1 - Math.abs(f - 8) / 7);
                return (
                  <g key={'p' + o.id} opacity={clamp01(s * 1.6)}>
                    <g transform={`translate(${x + w / 2} ${y + hh / 2 + off}) scale(${sc}) translate(${-(x + w / 2)} ${-(y + hh / 2)})`}>
                      {o.kind === 'window' ? <PvcWindow x={x} y={y} w={w} h={hh} lights={lights} gid={id} /> : null}
                      {o.kind === 'ironDoor' ? <IronDoor x={x} y={y} w={w} h={hh} /> : null}
                      {o.kind === 'pvcDoor' ? <PvcDoor x={x} y={y} w={w} h={hh} lights={lights} /> : null}
                    </g>
                    <rect x={x - 0.05} y={y - 0.05} width={w + 0.1} height={hh + 0.1} fill="none" stroke="#FFFFFF" strokeWidth={0.08} opacity={flash} filter={`url(#${id}-glow)`} />
                  </g>
                );
              })}
              {/* attention outline for empty openings */}
              {holesHL > 0
                ? ops.map((o) => (
                    <rect
                      key={'hl' + o.id}
                      x={o.u0 - 0.1}
                      y={-o.z1 - 0.1}
                      width={o.u1 - o.u0 + 0.2}
                      height={o.z1 - o.z0 + 0.2}
                      fill="none"
                      stroke={COLORS.spark}
                      strokeWidth={0.13}
                      strokeDasharray="0.3 0.2"
                      strokeDashoffset={-t * 0.02}
                      opacity={holesHL * (0.55 + 0.45 * Math.sin(t / 5))}
                    />
                  ))
                : null}
              {/* window glow when lights on */}
              {lights > 0
                ? ops
                    .filter((o) => o.kind !== 'ironDoor')
                    .map((o) => (
                      <rect key={'g' + o.id} x={o.u0} y={-o.z1} width={o.u1 - o.u0} height={o.z1 - o.z0} fill={COLORS.warmLight} opacity={0.5 * lights} filter={`url(#${id}-bloom)`} />
                    ))
                : null}
            </g>
          );
        })}
      </g>
    );
  };

  // ── stair (outside +x face), bottom at front
  const STEPS = 12;
  const stairX0 = 16.2;
  const stairX1 = 17.6;
  const stairYTop = 3.5;
  const stairYBot = 10;
  const dStep = (stairYBot - stairYTop) / STEPS;
  const rise = 3.6 / STEPS;
  const stairGrow = seg(columns, 0.3, 1);
  const stairCol = pc(P.concreteY, P.concreteX, P.concreteTop);

  // ── tiles
  const TILES: {x0: number; x1: number; y0: number; y1: number; i: number; j: number}[] = [];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 12; i++) TILES.push({x0: 4 + i, x1: 5 + i, y0: 10.2 + j, y1: 11.2 + j, i, j});
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) TILES.push({x0: 14.2 + i * 1.1, x1: 15.3 + i * 1.1, y0: 13.2 + j * 1.1, y1: 14.3 + j * 1.1, i: 10 + i, j: 3 + j});

  // ── fence bars helper
  const fenceP = plin('wallFence', 22);
  const fenceRun = (len: number, offset: number, total: number) => {
    const bars: number[] = [];
    for (let u = 0.15; u < len; u += 0.36) {
      const g = (offset + u) / total;
      if (g <= fenceP) bars.push(u);
    }
    return bars;
  };
  const FENCE_TOTAL = PLOT.x * 2 + PLOT.y * 2;
  const fenceH = 0.65;
  const fenceBars = (runs: [number, number][], offset: number) =>
    runs.flatMap(([a, b]) => fenceRun(b - a, offset + a, FENCE_TOTAL).map((u) => a + u));

  const railP = plin('stairRail', 16);
  const rail = (x0: number, y0: number, x1: number, y1: number, off: number, len: number) => {
    const k = clamp01((fenceP * FENCE_TOTAL - off) / len);
    if (k <= 0) return null;
    const a = iso(x0, y0, WALL_H + fenceH);
    const b = iso(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, WALL_H + fenceH);
    return <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} strokeWidth={2.4} />;
  };


  return (
    <g>
      <defs>
        <pattern id={`${id}-blocks`} patternUnits="userSpaceOnUse" width={0.8} height={0.8}>
          <path d="M0 0.4 H0.8 M0 0.8 H0.8 M0.4 0 V0.4 M0 0.4 V0.8 M0.8 0.4 V0.8" stroke={P.mortar} strokeWidth={0.035} fill="none" />
        </pattern>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={COLORS.glassLight} />
          <stop offset="0.55" stopColor={COLORS.glassDeep} />
          <stop offset="1" stopColor="#10161D" />
        </linearGradient>
        <radialGradient id={`${id}-soil`} cx="0.5" cy="0.55" r="0.7">
          <stop offset="0" stopColor="#3A342D" />
          <stop offset="1" stopColor="#221F1B" />
        </radialGradient>
        <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
        <filter id={`${id}-bloom`} x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
        <filter id={`${id}-mblurY`} x="-20%" y="-50%" width="140%" height="200%">
          <feGaussianBlur stdDeviation="0 6" />
        </filter>
        <filter id={`${id}-mblurX`} x="-50%" y="-20%" width="200%" height="140%">
          <feGaussianBlur stdDeviation="8 0" />
        </filter>
      </defs>

      {/* ground */}
      <polygon points={pts([-3, -3, 0], [PLOT.x + 3, -3, 0], [PLOT.x + 3, PLOT.y + 3, 0], [-3, PLOT.y + 3, 0])} fill="#16151A" opacity={0.9} />
      <polygon points={pts([0, 0, 0], [PLOT.x, 0, 0], [PLOT.x, PLOT.y, 0], [0, PLOT.y, 0])} fill={`url(#${id}-soil)`} />
      <polyline points={pts([0, PLOT.y, 0], [PLOT.x, PLOT.y, 0], [PLOT.x, 0, 0])} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth={1.2} />

      {/* stakes & strings */}
      {stakes > 0 && walls < 0.3 ? (
        <g opacity={1 - seg(columns, 0, 0.35)}>
          {(
            [
              [[0, 0], [PLOT.x, 0], [PLOT.x, PLOT.y], [0, PLOT.y], [0, 0]],
              [[HOUSE.x0, HOUSE.y0], [HOUSE.x1, HOUSE.y0], [HOUSE.x1, HOUSE.y1], [HOUSE.x0, HOUSE.y1], [HOUSE.x0, HOUSE.y0]],
            ] as [number, number][][]
          ).map((loop, li) => {
            const p = seg(stakes, 0.25 + li * 0.2, 0.8 + li * 0.2);
            const d = 'M ' + loop.map(([x, y]) => iso(x, y, 0.35).join(' ')).join(' L ');
            return <path key={li} d={d} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} stroke={li ? COLORS.pvc : COLORS.steelLight} strokeWidth={li ? 1.6 : 1.2} fill="none" opacity={0.85} />;
          })}
          {(
            [
              [0, 0], [PLOT.x, 0], [PLOT.x, PLOT.y], [0, PLOT.y],
              [HOUSE.x0, HOUSE.y0], [HOUSE.x1, HOUSE.y0], [HOUSE.x1, HOUSE.y1], [HOUSE.x0, HOUSE.y1],
            ] as [number, number][]
          ).map(([x, y], i) => {
            const p = seg(stakes, i * 0.05, 0.3 + i * 0.05);
            const h = 0.8 * p;
            const [bx, by] = iso(x, y, 0);
            const [tx, ty] = iso(x, y, h);
            return (
              <g key={i} opacity={p > 0 ? 1 : 0}>
                <line x1={bx} y1={by} x2={tx} y2={ty} stroke="#C9B48A" strokeWidth={3} />
                <circle cx={tx} cy={ty} r={3.2} fill={COLORS.spark} />
              </g>
            );
          })}
        </g>
      ) : null}

      {/* back & left yard walls */}
      {wallH > 0 ? (
        <g>
          <Box b={{x0: 0, x1: PLOT.x, y0: 0, y1: 0.3, z0: 0, z1: wallH}} {...wc} />
          <Box b={{x0: 0, x1: 0.3, y0: 0.3, y1: PLOT.y, z0: 0, z1: wallH}} {...wc} />
        </g>
      ) : null}
      {fenceP > 0 ? (
        <g stroke="#1B1D21" strokeWidth={1.6}>
          {fenceBars([[0, PLOT.x]], 0).map((u) => {
            const [a, b] = [iso(u, 0.15, WALL_H), iso(u, 0.15, WALL_H + fenceH)];
            return <line key={'b' + u} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />;
          })}
          {fenceBars([[0, PLOT.y]], PLOT.x).map((u) => {
            const [a, b] = [iso(0.15, u, WALL_H), iso(0.15, u, WALL_H + fenceH)];
            return <line key={'l' + u} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />;
          })}
          {rail(0, 0.15, PLOT.x, 0.15, 0, PLOT.x)}
          {rail(0.15, 0, 0.15, PLOT.y, PLOT.x, PLOT.y)}
        </g>
      ) : null}

      {/* tiles */}
      {tiles > 0
        ? TILES.map((tl, k) => {
            const p = seg(tiles, (tl.i + tl.j * 1.3) * 0.035, (tl.i + tl.j * 1.3) * 0.035 + 0.22);
            if (p <= 0) return null;
            const th = Math.PI * (1 - p);
            const cy = (tl.y0 + tl.y1) / 2;
            const hy = (tl.y1 - tl.y0) / 2 - 0.04;
            const dy = hy * Math.cos(th);
            const dz = hy * Math.sin(th);
            const z = 0.03;
            const pa = pts([tl.x0 + 0.04, cy - dy, z - dz], [tl.x1 - 0.04, cy - dy, z - dz], [tl.x1 - 0.04, cy + dy, z + dz], [tl.x0 + 0.04, cy + dy, z + dz]);
            const front = Math.cos(th) > 0;
            const base = (tl.i + tl.j) % 2 ? P.tileA : P.tileB;
            return <polygon key={k} points={pa} fill={front ? base : P.tileBack} stroke="rgba(0,0,0,0.25)" strokeWidth={0.6} />;
          })
        : null}

      {/* foundation */}
      {columns > 0 ? (
        <Box b={{x0: 3.8, x1: 16.2, y0: 1.8, y1: 10.2, z0: 0, z1: 0.18 * seg(columns, 0, 0.15)}} {...conc} />
      ) : null}

      {/* ground floor */}
      {COLS.map(([cx, cy], i) => {
        const h = colH(i, 0) * 3.2;
        return h > 0 ? <Box key={'c0' + i} b={{x0: cx - 0.25, x1: cx + 0.25, y0: cy - 0.25, y1: cy + 0.25, z0: 0, z1: h}} {...conc} rim /> : null;
      })}
      {floorWalls(0)}

      {/* slab 1 */}
      {s1 > 0 ? (
        <g filter={s1 < 0.85 ? `url(#${id}-mblurY)` : undefined}>
          <Box b={{x0: 3.85, x1: 16.15, y0: 1.85, y1: 10.15, z0: 3.2 + drop(s1), z1: 3.6 + drop(s1)}} {...conc} opacity={clamp01(s1 * 3)} rim />
        </g>
      ) : null}

      {/* upper floor */}
      {COLS.map(([cx, cy], i) => {
        const z0 = 3.2 + 0.4 * clamp01(s1 * 1.5);
        const h = colH(i, 1) * (6.8 - z0);
        return h > 0 ? <Box key={'c1' + i} b={{x0: cx - 0.22, x1: cx + 0.22, y0: cy - 0.22, y1: cy + 0.22, z0, z1: z0 + h}} {...conc} rim /> : null;
      })}
      {floorWalls(1)}

      {/* roof */}
      {s2 > 0 ? (
        <g filter={s2 < 0.85 ? `url(#${id}-mblurY)` : undefined}>
          <Box b={{x0: 3.85, x1: 16.15, y0: 1.85, y1: 10.15, z0: 6.8 + drop(s2), z1: 7.2 + drop(s2)}} {...conc} opacity={clamp01(s2 * 3)} rim />
        </g>
      ) : null}
      {parapet > 0 ? (
        <g>
          <Box b={{x0: 3.85, x1: 16.15, y0: 1.85, y1: 2.1, z0: 7.2, z1: 7.2 + parapet}} {...conc} />
          <Box b={{x0: 3.85, x1: 4.1, y0: 2.1, y1: 10.15, z0: 7.2, z1: 7.2 + parapet}} {...conc} />
          <Box b={{x0: 15.9, x1: 16.15, y0: 2.1, y1: 9.9, z0: 7.2, z1: 7.2 + parapet}} {...conc} />
          <Box b={{x0: 3.85, x1: 16.15, y0: 9.9, y1: 10.15, z0: 7.2, z1: 7.2 + parapet}} {...conc} rim />
        </g>
      ) : null}

      {/* stair */}
      {stairGrow > 0 ? (
        <g>
          <Box b={{x0: stairX0, x1: stairX1, y0: 2.0, y1: stairYTop, z0: 0, z1: 3.6 * stairGrow}} {...stairCol} />
          {Array.from({length: STEPS})
            .map((_, i) => STEPS - 1 - i)
            .map((i) => (
              <Box
                key={'st' + i}
                b={{x0: stairX0, x1: stairX1, y0: stairYBot - (i + 1) * dStep, y1: stairYBot - i * dStep, z0: 0, z1: (i + 1) * rise * stairGrow}}
                {...stairCol}
              />
            ))}
        </g>
      ) : null}
      {railP > 0
        ? (() => {
            const posts: [number, number, number][] = [];
            for (let i = 0; i <= STEPS; i += 2) posts.push([stairX1 - 0.1, stairYBot - i * dStep - dStep / 2, (i + 1) * rise]);
            posts.push([stairX1 - 0.1, 2.05, 3.6]);
            const shown = Math.ceil(posts.length * clamp01(railP));
            const top = posts.map(([x, y, z]) => iso(x, y, z + 1.0));
            const d = 'M ' + top.map((p) => p.join(' ')).join(' L ');
            return (
              <g opacity={clamp01(railP * 2)}>
                {posts.slice(0, shown).map(([x, y, z], i) => {
                  const a = iso(x, y, z);
                  const b = iso(x, y, z + 1.0);
                  return <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#101215" strokeWidth={2.2} />;
                })}
                <path d={d} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - clamp01(railP)} stroke="#0C0D0F" strokeWidth={4} fill="none" />
                <path d={d} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - clamp01(railP)} stroke="rgba(255,255,255,0.35)" strokeWidth={1} fill="none" />
              </g>
            );
          })()
        : null}

      {/* right & front yard walls (with gate opening) */}
      {wallH > 0 ? (
        <g>
          <Box b={{x0: PLOT.x - 0.3, x1: PLOT.x, y0: 0.3, y1: PLOT.y - 0.3, z0: 0, z1: wallH}} {...wc} />
          <Box b={{x0: 0, x1: GATE.u0, y0: PLOT.y - 0.3, y1: PLOT.y, z0: 0, z1: wallH}} {...wc} />
          <Box b={{x0: GATE.u1, x1: PLOT.x, y0: PLOT.y - 0.3, y1: PLOT.y, z0: 0, z1: wallH}} {...wc} rim />
          {/* gate posts */}
          <Box b={{x0: GATE.u0 - 0.45, x1: GATE.u0, y0: PLOT.y - 0.4, y1: PLOT.y + 0.05, z0: 0, z1: wallH + 0.35 * yardWallsOn}} {...wc} />
          <Box b={{x0: GATE.u1, x1: GATE.u1 + 0.45, y0: PLOT.y - 0.4, y1: PLOT.y + 0.05, z0: 0, z1: wallH + 0.35 * yardWallsOn}} {...wc} rim />
        </g>
      ) : null}
      {pv('gate') > 0
        ? (() => {
            const s = pv('gate');
            const f = pf('gate');
            const slide = (1 - s) * 4.2;
            const flash = f < 0 ? 0 : Math.max(0, 1 - Math.abs(f - 10) / 8);
            return (
              <g transform={faceY(PLOT.y + 0.06)}>
                <g filter={s < 0.9 ? `url(#${id}-mblurX)` : undefined} opacity={clamp01(s * 2)}>
                  <Gate x={GATE.u0 + slide} y={-GATE.h} w={GATE.u1 - GATE.u0} h={GATE.h} />
                </g>
                <rect x={GATE.u0} y={-GATE.h} width={GATE.u1 - GATE.u0} height={GATE.h} fill="none" stroke="#fff" strokeWidth={0.08} opacity={flash} filter={`url(#${id}-glow)`} />
              </g>
            );
          })()
        : null}
      {fenceP > 0 ? (
        <g stroke="#15171A" strokeWidth={1.8}>
          {fenceBars([[0, PLOT.y]], PLOT.x + PLOT.y).map((u) => {
            const a = iso(PLOT.x - 0.15, u, WALL_H);
            const b = iso(PLOT.x - 0.15, u, WALL_H + fenceH);
            return <line key={'r' + u} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />;
          })}
          {fenceBars([[0, GATE.u0 - 0.45], [GATE.u1 + 0.45, PLOT.x]], PLOT.x * 2 + PLOT.y).map((u) => {
            const a = iso(u, PLOT.y - 0.15, WALL_H);
            const b = iso(u, PLOT.y - 0.15, WALL_H + fenceH);
            return <line key={'f' + u} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />;
          })}
          {/* top rails follow progress */}
          {(() => {
            return (
              <g>
                {rail(PLOT.x - 0.15, 0, PLOT.x - 0.15, PLOT.y, PLOT.x + PLOT.y, PLOT.y)}
                {rail(0, PLOT.y - 0.15, GATE.u0 - 0.45, PLOT.y - 0.15, PLOT.x * 2 + PLOT.y, GATE.u0)}
                {rail(GATE.u1 + 0.45, PLOT.y - 0.15, PLOT.x, PLOT.y - 0.15, PLOT.x * 2 + PLOT.y + GATE.u1, PLOT.x - GATE.u1)}
              </g>
            );
          })()}
        </g>
      ) : null}

      {/* door lamp + porch light pool */}
      {lights > 0 ? (
        <g opacity={lights}>
          <ellipse cx={iso(10, 11.6, 0)[0]} cy={iso(10, 11.6, 0)[1]} rx={150} ry={60} fill={COLORS.warmLight} opacity={0.18} filter={`url(#${id}-bloom)`} />
          {[8.7, 11.3].map((u) => {
            const [x, y] = iso(u, HOUSE.y1 + 0.05, 2.7);
            return (
              <g key={u}>
                <circle cx={x} cy={y} r={9} fill={COLORS.warmLight} opacity={0.7} filter={`url(#${id}-bloom)`} />
                <circle cx={x} cy={y} r={2.6} fill="#FFF4DF" />
              </g>
            );
          })}
        </g>
      ) : null}

      {st.children}
    </g>
  );
};

export const HOUSE_FOCUS = {
  plot: [11, 9, 2] as [number, number, number],
  front: [10, 10, 3.4] as [number, number, number],
};
