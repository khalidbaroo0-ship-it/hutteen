import React from 'react';
import {useCurrentFrame} from 'remotion';
import {HeroWindow, HeroWindowProps, WIN} from '../three/HeroWindow';
import {CamRig, Post, SoftboxEnv} from '../three/Post';
import {Cyclorama, LightShaft, Spot, Stage} from '../three/Stage';

// Hero window alone in a dark studio: glossy floor reflection, soft key, warm/cool rims, backdrop halo
export const StudioSet: React.FC<{frame: number; rotY: number; win?: HeroWindowProps}> = ({frame, rotY, win = {}}) => {
  const lift = 0.22; // window floats a hand above the floor
  const floorY = -WIN.H / 2 - lift;
  return (
    <>
      <SoftboxEnv kind="studio" />
      <ambientLight intensity={0.04} />
      <Spot pos={[-2.6, 3.6, 4.4]} at={[0, -0.1, 0]} intensity={90} angle={0.4} penumbra={1} color="#fff3e4" shadow />
      <Spot pos={[3.2, 2.0, -2.4]} at={[0.3, 0, 0]} intensity={55} angle={0.5} penumbra={0.8} color="#ffa463" />
      <Spot pos={[-3.4, 1.2, -2.6]} at={[-0.3, 0.2, 0]} intensity={60} angle={0.5} penumbra={0.8} color="#86b2ff" />
      <Spot pos={[0, 2.6, 1.6]} at={[0.5, 0.6, -3.8]} intensity={200} angle={0.3} penumbra={1} color="#b9c6d6" />
      <Spot pos={[0.5, 5, 0.8]} at={[0, floorY, 0.3]} intensity={30} angle={0.5} penumbra={1} color="#ffffff" />
      <group rotation={[0, rotY, 0]}>
        <HeroWindow {...win} />
        {/* mirrored copy under the glossy floor = clean product reflection */}
        <group position={[0, floorY * 2, 0]} scale={[1, -1, 1]}>
          <HeroWindow {...win} />
        </group>
      </group>
      <Cyclorama y={floorY - 0.001} z0={-3.2} color="#3a3e44" />
      <mesh rotation-x={-Math.PI / 2} position={[0, floorY, 3.4]} receiveShadow>
        <planeGeometry args={[40, 13.2]} />
        <meshPhysicalMaterial color="#0c0d0f" roughness={0.3} clearcoat={0.8} clearcoatRoughness={0.15} transparent opacity={0.86} />
      </mesh>
      <LightShaft from={[-2.6, 3.6, 4.4]} to={[0.1, floorY, -0.2]} r0={0.04} r1={1.3} intensity={0.035} />
    </>
  );
};

export const TestStudio: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <Stage bg="#07080a" fog={['#07080a', 0.05]}>
      <StudioSet frame={frame} rotY={-0.62} />
      <CamRig pos={[0.7, -0.35, 7.0]} target={[0, -0.2, 0]} fov={25} />
      <Post frame={frame} bloom={[0.28, 0.5, 0.92]} exposure={1.0} grade={{contrast: 0.32, vignette: 0.65, shadowTint: [-0.012, 0, 0.022], highTint: [0.028, 0.012, -0.018]}} />
    </Stage>
  );
};
