import React from 'react';
import {interpolate, spring, useCurrentFrame} from 'remotion';
import {ArText, Backdrop, SafeText} from '../components/common';
import geo from '../data/mapGeo.json';
import {COLORS, EASE, FONTS, FPS, SPRING, TIMING} from '../theme';
const {main: M, sinuni: SN, pin: PN} = TIMING.s08;

// Scene 8 — vector map drawn from real OpenStreetMap geometry (north up, equirectangular).
// Factory: plus-code FQ54+PF → 36.4593°N, 41.7562°E (from the shared Google Maps link).
export const FACTORY = {lat: 36.4593, lon: 41.7562};
const JUNCTION = {lat: 36.4555, lon: 41.7558}; // Hutteen turn-off on the main road
const HUTTEEN = {lat: 36.4754, lon: 41.7445};
const SINUNI = {lat: 36.4636, lon: 41.7055};

const LON0 = 41.6;
const LON1 = 41.88;
const LAT1 = 36.545;
const K = Math.cos((36.46 * Math.PI) / 180);
const SCALE = 1080 / ((LON1 - LON0) * K);
const TOP = 470;
const P = (lon: number, lat: number): [number, number] => [(lon - LON0) * K * SCALE, TOP + (LAT1 - lat) * SCALE];
const d = (pts: number[][]) => 'M ' + pts.map(([lon, lat]) => P(lon, lat).map((n) => n.toFixed(1)).join(' ')).join(' L ');

const G = geo as Record<string, number[][]>;
const MAIN = [...[...G.mainWest].reverse(), ...[...G.mainCore].reverse(), ...[...G.mainEast].reverse()]; // west → east
const SINUNI_ROAD = [...G.sinuniNorth, [41.7115, 36.4605], ...[...G.sinuniSouth].reverse()]; // north → south
const HUTTEEN_ROAD = [[JUNCTION.lon, JUNCTION.lat], [FACTORY.lon, FACTORY.lat], [41.7497, 36.4807], ...G.hutteenNorth.slice(1)];
const MINOR = [G.factorySouth];

const c = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

