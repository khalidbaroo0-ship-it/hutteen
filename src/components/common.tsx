import React from 'react';
import {AbsoluteFill, Img, interpolate, random, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {iso} from '../iso';
import {COLORS, EASE, FONTS, TRANSITION_FRAMES, TransitionKind} from '../theme';

// ───────────────── Background: iron black + rim glow + brushed grain ─────────────────
export const Backdrop: React.FC<{glow?: string; glowY?: number; intensity?: number}> = ({glow = '#2A3038', glowY = 45, intensity = 1}) => (
  <AbsoluteFill style={{backgroundColor: COLORS.iron}}>
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse 85% 55% at 50% ${glowY}%, ${glow} 0%, rgba(14,15,17,0) 70%)`,
        opacity: intensity,
      }}
    />
    <AbsoluteFill style={{opacity: 0.07, mixBlendMode: 'screen'}}>
      <Img src={staticFile('textures/grain.png')} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
    </AbsoluteFill>
    <AbsoluteFill style={{background: 'radial-gradient(ellipse 120% 90% at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.65) 100%)'}} />
  </AbsoluteFill>
);

// ───────────────── Camera: centre a world point on screen ─────────────────
export type Cam = {focus: [number, number, number]; zoom: number; sx?: number; sy?: number; rot?: number};
export const IsoStage: React.FC<{cam: Cam; children: React.ReactNode; width?: number; height?: number}> = ({cam, children}) => {
  const {width, height} = useVideoConfig();
  const [fx, fy] = iso(...cam.focus);
  const sx = cam.sx ?? width / 2;
  const sy = cam.sy ?? height / 2;
  return (
    <svg width={width} height={height} style={{position: 'absolute', inset: 0}}>
      <g transform={`translate(${sx} ${sy}) scale(${cam.zoom}) rotate(${cam.rot ?? 0}) translate(${-fx} ${-fy})`}>{children}</g>
    </svg>
  );
};
export const lerpCam = (a: Cam, b: Cam, t: number): Cam => ({
  focus: a.focus.map((v, i) => v + (b.focus[i] - v) * t) as [number, number, number],
  zoom: a.zoom + (b.zoom - a.zoom) * t,
  sx: (a.sx ?? 540) + ((b.sx ?? 540) - (a.sx ?? 540)) * t,
  sy: (a.sy ?? 960) + ((b.sy ?? 960) - (a.sy ?? 960)) * t,
});

// ───────────────── Scene entry transitions (new scene wipes over the previous) ─────────────────
export const SceneWrap: React.FC<{enter: TransitionKind; children: React.ReactNode}> = ({enter, children}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const T = TRANSITION_FRAMES;
  const p = enter === 'none' ? 1 : interpolate(frame, [0, T], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE.inOut});
  let clip: string | undefined;
  let edge: React.ReactNode = null;
  if (p < 1) {
    if (enter === 'iris') {
      const r = p * Math.hypot(width, height) * 0.62;
      clip = `circle(${r}px at 50% 50%)`;
      edge = (
        <div
          style={{
            position: 'absolute',
            left: width / 2 - r,
            top: height / 2 - r,
            width: r * 2,
            height: r * 2,
            borderRadius: '50%',
            boxShadow: `0 0 40px 6px ${COLORS.spark}88, inset 0 0 30px 4px ${COLORS.sparkHot}66`,
            border: `3px solid ${COLORS.sparkHot}`,
          }}
        />
      );
    } else {
      // diagonal (wipe) or vertical light bar (sweep), moving right → left to suit RTL reading
      const skew = enter === 'wipe' ? 420 : 0;
      const x = interpolate(p, [0, 1], [width + skew, -skew - 40]);
      clip = `polygon(${x}px 0, ${width + skew + 50}px 0, ${width + skew + 50}px ${height}px, ${x + skew}px ${height}px)`;
      const ang = (Math.atan2(skew, height) * 180) / Math.PI;
      edge = (
        <div
          style={{
            position: 'absolute',
            left: x + skew / 2 - (enter === 'sweep' ? 60 : 3),
            top: -200,
            width: enter === 'sweep' ? 120 : 6,
            height: height + 400,
            transform: `rotate(${-ang}deg)`,
            background:
              enter === 'sweep'
                ? 'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.55), rgba(255,255,255,0))'
                : `linear-gradient(180deg, ${COLORS.sparkHot}, ${COLORS.spark})`,
            boxShadow: enter === 'sweep' ? undefined : `0 0 30px 8px ${COLORS.spark}aa`,
          }}
        />
      );
    }
  }
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{clipPath: clip}}>{children}</AbsoluteFill>
      {edge}
    </AbsoluteFill>
  );
};

// ───────────────── Arabic text, revealed word-by-word (never per letter: keeps letters joined) ─────────────────
export const ArText: React.FC<{
  text: string;
  start?: number;
  size?: number;
  weight?: number;
  font?: 'title' | 'body';
  color?: string;
  stagger?: number;
  style?: React.CSSProperties;
  out?: number; // frame at which to fade out
  accentWords?: string[];
}> = ({text, start = 0, size = 72, weight = 800, font = 'title', color = COLORS.pvc, stagger = 4, style, out, accentWords = []}) => {
  const frame = useCurrentFrame();
  const words = text.split(' ');
  const outP = out === undefined ? 0 : interpolate(frame, [out, out + 10], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE.in});
  return (
    <div
      style={{
        direction: 'rtl',
        fontFamily: FONTS[font],
        fontWeight: weight,
        fontSize: Math.max(56, size),
        lineHeight: 1.35,
        color,
        textAlign: 'center',
        opacity: 1 - outP,
        transform: `translateY(${-outP * 20}px)`,
        filter: outP > 0 ? `blur(${outP * 6}px)` : undefined,
        ...style,
      }}
    >
      {words.map((w, i) => {
        const p = interpolate(frame - start - i * stagger, [0, 16], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE.out});
        return (
          <span key={i} style={{display: 'inline-block', overflow: 'hidden', padding: '0.06em 0.02em', verticalAlign: 'bottom'}}>
            <span
              style={{
                display: 'inline-block',
                transform: `translateY(${(1 - p) * 80}%)`,
                opacity: p,
                filter: p < 1 ? `blur(${(1 - p) * 8}px)` : undefined,
                color: accentWords.includes(w) ? COLORS.spark : undefined,
              }}
            >
              {w}
            </span>
            {i < words.length - 1 ? ' ' : null}
          </span>
        );
      })}
    </div>
  );
};

// Text block anchored inside the safe zone
export const SafeText: React.FC<{y: number; children: React.ReactNode}> = ({y, children}) => (
  <div style={{position: 'absolute', left: 70, right: 70, top: y, display: 'flex', justifyContent: 'center'}}>{children}</div>
);

// ───────────────── Welding sparks (deterministic) ─────────────────
export const Sparks: React.FC<{x: number; y: number; at: number; count?: number; seed?: string; spread?: number; dir?: number; speed?: number; life?: number; scale?: number}> = ({
  x,
  y,
  at,
  count = 26,
  seed = 's',
  spread = 150,
  dir = -90,
  speed = 14,
  life = 22,
  scale = 1,
}) => {
  const frame = useCurrentFrame();
  const t0 = frame - at;
  if (t0 < 0 || t0 > life + 12) return null;
  const items = Array.from({length: count}).map((_, i) => {
    const r1 = random(`${seed}-a-${i}`);
    const r2 = random(`${seed}-b-${i}`);
    const r3 = random(`${seed}-c-${i}`);
    const delay = Math.floor(r3 * 6);
    const t = t0 - delay;
    if (t < 0) return null;
    const L = life * (0.5 + r2 * 0.7);
    if (t > L) return null;
    const ang = ((dir + (r1 - 0.5) * spread) * Math.PI) / 180;
    const v = speed * (0.45 + r2) * scale;
    const g = 0.9 * scale;
    const px = x + Math.cos(ang) * v * t;
    const py = y + Math.sin(ang) * v * t + 0.5 * g * t * t;
    const vx = Math.cos(ang) * v;
    const vy = Math.sin(ang) * v + g * t;
    const k = t / L;
    const col = k < 0.25 ? '#FFF6E8' : k < 0.6 ? COLORS.sparkHot : COLORS.spark;
    return <line key={i} x1={px} y1={py} x2={px - vx * 1.4} y2={py - vy * 1.4} stroke={col} strokeWidth={2.4 * (1 - k * 0.6) * scale} strokeLinecap="round" opacity={1 - k} />;
  });
  const flash = Math.max(0, 1 - t0 / 8);
  return (
    <g>
      <circle cx={x} cy={y} r={46 * scale} fill={COLORS.sparkHot} opacity={0.5 * flash} style={{filter: 'blur(14px)'}} />
      <g style={{filter: 'drop-shadow(0 0 4px rgba(255,140,40,0.9))'}}>{items}</g>
    </g>
  );
};

export {LogoMark, LogoLockup} from './Logo';

// ───────────────── Phone number (always LTR, isolated) ─────────────────
export const Phone: React.FC<{size?: number; color?: string; reveal?: number[]}> = ({size = 120, color = COLORS.pvc, reveal}) => {
  const groups = ['0788', '050', '0061'];
  return (
    <div style={{direction: 'ltr', unicodeBidi: 'isolate', fontFamily: FONTS.title, fontWeight: 900, fontSize: size, color, letterSpacing: size * 0.02, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'}}>
      {groups.map((g, i) => {
        const p = reveal ? reveal[i] : 1;
        return (
          <span key={g} style={{display: 'inline-block', opacity: p, transform: `translateY(${(1 - p) * 30}px)`, filter: p < 1 ? `blur(${(1 - p) * 6}px)` : undefined, marginRight: i < 2 ? size * 0.28 : 0}}>
            {g}
          </span>
        );
      })}
    </div>
  );
};

// ───────────────── Real photo panel: blurred fill + contained photo + metal frame + Ken Burns ─────────────────
export const PhotoPanel: React.FC<{src: string; w: number; h: number; dur: number; label?: string}> = ({src, w, h, dur, label}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const kb = interpolate(frame, [0, dur], [1, 1.08], {extrapolateRight: 'clamp'});
  const boxW = width - 140;
  const boxH = height - 250 - 380 - 150;
  const r = Math.min(boxW / w, boxH / h);
  const pw = w * r;
  const ph = h * r;
  const inP = interpolate(frame, [0, 10], [0, 1], {extrapolateRight: 'clamp', easing: EASE.out});
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{overflow: 'hidden'}}>
        <Img src={staticFile(src)} style={{width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(38px) brightness(0.35) saturate(0.8)', transform: 'scale(1.25)'}} />
      </AbsoluteFill>
      <div
        style={{
          position: 'absolute',
          left: (width - pw) / 2 - 6,
          top: 250 + 10 + (boxH - ph) / 2 - 6,
          width: pw + 12,
          height: ph + 12,
          padding: 6,
          background: 'linear-gradient(135deg, #D7DBE0, #6E747C 40%, #B9BEC5 70%, #4A4F56)',
          boxShadow: '0 30px 80px rgba(0,0,0,0.6)',
          transform: `scale(${0.94 + 0.06 * inP})`,
          opacity: inP,
        }}
      >
        <div style={{width: pw, height: ph, overflow: 'hidden'}}>
          <Img src={staticFile(src)} style={{width: pw, height: ph, transform: `scale(${kb})`, filter: 'contrast(1.04) saturate(0.92) sepia(0.06)'}} />
        </div>
      </div>
      {label ? (
        <div style={{position: 'absolute', left: 70, right: 70, top: height - 380 - 130, display: 'flex', justifyContent: 'center'}}>
          <div style={{direction: 'rtl', fontFamily: FONTS.body, fontWeight: 700, fontSize: 56, color: COLORS.pvc, background: 'rgba(14,15,17,0.72)', padding: '6px 34px', borderRight: `6px solid ${COLORS.spark}`}}>
            {label}
          </div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
