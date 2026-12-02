import React from 'react';
import {interpolate, Sequence, spring, useCurrentFrame} from 'remotion';
import {ArText, Backdrop, Cam, IsoStage, PhotoPanel, SafeText, Sparks} from '../components/common';
import {GATE_CENTER, House, OPENINGS, openingCenter, ProductKey} from '../components/House';
import {PHOTOS} from '../data/photos';
import {iso} from '../iso';
import {COLORS, EASE, FONTS, FPS, SPRING, TIMING} from '../theme';

// Scene 7 — every product snaps into the same house (in voiceover order), each followed by a real
// photo from the workshop. Ends with the house lit: "everything from one place".
type Beat = {key: ProductKey; at: number; label: string; photos?: (keyof typeof PHOTOS)[]; photoAt?: number};
const T7 = TIMING.s07;
const B = T7.beats as Record<ProductKey, number>;
const PA = T7.photos as Partial<Record<ProductKey, number>>;
export const BEATS: Beat[] = [
  {key: 'intDoors', at: B.intDoors, label: 'أبواب داخلية'},
  {key: 'ironDoor', at: B.ironDoor, label: 'باب خارجي حديد', photos: ['ironDoor', 'ironDoorOrnate', 'ironDoorBarsWood'], photoAt: PA.ironDoor},
  {key: 'windows', at: B.windows, label: 'شبابيك PVC', photos: ['pvcWindow'], photoAt: PA.windows},
  {key: 'pvcDoor', at: B.pvcDoor, label: 'أبواب PVC', photos: ['pvcDoor'], photoAt: PA.pvcDoor},
  {key: 'gate', at: B.gate, label: 'باب الحوش', photos: ['yardGate', 'yardGateGold', 'yardGatePeacock'], photoAt: PA.gate},
  {key: 'wallFence', at: B.wallFence, label: 'سياج الجدار'},
  {key: 'stairRail', at: B.stairRail, label: 'سياج الدرج'},
];
// a single photo holds 0.8 s; bursts flick through 3 photos at 0.6 s each
export const photoLen = (n: number) => (n > 1 ? 18 : 24);
const FINALE = T7.finale;
const CAM: Cam = {focus: [11, 9, 2.6], zoom: 1.1, sy: 1060};

const toScreen = (cam: Cam, p: [number, number, number]) => {
  const [x, y] = iso(...p);
  const [fx, fy] = iso(...cam.focus);
  return [(cam.sx ?? 540) + (x - fx) * cam.zoom, (cam.sy ?? 960) + (y - fy) * cam.zoom];
};

// Interior doors can't be seen from outside → a lens "peeks" inside.
const InteriorLens: React.FC<{t: number; cam: Cam}> = ({t, cam}) => {
  const s = spring({frame: t, fps: FPS, config: SPRING.snap});
  const out = interpolate(t, [30, 40], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE.in});
  if (t < 0 || out <= 0) return null;
  const [dx, dy] = toScreen(cam, [8, 10, 1.6]);
  const cx = 330;
  const cy = 700;
  const R = 205;
  const doorIn = (k: number) => spring({frame: t - 6 - k * 4, fps: FPS, config: SPRING.snap});
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}} opacity={out}>
      <defs>
        <clipPath id="lens">
          <circle cx={cx} cy={cy} r={R * s} />
        </clipPath>
      </defs>
      <line x1={cx + R * 0.6} y1={cy + R * 0.75} x2={dx} y2={dy} stroke={COLORS.steelLight} strokeWidth={3} strokeDasharray="8 8" opacity={s} />
      <circle cx={dx} cy={dy} r={8} fill={COLORS.spark} opacity={s} />
      <g clipPath="url(#lens)">
        <rect x={cx - R} y={cy - R} width={R * 2} height={R * 2} fill="#CFCBC3" />
        <rect x={cx - R} y={cy + 95} width={R * 2} height={R} fill="#9A9691" />
        {[0, 1].map((k) => {
          const d = doorIn(k);
          const x = cx - 120 + k * 135;
          return (
            <g key={k} transform={`translate(0 ${(1 - d) * -40})`} opacity={Math.min(1, d * 2)}>
              <rect x={x - 6} y={cy - 120} width={102} height={221} fill="#F2F0EB" />
              <rect x={x} y={cy - 114} width={90} height={209} fill="#1C1E21" />
              {Array.from({length: 7}).map((_, i) => (
                <line key={i} x1={x + 34} x2={x + 84} y1={cy - 92 + i * 27} y2={cy - 92 + i * 27} stroke="#2E3236" strokeWidth={3} />
              ))}
              <rect x={x + 22} y={cy - 40} width={5} height={56} fill={COLORS.pvc} />
            </g>
          );
        })}
      </g>
      <circle cx={cx} cy={cy} r={R * s} fill="none" stroke="url(#lensRing)" strokeWidth={8} />
      <defs>
        <linearGradient id="lensRing" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#D7DBE0" />
          <stop offset="0.5" stopColor="#6E747C" />
          <stop offset="1" stopColor="#B9BEC5" />
        </linearGradient>
      </defs>
    </svg>
  );
};

