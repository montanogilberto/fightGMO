import type { CharacterId } from './characters.ts';
import type { Height, Move } from './move.ts';
import { lengthOf, moveByCommand, moveOf } from './moves.ts';
import { RULES } from './rules.ts';

/**
 * The whole fight as a deterministic simulation of 60 steps per second. The state is plain data and `step` only
 * depends on it and on the inputs, so the same code runs against the computer, on the server, and again in the
 * browser to predict an online match (see client/src/net/Rollback.ts).
 *
 * There are two sides. Even slots fight on side 0 (blue) and odd ones on side 1 (red): a duel is slots 0 and 1, and a
 * brawl ("campal") has up to MAX_TEAM on each side. Everyone looks at one rival, their `foe`, and moves around them.
 */

export const sideOf = (slot: number): 0 | 1 => (slot % 2 === 0 ? 0 : 1);

/** One frame of input. Directions are those of the screen: side 0 is always on the left. `swap`: another rival, in a brawl. */
export const BTN = { left: 1, right: 2, up: 4, down: 8, b1: 16, b2: 32, b3: 64, b4: 128, swap: 256 } as const;
const BUTTONS = 0xf0;
/** Direction seen from the fighter: forward, back, up, down. */
export type Dir = 'n' | 'f' | 'b' | 'u' | 'd' | 'uf' | 'ub' | 'df' | 'db';

export type Stance =
  | 'idle' | 'forward' | 'back' | 'crouch' | 'dash' | 'backdash' | 'step' | 'jump' | 'attack' | 'block' | 'stun'
  | 'air' | 'splat' | 'crumple' | 'down' | 'getup' | 'grab' | 'grabbed' | 'ko' | 'win' | 'power';

export interface Combo { hits: number; /** Hits in the air, which are the ones that scale. */ air: number; dmg: number; torn: boolean; wall: boolean; burst: boolean; /** Already hit on the ground. */ floor: boolean }
interface Buffer { btn: number; dir: Dir; ctx: '' | 'ff' | 'ss' | 'ws'; /** Frames left. */ t: number }

export interface Fighter {
  c: CharacterId;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  /** Unit vector of where they look. */
  fx: number; fz: number;
  st: Stance;
  /** Frames in this state. */
  t: number;
  /** Frames left of block, stun, splat or crumple. */
  stun: number;
  /** Crouching while blocking or stunned. */
  low: boolean;
  /** Detail of the state: side of a step, kind of getting up, height of the last hit... */
  kind: string;
  mv: string | null;
  mf: number;
  /** This move already connected. */
  done: boolean;
  /** Next move of the string. */
  nx: string | null;
  hp: number;
  heat: number; heatUsed: boolean; rageUsed: boolean;
  /** Energy of the powers, and frames left of Super. */
  ki: number; sup: number;
  /** The combo this fighter is receiving. */
  combo: Combo;
  bits: number; dir: Dir; dirT: number;
  tapF: number; tapB: number;
  /** Movement asked for, and frames it stays valid. */
  want: '' | 'dash' | 'backdash' | 'in' | 'out'; wantT: number;
  /** A button was pressed during this up or down, so releasing it is not a sidestep. */
  tapUsed: boolean;
  /** Frames left in which an attack counts as "while standing up". */
  ws: number;
  /** Frames since the last button. */
  since: number;
  buf: Buffer | null;
  /** What started the current move, to turn 1 into 1+2 when the second button arrives a moment later. */
  src: Buffer | null;
  /** Buttons pressed to escape a throw, and frames since the first. */
  esc: number; escT: number;
  /** Slot of the rival they are looking at. */
  foe: number;
  /** Brawl: asked for another rival; frames in which that choice is respected; hit-stop of this fighter alone. */
  swap: boolean; lock: number; stop: number;
}

/** A ki sphere in flight, thrown by slot `by`. `n` tells it from the others. */
export interface Shot { n: number; by: number; x: number; y: number; z: number; fx: number; fz: number }

export type Phase60 = 'intro' | 'fight' | 'ko' | 'over';
export type HowWon = 'ko' | 'perfect' | 'time' | 'double';
export interface LastHit { by: number; move: string; result: 'hit' | 'counter' | 'block' | 'punish'; adv: number | null; dmg: number; frame: number }

export interface Fight {
  f: number;
  phase: Phase60;
  /** Frames left of the phase. */
  t: number;
  round: number;
  /** Frames left in the round. */
  clock: number;
  /** Rounds won by each side. */
  wins: [number, number];
  /** Hit-stop of a duel: both freeze while it lasts. In a brawl only those involved do (`Fighter.stop`). */
  stop: number;
  /** `winner`: side, or -1. */
  result: { winner: number; how: HowWon } | null;
  /** By slot; always as many on each side. */
  p: [Fighter, Fighter, ...Fighter[]];
  shots: Shot[];
  last: LastHit | null;
  /** 0: a match. Training: 1 = health comes back; 2 = health stays under the Rage line. */
  training: 0 | 1 | 2;
  /** Rounds that win the match. */
  need: number;
  /** The last rival of the story: player 1 starts every round in Heat. */
  charged: boolean;
}

export type FightFx = { f: number; who: number; x: number; y: number; z: number } & (
  | { k: 'hit'; power: 0 | 1 | 2; counter: boolean; height: Height; dmg: number; /** Slot of who was hit. */ to: number }
  | { k: 'block' | 'armor' | 'parry' | 'break' | 'splat' | 'land' | 'tech' | 'heat' | 'rage' | 'grab' | 'tornado' | 'round' | 'fight' | 'ko' | /** Knocked out, but their side goes on. */ 'out' | 'swing' | 'step' | 'charge' | 'super' | 'blast' | 'beam' | 'clash' }
);
type FxKind = Exclude<FightFx['k'], 'hit'>;

