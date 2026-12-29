import { basics, move, type FighterDef } from '../move.ts';

/** Trol: grappler. Slow hands, big damage, armour and throws that are hard to escape; few lows and no quick kicks. */
export const trol: FighterDef = {
  moves: [
    ...basics(),
    move({ id: 'jab2', cmd: null, name: 'Uno-dos', anim: 'cross', limb: 2, h: 'h', dmg: 9, i: 10, r: 22, blk: -3, hit: 5, width: 0.3, reach: 1.5, next: { 1: 'jab21' } }),
    move({ id: 'jab21', cmd: null, name: 'Uno-dos-martillo', anim: 'hammer', limb: 1, h: 'm', dmg: 17, i: 17, r: 27, blk: -13, on: 'knockdown', reach: 1.5 }),
    move({ id: '2', cmd: '2', name: 'Manotazo', anim: 'hook', limb: 2, h: 'h', dmg: 13, i: 12, r: 22, blk: -4, hit: 6, chOn: 'knockdown', width: 0.35, reach: 1.5 }),
    move({ id: '3', cmd: '3', name: 'Pisotón', anim: 'axekick', limb: 3, h: 'm', dmg: 19, i: 19, r: 26, blk: -10, on: 'knockdown', reach: 1.55, ground: true }),
    move({ id: '4', cmd: '4', name: 'Patada frontal', anim: 'frontkick', limb: 4, h: 'm', dmg: 18, i: 16, r: 24, blk: -9, hit: 5, chOn: 'knockdown', reach: 1.7 }),
    move({ id: 'df1', cmd: 'df1', name: 'Gancho al cuerpo', anim: 'body', limb: 1, h: 'm', dmg: 13, i: 14, r: 22, blk: -5, hit: 4, width: 0.3, reach: 1.45, next: { 2: 'df12' } }),
    move({ id: 'df12', cmd: null, name: 'Cuerpo y hombro', anim: 'shoulder', limb: 2, h: 'm', dmg: 18, i: 16, r: 27, blk: -13, on: 'knockdown', reach: 1.45, fwd: 0.4 }),
    move({ id: 'df2', cmd: 'df2', name: 'Gancho ascendente', anim: 'uppercut', limb: 2, h: 'm', dmg: 17, i: 16, r: 29, blk: -12, on: 'launch', reach: 1.4, width: 0.18 }),
    move({ id: 'df4', cmd: 'df4', name: 'Rodillazo', anim: 'knee', limb: 4, h: 'm', dmg: 17, i: 15, r: 24, blk: -8, hit: 5, reach: 1.35, fwd: 0.4 }),
    move({ id: 'db2', cmd: 'db2', name: 'Zarpazo bajo', anim: 'lowjab', limb: 2, h: 'l', dmg: 16, i: 20, r: 30, blk: -18, hit: 3, chOn: 'knockdown', low: true, reach: 1.45, crush: { kind: 'h', from: 6, to: 34 } }),
    move({ id: 'b1', cmd: 'b1', name: 'Martillo blindado', anim: 'hammer', limb: 1, h: 'm', dmg: 27, i: 23, r: 27, blk: -11, on: 'knockdown', armor: 6, reach: 1.6, fwd: 0.5 }),
    move({ id: 'b2', cmd: 'b2', name: 'Revés giratorio', anim: 'backfist', limb: 2, h: 'h', dmg: 24, i: 19, r: 23, blk: -6, on: 'knockdown', chOn: 'launch', homing: true, width: 0.9, tornado: true, reach: 1.65 }),
    move({ id: 'f2', cmd: 'f2', name: 'Codazo blindado', anim: 'elbow', limb: 2, h: 'm', dmg: 22, i: 18, r: 25, blk: -10, hit: 5, chOn: 'crumple', armor: 8, engager: true, fwd: 0.6, reach: 1.45 }),
    move({ id: 'uf4', cmd: 'uf4', name: 'Patada con salto', anim: 'hopkick', limb: 4, h: 'm', dmg: 17, i: 18, r: 29, blk: -14, on: 'launch', crush: { kind: 'l', from: 8, to: 32 } }),
    move({ id: 'ws2', cmd: 'ws2', name: 'Gancho al levantarse', anim: 'uppercut', limb: 2, h: 'm', dmg: 18, i: 16, r: 28, blk: -13, on: 'launch' }),
    move({ id: 'ws1', cmd: 'ws1', name: 'Codo al levantarse', anim: 'elbow', limb: 1, h: 'm', dmg: 16, i: 13, r: 23, blk: -7, hit: 5 }),
    move({ id: 'ff2', cmd: 'ff2', name: 'Puño demoledor', anim: 'overhead', limb: 2, h: 'm', dmg: 29, i: 20, r: 27, blk: -8, on: 'knockdown', engager: true, armor: 9, fwd: 0.9, push: 1, tornado: true, reach: 1.65 }),
    move({ id: '12', cmd: '1+2', name: 'Embestida', anim: 'shoulder', limb: 2, h: 'm', dmg: 27, i: 17, r: 28, blk: -13, on: 'knockdown', fwd: 0.9, push: 1.3 }),
    move({ id: 'b12', cmd: 'b1+2', name: 'Golpe imparable', anim: 'overhead', limb: 2, h: 'm', dmg: 55, i: 58, a: 3, r: 34, blk: 0, on: 'knockdown', unblockable: true, fwd: 0.7, push: 1, ground: true, reach: 1.75 }),
    move({ id: 'f12', cmd: 'f1+2', name: 'Abrazo del trol', anim: 'grab', limb: 1, h: 't', dmg: 44, i: 12, r: 30, reach: 1.3, width: 0.35, fwd: 0.35, escape: '1+2' }),
    move({ id: 'ffthrow', cmd: 'ff1+2', name: 'Agarre de comando', anim: 'grab', limb: 1, h: 't', dmg: 50, i: 13, r: 32, reach: 1.3, width: 0.35, fwd: 0.6, escape: '1+2' }),
    move({ id: 'smash', cmd: 'heat', name: 'Remate de Heat', anim: 'overhead', limb: 2, h: 'm', dmg: 45, i: 20, a: 3, r: 30, blk: 4, on: 'knockdown', armor: 5, reach: 1.9, fwd: 0.9, push: 1, tornado: true, special: 'heatSmash' }),
  ],
  tactics: { punish: '1,2,1', chase: 'ff2', chaseLate: '1+2', tornado: 'b2', ender: 'df1,2', juggle: ['1,2', 'df1', '1,2,1'] },
};
