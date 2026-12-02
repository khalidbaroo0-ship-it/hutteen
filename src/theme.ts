import {Easing} from 'remotion';
import TIMING from './data/timing.json';

export {TIMING};

// ───────────────── Brand ─────────────────
export const COLORS = {
  iron: '#0E0F11', // background
  steel: '#3A3F45',
  steelLight: '#8A9099',
  pvc: '#F5F5F2',
  spark: '#FF7A1A', // accent — use sparingly
  sparkHot: '#FFD2A6',
  glassDeep: '#1F2A36',
  glassLight: '#5E7489',
  warmLight: '#FFC97A',
};

export const FONTS = {
  title: 'Cairo', // Bold / Black
  body: 'Tajawal',
};

// ───────────────── Brand facts (single source of truth) ─────────────────
export const BRAND = {
  name: 'معمل حطّين',
  trade: 'حدادة وبلاستيك PVC',
  phone: '0788 050 0061', // ← check digit by digit
  phoneTel: '07880500061',
  location: 'مفرق مجمع حطين، شرق طريق سنوني',
  closing: 'من القياس للتركيب... بيتك علينا',
};

// ───────────────── Canvas / safe zones ─────────────────
export const FPS = 30;
export const SAFE = {top: 250, bottom: 380, side: 70};
export const MIN_TEXT = 56;

// ───────────────── Motion ─────────────────
export const EASE = {
  out: Easing.bezier(0.22, 1, 0.36, 1),
  inOut: Easing.bezier(0.65, 0, 0.35, 1),
  in: Easing.bezier(0.55, 0, 1, 0.45),
  soft: Easing.bezier(0.33, 0, 0.2, 1),
};
export const SPRING = {
  snap: {damping: 14, stiffness: 170, mass: 0.7},
  soft: {damping: 22, stiffness: 90, mass: 1},
  bounce: {damping: 9, stiffness: 140, mass: 0.8},
  heavy: {damping: 16, stiffness: 120, mass: 1.6},
};

// ───────────────── Timeline (frames @30fps) ─────────────────
// Durations are re-fitted to the real voiceover in phase 2.
export type TransitionKind = 'none' | 'wipe' | 'iris' | 'sweep';
export const TRANSITION_FRAMES = 14;

const SCENES_BASE = [
  {id: 'S01Land', dur: 120, enter: 'none'},
  {id: 'S02Build', dur: 285, enter: 'none'}, // match-cut: same house
  {id: 'S03Problem', dur: 180, enter: 'none'}, // match-cut: same house
  {id: 'S04Chaos', dur: 150, enter: 'iris'},
  {id: 'S05Solution', dur: 120, enter: 'sweep'},
  {id: 'S06Process', dur: 210, enter: 'wipe'},
  {id: 'S07Products', dur: 300, enter: 'iris'},
  {id: 'S08Map', dur: 180, enter: 'wipe'},
  {id: 'S09Call', dur: 180, enter: 'sweep'},
  {id: 'S10Outro', dur: 75, enter: 'wipe'},
] as const satisfies readonly {id: string; dur: number; enter: TransitionKind}[];

// durations fitted to the voiceover (src/data/timing.json, written by scripts/sync_audio.py)
export const SCENES = SCENES_BASE.map((s) => ({...s, dur: (TIMING.scenes as Record<string, number>)[s.id] ?? s.dur}));

export type SceneId = (typeof SCENES_BASE)[number]['id'];

export const sceneStart = (id: SceneId) => {
  let t = 0;
  for (const s of SCENES) {
    if (s.id === id) return t;
    t += s.dur;
  }
  throw new Error(id);
};
export const TOTAL_FRAMES = SCENES.reduce((a, s) => a + s.dur, 0);