const noCombo = (): Combo => ({ hits: 0, air: 0, dmg: 0, torn: false, wall: false, burst: false, floor: false });
/** `team`: how many on each side. They line up in front of their first rival. */
function newFighter(c: CharacterId, slot: number, team: number): Fighter {
  const s = sideOf(slot) === 0 ? 1 : -1;
  const row = Math.floor(slot / 2) - (team - 1) / 2;
  return {
    c, x: (-s * RULES.startDistance) / 2, y: 0, z: row * RULES.lineGap, vx: 0, vy: 0, vz: 0, fx: s, fz: 0, st: 'idle', t: 0, stun: 0, low: false, kind: '', mv: null, mf: 0, done: false, nx: null,
    hp: RULES.hp, heat: 0, heatUsed: false, rageUsed: false, ki: RULES.kiStart, sup: 0, combo: noCombo(), bits: 0, dir: 'n', dirT: 0, tapF: 0, tapB: 0, want: '', wantT: 0, tapUsed: false, ws: 0, since: 99, buf: null, src: null, esc: 0, escT: 0,
    foe: slot ^ 1, swap: false, lock: 0, stop: 0,
  };
}
const lineUp = (who: readonly CharacterId[]) => who.map((c, slot) => newFighter(c, slot, who.length / 2)) as Fight['p'];
export const newFight = (a: CharacterId, b: CharacterId, training: Fight['training'] = 0): Fight => newBrawl([a, b], training);
/** N against N. `who`: characters by slot, so the sides alternate. */
export function newBrawl(who: readonly CharacterId[], training: Fight['training'] = 0): Fight {
  if (who.length < 2 || who.length % 2 !== 0) throw new Error('a fight needs as many fighters on each side');
  return { f: 0, phase: 'intro', t: training ? 40 : RULES.intro, round: 1, clock: RULES.roundSeconds * 60, wins: [0, 0], stop: 0, result: null, p: lineUp(who), shots: [], last: null, training, need: RULES.roundsToWin, charged: false };
}
/** Applies what is special about a fight, before it starts. */
export function setTerms(s: Fight, need: number, charged: boolean): void { s.need = need; s.charged = charged; charge(s); }
function charge(s: Fight): void { if (s.charged) { s.p[1].heat = RULES.heatFrames; s.p[1].heatUsed = true; } }
/** The state is plain data without cycles, so this is all a copy takes. */
function copy<T>(v: T): T {
  if (Array.isArray(v)) return v.map(copy) as T;
  if (typeof v !== 'object' || v === null) return v;
  const out = {} as Record<string, unknown>;
  for (const k in v) out[k] = copy(v[k]);
  return out as T;
}
export const cloneFight = (s: Fight): Fight => copy(s);
export const hasRage = (f: Fighter): boolean => f.hp > 0 && f.hp <= RULES.rageHp && !f.rageUsed;
/** What the state of a fighter adds to the damage. */
const strength = (f: Fighter): number => (hasRage(f) ? RULES.rageDamage : 1) * (f.sup > 0 ? RULES.superDamage : 1);
/** How far an attack gets on this frame: the wave takes some to cross the ring. */
export const reachOf = (f: Fighter, m: Move): number => (m.special === 'beam' ? Math.min(m.reach, RULES.beamFrom + Math.max(0, f.mf - m.i) * RULES.beamGrow) : m.reach);
export const currentMove = (f: Fighter): Move | null => (f.mv ? moveOf(f.c, f.mv) : null);

// ------------------------------------------------------------------ input

export function dirOf(bits: number, side: number): Dir {
  const lr = ((bits & BTN.right) ? 1 : 0) - ((bits & BTN.left) ? 1 : 0);
  const h = side === 0 ? lr : -lr;
  const v = ((bits & BTN.up) ? 1 : 0) - ((bits & BTN.down) ? 1 : 0);
  return ((v > 0 ? 'u' : v < 0 ? 'd' : '') + (h > 0 ? 'f' : h < 0 ? 'b' : '') || 'n') as Dir;
}
const down = (d: Dir) => d[0] === 'd';

function readInput(f: Fighter, bits: number, side: number): void {
  const pressed = bits & BUTTONS & ~f.bits;
  const prev = f.dir;
  const dir = dirOf(bits, side);
  if (bits & BTN.swap & ~f.bits) f.swap = true;
  f.bits = bits;
  if (dir !== prev) {
    if (dir === 'f' && prev === 'n') { if (f.tapF > 0) { f.want = 'dash'; f.wantT = 6; f.tapF = 0; } else f.tapF = RULES.tapWindow; f.tapB = 0; }
    // After cancelling a backdash into a crouch, one more tap is enough: the Korean backdash.
    if (dir === 'b' && (prev === 'n' || prev === 'db')) {
      if (f.tapB > 0) { f.want = 'backdash'; f.wantT = 6; f.tapB = prev === 'db' ? RULES.tapWindow : 0; } else if (prev === 'n') f.tapB = RULES.tapWindow;
      f.tapF = 0;
    }
    if (dir === 'n' && (prev === 'u' || prev === 'd') && f.dirT < RULES.holdFrames && !f.tapUsed) { f.want = prev === 'u' ? 'in' : 'out'; f.wantT = 6; }
    if (dir === 'u' || dir === 'd') f.tapUsed = false;
    f.dir = dir; f.dirT = 0;
  } else f.dirT++;
  if (!pressed) { f.since++; return; }
  f.tapUsed = true;
  if (f.buf && f.since < RULES.chord) f.buf.btn |= pressed;
  else {
    const forward = dir === 'f' || dir === 'df' || dir === 'uf';
    const ctx = (f.st === 'dash' || f.want === 'dash') && forward ? 'ff' : f.st === 'step' ? 'ss' : !down(dir) && (f.st === 'crouch' || f.ws > 0) ? 'ws' : '';
    f.buf = { btn: pressed, dir, ctx, t: RULES.buffer };
  }
  f.since = 0;
}

const NAMES: readonly [number, string][] = [[BTN.b1, '1'], [BTN.b2, '2'], [BTN.b3, '3'], [BTN.b4, '4']];
export const buttonsLabel = (btn: number): string => NAMES.filter(([b]) => btn & b).map(([, n]) => n).join('+');
const POWER = '3+4';
const FALLBACK: Record<Dir, readonly string[]> = { n: [''], f: ['f', ''], b: ['b', ''], u: ['u', 'uf', ''], d: ['d', 'df', ''], uf: ['uf', 'u', ''], ub: ['ub', 'u', 'uf', ''], df: ['df', 'd', ''], db: ['db', 'd', ''] };

/** The move that a press means for this fighter, from the most specific command to the plainest. */
export function findMove(f: Fighter, b: Pick<Buffer, 'btn' | 'dir' | 'ctx'>): Move | null {
  const label = buttonsLabel(b.btn);
  if (label === '2+3') {
    if (f.heat > 0) return moveByCommand(f.c, 'heat')!;
    if (!f.heatUsed) return moveByCommand(f.c, '2+3')!;
  }
  if (label === '1+2' && (b.dir === 'df' || b.dir === 'd') && hasRage(f)) return moveByCommand(f.c, 'df1+2')!;
  if (label === POWER) {
    for (const d of FALLBACK[b.dir]) { const m = d && moveByCommand(f.c, d + label); if (m) return m.ki <= f.ki ? m : null; }
    return null;
  }
  const prefixes = b.ctx ? [b.ctx, ...FALLBACK[b.dir]] : FALLBACK[b.dir];
  const tries = prefixes.map((d) => d + label);
  const single = label[0]!;
  if (label.length > 1) tries.push(...prefixes.map((d) => d + single));
  for (const cmd of tries) {
    const m = moveByCommand(f.c, cmd);
    if (m && m.special === null) return m;
  }
  return null;
}