export const S07Products: React.FC = () => {
  const f = useCurrentFrame();
  const push = interpolate(f, [0, TIMING.scenes.S07Products], [0, 1], {easing: EASE.soft, extrapolateRight: 'clamp'});
  const cam: Cam = {...CAM, zoom: CAM.zoom + 0.06 * push};
  const products: Partial<Record<ProductKey, number>> = {};
  for (const b of BEATS) products[b.key] = f - b.at;
  const lights = interpolate(f, [FINALE - 4, FINALE + 20], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE.inOut});
  const current = [...BEATS].reverse().find((b) => f >= b.at);
  const mainDoor = OPENINGS.find((o) => o.id === 'mainDoor')!;
  const side = OPENINGS.find((o) => o.id === 'sideDoor')!;
  const sparkAt = (key: ProductKey) => BEATS.find((b) => b.key === key)!.at + 8;
  const sp = (p: [number, number, number]) => iso(...p);
  return (
    <>
      <Backdrop glowY={56} glow={lights > 0 ? '#3A3024' : '#2A3038'} />
      <IsoStage cam={cam}>
        <House id="s7" t={f} stakes={1} columns={1} slabs={1} walls={1} wires={1} plaster={1} tiles={1} products={products} lights={lights} />
        <Sparks {...xy(sp(openingCenter(mainDoor)))} at={sparkAt('ironDoor')} seed="d1" count={20} />
        <Sparks {...xy(sp(openingCenter(side)))} at={sparkAt('pvcDoor')} seed="d2" count={16} />
        <Sparks {...xy(sp(GATE_CENTER))} at={sparkAt('gate') + 4} seed="g" count={24} />
      </IsoStage>
      <InteriorLens t={f - BEATS[0].at} cam={cam} />

      {/* product label (top, inside safe zone) */}
      {current && f < FINALE
        ? BEATS.map((b, i) => {
            const next = BEATS[i + 1]?.at ?? FINALE;
            if (f < b.at || f >= next) return null;
            return (
              <SafeText key={b.key} y={300}>
                <div style={{display: 'flex', alignItems: 'center', gap: 22, direction: 'rtl'}}>
                  <div style={{fontFamily: FONTS.title, fontWeight: 900, fontSize: 56, color: COLORS.spark, direction: 'ltr'}}>{`0${i + 1}`}</div>
                  <ArText text={b.label} start={b.at} size={80} weight={900} stagger={4} />
                </div>
              </SafeText>
            );
          })
        : null}
      {f >= FINALE ? (
        <SafeText y={300}>
          <ArText text="كلشي من مكان واحد" start={FINALE + 2} size={92} weight={900} stagger={6} accentWords={['واحد']} />
        </SafeText>
      ) : null}

      {/* real photos */}
      {BEATS.filter((b) => b.photos).map((b) => {
        const n = b.photos!.length;
        const L = photoLen(n);
        return b.photos!.map((key, k) => {
          const ph = PHOTOS[key];
          const last = k === n - 1;
          return (
            <Sequence key={key} from={b.photoAt! + k * L} durationInFrames={L + (last ? 0 : WIPE)} layout="none">
              <PhotoReveal len={L + (last ? 0 : WIPE)} first={k === 0} last={last}>
                <PhotoPanel src={ph.src} w={ph.w} h={ph.h} dur={L + WIPE} label={b.label} />
              </PhotoReveal>
            </Sequence>
          );
        });
      })}
    </>
  );
};

const xy = ([x, y]: [number, number]) => ({x, y});

// iris in on the first photo, quick right→left wipe between burst photos, iris out on the last
const WIPE = 5;
const PhotoReveal: React.FC<{children: React.ReactNode; len: number; first: boolean; last: boolean}> = ({children, len, first, last}) => {
  const f = useCurrentFrame();
  const o = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE.inOut} as const;
  const rIn = first ? interpolate(f, [0, 7], [0, 1200], o) : 1200;
  const rOut = last ? interpolate(f, [len - 5, len], [1200, 0], o) : 1200;
  const wipe = first ? 0 : interpolate(f, [0, WIPE], [100, 0], o);
  const clip = wipe > 0 ? `inset(0 0 0 ${wipe}%)` : `circle(${Math.min(rIn, rOut)}px at 50% 50%)`;
  return <div style={{position: 'absolute', inset: 0, clipPath: clip}}>{children}</div>;
};
