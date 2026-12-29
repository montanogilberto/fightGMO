/** h: high (crouch under it) · m: mid (stand to block) · l: low (crouch to block) · t: throw. */
export type Height = 'h' | 'm' | 'l' | 't';
export type OnHit = 'stun' | 'launch' | 'knockdown' | 'crumple';
/** How the body moves; drawn by the client (client/src/game/poses.ts). */
export type Anim =
  | 'jab' | 'cross' | 'hook' | 'uppercut' | 'elbow' | 'body' | 'backfist' | 'overhead' | 'lowjab' | 'palms' | 'shoulder' | 'hammer'
  | 'frontkick' | 'highkick' | 'roundhouse' | 'lowkick' | 'sweep' | 'knee' | 'hopkick' | 'spinkick' | 'axekick' | 'sidekick' | 'crouchkick'
  | 'grab' | 'rage' | 'blast' | 'beam' | 'wakelow' | 'wakemid';
export type Limb = 1 | 2 | 3 | 4;

export interface Move {
  id: string;
  /** Tekken notation: 1 left punch, 2 right punch, 3 left kick, 4 right kick. `null`: only as the next hit of a string. */
  cmd: string | null;
  name: string;
  anim: Anim;
  /** Limb that hits; the drawing is mirrored for the other side. */
  limb: Limb;
  h: Height;
  dmg: number;
  /** Startup: the frame on which it hits. */
  i: number;
  /** Frames it stays dangerous. */
  a: number;
  /** Recovery. */
  r: number;
  /** Frame advantage of the attacker when blocked, on a hit, and on a counter-hit. */
  blk: number;
  hit: number;
  ch: number;
  on: OnHit;
  chOn: OnHit;
  reach: number;
  /** Half width. */
  width: number;
  /** Distance advanced until it hits. */
  fwd: number;
  push: number;
  /** Follows a sidestep. */
  homing: boolean;
  /** Spins an airborne rival, once per combo. */
  tornado: boolean;
  /** Absorbs highs and mids from this frame until it hits. */
  armor: number | null;
  /** Goes over lows ('l') or under highs ('h') between two frames. */
  crush: { kind: 'l' | 'h'; from: number; to: number } | null;
  unblockable: boolean;
  /** Also hits someone lying down. */
  ground: boolean;
  /** Starts Heat when it hits. */
  engager: boolean;
  /** Following hits: button → move id. */
  next: Readonly<Record<string, string>>;
  /** Buttons that escape it, if it is a throw. */
  escape: '1' | '2' | '1+2' | null;
  /** Ends crouching. */
  low: boolean;
  special: 'heatBurst' | 'heatSmash' | 'rageArt' | 'blast' | 'beam' | null;
  /** Ki that it spends. */
  ki: number;
}

type Spec = Pick<Move, 'id' | 'cmd' | 'name' | 'anim' | 'limb' | 'h' | 'dmg' | 'i'> & Partial<Move>;
export function move(s: Spec): Move {
  const kick = s.limb > 2;
  return {
    a: 2, r: 18, blk: -5, hit: 4, on: 'stun', reach: kick ? 1.6 : 1.35, width: 0.22, fwd: 0.25, push: 0.4, homing: false, tornado: false, armor: null, crush: null,
    unblockable: false, ground: s.h === 'l', engager: false, next: {}, escape: null, low: false, special: null, ki: 0,
    ...s, ch: s.ch ?? (s.hit ?? 4) + 5, chOn: s.chOn ?? s.on ?? 'stun',
  };
}

/** What both fighters have: the same system for everyone, as in every Tekken character. */
export const basics = (): Move[] => [
  move({ id: 'jab', cmd: '1', name: 'Jab', anim: 'jab', limb: 1, h: 'h', dmg: 5, i: 10, r: 17, blk: 1, hit: 8, ch: 8, width: 0.3, reach: 1.4, next: { 2: 'jab2' } }),
  move({ id: 'd1', cmd: 'd1', name: 'Jab agachado', anim: 'lowjab', limb: 1, h: 'l', dmg: 5, i: 10, r: 20, blk: -5, hit: 6, low: true, reach: 1.3, crush: { kind: 'h', from: 4, to: 24 } }),
  move({ id: 'd4', cmd: 'd4', name: 'Patada baja', anim: 'crouchkick', limb: 4, h: 'l', dmg: 8, i: 12, r: 24, blk: -13, hit: -2, ch: 4, low: true, reach: 1.55, crush: { kind: 'h', from: 5, to: 26 } }),
  move({ id: 'throwL', cmd: '1+3', name: 'Agarre izquierdo', anim: 'grab', limb: 1, h: 't', dmg: 35, i: 12, r: 26, reach: 1.25, width: 0.3, escape: '1' }),
  move({ id: 'throwR', cmd: '2+4', name: 'Agarre derecho', anim: 'grab', limb: 2, h: 't', dmg: 35, i: 12, r: 26, reach: 1.25, width: 0.3, escape: '2' }),
  move({ id: 'burst', cmd: '2+3', name: 'Ráfaga de Heat', anim: 'palms', limb: 1, h: 'm', dmg: 12, i: 16, a: 3, r: 20, blk: 1, hit: 6, on: 'stun', armor: 6, reach: 1.7, width: 0.5, fwd: 0.4, tornado: true, special: 'heatBurst' }),
  move({ id: 'rage', cmd: 'df1+2', name: 'Arte de Furia', anim: 'rage', limb: 2, h: 'm', dmg: 55, i: 20, a: 3, r: 34, blk: -15, on: 'knockdown', armor: 8, reach: 1.9, width: 0.4, fwd: 0.7, push: 0.8, special: 'rageArt' }),
  move({ id: 'blast', cmd: 'd3+4', name: 'Esfera de ki', anim: 'blast', limb: 2, h: 'h', dmg: 10, i: 16, a: 1, r: 22, fwd: 0, push: 0.5, special: 'blast', ki: 15 }),
  move({ id: 'beam', cmd: 'u3+4', name: 'Onda Nova', anim: 'beam', limb: 1, h: 'm', dmg: 45, i: 34, a: 20, r: 26, blk: -12, on: 'knockdown', fwd: 0, push: 1.2, reach: 15, width: 0.32, special: 'beam', ki: 50 }),
  move({ id: 'wake3', cmd: null, name: 'Patada baja al levantarse', anim: 'wakelow', limb: 3, h: 'l', dmg: 10, i: 16, r: 28, blk: -14, hit: 2, reach: 1.6, fwd: 0.1, homing: true }),
  move({ id: 'wake4', cmd: null, name: 'Patada media al levantarse', anim: 'wakemid', limb: 4, h: 'm', dmg: 14, i: 18, r: 30, blk: -14, on: 'knockdown', reach: 1.6, fwd: 0.2 }),
];

/** The commands the computer uses in a combo. They are written as in the move list: `df2`, `1,2,1`. */
export interface Tactics {
  /** Quick string after blocking something slow. */
  punish: string;
  /** To reach a rival in the air from afar: before and after the tornado. */
  chase: string;
  chaseLate: string;
  /** The tornado of a combo, and how it ends. */
  tornado: string;
  ender: string;
  /** Hits in between. */
  juggle: readonly string[];
}
/** What a fighter is for the rules. How it looks is in client/src/fighters. */
export interface FighterDef { moves: readonly Move[]; tactics: Tactics }
