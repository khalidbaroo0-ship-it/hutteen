import React from 'react';
import {SceneId} from '../theme';
import {S01Land} from './S01Land';
import {S02Build} from './S02Build';
import {S03Problem} from './S03Problem';
import {S04Chaos} from './S04Chaos';
import {S05Solution} from './S05Solution';
import {S06Process} from './S06Process';
import {S07Products} from './S07Products';
import {S08Map} from './S08Map';
import {S09Call} from './S09Call';
import {S10Outro} from './S10Outro';

export const SCENE_COMPONENTS: Record<SceneId, React.FC> = {
  S01Land,
  S02Build,
  S03Problem,
  S04Chaos,
  S05Solution,
  S06Process,
  S07Products,
  S08Map,
  S09Call,
  S10Outro,
};