export const S08Map: React.FC = () => {
  const f = useCurrentFrame();
  const main = interpolate(f, [M, M + 40], [0, 1], {...c, easing: EASE.inOut});
  const sinuni = interpolate(f, [SN, SN + 28], [0, 1], {...c, easing: EASE.inOut});
  const hut = interpolate(f, [PN - 14, PN + 2], [0, 1], {...c, easing: EASE.out});
  const pinDrop = spring({frame: f - PN, fps: FPS, config: SPRING.bounce});
  const zoom = interpolate(f, [PN + 2, PN + 80], [1, 1.32], {...c, easing: EASE.inOut});
  const phase1 = interpolate(f, [M + 8, M + 20, Math.max(M + 21, PN - 6), Math.max(M + 29, PN + 2)], [0, 1, 1, 0], c); // terminals + header
  const p2in = Math.min(SN + 10, PN - 20);
  const phase2 = interpolate(f, [p2in, p2in + 10, Math.max(p2in + 11, PN + 4), Math.max(p2in + 19, PN + 12)], [0, 1, 1, 0], c); // Sinuni label
  const card = interpolate(f, [PN + 14, PN + 30], [0, 1], {...c, easing: EASE.out});
  const [fx, fy] = P(FACTORY.lon, FACTORY.lat);
  const [hx, hy] = P(HUTTEEN.lon, HUTTEEN.lat);
  const [sx, sy] = P(SINUNI.lon, SINUNI.lat);
  const road = (path: string, p: number, w: number, color: string) => (
    <>
      <path d={path} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} stroke="#000" strokeOpacity={0.6} strokeWidth={w + 8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d={path} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} stroke={color} strokeWidth={w} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
  const label = (text: string, x: number, y: number, o: number, color = COLORS.pvc, size = 56, weight = 800) => (
    <div style={{position: 'absolute', left: x - 300, top: y - size * 0.7, width: 600, textAlign: 'center', direction: 'rtl', fontFamily: FONTS.body, fontWeight: weight, fontSize: size, color, opacity: o, textShadow: '0 4px 18px #000, 0 0 6px #000'}}>
      {text}
    </div>
  );
  const pulse = (k: number) => ((f - PN - 6 + 300 + k * 15) % 30) / 30;
  return (
    <>
      <Backdrop glowY={45} />
      <div style={{position: 'absolute', inset: 0, transform: `scale(${zoom})`, transformOrigin: `${fx}px ${fy}px`, WebkitMaskImage: `linear-gradient(180deg, transparent ${TOP - 40}px, #000 ${TOP + 90}px, #000 ${TOP + 700}px, transparent ${TOP + 860}px)`}}>
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
          <defs>
            <radialGradient id="town">
              <stop offset="0" stopColor="#8A9099" stopOpacity={0.35} />
              <stop offset="1" stopColor="#8A9099" stopOpacity={0} />
            </radialGradient>
            <linearGradient id="fadeY" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={COLORS.iron} stopOpacity={1} />
              <stop offset="0.12" stopColor={COLORS.iron} stopOpacity={0} />
              <stop offset="0.88" stopColor={COLORS.iron} stopOpacity={0} />
              <stop offset="1" stopColor={COLORS.iron} stopOpacity={1} />
            </linearGradient>
          </defs>
          {/* graticule */}
          <g stroke="#FFFFFF" strokeOpacity={0.05} strokeWidth={1}>
            {Array.from({length: 15}).map((_, i) => (
              <line key={'v' + i} x1={i * 80} x2={i * 80} y1={TOP - 60} y2={TOP + 880} />
            ))}
            {Array.from({length: 12}).map((_, i) => (
              <line key={'h' + i} x1={0} x2={1080} y1={TOP - 60 + i * 80} y2={TOP - 60 + i * 80} />
            ))}
          </g>
          <circle cx={sx} cy={sy} r={90} fill="url(#town)" />
          <circle cx={hx} cy={hy} r={70} fill="url(#town)" />
          {MINOR.map((m, i) => (
            <path key={i} d={d(m)} stroke={COLORS.steel} strokeWidth={4} fill="none" opacity={main} />
          ))}
          {road(d(SINUNI_ROAD), sinuni, 7, COLORS.steelLight)}
          {road(d(HUTTEEN_ROAD), hut, 6, COLORS.steelLight)}
          {road(d(MAIN), main, 11, COLORS.pvc)}
          {/* north arrow */}
          <g transform={`translate(980 ${TOP + 40})`} opacity={main}>
            <path d="M0 -34 L14 10 L0 2 L-14 10 Z" fill={COLORS.pvc} />
            <text y={44} textAnchor="middle" fontFamily={FONTS.title} fontWeight={900} fontSize={30} fill={COLORS.steelLight}>
              N
            </text>
          </g>
          {/* pin */}
          {f >= PN ? (
            <g>
              {[0, 1].map((k) => (
                <ellipse key={k} cx={fx} cy={fy} rx={20 + pulse(k) * 90} ry={(20 + pulse(k) * 90) * 0.5} fill="none" stroke={COLORS.spark} strokeWidth={4} opacity={(1 - pulse(k)) * 0.8 * Math.min(1, pinDrop)} />
              ))}
              <ellipse cx={fx} cy={fy} rx={16} ry={7} fill="#000" opacity={0.5 * Math.min(1, pinDrop)} />
              <g transform={`translate(${fx} ${fy - (1 - pinDrop) * 260})`}>
                <path d="M0 0 C-10 -22 -38 -44 -38 -72 A38 38 0 1 1 38 -72 C38 -44 10 -22 0 0 Z" fill={COLORS.spark} stroke="#FFFFFF" strokeWidth={4} />
                <circle cx={0} cy={-72} r={14} fill={COLORS.pvc} />
              </g>
            </g>
          ) : null}
        </svg>
        {label('سنجار', 160, P(41.64, 36.43)[1] + 40, phase1)}
        {label('الموصل', 960, P(41.88, 36.452)[1] - 50, phase1)}
        {label('طريق سنوني', sx + 190, P(41.70, 36.405)[1], phase2, COLORS.steelLight)}
      </div>
      <SafeText y={290}>
        <div style={{opacity: phase1}}>
          <ArText text="طريق موصل – سنجار" start={M + 4} size={80} weight={900} stagger={5} />
        </div>
      </SafeText>
      {/* location card */}
      <div
        style={{
          position: 'absolute',
          left: 70,
          right: 70,
          top: 1300,
          padding: '26px 36px',
          direction: 'rtl',
          background: 'rgba(21,23,26,0.92)',
          borderRight: `8px solid ${COLORS.spark}`,
          boxShadow: '0 20px 60px rgba(0,0,0,0.6)',
          opacity: card,
          transform: `translateY(${(1 - card) * 40}px)`,
        }}
      >
        <div style={{fontFamily: FONTS.title, fontWeight: 900, fontSize: 76, color: COLORS.pvc, lineHeight: 1.2}}>معمل حطّين</div>
        <div style={{fontFamily: FONTS.body, fontWeight: 700, fontSize: 56, color: COLORS.steelLight, lineHeight: 1.35}}>
          مفرق مجمع حطين
          <br />
          شرق طريق سنوني
        </div>
      </div>
    </>
  );
};
