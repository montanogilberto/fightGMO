import { RULES, buttonsLabel, dirOf, hasRage, sideOf, type CharacterId, type Fight, type FightFx, type HowWon, type LastHit } from '@fgmo/shared';
import { frontOf } from '../../../game/front';

export interface FighterHud { c: CharacterId; hp: number; /** 0..1, in small steps. */ heat: number; heatUsed: boolean; rage: boolean; /** 0..100, in small steps. */ ki: number; /** Super: 0..1 of what is left. */ sup: number }
/** What the texts over the fight need, changing only when they do. */
export interface Hud {
  phase: Fight['phase']; round: number; /** Rounds that win. */ need: number; last: boolean; seconds: number; wins: [number, number]; /** By slot. */ p: FighterHud[];
  /** Slots with the big bars: [left, right]. */
  front: [number, number];
  /** The big words in the middle. */
  banner: { kind: 'round' | 'fight' | HowWon | 'winner'; who: number } | null;
  /** This player has been grabbed and can still escape. */
  grabbed: boolean;
  /** Brawl: this player is out and their side goes on. */
  out: boolean;
  data: LastHit | null;
}
const seconds = (s: Fight): number => (s.training ? -1 : Math.ceil(s.clock / 60));

export function hudOf(s: Fight, me: number): Hud {
  const total = RULES.roundSeconds * 60;
  let banner: Hud['banner'] = null;
  if (s.phase === 'intro' && !s.training && s.t < RULES.intro - 24) banner = { kind: 'round', who: 0 };
  else if (s.phase === 'fight' && !s.training && total - s.clock < 48) banner = { kind: 'fight', who: 0 };
  else if ((s.phase === 'ko' || s.phase === 'over') && s.result) {
    const { winner, how } = s.result;
    banner = s.phase === 'ko' && (s.t > 80 || winner < 0) ? { kind: how === 'perfect' && s.t > 125 ? 'ko' : how, who: winner } : winner < 0 ? null : { kind: 'winner', who: winner };
  }
  const mine = s.p[me]!;
  const bars = s.p.map((f): FighterHud => ({ c: f.c, hp: Math.max(0, f.hp), heat: Math.ceil((f.heat / RULES.heatFrames) * 40) / 40, heatUsed: f.heatUsed, rage: hasRage(f), ki: Math.floor(f.ki / 2.5) * 2.5, sup: Math.ceil((f.sup / RULES.superFrames) * 40) / 40 }));
  return {
    phase: s.phase, round: s.round, need: s.need, last: s.wins[0] === s.need - 1 && s.wins[1] === s.need - 1, seconds: seconds(s), wins: [...s.wins], p: bars, front: frontOf(s, me),
    banner, grabbed: mine.st === 'grabbed' && mine.t <= RULES.throwBreakWindow, out: s.p.length > 2 && s.phase === 'fight' && mine.hp <= 0, data: s.training ? s.last && { ...s.last } : null,
  };
}

export type Say = 'counter' | 'punish' | 'parry' | 'break' | 'armor' | 'splat' | 'tornado' | 'heat' | 'rage' | 'tech' | 'super' | 'beam';
export interface Callout { id: number; say: Say; side: 0 | 1 }
const SAID: readonly string[] = ['parry', 'break', 'armor', 'splat', 'tornado', 'heat', 'rage', 'tech', 'super', 'beam'];

export function calloutOf(e: FightFx, s: Fight | null): Omit<Callout, 'id'> | null {
  const side = sideOf(e.who);
  if (e.k === 'hit') {
    if (s?.last?.frame === e.f && s.last.result === 'punish') return { say: 'punish', side };
    return e.counter ? { say: 'counter', side } : null;
  }
  // A wall splat is the merit of the other one.
  return SAID.includes(e.k) ? { say: e.k as Say, side: (e.k === 'splat' ? 1 - side : side) as 0 | 1 } : null;
}

export interface Pressed { id: number; dir: string; buttons: string; frames: number }
const GLYPH: Record<string, string> = { n: '·', f: '→', b: '←', u: '↑', d: '↓', uf: '↗', ub: '↖', df: '↘', db: '↙' };
/** The last inputs of player 1, for training. */
export class InputLog {
  rows: Pressed[] = [];
  private bits = -1;
  private id = 0;
  push(bits: number): void {
    const [last, ...rest] = this.rows;
    if (bits === this.bits && last) { if (last.frames < 99) this.rows = [{ ...last, frames: last.frames + 1 }, ...rest]; return; }
    this.bits = bits;
    this.rows = [{ id: ++this.id, dir: GLYPH[dirOf(bits, 0)]!, buttons: buttonsLabel(bits & 0xf0), frames: 1 }, ...this.rows].slice(0, 9);
  }
}
