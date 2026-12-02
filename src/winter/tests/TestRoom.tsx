import React from 'react';
import {useCurrentFrame} from 'remotion';
import {CamRig, Post, SoftboxEnv} from '../three/Post';
import {OutsideView, Room3D, WIN_Y} from '../three/Room3D';
import {Stage} from '../three/Stage';
import {StormSky} from '../three/Weather';

export const RoomSet: React.FC<{frame: number; variant: 'cold' | 'warm'; flash?: number}> = ({frame, variant, flash = 0}) => (
  <>
    <SoftboxEnv kind={variant === 'warm' ? 'warm' : 'storm'} intensity={variant === 'warm' ? 0.12 : 0.2} glass={0.25} />
    <StormSky frame={frame} flash={flash} top="#060c16" bottom="#20324a" />
    <ambientLight intensity={variant === 'warm' ? 0.05 : 0.04} color={variant === 'warm' ? '#ffcf9a' : '#8aa4cc'} />
    <Room3D variant={variant} frame={frame} flash={flash} />
    <OutsideView frame={frame} flash={flash} />
  </>
);

export const TestRoom: React.FC = () => {
  const frame = useCurrentFrame() + 30;
  return (
    <Stage bg="#05070b">
      <RoomSet frame={frame} variant="warm" />
      <CamRig pos={[0.1, 1.55, 5.45]} target={[0.05, 1.2, 0]} fov={58} />
      <Post frame={frame} bloom={[0.4, 0.6, 0.85]} exposure={0.95} grade={{contrast: 0.32, saturation: 1.05, vignette: 0.7, shadowTint: [0.0, -0.005, 0.02], highTint: [0.05, 0.02, -0.03]}} />
    </Stage>
  );
};
