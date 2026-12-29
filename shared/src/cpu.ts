import { BTN, currentMove, crouched, hasRage, sideOf, type Dir, type Fight } from './fight.ts';
import { FIGHTERS } from './characters.ts';
import type { Move } from './move.ts';
import { lengthOf, moveByCommand, movelist } from './moves.ts';
import { RULES } from './rules.ts';

export const LEVELS = ['easy', 'normal', 'hard'] as const;
export type CpuLevel = (typeof LEVELS)[number];

/** Screen buttons for a direction seen from the fighter. */
export function bitsFor(dir: Dir, btn: number, side: number): number {
  let b = btn;
  if (dir.includes('u')) b |= BTN.up;
  if (dir[0] === 'd') b |= BTN.down;
  if (dir.includes('f')) b |= side === 0 ? BTN.right : BTN.left;
  if (dir.includes('b')) b |= side === 0 ? BTN.left : BTN.right;
  return b;
}
const MASK: Record<string, number> = { 1: BTN.b1, 2: BTN.b2, 3: BTN.b3, 4: BTN.b4 };
export type Key = readonly [Dir, number];
const hold = (dir: Dir, n: number, btn = 0): Key[] => Array.from({ length: n }, () => [dir, btn] as const);

/** The frames of input that perform a command such as `df2`, `ff3`, `ws4` or `1,2,1`. */
export function keysFor(command: string): Key[] {
  const [first = '', ...rest] = command.split(',');
  const m = /^(ff|ws|ss|uf|ub|df|db|[fbud])?(.+)$/.exec(first)!;
  const btn = m[2]!.split('+').reduce((a, n) => a | (MASK[n] ?? 0), 0);
  const prefix = m[1] ?? '';
  const out: Key[] = prefix === 'ff' ? [...hold('f', 2), ...hold('n', 2), ...hold('f', 3), ...hold('f', 2, btn)]
    : prefix === 'ws' ? [...hold('d', 9), ...hold('n', 1), ...hold('n', 2, btn)]
      : prefix === 'ss' ? [...hold('u', 2), ...hold('n', 6), ...hold('n', 2, btn)]
        : hold((prefix || 'n') as Dir, 2, btn);
  out.push(['n', 0]);
  for (const b of rest) out.push(...hold('n', 7), ...hold('n', 2, MASK[b] ?? 0));
  return out;
}

interface Skill { /** Chance of answering an attack it can see. */ guard: number; /** Slowest attack it can't see coming. */ sight: number; punish: number; combo: number; escape: number; /** Frames it hesitates between actions, at most. */ rest: number; step: number }
const SKILL: Record<CpuLevel, Skill> = {
  easy: { guard: 0.38, sight: 24, punish: 0.15, combo: 0.25, escape: 0.15, rest: 55, step: 0.04 },
  normal: { guard: 0.66, sight: 19, punish: 0.55, combo: 0.7, escape: 0.4, rest: 26, step: 0.1 },
  hard: { guard: 0.88, sight: 15, punish: 0.92, combo: 1, escape: 0.75, rest: 9, step: 0.16 },
};

/** A rival played by the computer. It only presses buttons, with the same rules and delays as a person. */
export class Cpu {
  private plan: Key[] = [];
  private readonly skill: Skill;
  private readonly slot: number;
  private readonly random: () => number;
  /** Attack already judged, so each one is answered once. */
  private judged = '';
  private guard: 'b' | 'db' | null = null;
  private rest = 0;
  private wasBlocked = false;
  /** Last ki sphere it reacted to. */
  private sphere = -1;

  constructor(level: CpuLevel, slot: number, random: () => number = Math.random) { this.skill = SKILL[level]; this.slot = slot; this.random = random; }

  next(s: Fight): number {
    // Hit-stop swallows nothing: the plan waits, so its timing stays the one of the game.
    const me = s.p[this.slot]!;
    if (s.stop > 0 || me.stop > 0) return me.bits;
    const key = s.phase === 'fight' && (me.hp > 0 || s.p.length === 2) ? this.think(s) : this.reset();
    return bitsFor(key[0], key[1], sideOf(this.slot)) | (s.p.length > 2 && this.crowded(s) ? BTN.swap : 0);
  }

  /** Brawl: another rival is right here and the one they were looking at is not. Takes a moment to notice. */
  private crowded(s: Fight): boolean {
    const me = s.p[this.slot]!;
    const far = (j: number) => Math.hypot(s.p[j]!.x - me.x, s.p[j]!.z - me.z);
    return far(me.foe) > 1.5 && s.p.some((f, j) => sideOf(j) !== sideOf(this.slot) && j !== me.foe && f.hp > 0 && far(j) < 1.2) && this.chance(0.08);
  }

