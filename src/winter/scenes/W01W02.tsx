// W01 — the strike: black, thunder, lightning reveals two identical houses → push in to house 1's rattling window.
// W02 — hard match cut to the SAME framing on house 2 (our PVC window, dry, warm) on «الفرق بالشباك»,
//        then inside: the cold room (house 1) → match cut, same camera path → the warm room (house 2).
import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import T from '../data/wtiming.json';
import {add3, along, breathe, lerp, prog, V3} from '../cam';
import {GlassDrops} from '../three/Atmos';
import {HeroWindow, WIN} from '../three/HeroWindow';
import {OPENINGS} from '../three/House3D';
import {CamRig, Post} from '../three/Post';
import {Spot, Stage} from '../three/Stage';
import {flashAt, flashSum} from '../three/Weather';
import {FogVolume} from '../three/Atmos';
import {HOUSE_X, StormSet} from '../tests/TestStorm';
import {RoomSet} from '../tests/TestRoom';
import {Black, Flash, Title, TopShade} from '../ui';

const OLD_WIN: V3 = [-HOUSE_X + OPENINGS.gfWindow.x, OPENINGS.gfWindow.y, 0];
const NEW_WIN: V3 = [HOUSE_X + OPENINGS.gfWindow.x, OPENINGS.gfWindow.y, 0];
const CLOSE_D = 4.3; // final distance of the push-in (same for both houses → match cut)

const stormGrade = (flash: number) => ({contrast: 0.36, saturation: 0.85, vignette: 0.75, shadowTint: [-0.02, 0.0, 0.05] as V3, highTint: [-0.01, 0.01, 0.04] as V3, grain: 0.045, flash: flash * 0.12});

// the PVC window in house 2 with rain beading and sliding down its outside face
const WetHeroWindow: React.FC<{frame: number}> = ({frame}) => (
  <group>
    <HeroWindow />
    <group position={[0, 0, 0.03]}>
      <GlassDrops frame={frame} w={WIN.W - 0.12} h={WIN.H - 0.12} beads={200} runners={16} seed={9} scale={2} />
    </group>
  </group>
);

export const W01: React.FC = () => {
  const f = useCurrentFrame();
  const fl = flashSum(f, T.w01.flash) + 0.25 * flashAt(f - 96) + 0.15 * flashAt(f - 30);
  // slow drift on the two houses, then a long spline push into house 1's window
  const t = 0.22 * prog(f, 9, 70, (x) => x) + 0.78 * prog(f, 60, 132);
  const cam = add3(
    along(
      [
        [-0.6, 2.0, 31],
        [-2.0, 2.3, 23],
        [-5.4, 2.1, 10],
        [OLD_WIN[0] + 0.12, OLD_WIN[1] + 0.05, CLOSE_D],
      ],
      t,
    ),
    breathe(f, 0.02 * (1 - t) + 0.006),
  );
  const target = along([[0, 5.6, 0], [-1.3, 5.0, 0], [-5.6, 2.5, 0], OLD_WIN], t);
  const fov = lerp(40, 34, t);
  return (
    <AbsoluteFill style={{background: '#000'}}>
      {f >= 8 ? (
        <Stage bg="#02040a" fog={['#0a121c', lerp(0.028, 0.02, t)]}>
          <StormSet frame={f + 40} flash={fl} camPos={cam} shake={1.8} />
          {/* cold key on house 1's facade so the rattling window reads in the close-up */}
          <Spot pos={[OLD_WIN[0] + 2.5, 5.5, 6.5]} at={OLD_WIN} intensity={lerp(10, 150, t)} angle={0.45} penumbra={1} color="#9db6e0" />
          <FogVolume frame={f} center={[0, 1.2, 8]} size={[34, 3.2, 14]} color="#4d6283" opacity={0.18} layers={6} seed={2} />
          <CamRig pos={cam} target={target} fov={fov} />
          <Post frame={f} bloom={[0.6, 0.7, 0.75]} exposure={1.1} grade={stormGrade(fl)} />
        </Stage>
      ) : null}
      <TopShade o={0.55} />
      <Title text="نفس العاصفة... بيتين" start={18} y={300} size={96} out={104} accent={['بيتين']} />
      <Flash v={flashAt(f - 9) * 0.55} />
      <Black v={f < 9 ? 1 : 0} />
    </AbsoluteFill>
  );
};

