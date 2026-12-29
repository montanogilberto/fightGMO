import type { CharacterId, StageId } from '@fgmo/shared';
import jungle from '../assets/stages/jungle.jpg';
import rooftop from '../assets/stages/rooftop.jpg';
import volcano from '../assets/stages/volcano.jpg';
import { chaman } from '../fighters/chaman';
import { gael } from '../fighters/gael';
import { gilbertito } from '../fighters/gilbertito';
import { trol } from '../fighters/trol';
import type { Lang } from '../i18n/strings';
import type { Pose } from './pose';

/** How a fighter looks. What they can do is in shared/src/fighters. */
export interface Character {
  name: string; short: string; portrait: string;
  /** A .glb with the bones of `BONES` (rig.ts). The material called `Team` takes the colour of the side. */
  model: string;
  /** One line under the name. */
  style: Readonly<Record<Lang, string>>;
  /** Pose of the winner. */
  win: Pose;
}
export const ROSTER: Readonly<Record<CharacterId, Character>> = { gael, gilbertito, trol, chaman };
/** Photographs of the game itself: `npx tsx e2e/run.ts previews` takes them again. */
export const STAGE_ART: Readonly<Record<StageId, string>> = { jungle, volcano, rooftop };
