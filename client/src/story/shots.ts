import type { CharacterId } from '@fgmo/shared';
import { lineOf, type Chapter, type Line, type Scene } from './index';

/** Who can be in a scene: the one being played, the real cousin, and the copy (or NÉBULA). */
export type Role = 'hero' | 'cousin' | 'echo';
/** How the copy is: ready, beaten, or going out. */
export type EchoState = 'stand' | 'kneel' | 'gone';
export type Frame = 'wide' | 'close' | 'over' | 'low';
/** What is filmed while a line is said. */
export interface Shot {
  /** `signal-off`: the satellite, when its light goes out. */
  set: 'stage' | 'earth' | 'signal' | 'signal-off';
  hero: CharacterId; cousin: CharacterId; echo: CharacterId;
  cast: readonly Role[];
  /** Nobody speaks on screen when it is the narrator or the radio. */
  speaker: Role | null;
  /** The hero listens to the radio. */
  radio: boolean;
  frame: Frame;
  /** They walk to their places. */
  enter: boolean;
  state: EchoState;
  /** Changes with every line, to vary gestures. */
  take: number;
}

const roleOf = (l: Line, hero: CharacterId): Role | null => (l.who === 'narrator' || l.who === 'commander' ? null : l.echo || l.who === 'nebula' ? 'echo' : l.who === hero ? 'hero' : 'cousin');
const FRAMES: readonly Frame[] = ['close', 'over', 'low', 'over'];

/** The shots of each scene, one per line. */
export function shotsOf(scenes: readonly Scene[], hero: CharacterId, chapter: Chapter, act: 'before' | 'after'): Shot[][] {
  const cousin = chapter.as === 'cousin' ? chapter.rival : hero === 'gael' ? 'gilbertito' : 'gael';
  let take = 0;
  return scenes.map((scene, at) => {
    const lines = scene.lines.map(lineOf);
    const roles = lines.map((l) => roleOf(l, hero));
    const said = new Set<Role>(['hero']);
    for (const r of roles) if (r) said.add(r);
    const lastEcho = roles.lastIndexOf('echo');
    const beaten = act === 'after' && at === 0 && chapter.as !== 'cousin';
    if (beaten) said.add('echo');
    const cast = (['hero', 'cousin', 'echo'] as const).filter((r) => said.has(r));
    let told = 0;
    const first = lines.findIndex((l) => l.who !== 'narrator');
    return lines.map((l, i): Shot => {
      const base = { hero, cousin, echo: chapter.rival, speaker: roles[i]!, radio: l.who === 'commander', take: take++, enter: act === 'before' && i === first, state: !beaten ? 'stand' : i <= lastEcho ? 'kneel' : 'gone' } as const;
      if (l.who === 'narrator') {
        const set = act === 'after' ? 'signal-off' : (['earth', 'stage', 'signal'] as const)[i % 3]!;
        return { ...base, set, cast: [], frame: 'wide' };
      }
      // It opens showing everyone; then it goes to whoever speaks.
      return { ...base, set: 'stage', cast, frame: i === first ? 'wide' : cast.length < 2 || l.who === 'commander' ? (i % 2 ? 'close' : 'low') : FRAMES[told++ % FRAMES.length]! };
    });
  });
}
