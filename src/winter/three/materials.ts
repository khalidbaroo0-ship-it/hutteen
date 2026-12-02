// Shared PBR materials + procedural textures for the winter ad (no external texture files).
import * as THREE from 'three';

// deterministic PRNG (renders must be frame-exact across workers)
export const rng = (seed: number) => {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
};

const canvasTex = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, srgb = true) => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

// ───────── PVC colours (only the five the workshop offers) ─────────
export type PvcColor = 'saj' | 'grey' | 'classic' | 'white' | 'black';
export const PVC_COLORS: Record<PvcColor, {label: string; base: string; grain?: [string, string]; rough: number}> = {
  saj: {label: 'ساج', base: '#7B4A28', grain: ['#5A3219', '#9A6436'], rough: 0.5}, // real teak wood grain
  white: {label: 'أبيض', base: '#F2F2EE', rough: 0.28},
  classic: {label: 'كلاسيك', base: '#7E848B', rough: 0.4}, // grey, clearly lighter than رصاصي
  grey: {label: 'رصاصي', base: '#3E4247', rough: 0.42}, // dark grey
  black: {label: 'أسود', base: '#17181A', rough: 0.38},
};
// order shown in the colours scene
export const COLOR_ORDER: PvcColor[] = ['saj', 'white', 'classic', 'grey', 'black'];

const woodGrain = (dark: string, light: string, seed: number) =>
  canvasTex(512, 1024, (c) => {
    const r = rng(seed);
    c.fillStyle = light;
    c.fillRect(0, 0, 512, 1024);
    // long flowing grain lines along V
    for (let i = 0; i < 260; i++) {
      const x0 = r() * 512;
      const amp = 4 + r() * 14;
      const fr = 0.002 + r() * 0.006;
      c.strokeStyle = dark;
      c.globalAlpha = 0.08 + r() * 0.3;
      c.lineWidth = 0.6 + r() * 3.2;
      c.beginPath();
      for (let y = 0; y <= 1024; y += 16) {
        const x = x0 + Math.sin(y * fr + i) * amp + Math.sin(y * 0.03 + i * 3) * 1.2;
        if (y === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
    }
    c.globalAlpha = 1;
  });

const pvcCache = new Map<PvcColor, THREE.MeshPhysicalMaterial>();
export const pvcMaterial = (color: PvcColor) => {
  if (pvcCache.has(color)) return pvcCache.get(color)!;
  const spec = PVC_COLORS[color];
  const m = new THREE.MeshPhysicalMaterial({
    color: spec.grain ? '#FFFFFF' : spec.base,
    roughness: spec.rough,
    clearcoat: 0.7,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1,
  });
  if (spec.grain) {
    m.map = woodGrain(spec.grain[0], spec.grain[1], color === 'saj' ? 11 : 23);
    m.map.repeat.set(1, 2);
  }
  pvcCache.set(color, m);
  return m;
};

export const MAT = {
  // ONE layer of clear glass (single glazing) — physically thin, reflective, transmissive
  glass: new THREE.MeshPhysicalMaterial({
    color: '#000000', // clear glass has no diffuse — only its reflection is added on top of what's behind
    metalness: 0,
    roughness: 0.03,
    // see-through via additive blending (robust under SwiftShader); reflections come from the dedicated glass envMap
    transparent: true,
    blending: THREE.AdditiveBlending,
    opacity: 1,
    depthWrite: false,
    ior: 1.5,
    specularIntensity: 1,
    envMapIntensity: 2.2,
  }),
  // EPDM-style rubber gasket
  gasket: new THREE.MeshStandardMaterial({color: '#060606', roughness: 0.6, metalness: 0}),
  chrome: new THREE.MeshStandardMaterial({color: '#D6D8DB', roughness: 0.18, metalness: 1}),
  // old rusty steel window (the "before")
  rust: new THREE.MeshStandardMaterial({color: '#3B2F28', roughness: 0.75, metalness: 0.5}),
  // dirty old pane: see-through (additive, SwiftShader-safe) with a faint grey haze + soft reflections
  oldGlass: new THREE.MeshPhysicalMaterial({color: '#1c2226', roughness: 0.35, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: 1.2}),
};

// ───────── building materials ─────────
let _plaster: THREE.MeshStandardMaterial | null = null;
export const plaster = () => {
  if (_plaster) return _plaster;
  const bump = canvasTex(
    512,
    512,
    (c) => {
      const r = rng(5);
      const img = c.createImageData(512, 512);
      for (let i = 0; i < 512 * 512; i++) {
        const v = 128 + (r() - 0.5) * 70;
        img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
        img.data[i * 4 + 3] = 255;
      }
      c.putImageData(img, 0, 0);
      c.filter = 'blur(1.2px)';
      c.drawImage(c.canvas, 0, 0);
    },
    false,
  );
  bump.repeat.set(3, 3);
  // weathering: faint rain stains running down from ledges + grime at the base
  const stains = canvasTex(512, 512, (c) => {
    const r = rng(12);
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 40; i++) {
      const x = r() * 512;
      const w = 6 + r() * 30;
      const l = 60 + r() * 300;
      const g = c.createLinearGradient(0, 0, 0, l);
      g.addColorStop(0, `rgba(70,64,58,${0.04 + r() * 0.09})`);
      g.addColorStop(1, 'rgba(70,64,58,0)');
      c.fillStyle = g;
      c.fillRect(x, 0, w, l);
    }
    const g = c.createLinearGradient(0, 380, 0, 512);
    g.addColorStop(0, 'rgba(60,55,50,0)');
    g.addColorStop(1, 'rgba(60,55,50,0.35)');
    c.fillStyle = g;
    c.fillRect(0, 380, 512, 132);
  });
  stains.repeat.set(0.13, 0.28);
  _plaster = new THREE.MeshStandardMaterial({color: '#D9D5CC', map: stains, roughness: 0.92, bumpMap: bump, bumpScale: 0.6});
  return _plaster;
};
export const plasterBand = new THREE.MeshStandardMaterial({color: '#141516', roughness: 0.8});

let _brick: THREE.MeshStandardMaterial | null = null;
export const brick = () => {
  if (_brick) return _brick;
  const map = canvasTex(512, 512, (c) => {
    const r = rng(9);
    c.fillStyle = '#7d7468';
    c.fillRect(0, 0, 512, 512);
    const bw = 64;
    const bh = 32;
    for (let row = 0; row < 16; row++) {
      for (let col = -1; col < 9; col++) {
        const x = col * bw + (row % 2) * (bw / 2);
        const t = r();
        const g = 150 + Math.floor(t * 40);
        c.fillStyle = `rgb(${g + 30},${g - 10},${g - 45})`;
        c.fillRect(x + 3, row * bh + 3, bw - 6, bh - 6);
      }
    }
  });
  map.repeat.set(2, 2);
  _brick = new THREE.MeshStandardMaterial({map, roughness: 0.9});
  return _brick;
};
