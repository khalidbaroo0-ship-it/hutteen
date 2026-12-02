// W05 — sealing (by the rubber gasket ONLY):
//   A: macro cross-section — the sash closes and the rubber squeezes on «بالربل» → «ربل محكم»
//   B: outside the house in the rain: drops hit and slide down the glass… the camera passes through the pane into
//      the room — completely dry → «إغلاق محكم»
import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import T from '../data/wtiming.json';
import {add3, along, breathe, lerp, prog, project, V3} from '../cam';
import {GlassDrops, FogVolume} from '../three/Atmos';
import {WIN} from '../three/HeroWindow';
import {CamRig, Post} from '../three/Post';
import {WIN_Y} from '../three/Room3D';
import {Stage} from '../three/Stage';
import {Rain} from '../three/Weather';
import {MacroSet} from '../tests/TestMacro';
import {RoomSet} from '../tests/TestRoom';
import {Callout, Flash} from '../ui';

export const W05: React.FC = () => {
  const f = useCurrentFrame();
  const {close, partB, tight} = T.w05;
  const dur = (T.scenes as Record<string, number>).W05;
  if (f < partB) {
    // the rubber is fully squeezed exactly at `close`
    const c = prog(f, 2, close + 2);
    const k = prog(f, 0, partB, (x) => x);
    const cam = add3([lerp(0.85, 0.62, k), lerp(0.82, 0.68, k), lerp(4.5, 3.85, k)], breathe(f, 0.006));
    const target: V3 = [-0.15, -0.05, -0.4];
    return (
      <AbsoluteFill style={{background: '#060708'}}>
        <Stage bg="#060708" fog={['#060708', 0.06]}>
          <MacroSet close={c} rotY={lerp(0.72, 0.52, k)} />
          <CamRig pos={cam} target={target} fov={30} />
          <Post frame={f} bloom={[0.3, 0.5, 0.9]} dof={{focus: 4.2, aperture: 0.002, maxblur: 0.004}} grade={{contrast: 0.3, vignette: 0.7}} />
        </Stage>
        <Callout text="ربل محكم" at={close + 2} x={540} y={1450} px={GASKET_PX[0]} py={GASKET_PX[1]} out={partB - 10} />
        <Flash v={0} />
      </AbsoluteFill>
    );
  }
  // ── B: outside → through the glass → inside
  const g = f - partB;
  const span = dur - partB;
  const pass = Math.round(span * 0.62); // frame (within B) at which the lens crosses the pane
  const t = prog(g, 0, pass + 30);
  const yS = WIN_Y + 0.29; // the opening sash's glass
  const cam = add3(
    along(
      [
        [0.55, yS + 0.18, -2.9],
        [0.18, yS + 0.06, -1.3],
        [0.0, yS, -0.3],
        [0.0, yS - 0.06, 0.4],
        [-0.9, 1.75, 0.35],
      ],
      t,
    ),
    breathe(f, 0.004 * (1 - t)),
  );
  const target = along([[0, WIN_Y, 0], [0, yS - 0.1, 0.8], [0.6, 1.0, 3.6], [0.8, 1.0, 3.8]], prog(g, 0, pass + 36));
  const inside = g > pass;
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <Stage bg="#05070b" fog={inside ? undefined : ['#101a28', 0.05]}>
        <RoomSet frame={f + 200} variant="warm" />
        {/* the wet outside of the pane */}
        <group position={[0, WIN_Y, -0.12]} rotation={[0, Math.PI, 0]}>
          <group position={[0, 0, 0.045]}>
            <GlassDrops frame={g + 70} w={WIN.W - 0.12} h={WIN.H - 0.12} beads={340} runners={22} seed={13} scale={0.9} />
          </group>
        </group>
        <Rain frame={f} count={2200} center={[0, 1.8, -1.0]} size={[4, 4.5, 1.3]} opacity={0.16} wind={0.12} len={0.18} seed={17} color="#cfdcf0" />
        <FogVolume frame={f} center={[0, 1.0, -3.2]} size={[8, 3, 2.4]} color="#3b4d68" opacity={0.2} layers={4} seed={6} />
        <hemisphereLight args={['#33496b', '#05070a', 0.35]} />
        <directionalLight position={[-3, 6, -6]} color="#7d98c4" intensity={0.6} />
        <CamRig pos={cam} target={target} fov={lerp(44, 62, t)} />
        <Post
          frame={f}
          bloom={[0.45, 0.65, 0.82]}
          exposure={0.95}
          grade={
            inside
              ? {contrast: 0.34, saturation: 1.06, vignette: 0.7, shadowTint: [0.01, -0.004, -0.01], highTint: [0.06, 0.022, -0.035], grain: 0.03}
              : {contrast: 0.36, saturation: 0.9, vignette: 0.75, shadowTint: [-0.02, 0, 0.05], highTint: [0.05, 0.02, -0.02], grain: 0.04}
          }
        />
      </Stage>
      <Callout text="إغلاق محكم" at={tight} x={540} y={1420} />
    </AbsoluteFill>
  );
};

// screen positions for the leader lines (measured on the rendered stills)
const GASKET_PX: [number, number] = [520, 1020];
void project;
