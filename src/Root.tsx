import React from 'react';
import {Composition, Still} from 'remotion';
import {Ad} from './Ad';
import {Thumbnail} from './Thumbnail';
import {TestStudio} from './winter/tests/TestStudio';
import {TestMacro} from './winter/tests/TestMacro';
import {TestStorm} from './winter/tests/TestStorm';
import {TestRoom} from './winter/tests/TestRoom';
import {FPS, TOTAL_FRAMES} from './theme';
import {WinterAd, WINTER_TOTAL} from './winter/WinterAd';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="HutteenAd9x16" component={Ad} durationInFrames={TOTAL_FRAMES} fps={FPS} width={1080} height={1920} />
    <Composition id="WinterAd" component={WinterAd} durationInFrames={WINTER_TOTAL} fps={FPS} width={1080} height={1920} defaultProps={{muted: false}} />
    <Composition id="WinterAdPreview" component={WinterAd} durationInFrames={WINTER_TOTAL} fps={FPS} width={1080} height={1920} defaultProps={{muted: true}} />
    <Still id="Thumbnail" component={Thumbnail} width={1080} height={1920} />
    <Still id="W-TestStudio" component={TestStudio} width={1080} height={1920} />
    <Still id="W-TestMacro" component={TestMacro} width={1080} height={1920} />
    <Still id="W-TestStorm" component={TestStorm} width={1080} height={1920} />
    <Still id="W-TestRoom" component={TestRoom} width={1080} height={1920} />
  </>
);
