import React from 'react';
import {COLORS, FONTS} from '../theme';

// Final text logo: steel emblem (hammer + weld spark inside a bevelled diamond) + steel-gradient wordmark.
let uid = 0;
export const LogoMark: React.FC<{size?: number; sparkGlow?: number}> = ({size = 200, sparkGlow = 1}) => {
  const id = React.useMemo(() => `lm${uid++}`, []);
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" overflow="visible">
      <defs>
        <linearGradient id={`${id}-steel`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F1F3F5" />
          <stop offset="0.35" stopColor="#A9AFB7" />
          <stop offset="0.6" stopColor="#5C626A" />
          <stop offset="1" stopColor="#C4C9CF" />
        </linearGradient>
        <linearGradient id={`${id}-face`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#23262B" />
          <stop offset="1" stopColor="#0C0D0F" />
        </linearGradient>
        <radialGradient id={`${id}-spark`}>
          <stop offset="0" stopColor="#FFF4E4" />
          <stop offset="0.35" stopColor={COLORS.sparkHot} />
          <stop offset="1" stopColor={COLORS.spark} stopOpacity={0} />
        </radialGradient>
      </defs>
      <g transform="rotate(45 100 100)">
        <rect x="22" y="22" width="156" height="156" rx="22" fill={`url(#${id}-steel)`} />
        <rect x="31" y="31" width="138" height="138" rx="16" fill={`url(#${id}-face)`} />
        <rect x="31" y="31" width="138" height="138" rx="16" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="2" />
      </g>
      {/* hammer */}
      <g transform="rotate(-38 100 104)">
        <rect x="94" y="86" width="12" height="72" rx="5" fill={`url(#${id}-steel)`} />
        <path d="M66 62 h62 a7 7 0 0 1 7 7 v16 a7 7 0 0 1 -7 7 h-62 l-12 -15 z" fill={`url(#${id}-steel)`} />
        <path d="M66 62 h62 a7 7 0 0 1 7 7 v3 h-81 z" fill="rgba(255,255,255,0.45)" />
      </g>
      {/* weld spark */}
      <g transform="translate(140 66)" opacity={sparkGlow}>
        <circle r="26" fill={`url(#${id}-spark)`} opacity={0.7} />
        <path d="M0 -24 L4.5 -4.5 L24 0 L4.5 4.5 L0 24 L-4.5 4.5 L-24 0 L-4.5 -4.5 Z" fill={COLORS.spark} />
        <circle r="4.5" fill="#FFF6EA" />
      </g>
    </svg>
  );
};

const STEEL_TEXT = 'linear-gradient(180deg, #FFFFFF 0%, #E4E7EA 42%, #9CA2AA 58%, #D9DCE0 100%)';

export const LogoLockup: React.FC<{sweep?: number; scale?: number; sub?: boolean}> = ({sweep = -1, scale = 1, sub = true}) => {
  const word: React.CSSProperties = {fontFamily: FONTS.title, fontWeight: 900, fontSize: 156, direction: 'rtl', lineHeight: 1.22, whiteSpace: 'nowrap'};
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', transform: `scale(${scale})`}}>
      <LogoMark size={200} />
      <div style={{position: 'relative', marginTop: 14}}>
        <div style={{...word, position: 'absolute', inset: 0, color: '#000', transform: 'translateY(6px)', filter: 'blur(10px)', opacity: 0.7}}>معمل حطّين</div>
        <div style={{...word, position: 'relative', color: 'transparent', backgroundImage: STEEL_TEXT, WebkitBackgroundClip: 'text', backgroundClip: 'text'}}>معمل حطّين</div>
        {sweep >= 0 ? (
          <div
            style={{
              ...word,
              position: 'absolute',
              inset: 0,
              color: 'transparent',
              backgroundImage: `linear-gradient(105deg, rgba(255,255,255,0) ${sweep * 160 - 40}%, rgba(255,255,255,0.95) ${sweep * 160 - 25}%, ${COLORS.sparkHot} ${sweep * 160 - 18}%, rgba(255,255,255,0) ${sweep * 160 - 5}%)`,
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
            }}
          >
            معمل حطّين
          </div>
        ) : null}
      </div>
      {sub ? (
        <div style={{display: 'flex', alignItems: 'center', gap: 22, marginTop: 4, direction: 'rtl'}}>
          <div style={{width: 70, height: 3, background: `linear-gradient(270deg, ${COLORS.spark}, transparent)`}} />
          <div style={{fontFamily: FONTS.body, fontWeight: 700, fontSize: 56, color: '#AEB4BC', whiteSpace: 'nowrap'}}>
            حدادة <span style={{color: COLORS.spark}}>•</span> بلاستيك PVC
          </div>
          <div style={{width: 70, height: 3, background: `linear-gradient(90deg, ${COLORS.spark}, transparent)`}} />
        </div>
      ) : null}
    </div>
  );
};