export const W02: React.FC = () => {
  const f = useCurrentFrame();
  const {coldRoom, warmCut, coldFlash} = T.w02;
  // ── shot A: house 2, same framing as the end of W01 — creeping closer
  if (f < coldRoom) {
    const k = prog(f, 0, coldRoom + 20, (x) => x);
    const cam = add3([NEW_WIN[0] + 0.12, NEW_WIN[1] + 0.05, lerp(CLOSE_D, 3.3, k)], breathe(f, 0.004, 2));
    const fl = 0.35 * flashAt(f - 40);
    return (
      <AbsoluteFill style={{background: '#000'}}>
        <Stage bg="#02040a" fog={['#0a121c', 0.02]}>
          <StormSet frame={f + 172} flash={fl} camPos={cam} newNode={<WetHeroWindow frame={f + 60} />} newInterior={0.36} reflection={false} bolt={false} />
          <Spot pos={[NEW_WIN[0] + 2.5, 5.5, 6.5]} at={NEW_WIN} intensity={60} angle={0.45} penumbra={1} color="#9db6e0" />
          <CamRig pos={cam} target={NEW_WIN} fov={34} />
          <Post frame={f} bloom={[0.6, 0.7, 0.75]} exposure={1.1} grade={{...stormGrade(fl), highTint: [0.03, 0.012, -0.01]}} />
        </Stage>
        <TopShade o={0.55} />
        <Title text="الفرق؟ الشباك" start={1} y={300} size={104} out={coldRoom - 12} accent={['الشباك']} />
        <Flash v={flashAt(f - (coldRoom - 4)) * 0.9} />
      </AbsoluteFill>
    );
  }
  // ── shots B/C: inside. One camera path through both rooms → the cut at warmCut is a true match cut
  const g = f - coldRoom;
  const span = (T.scenes as Record<string, number>).W02 - coldRoom;
  const k = prog(g, 0, span, (x) => x);
  const cam = add3(along([[0.55, 1.55, 5.45], [0.25, 1.5, 4.95], [0.05, 1.45, 4.5]], k), breathe(f, 0.012, 1));
  const target: V3 = [lerp(0.15, 0, k), lerp(1.3, 1.35, k), 0];
  const warm = f >= warmCut;
  const fl = warm ? 0 : flashSum(f, [coldFlash]) * 0.9 + 0.3 * flashAt(f - coldRoom);
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <Stage bg="#05070b" fog={warm ? undefined : ['#1a2433', 0.03]}>
        <RoomSet frame={f + 30} variant={warm ? 'warm' : 'cold'} flash={fl} />
        <CamRig pos={cam} target={target} fov={56} />
        <Post
          frame={f}
          bloom={warm ? [0.45, 0.65, 0.82] : [0.35, 0.6, 0.85]}
          exposure={warm ? 0.95 : 1.05}
          grade={
            warm
              ? {contrast: 0.34, saturation: 1.08, vignette: 0.7, shadowTint: [0.01, -0.004, -0.01], highTint: [0.06, 0.022, -0.035], grain: 0.03}
              : {contrast: 0.36, saturation: 0.72, vignette: 0.78, shadowTint: [-0.025, 0.0, 0.06], highTint: [-0.02, 0.01, 0.06], grain: 0.045, flash: fl * 0.1}
          }
        />
      </Stage>
      <Flash v={warm ? 0 : flashAt(f - coldRoom) * 0.6} />
    </AbsoluteFill>
  );
};
