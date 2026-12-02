// Post stack: render → bloom → (optional) depth-of-field → ACES tone map → cinematic grade.
import React, {useEffect, useMemo} from 'react';
import {useFrame, useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {BokehPass} from 'three/examples/jsm/postprocessing/BokehPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {MAT} from './materials';

const GradeShader = {
  uniforms: {
    tDiffuse: {value: null},
    shadowTint: {value: new THREE.Vector3(-0.02, 0.0, 0.05)},
    highTint: {value: new THREE.Vector3(0.04, 0.015, -0.03)},
    contrast: {value: 0.35},
    saturation: {value: 1.0},
    vignette: {value: 0.55},
    grain: {value: 0.035},
    seed: {value: 0},
    aspect: {value: 1080 / 1920},
    flash: {value: 0},
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform vec3 shadowTint; uniform vec3 highTint;
    uniform float contrast, saturation, vignette, grain, seed, aspect, flash;
    varying vec2 vUv;
    float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32+seed); return fract(p.x*p.y); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.2126,0.7152,0.0722));
      c = mix(vec3(l), c, saturation);
      vec3 s = c*c*(3.0-2.0*c);
      c = mix(c, s, contrast);
      c += shadowTint * pow(1.0-l, 2.0) + highTint * pow(l, 1.5);
      vec2 d = (vUv-0.5) * vec2(aspect, 1.0);
      float v = smoothstep(0.85, 0.18, length(d)*1.25);
      c *= mix(1.0, v, vignette);
      c += vec3(0.75,0.85,1.0) * flash;
      c += (hash(vUv*vec2(1080.0,1920.0)) - 0.5) * grain;
      gl_FragColor = vec4(clamp(c,0.0,1.0), 1.0);
    }`,
};

export type GradeParams = {
  shadowTint?: [number, number, number];
  highTint?: [number, number, number];
  contrast?: number;
  saturation?: number;
  vignette?: number;
  grain?: number;
  flash?: number;
};

export const Post: React.FC<{
  frame: number;
  bloom?: [number, number, number]; // strength, radius, threshold
  dof?: {focus: number; aperture: number; maxblur: number};
  grade?: GradeParams;
  exposure?: number;
}> = ({frame, bloom = [0.45, 0.6, 0.85], dof, grade = {}, exposure = 1}) => {
  const {gl, scene, camera, size} = useThree();
  const passes = useMemo(() => {
    const rt = new THREE.WebGLRenderTarget(size.width, size.height, {type: THREE.HalfFloatType, samples: 4});
    const composer = new EffectComposer(gl, rt);
    composer.setPixelRatio(1);
    composer.setSize(size.width, size.height);
    composer.addPass(new RenderPass(scene, camera));
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(size.width, size.height), bloom[0], bloom[1], bloom[2]);
    composer.addPass(bloomPass);
    let bokeh: BokehPass | null = null;
    if (dof) {
      bokeh = new BokehPass(scene, camera, {focus: dof.focus, aperture: dof.aperture, maxblur: dof.maxblur});
      composer.addPass(bokeh);
    }
    composer.addPass(new OutputPass());
    const g = new ShaderPass(GradeShader);
    composer.addPass(g);
    return {composer, g, bloomPass, bokeh};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera, size.width, size.height, !!dof]);

  useEffect(() => () => passes.composer.dispose(), [passes]);

  useFrame(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = exposure;
    const u = passes.g.uniforms;
    if (grade.shadowTint) u.shadowTint.value.set(...grade.shadowTint);
    if (grade.highTint) u.highTint.value.set(...grade.highTint);
    u.contrast.value = grade.contrast ?? 0.35;
    u.saturation.value = grade.saturation ?? 1;
    u.vignette.value = grade.vignette ?? 0.55;
    u.grain.value = grade.grain ?? 0.035;
    u.flash.value = grade.flash ?? 0;
    u.seed.value = (frame % 97) * 0.731;
    passes.bloomPass.strength = bloom[0];
    passes.bloomPass.radius = bloom[1];
    passes.bloomPass.threshold = bloom[2];
    if (passes.bokeh && dof) {
      const bu = (passes.bokeh as unknown as {uniforms: Record<string, {value: number}>}).uniforms;
      bu.focus.value = dof.focus;
      bu.aperture.value = dof.aperture;
      bu.maxblur.value = dof.maxblur;
    }
    passes.composer.render();
  }, 1);
  return null;
};

// camera driven from props every frame (spline paths feed this)
export const CamRig: React.FC<{pos: [number, number, number]; target: [number, number, number]; fov: number; roll?: number}> = ({pos, target, fov, roll = 0}) => {
  const {camera} = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(...pos);
  cam.up.set(Math.sin(roll), Math.cos(roll), 0);
  cam.lookAt(...target);
  if (cam.fov !== fov) {
    cam.fov = fov;
    cam.updateProjectionMatrix();
  }
  cam.near = 0.02;
  cam.far = 200;
  cam.updateProjectionMatrix();
  return null;
};

// Studio / storm image-based lighting built from emissive "softboxes" (gives premium streak reflections in glass & gloss)
export const SoftboxEnv: React.FC<{kind: 'studio' | 'storm' | 'warm'; intensity?: number; glass?: number}> = ({kind, intensity = 0.15, glass = 1}) => {
  const {gl, scene} = useThree();
  const tex = useMemo(() => {
    const env = new THREE.Scene();
    env.background = new THREE.Color(kind === 'studio' ? '#050506' : kind === 'storm' ? '#05080d' : '#0d0804');
    const box = (w: number, h: number, pos: [number, number, number], color: string, k: number, roll = 0) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide}));
      m.position.set(...pos);
      m.lookAt(0, 0, 0);
      m.rotateZ(roll);
      env.add(m);
    };
    if (kind === 'studio') {
      box(6, 1.2, [0, 6, 2], '#ffffff', 3.5); // overhead strip
      // tall strips camera-left: what the glass mirrors at a 3/4 view → visible single-pane reflections
      box(0.3, 7, [-6.8, 0.2, 1.5], '#ffffff', 14, 0.6);
      box(0.1, 7, [-6.75, 0.2, 2.1], '#ffffff', 10, 0.6);
      box(3, 7, [-6.9, -1.5, 0.0], '#3b4250', 0.5, 0.6); // soft grey card → gentle gradient on the rest of the glass
      box(1.2, 9, [3, 0.5, 6], '#ffffff', 4);
      box(1.0, 5, [-6, 1, 3], '#fff2e0', 2.6); // key strip left
      box(0.8, 5, [6, 1, -2], '#ffb070', 2.2); // warm rim right/back
      box(0.8, 5, [-5, 1, -4], '#9fc4ff', 1.6); // cool rim left/back
      box(10, 2, [0, -4, 6], '#202224', 1); // floor bounce
    } else if (kind === 'storm') {
      box(14, 6, [0, 7, -3], '#2a3e5c', 1.2); // overcast sky
      box(4, 3, [-8, 2, 4], '#3c5577', 0.8);
      box(6, 1, [0, -3, 6], '#101820', 1);
    } else {
      box(3, 3, [-4, 1, 3], '#ffb066', 2.5); // heater / lamp glow
      box(5, 1, [0, 5, 0], '#ffdcae', 1.2);
      box(3, 4, [5, 1, -3], '#2c4566', 0.6); // window cold side
    }
    const pm = new THREE.PMREMGenerator(gl);
    const t = pm.fromScene(env, 0.02).texture;
    pm.dispose();
    return t;
  }, [gl, kind]);
  scene.environmentIntensity = intensity;
  // glass gets its own (stronger) reflection of the same softboxes — the only way single glass reads on camera
  MAT.glass.envMap = tex;
  MAT.glass.envMapIntensity = glass;
  MAT.glass.needsUpdate = true;
  scene.environment = tex; // set synchronously so the very first rendered frame already has IBL
  useEffect(() => () => tex.dispose(), [tex]);
  return null;
};
