import React from 'react';
import {useCurrentFrame} from 'remotion';
import {CrossSection, SECTION_LEN} from '../three/CrossSection';
import {CamRig, Post, SoftboxEnv} from '../three/Post';
import {Spot, Stage} from '../three/Stage';

// The cut profile stood upright: frame at the bottom, the single glass sheet rising out of the top.
export const MacroSet: React.FC<{close?: number; rotY?: number}> = ({close = 1, rotY = 0.6}) => (
  <>
    <SoftboxEnv kind="studio" intensity={0.3} glass={1.2} />
    <ambientLight intensity={0.06} />
    <Spot pos={[-2.2, 3.0, 4.2]} at={[0, 0, 0]} intensity={45} angle={0.45} penumbra={1} color="#fff1e0" shadow />
    <Spot pos={[3.6, 1.6, -2.4]} at={[0, 0.4, -1.4]} intensity={30} angle={0.45} penumbra={0.8} color="#ff9d55" />
    <Spot pos={[2.4, 0.4, 4.0]} at={[0, 0, 0]} intensity={14} angle={0.5} penumbra={1} color="#e8eef5" />
    <Spot pos={[-3.0, -1.0, -1.0]} at={[0, 0.2, -0.8]} intensity={22} angle={0.5} penumbra={0.8} color="#7fa8ff" />
    <group rotation={[0, rotY, 0]}>
      <group rotation={[0, 0, Math.PI / 2]} position={[0.38, -1.0, -SECTION_LEN]}>
        <CrossSection close={close} />
      </group>
    </group>
  </>
);

export const TestMacro: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <Stage bg="#060708" fog={['#060708', 0.06]}>
      <MacroSet />
      <CamRig pos={[0.75, 0.75, 4.2]} target={[-0.15, -0.05, -0.4]} fov={30} />
      <Post frame={frame} bloom={[0.3, 0.5, 0.9]} dof={{focus: 4.3, aperture: 0.002, maxblur: 0.004}} grade={{contrast: 0.3, vignette: 0.7}} />
    </Stage>
  );
};