/** 3+4 without a move of its own, or without the ki for it: charge. With the bar full: Super. */
function powerOf(f: Fighter, b: Pick<Buffer, 'btn' | 'dir' | 'ctx'>): 'charge' | 'super' | null {
  if (buttonsLabel(b.btn) !== POWER || findMove(f, b)) return null;
  return f.ki < RULES.ki ? 'charge' : f.sup > 0 ? null : 'super';
}

// ------------------------------------------------------------------ states

function enter(f: Fighter, st: Stance, kind = ''): void {
  f.st = st; f.t = 0; f.kind = kind;
  f.mv = f.nx = f.src = null; f.mf = 0;
}
const FREE: readonly Stance[] = ['idle', 'forward', 'back', 'crouch'];
/** Can start something new right now. */
const isFree = (f: Fighter): boolean => FREE.includes(f.st) || (f.st === 'step' && f.t >= RULES.stepCancel) || (f.st === 'dash' && f.t >= 3) || (f.st === 'backdash' && f.t >= 10);
const recover = (f: Fighter): void => { enter(f, 'idle'); f.combo = noCombo(); f.low = false; f.vx = f.vz = 0; };

function startMove(f: Fighter, m: Move, src: Buffer | null): void {
  enter(f, 'attack');
  f.mv = m.id; f.mf = 0; f.done = false; f.src = src; f.buf = null; f.ws = 0; f.want = ''; f.vx = f.vz = 0;
}

export function crouched(f: Fighter): boolean {
  if (f.st === 'crouch') return f.t >= 2;
  if (f.st === 'block' || f.st === 'stun') return f.low;
  const c = currentMove(f)?.crush;
  return c?.kind === 'h' && f.mf >= c.from && f.mf <= c.to;
}
const overLows = (f: Fighter): boolean => { const c = currentMove(f)?.crush; return f.y > 0.25 || (c?.kind === 'l' && f.mf >= c.from && f.mf <= c.to); };

/** Highs and mids are blocked holding back; lows, holding down-back. Someone already blocking keeps blocking. */
function blocks(f: Fighter, m: Move): boolean {
  if (m.unblockable || m.h === 't') return false;
  const blocking = f.st === 'block';
  if (!blocking && !FREE.includes(f.st) && !(f.st === 'step' && f.t >= RULES.stepCancel) && !(f.st === 'getup' && f.t >= 16)) return false;
  return m.h === 'l' ? f.dir === 'db' || (blocking && down(f.dir)) : f.dir === 'b' || (blocking && !down(f.dir));
}

/** Whether a point is in front of a fighter, up to `reach` away and `width` to the sides. */
function within(f: Fighter, at: { x: number; z: number }, reach: number, width: number): boolean {
  const dx = at.x - f.x; const dz = at.z - f.z;
  const along = dx * f.fx + dz * f.fz;
  return along >= -0.2 && along <= reach && Math.abs(dx * f.fz - dz * f.fx) <= width;
}
/** Whether an attack that gets there would touch this fighter, for its height and what he is doing. */
function open(def: Fighter, m: Move): boolean {
  if (def.st === 'grab' || def.st === 'grabbed' || def.st === 'ko' || def.st === 'win' || (def.st === 'getup' && def.t < 16) || (def.st === 'power' && def.kind === 'super')) return false;
  if (def.st === 'down') return m.ground && !def.combo.floor;
  if (def.st === 'air' || def.st === 'splat' || def.st === 'crumple') return m.h !== 't' && !(def.st === 'air' && def.kind === 'slide') && def.y < (m.h === 'l' ? 0.6 : 2);
  if (m.h === 't') return def.y < 0.05 && def.st !== 'block' && def.st !== 'stun' && !crouched(def);
  if (m.h === 'h') return !crouched(def);
  if (m.h === 'l') return !overLows(def);
  return true;
}

class Step {
  readonly fx: FightFx[] = [];
  private readonly s: Fight;
  /** More than two fighters. */
  private readonly many: boolean;
  constructor(s: Fight) { this.s = s; this.many = s.p.length > 2; }

  say(k: FxKind, who: number, at: { x: number; y: number; z: number } = this.s.p[who]!): void { this.fx.push({ k, f: this.s.f, who, x: at.x, y: at.y, z: at.z }); }

  run(inputs: readonly number[]): void {
    const { s } = this;
    s.f++;
    const quiet = s.phase !== 'fight';
    // During the intro only blocking and buffered buttons are kept, so nobody loses the first press.
    s.p.forEach((f, i) => readInput(f, quiet ? 0 : inputs[i] ?? 0, sideOf(i)));
    if (s.stop > 0) { s.stop--; return; }
    if (s.phase === 'over') { for (const f of s.p) f.t++; return; }
    if (s.phase === 'intro') {
      if (s.t === (s.training ? 40 : RULES.intro) - 1) this.say('round', 0);
      for (const f of s.p) f.t++;
      if (--s.t <= 0) { s.phase = 'fight'; this.say('fight', 0); }
      return;
    }
    s.p.forEach((f, i) => this.advance(f, i));
    this.separate();
    this.hits();
    if (s.phase === 'fight') this.referee();
    else if (--s.t <= 0) this.nextRound();
  }

  private foe(f: Fighter): Fighter { return this.s.p[f.foe]!; }
  /** Freezes whoever took part in a hit. */
  private freeze(frames: number, ...who: Fighter[]): void { if (this.many) for (const f of who) f.stop = frames; else this.s.stop = frames; }

  /** Brawl: which rival to look at. The one asked for, or somebody much closer, or another when this one is out. */
  private aim(f: Fighter, i: number): void {
    if (f.lock > 0) f.lock--;
    if (!isFree(f)) return;
    const { p } = this.s;
    const rivals = p.map((_, j) => j).filter((j) => sideOf(j) !== sideOf(i) && p[j]!.hp > 0);
    if (rivals.length === 0) return;
    if (f.swap) {
      f.swap = false; f.lock = RULES.lockFrames;
      f.foe = rivals.find((j) => j > f.foe) ?? rivals[0]!;
      return;
    }
    const far = (j: number) => Math.hypot(p[j]!.x - f.x, p[j]!.z - f.z);
    const near = rivals.reduce((a, b) => (far(b) < far(a) ? b : a));
    if (this.foe(f).hp <= 0) { f.foe = near; f.lock = 0; } else if (f.lock === 0 && far(f.foe) > RULES.switchFrom && far(near) + RULES.switchMargin < far(f.foe)) f.foe = near;
  }