  private reset(): Key { this.plan = []; this.guard = null; this.judged = ''; this.rest = 10; return ['n', 0]; }
  private chance(p: number): boolean { return this.random() < p; }
  private pick<T>(list: readonly T[]): T { return list[Math.floor(this.random() * list.length)]!; }
  private do(command: string): Key { this.plan = keysFor(command); return this.plan.shift()!; }

  private think(s: Fight): Key {
    const me = s.p[this.slot]!; const foe = s.p[me.foe]!;
    const { skill } = this;
    const { tactics } = FIGHTERS[me.c];
    const d = Math.hypot(me.x - foe.x, me.z - foe.z);
    const has = (cmd: string) => moveByCommand(me.c, cmd) !== undefined;
    const theirs = currentMove(foe);

    if (me.st === 'grabbed') {
      if (me.t === 12 && this.chance(skill.escape)) { const e = currentMove(foe)?.escape ?? foe.kind; return ['n', e === 'throwL' || e === '1' ? BTN.b1 : e === 'throwR' || e === '2' ? BTN.b2 : BTN.b1 | BTN.b2]; }
      return ['n', 0];
    }
    if (me.st === 'air' && me.y < 0.35 && me.vy < 0 && me.since > 12 && this.chance(skill.escape * 0.15)) return [this.pick(['n', 'u', 'd'] as const), BTN.b1];
    if (me.st === 'down') {
      this.plan = [];
      if (me.t < 14 + this.rest) return ['n', 0];
      this.rest = Math.floor(this.random() * skill.rest);
      return this.pick([['u', 0], ['u', 0], ['b', 0], ['f', 0], ['n', BTN.b1], ['n', BTN.b2], ['n', BTN.b3], ['n', BTN.b4]] as const);
    }

    // Defence: each attack is judged once, when it could be seen.
    if (theirs && foe.st === 'attack' && d < theirs.reach + theirs.fwd + 0.7) {
      const id = `${s.round}:${s.f - foe.mf - 0}:${theirs.id}`;
      const fresh = this.judged.split(':')[2] !== theirs.id || foe.mf < 3;
      if (foe.mf >= 3 && fresh && this.guard === null && foe.mf <= theirs.i && this.judged !== theirs.id + s.round) {
        this.judged = id;
        if (this.chance(skill.guard) && me.st !== 'attack') {
          // Fast lows can't be seen: they are guessed.
          const low = theirs.h === 'l' && (theirs.i >= skill.sight || this.chance(skill.guard * 0.35));
          if (theirs.unblockable || (!theirs.homing && theirs.i >= skill.sight && this.chance(skill.step))) { this.plan = [...hold(this.pick(['u', 'd'] as const), 2), ...hold('n', 12)]; } else if (theirs.h === 't') { this.plan = hold('d', 14); } else { this.guard = low ? 'db' : 'b'; this.plan = []; }
        }
      }
    } else if (!theirs) this.judged = '';
    if (me.st === 'block') this.wasBlocked = true;
    if (this.guard) {
      if (theirs && foe.st === 'attack' && foe.mf < theirs.i + theirs.a && !foe.done) return [this.guard, 0];
      if (me.st === 'block') {
        // Keep the guard while the string goes on.
        const following = theirs && Object.keys(theirs.next).length > 0 && foe.nx;
        if (me.stun > 2 || following) return [theirs?.h === 'l' && !foe.done ? 'db' : 'b', 0];
      }
      this.guard = null;
    }

    // Ki spheres: guard, step aside or duck as they arrive.
    const shot = s.shots.find((o) => sideOf(o.by) !== sideOf(this.slot) && o.n !== this.sphere && Math.hypot(o.x - me.x, o.z - me.z) < 1.9);
    if (shot && me.st !== 'attack') {
      this.sphere = shot.n;
      if (this.chance(skill.guard)) this.plan = this.chance(skill.step * 2) ? [...hold(this.pick(['u', 'd'] as const), 2), ...hold('n', 10)] : this.chance(0.3) ? hold('d', 14) : hold('b', 14);
    }
    // Nobody charges with the rival on top of him.
    if (me.st === 'power' && me.kind === 'charge' && d < 2.1 && this.chance(skill.guard)) this.plan = [];

    if (me.st === 'attack' && this.plan.length === 0) return ['n', 0];
    if (this.plan.length > 0) return this.plan.shift()!;

    // Offence.
    const recovering = theirs && foe.st === 'attack' && foe.mf >= theirs.i + theirs.a ? lengthOf(theirs) - foe.mf : 0;
    if (recovering >= 10 && d < 1.7 && (this.wasBlocked || recovering > 14)) {
      this.wasBlocked = false;
      if (this.chance(skill.punish)) return this.do(recovering >= 15 && d < 1.55 ? 'df2' : recovering >= 12 && d > 1.5 ? 'df4' : tactics.punish);
    }
    this.wasBlocked = false;

    if (foe.st === 'air' || foe.st === 'splat' || foe.st === 'crumple') {
      if (foe.kind === 'slide' || !this.chance(skill.combo * 0.6)) return d > 1.3 ? ['f', 0] : ['n', 0];
      if (d > 1.75) return this.do(foe.y > 0.6 || foe.vy > 0 ? (foe.combo.torn ? tactics.chaseLate : tactics.chase) : 'df4');
      if (foe.y > 1.5 && foe.vy > 0) return ['f', 0];
      if (!foe.combo.torn && foe.combo.air >= 2) return this.do(tactics.tornado);
      if (foe.combo.air >= 5) return this.do(tactics.ender);
      return this.do(this.pick(tactics.juggle));
    }
    if (foe.st === 'down' || foe.st === 'getup') {
      if (d > 1.6) return ['f', 0];
      if (foe.st === 'down' && !foe.combo.floor && this.chance(0.03 * skill.guard)) return this.do('d4');
      if (this.chance(0.02)) return this.do(this.pick(['df1', 'd4', 'df2', '1+3']));
      return ['n', 0];
    }

    if (this.rest > 0) { this.rest--; return [this.chance(skill.guard * 0.5) || s.f % 40 < 20 ? 'b' : 'n', 0]; }
    this.rest = Math.floor(this.random() * skill.rest);

    if (hasRage(me) && d < 2 && this.chance(0.12 + 0.2 * skill.punish)) return this.do('df1+2');
    if (me.heat > 0 && me.heat < 240 && d < 2.2 && this.chance(0.3)) return this.do('2+3');
    if (!me.heatUsed && d < 1.9 && me.hp < RULES.hp * 0.6 && this.chance(0.15)) return this.do('2+3');

    if (d > 2.4) {
      const roll = this.random();
      if (me.ki >= RULES.ki && me.sup === 0 && roll < 0.5) return this.do('3+4');
      if (me.ki >= 50 && roll < 0.14 + 0.1 * skill.punish) return this.do('u3+4');
      if (me.ki >= 15 && roll < 0.36) return this.do('d3+4');
      if (me.ki < RULES.ki && d > 3 && roll < 0.6) { this.plan = hold('n', 45, BTN.b3 | BTN.b4); return this.plan.shift()!; }
    }
    if (d > 2.6) return this.approach(this.pick(['dash', 'dash', 'walk', 'step']));
    if (d > 1.75) {
      const far = ['ff2', 'ff3', 'ff4', 'f2', 'f3', 'df3', '3', 'db4', 'dash', 'dash', 'walk', 'back', 'step'].filter((x) => !/\d/.test(x) || has(x));
      const what = this.pick(far);
      return /\d/.test(what) ? this.do(what) : this.approach(what);
    }
    const roll = this.random();
    if (roll < skill.step) return this.approach('step');
    if (roll < skill.step + 0.12) return this.approach('back');
    const near = crouched(foe) ? ['df2', 'df1', 'uf4', 'b4', 'b3', 'df4'] : ['1,2', '1', 'df1', 'df1,2', 'df1,4', 'd4', 'db3', 'df3', 'db4', '1+3', '2+4', '4', '3', 'df4', 'd1', 'b1', 'b2', 'df2', this.pick(this.strings(me.c))];
    return this.do(this.pick(near.filter((x) => has(x.split(',')[0]!))));
  }

  private strings(c: Parameters<typeof movelist>[0]): string[] { return movelist(c).filter((m) => m.hits.length > 1).map((m) => m.cmd); }

  private approach(how: string): Key {
    this.plan = how === 'dash' ? [...hold('f', 2), ...hold('n', 2), ...hold('f', 12)]
      : how === 'walk' ? hold('f', 24)
        : how === 'back' ? [...hold('b', 2), ...hold('n', 2), ...hold('b', 14)]
          : [...hold(this.pick(['u', 'd'] as const), 2), ...hold('n', 14)];
    return this.plan.shift()!;
  }
}

/** Used by the training screen: how fast, and how safe if it is blocked. */
export const isPunishable = (m: Move): boolean => m.blk <= -10;