  /** Looks at the rival. `limit`: at most this many radians. */
  private face(f: Fighter, limit = Math.PI): void {
    const r = this.foe(f);
    const dx = r.x - f.x; const dz = r.z - f.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.01) return;
    const a = Math.atan2(f.fx * dz - f.fz * dx, f.fx * dx + f.fz * dz);
    const turn = Math.max(-limit, Math.min(limit, a));
    const [c, n] = [Math.cos(turn), Math.sin(turn)];
    [f.fx, f.fz] = [f.fx * c - f.fz * n, f.fx * n + f.fz * c];
  }

  private go(f: Fighter, along: number): void { f.x += f.fx * along; f.z += f.fz * along; }

  /** Sidesteps circle the rival. `side`: 1 = away from the camera. */
  private circle(f: Fighter, i: number, side: number, by: number): void {
    const r = this.foe(f);
    const d = Math.hypot(r.x - f.x, r.z - f.z);
    // Away from the camera, for side 0, is to the left of where they look; for side 1, to the right.
    const k = sideOf(i) === 0 ? side : -side;
    f.x += f.fz * by * k; f.z -= f.fx * by * k;
    const now = Math.hypot(r.x - f.x, r.z - f.z);
    if (now > 0.01) { f.x = r.x + ((f.x - r.x) * d) / now; f.z = r.z + ((f.z - r.z) * d) / now; }
  }

  private advance(f: Fighter, i: number): void {
    if (f.stop > 0) { f.stop--; return; }
    if (this.many && this.s.phase === 'fight') this.aim(f, i);
    f.t++;
    if (f.tapF > 0) f.tapF--;
    if (f.tapB > 0) f.tapB--;
    if (f.wantT > 0 && --f.wantT === 0) f.want = '';
    if (f.ws > 0) f.ws--;
    if (f.heat > 0 && this.s.phase === 'fight') f.heat--;
    if (f.sup > 0 && this.s.phase === 'fight') { f.sup--; f.ki = Math.min(RULES.ki, f.ki + RULES.superKi); }
    if (f.buf && --f.buf.t <= 0) f.buf = null;

    switch (f.st) {
      case 'attack': this.attack(f, i); return;
      case 'power': this.power(f, i); return;
      case 'block': case 'stun':
        f.x += f.vx; f.z += f.vz; f.vx *= 0.85; f.vz *= 0.85;
        if (f.st === 'block') f.low = down(f.dir);
        if (--f.stun <= 0) recover(f); else return;
        break;
      case 'crumple': if (--f.stun <= 0) this.fall(f); return;
      case 'splat': if (--f.stun <= 0) { f.vy = 0; enter(f, 'air', 'slide'); } return;
      case 'air': this.fly(f, i); return;
      case 'down': this.lie(f, i); return;
      case 'getup': {
        const long = f.kind === 'stand' ? 26 : f.kind === 'tech' ? 26 : 32;
        if (f.t < 20) { if (f.kind === 'back' || f.kind === 'tech') this.go(f, -0.05); else if (f.kind === 'fwd') this.go(f, 0.05); else if (f.kind !== 'stand') this.circle(f, i, f.kind === 'in' ? 1 : -1, 0.055); }
        this.face(f);
        if (f.t < long) return;
        recover(f);
        break;
      }
      case 'jump':
        f.y += f.vy; f.vy -= RULES.gravity * 1.25; this.go(f, f.kind === 'f' ? 0.035 : f.kind === 'b' ? -0.035 : 0);
        if (f.y > 0) return;
        f.y = f.vy = 0;
        recover(f);
        this.say('land', i);
        break;
      case 'grab': case 'grabbed': this.throwing(f, i); return;
      case 'ko': return;
      case 'win': return;
      default:
    }
    if (this.s.phase !== 'fight') {
      if (this.s.result && this.s.result.winner === sideOf(i) && this.s.t < RULES.koFrames - 60) enter(f, 'win'); else if (f.st !== 'idle') recover(f);
      return;
    }
    this.move(f, i);
  }

  /** Anyone who is not busy: attacks first, then movement. */
  private move(f: Fighter, i: number): void {
    this.face(f);
    if (isFree(f) && f.buf) {
      const power = powerOf(f, f.buf);
      if (power) { this.startPower(f, i, power); return; }
      const m = findMove(f, f.buf);
      if (m) { startMove(f, m, f.buf); this.attack(f, i); return; }
      f.buf = null;
    }
    const { dir } = f;
    if (f.st === 'backdash') {
      if (f.t >= RULES.backdashCancel && dir === 'db') { enter(f, 'crouch'); f.tapB = RULES.tapWindow; return; }
      this.go(f, -RULES.backdashSpeed * Math.max(0, 1 - f.t / RULES.backdashFrames) ** 1.2);
      if (f.t < RULES.backdashFrames) return;
      enter(f, 'idle');
    }
    if (f.st === 'dash') {
      if (f.t >= 5 && (dir[0] === 'b' || down(dir))) enter(f, 'idle');
      else {
        this.go(f, RULES.dashSpeed * (dir === 'f' ? 0.75 : Math.max(0.15, 1 - f.t / RULES.dashFrames)));
        // Holding forward keeps running.
        if (f.t < RULES.dashFrames || dir === 'f') return;
        enter(f, 'idle');
      }
    }
    if (f.st === 'step') {
      if (f.t >= RULES.stepCancel && (f.want === 'dash' || f.want === 'backdash' || dir === 'b' || down(dir)) && !(dir === 'd' && f.kind === 'out')) enter(f, 'idle');
      else {
        const walking = (dir === 'u' && f.kind === 'in') || (dir === 'd' && f.kind === 'out');
        this.circle(f, i, f.kind === 'in' ? 1 : -1, walking ? RULES.stepSpeed * 0.8 : RULES.stepSpeed * Math.max(0.1, 1.15 - f.t / RULES.stepFrames));
        if (f.t < RULES.stepFrames || walking) return;
        enter(f, 'idle');
      }
    }
    if (f.want) {
      const { want } = f;
      f.want = '';
      if (want === 'dash') { enter(f, 'dash'); return; }
      if (want === 'backdash') { enter(f, 'backdash'); return; }
      enter(f, 'step', want);
      this.say('step', i);
      return;
    }
    if (down(dir)) {
      if (f.st !== 'crouch') enter(f, 'crouch');
      this.go(f, dir === 'df' ? RULES.crouchWalk : dir === 'db' ? -RULES.crouchWalk * 0.5 : 0);
      return;
    }
    if (f.st === 'crouch' && f.t >= 6) f.ws = 10;
    if (dir[0] === 'u' && f.dirT >= (dir === 'u' ? RULES.holdFrames : 4)) { enter(f, 'jump', dir[1] ?? ''); f.vy = RULES.jumpSpeed; f.buf = null; return; }
    const next: Stance = dir === 'f' ? 'forward' : dir === 'b' ? 'back' : 'idle';
    if (f.st !== next) enter(f, next);
    if (next === 'forward') this.go(f, RULES.walkForward); else if (next === 'back') this.go(f, -RULES.walkBack);
  }

  private startPower(f: Fighter, i: number, kind: 'charge' | 'super'): void {
    enter(f, 'power', kind);
    f.buf = null; f.ws = 0; f.want = ''; f.vx = f.vz = 0;
    if (kind === 'super') f.ki = 0;
    this.say('charge', i);
  }

  /** Charging ki while the buttons are held, or turning Super. */
  private power(f: Fighter, i: number): void {
    if (this.s.phase !== 'fight') { recover(f); return; }
    this.face(f);
    if (f.kind === 'super') {
      if (f.t === RULES.superBurst) { f.sup = RULES.superFrames; this.say('super', i); }
      if (f.t >= RULES.superStart) recover(f);
      return;
    }
    f.ki = Math.min(RULES.ki, f.ki + RULES.kiCharge);
    const held = (f.bits & BTN.b3) !== 0 && (f.bits & BTN.b4) !== 0;
    if (f.t >= RULES.chargeMin && (!held || f.ki >= RULES.ki)) recover(f);
  }

  /** What a move spends or turns on as it begins. */
  private begin(f: Fighter, m: Move, i: number): void {
    f.ki -= m.ki;
    if (m.special === 'heatBurst') { f.heatUsed = true; f.heat = RULES.heatFrames; this.say('heat', i); }
    if (m.special === 'rageArt') { f.rageUsed = true; this.say('rage', i); }
    if (m.special === 'beam') this.say('charge', i);
  }

  private attack(f: Fighter, i: number): void {
    let m = currentMove(f)!;
    f.mf++;
    // The second button of a chord arrived a moment after the first.
    if (f.mf <= RULES.chord && f.buf && f.src && m.cmd && !m.cmd.includes('+')) {
      const both = { ...f.src, btn: f.src.btn | f.buf.btn };
      const power = powerOf(f, both);
      if (power) { this.startPower(f, i, power); return; }
      const better = findMove(f, both);
      if (better && (better.cmd!.includes('+') || better.special)) {
        const { mf } = f;
        startMove(f, better, both); m = better; f.mf = mf;
        this.begin(f, m, i);
      }
    }
    // Any button of the string, from the first frame until shortly after the hit.
    if (f.buf && !f.nx && f.mf > 1 && f.mf <= m.i + m.a + 9) {
      const id = m.next[buttonsLabel(f.buf.btn)];
      if (id) { f.nx = id; f.buf = null; }
    }
    if (f.nx && f.mf >= m.i + m.a + 4) {
      const next = moveOf(f.c, f.nx);
      startMove(f, next, null);
      this.face(f, 0.5);
      f.mf = 1; m = next;
    }
    if (f.mf === 1) this.begin(f, m, i);
    if (m.special === 'heatSmash' && f.mf === m.i + m.a) f.heat = 0;
    if (f.mf === m.i && m.special === 'blast') {
      const shot: Shot = { n: this.s.f * 100 + i, by: i, x: f.x + f.fx * 0.8, y: 1.3, z: f.z + f.fz * 0.8, fx: f.fx, fz: f.fz };
      this.s.shots.push(shot);
      this.say('blast', i, shot);
    }
    if (f.mf === m.i && m.special === 'beam') this.say('beam', i, { x: f.x + f.fx, y: 1.22, z: f.z + f.fz });
    if (f.mf === Math.max(1, m.i - 4) && !m.ki) this.say('swing', i);
    // Slow attacks follow the rival at first; homing ones, until they hit.
    if (f.mf <= (m.homing ? m.i : Math.max(1, m.i - 13))) this.face(f);
    const r = this.foe(f);
    if (f.mf <= m.i && Math.hypot(r.x - f.x, r.z - f.z) > RULES.body + 0.05) this.go(f, m.fwd / m.i);
    // Attacks that keep a rival in the air recover sooner, so there is time for the next one.
    const quick = f.done && r.st === 'air' && r.y > 0.3 && m.on !== 'knockdown' ? 9 : 0;
    if (f.mf <= lengthOf(m) - quick) return;
    enter(f, m.low && down(f.dir) ? 'crouch' : 'idle');
    // This frame is already free, so a move that is -10 can be punished by a 10-frame jab and one that is -9 can't.
    if (this.s.phase === 'fight') this.move(f, i);
  }

  private fall(f: Fighter): void { f.y = f.vy = f.vx = f.vz = 0; enter(f, f.hp > 0 ? 'down' : 'ko'); }

  private fly(f: Fighter, i: number): void {
    f.x += f.vx; f.z += f.vz; f.y += f.vy;
    f.vy -= RULES.gravity * (1 + RULES.gravityPerHit * f.combo.air);
    const out = Math.hypot(f.x, f.z);
    const speed = out > 0 ? (f.vx * f.x + f.vz * f.z) / out : 0;
    if (out >= RULES.ring - 0.05 && speed > 0.022 && !f.combo.wall && f.y > 0.05 && f.hp > 0) {
      f.combo.wall = true;
      f.fx = -f.x / out; f.fz = -f.z / out;
      f.x = (f.x / out) * RULES.ring; f.z = (f.z / out) * RULES.ring;
      f.y = Math.min(f.y, 0.5); f.vx = f.vy = f.vz = 0;
      enter(f, 'splat'); f.stun = RULES.wallSplatFrames;
      this.say('splat', i);
      return;
    }
    if (f.y > 0) return;
    this.say('land', i);
    if (f.hp > 0 && f.since <= 10 && f.kind !== 'slide' && this.s.phase === 'fight') {
      f.y = f.vy = f.vx = f.vz = 0; f.buf = null;
      enter(f, 'getup', f.dir[0] === 'u' ? 'in' : f.dir === 'd' ? 'out' : 'tech');
      f.combo = noCombo();
      this.say('tech', i);
      return;
    }
    this.fall(f);
  }

  /** On the ground: stay, stand up, roll either way or kick. */
  private lie(f: Fighter, i: number): void {
    if (f.t < RULES.downMin || this.s.phase !== 'fight') return;
    const up = (kind: string) => { f.buf = null; f.combo = noCombo(); enter(f, 'getup', kind); };
    if (f.buf && f.t > RULES.downMin) {
      const b = f.buf.btn;
      if (b & (BTN.b3 | BTN.b4)) { f.combo = noCombo(); this.face(f); startMove(f, moveOf(f.c, b & BTN.b3 ? 'wake3' : 'wake4'), null); this.attack(f, i); return; }
      up(b & BTN.b1 ? 'in' : 'out');
      return;
    }
    if (f.dir[0] === 'u' || f.t >= RULES.downMax) up('stand');
    else if (f.dir === 'b') up('back');
    else if (f.dir === 'f') up('fwd');
  }

  /** A throw in progress. The victim has a moment to press the button that escapes it. */
  private throwing(f: Fighter, i: number): void {
    if (f.st === 'grab') {
      if (this.foe(f).st !== 'grabbed') recover(f);
      return;
    }
    const by = this.foe(f); const from = f.foe;
    const m = moveOf(by.c, f.kind);
    if (f.t <= RULES.throwBreakWindow) {
      const pressed = f.since === 0 ? f.bits & (BTN.b1 | BTN.b2) : 0;
      if (f.esc || pressed) { f.esc |= pressed; f.escT++; }
      // The first answer counts: pressing everything is not an escape.
      if (f.escT === RULES.chord) {
        if (buttonsLabel(f.esc) === m.escape) {
          for (const [q, dir] of [[f, -1], [by, -1]] as const) { q.vx = q.fx * 0.09 * dir; q.vz = q.fz * 0.09 * dir; enter(q, 'stun', 'break'); q.stun = 22; q.low = false; }
          f.combo = noCombo(); f.buf = by.buf = null;
          this.say('break', i, this.between(by, f, 1.3));
          return;
        }
      }
    }
    if (f.t < RULES.throwFrames) return;
    const dmg = Math.round(m.dmg * strength(by));
    recover(by);
    this.damage(by, f, dmg, from, m);
    f.combo.hits = 1; f.combo.dmg = dmg; f.combo.floor = true;
    f.vx = by.fx * 0.045; f.vz = by.fz * 0.045; f.vy = 0.05; f.y = 0.05;
    enter(f, 'air', 'slide');
    this.fx.push({ k: 'hit', f: this.s.f, who: from, to: i, ...this.between(by, f, 0.6), power: 2, counter: false, height: 't', dmg });
    this.s.last = { by: from, move: m.id, result: 'hit', adv: null, dmg, frame: m.i };
    this.freeze(6, f, by);
  }

  /** Bodies push each other and stay inside the ring. */
  private separate(): void {
    const { p } = this.s;
    const solid = (f: Fighter) => f.y < 1.1 && f.st !== 'down' && f.st !== 'ko';
    // Nobody can shove a throw in progress: whoever runs into it takes the whole push.
    const held = (f: Fighter) => f.st === 'grab' || f.st === 'grabbed';
    p.forEach((a, i) => {
      for (const b of p.slice(i + 1)) {
        if (!solid(a) || !solid(b)) continue;
        const dx = b.x - a.x; const dz = b.z - a.z;
        const d = Math.hypot(dx, dz) || 0.001;
        const over = RULES.body - d;
        if (over <= 0) continue;
        const k = over / 2 / d;
        const [ka, kb] = held(a) === held(b) ? [k, k] : held(a) ? [0, 2 * k] : [2 * k, 0];
        a.x -= dx * ka; a.z -= dz * ka; b.x += dx * kb; b.z += dz * kb;
      }
    });
    for (const f of p) {
      const r = this.foe(f);
      const out = Math.hypot(f.x, f.z);
      if (out <= RULES.ring) continue;
      const k = RULES.ring / out;
      const [px, pz] = [f.x * (1 - k), f.z * (1 - k)];
      f.x *= k; f.z *= k;
      // Against the wall, the push goes back to whoever attacks.
      if ((f.st === 'block' || f.st === 'stun') && Math.hypot(r.x - f.x, r.z - f.z) < 1.6) { r.x -= px; r.z -= pz; }
    }
  }

  private between(a: Fighter, b: Fighter, y: number): { x: number; y: number; z: number } { return { x: a.x + (b.x - a.x) * 0.72, y, z: a.z + (b.z - a.z) * 0.72 }; }

  // ---------------------------------------------------------------- hits

  private hits(): void {
    const { p } = this.s;
    // Everything is checked before anything is applied, so two attacks can trade.
    const found = p.map((att, i) => {
      const m = currentMove(att);
      if (!m || m.special === 'blast' || att.st !== 'attack' || att.done || att.stop > 0 || att.mf < m.i || att.mf >= m.i + m.a) return null;
      const j = this.victim(att, i, m);
      return j === null ? null : { m, j };
    });
    const starting = p.map((f) => { const m = currentMove(f); return m !== null && f.mf < m.i + m.a; });
    found.forEach((a, i) => {
      const b = a && found[a.j];
      if (!a || !b || a.m.h !== 't' || b.m.h !== 't' || b.j !== i) return;
      for (const f of [p[i]!, p[a.j]!]) { f.vx = -f.fx * 0.09; f.vz = -f.fz * 0.09; enter(f, 'stun', 'break'); f.stun = 22; }
      this.say('break', i, this.between(p[i]!, p[a.j]!, 1.3));
      found[i] = found[a.j] = null;
    });
    const struck = new Set<number>();
    found.forEach((a, i) => { if (a && a.m.h !== 't') { struck.add(a.j); this.connect(i, a.j, a.m, starting[a.j]!); } });
    // A throw loses to a hit on the same frame, and to another throw that got there first.
    found.forEach((a, i) => { if (a?.m.h === 't' && !struck.has(i) && p[i]!.st === 'attack' && this.touches(p[i]!, p[a.j]!, a.m)) this.connect(i, a.j, a.m, starting[a.j]!); });
    if (this.s.shots.length) this.shoot(starting);
  }

  /** The ki spheres: they go straight, those of the two sides cancel each other, and a wave goes through them. */
  private shoot(starting: boolean[]): void {
    const { s } = this;
    const gone = new Set<Shot>();
    for (const o of s.shots) {
      o.x += o.fx * RULES.shotSpeed; o.z += o.fz * RULES.shotSpeed;
      if (Math.hypot(o.x, o.z) > RULES.ring + 1.5) gone.add(o);
    }
    for (const o of s.shots) {
      if (gone.has(o)) continue;
      const against = (slot: number) => sideOf(slot) !== sideOf(o.by);
      const other = s.shots.find((x) => against(x.by) && !gone.has(x) && Math.hypot(x.x - o.x, x.z - o.z) < RULES.shotRadius * 2);
      if (other) { gone.add(o).add(other); this.say('clash', o.by, o); continue; }
      const swept = s.p.some((f, j) => { const m = currentMove(f); return against(j) && m?.special === 'beam' && f.mf >= m.i && f.mf < m.i + m.a && within(f, o, reachOf(f, m), m.width + RULES.shotRadius); });
      if (swept) { gone.add(o); this.say('clash', o.by, o); continue; }
      if (s.phase !== 'fight') continue;
      const blast = moveOf(s.p[o.by]!.c, 'blast');
      const j = s.p.findIndex((f, slot) => against(slot) && f.hp > 0 && Math.hypot(f.x - o.x, f.z - o.z) <= RULES.shotRadius + RULES.bodyRadius && open(f, blast));
      if (j < 0) continue;
      gone.add(o);
      this.connect(o.by, j, blast, starting[j]!, o);
    }
    if (gone.size) s.shots = s.shots.filter((o) => !gone.has(o));
  }

  /** Who an attack reaches: the rival they are looking at or, in a brawl, the closest one still standing. */
  private victim(att: Fighter, i: number, m: Move): number | null {
    const { p } = this.s;
    const reached = (j: number) => (!this.many || p[j]!.hp > 0) && this.touches(att, p[j]!, m);
    if (reached(att.foe)) return att.foe;
    if (!this.many) return null;
    const far = (j: number) => Math.hypot(p[j]!.x - att.x, p[j]!.z - att.z);
    return p.map((_, j) => j).filter((j) => sideOf(j) !== sideOf(i) && reached(j)).sort((a, b) => far(a) - far(b))[0] ?? null;
  }

  private touches(att: Fighter, def: Fighter, m: Move): boolean {
    // Someone lying down is longer than someone standing.
    return within(att, def, reachOf(att, m) + (def.st === 'down' ? 0.35 : 0), m.width + RULES.bodyRadius) && open(def, m);
  }

  /** The attack `m` of slot `i` reaches slot `j`. `shot`: it was not the body that hit, but a sphere thrown before. */
  private connect(i: number, j: number, m: Move, starting: boolean, shot?: Shot): void {
    const { s } = this;
    const att = s.p[i]!; const def = s.p[j]!;
    if (!shot) { att.done = true; att.foe = j; }
    /** Who feels the hit: whoever threw a sphere is far away. */
    const both = shot ? [def] : [att, def];
    /** Where the hit comes from. */
    const from: Pick<Fighter, 'fx' | 'fz'> = shot ?? att;
    const spot = shot ? { x: shot.x, y: shot.y, z: shot.z } : this.between(att, def, def.y > 0.1 ? def.y + 0.75 : m.h === 'h' ? 1.45 : m.h === 'm' ? 1.12 : m.h === 'l' ? 0.35 : 1.2);
    const busy = currentMove(att);
    const left = shot ? (busy ? lengthOf(busy) - att.mf : 0) : lengthOf(m) - att.mf;
    // A sphere stuns the same however long ago it was thrown, so the advantage depends on the distance.
    const [blk, hit, ch] = shot ? [RULES.shotBlock - left, RULES.shotHit - left, RULES.shotHit + 5 - left] as const : [m.blk, m.hit, m.ch] as const;

    if (m.h === 't') {
      enter(att, 'grab', m.id);
      enter(def, 'grabbed', m.id);
      def.foe = i; att.stop = def.stop = 0;
      def.esc = def.escT = 0; def.buf = null; def.since = 99;
      def.x = att.x + att.fx * 0.75; def.z = att.z + att.fz * 0.75; def.fx = -att.fx; def.fz = -att.fz; def.vx = def.vz = 0;
      this.say('grab', i, spot);
      return;
    }
    // Low parry: down-forward just before a low lands.
    if (m.h === 'l' && def.dir === 'df' && def.dirT <= RULES.lowParryWindow && (FREE.includes(def.st))) {
      this.toss(att, { vx: 0.01, vy: 0.1, by: def });
      att.combo.hits = 1; att.combo.air = 1;
      this.say('parry', j, spot);
      this.freeze(8, att, def);
      return;
    }
    if (blocks(def, m) && this.inFront(def, att, i)) {
      enter(def, 'block', m.h);
      def.low = m.h === 'l' || down(def.dir);
      def.stun = Math.max(1, left + blk + 1);
      def.vx = from.fx * m.push * 0.15; def.vz = from.fz * m.push * 0.15;
      let dmg = 0;
      const chip = att.heat > 0 ? RULES.heatChip : m.special === 'beam' ? RULES.beamChip : 0;
      if (chip > 0) { dmg = Math.min(def.hp - 1, Math.round(m.dmg * chip)); def.hp -= dmg; }
      this.say('block', i, spot);
      s.last = { by: i, move: m.id, result: 'block', adv: blk, dmg, frame: m.i };
      this.freeze(5, ...both);
      return;
    }

    const other = currentMove(def);
    const base = m.dmg * strength(att) + (m.special === 'rageArt' ? Math.max(0, 1 - att.hp / RULES.rageHp) * 25 : 0);
    if (other?.armor && def.st === 'attack' && def.mf >= other.armor && def.mf < other.i + other.a && m.h !== 'l' && !m.unblockable) {
      this.damage(att, def, Math.round(base), i, m);
      this.say('armor', j, spot);
      this.freeze(7, ...both);
      if (def.hp > 0) return;
    }

    const counter = (def.st === 'attack' && starting) || def.st === 'power';
    const punish = def.st === 'attack' && !starting;
    const airborne = def.st === 'air' || def.st === 'splat' || def.st === 'crumple' || (def.st === 'jump' && def.y > 0.05);
    const lying = def.st === 'down';
    const c = def.combo;
    // Free fighters start a new combo; stunned ones continue it.
    if (!airborne && !lying && def.st !== 'stun') def.combo = noCombo();
    const combo = def.combo === c ? c : def.combo;
    const scale = RULES.scaling[Math.min(combo.air, RULES.scaling.length - 1)]!;
    const dmg = Math.max(1, Math.round(base * scale * (counter ? RULES.counterDamage : 1) * (lying ? 0.6 : 1)));
    combo.hits++; combo.dmg += dmg;
    if (def.hp > 0) this.damage(att, def, dmg, i, m);
    const effect = counter ? m.chOn : m.on;
    const power = effect === 'stun' && dmg < 15 ? 0 : dmg < 24 && effect === 'stun' ? 1 : 2;
    this.fx.push({ k: 'hit', f: s.f, who: i, to: j, ...spot, power, counter, height: m.h, dmg });
    this.freeze(def.hp <= 0 ? 16 : power === 2 ? 9 : power === 1 ? 7 : 5, ...both);
    const adv = airborne || lying || effect !== 'stun' ? null : counter ? ch : hit;
    s.last = { by: i, move: m.id, result: counter ? 'counter' : punish ? 'punish' : 'hit', adv, dmg, frame: m.i };
    if (m.engager && !att.heatUsed && def.hp > 0) { att.heatUsed = true; att.heat = RULES.heatFrames; this.say('heat', i); }

    if (lying) { combo.floor = true; if (def.hp <= 0) enter(def, 'ko'); else def.t = 0; return; }
    if (def.hp <= 0) { this.toss(def, { vx: 0.045, vy: airborne ? 0.08 : 0.095, by: from }); return; }
    if (airborne) {
      const wasSplat = def.st === 'splat';
      def.y = Math.min(def.y, 1.05); // always within reach of the next hit
      combo.air++;
      const burst = m.special === 'heatBurst' && !combo.burst;
      if ((m.tornado && !combo.torn) || burst) {
        // Spins, comes down slowly and carries far: the combo starts breathing again.
        if (burst) combo.burst = true; else combo.torn = true;
        combo.air = Math.max(1, combo.air - 2);
        this.toss(def, { vx: 0.013, vy: RULES.tornado, by: from }, 'spin');
        this.say('tornado', i, spot);
        return;
      }
      const lift = Math.max(0.035, RULES.juggle - 0.009 * combo.air) * (wasSplat ? 0.75 : 1);
      this.toss(def, m.on === 'knockdown' ? { vx: 0.06, vy: lift * 0.8, by: from } : { vx: wasSplat ? 0 : 0.016, vy: lift, by: from });
      return;
    }
    if (effect === 'launch') { combo.air = 1; this.toss(def, { vx: 0.012, vy: RULES.launch, by: from }); return; }
    if (effect === 'knockdown') { combo.air = 1; this.toss(def, { vx: 0.045 + m.push * 0.04, vy: 0.075, by: from }, 'far'); return; }
    if (effect === 'crumple') { combo.air = 1; enter(def, 'crumple'); def.stun = 58; def.vx = def.vz = 0; return; }
    const low = crouched(def);
    enter(def, 'stun', m.h);
    def.low = low;
    def.stun = Math.max(1, left + (counter ? ch : hit) + 1);
    def.vx = from.fx * m.push * 0.11; def.vz = from.fz * m.push * 0.11;
  }

  /** In a brawl nobody blocks what comes from behind. */
  private inFront(def: Fighter, att: Fighter, i: number): boolean { return !this.many || def.foe === i || (att.x - def.x) * def.fx + (att.z - def.z) * def.fz > 0; }

  private toss(f: Fighter, o: { vx: number; vy: number; by: Pick<Fighter, 'fx' | 'fz'> }, kind = ''): void {
    enter(f, 'air', kind);
    f.vx = o.by.fx * o.vx; f.vz = o.by.fz * o.vx; f.vy = o.vy;
    f.y = Math.max(f.y, 0.05);
    f.fx = -o.by.fx; f.fz = -o.by.fz;
    f.since = 99; // a button pressed before the hit is not a recovery
    f.buf = null;
  }

  private damage(att: Fighter, def: Fighter, dmg: number, by: number, m: Move): void {
    def.hp = Math.max(this.s.training ? 1 : 0, def.hp - dmg);
    // Powers don't pay for themselves.
    if (!m.ki) att.ki = Math.min(RULES.ki, att.ki + dmg * RULES.kiDealt);
    def.ki = Math.min(RULES.ki, def.ki + dmg * RULES.kiTaken);
    if (def.hp > 0 || this.s.phase !== 'fight') return;
    const { p } = this.s;
    const side = sideOf(p.indexOf(def));
    this.say(p.some((f, i) => sideOf(i) === side && f.hp > 0) ? 'out' : 'ko', by, this.between(att, def, 1.2));
  }

  // ---------------------------------------------------------------- rounds

  private referee(): void {
    const { s } = this;
    if (s.training) {
      const [a, b] = s.p;
      const calm = (f: Fighter) => FREE.includes(f.st) || f.st === 'down' || f.st === 'step';
      if (calm(a) && calm(b)) for (const f of s.p) if (f.t > 40) {
        f.hp = s.training === 2 ? RULES.rageHp : RULES.hp;
        if (!f.heat) f.heatUsed = false;
        f.rageUsed = false;
        f.ki = Math.max(f.ki, RULES.kiTraining);
      }
      return;
    }
    s.clock--;
    const time = s.clock <= 0;
    // A side is out when nobody is standing; when time runs out, the one with more health in total wins.
    const [hp0, hp1] = [0, 1].map((side) => s.p.reduce((sum, f, i) => (sideOf(i) === side ? sum + f.hp : sum), 0)) as [number, number];
    if (hp0 > 0 && hp1 > 0 && !time) return;
    const winner = hp0 === hp1 ? -1 : hp0 > hp1 ? 0 : 1;
    const how: HowWon = winner < 0 ? 'double' : time ? 'time' : Math.max(hp0, hp1) === (RULES.hp * s.p.length) / 2 ? 'perfect' : 'ko';
    s.result = { winner, how };
    if (winner >= 0) s.wins[winner as 0 | 1] += 1;
    else {
      s.wins[0] += 1; s.wins[1] += 1;
      // Level at match point: one more round decides it.
      if (s.wins[0] >= s.need && s.wins[1] >= s.need) s.wins = [s.need - 1, s.need - 1];
    }
    s.phase = 'ko'; s.t = RULES.koFrames;
  }

  private nextRound(): void {
    const { s } = this;
    if (s.wins[0] >= s.need || s.wins[1] >= s.need) { s.phase = 'over'; return; }
    s.round++;
    s.phase = 'intro'; s.t = RULES.intro;
    s.clock = RULES.roundSeconds * 60; s.result = null; s.stop = 0; s.last = null;
    s.shots = [];
    s.p = lineUp(s.p.map((f) => f.c));
    charge(s);
  }
}

/** Advances one frame with the input of each slot, changing `s`, and returns what there is to see and hear. */
export function step(s: Fight, ...inputs: number[]): FightFx[] {
  const run = new Step(s);
  run.run(inputs);
  return run.fx;
}
/** The side that won the match, or null. */
export const matchWinner = (s: Fight): number | null => (s.phase === 'over' ? (s.wins[0] > s.wins[1] ? 0 : 1) : null);
