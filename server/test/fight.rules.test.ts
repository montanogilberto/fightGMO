import { describe, expect, it } from 'vitest';
import { BTN, RULES, bitsFor, keysFor, step, type Dir, type FightFx, type Key } from '@fgmo/shared';
import { keys, kinds, play, ready } from './fightKit.ts';

describe('attack heights and blocking', () => {
  const cases: [string, Dir, 'block' | 'hit' | 'whiff'][] = [
    ['1', 'b', 'block'], ['1', 'n', 'hit'], ['1', 'db', 'whiff'], ['1', 'd', 'whiff'],
    ['df1', 'b', 'block'], ['df1', 'db', 'hit'], ['df1', 'd', 'hit'],
    ['d4', 'b', 'hit'], ['d4', 'db', 'block'], ['d4', 'd', 'hit'],
  ];
  it.each(cases)('%s against someone holding %s: %s', (cmd, dir, expected) => {
    const s = ready();
    const fx = kinds(play(s, [...keys('n', 6), ...keysFor(cmd)], [], 40, ['n', dir]));
    expect(fx.includes('block') ? 'block' : fx.includes('hit') ? 'hit' : 'whiff').toBe(expected);
  });

  it('low parry: down-forward just before a low lands, not long before', () => {
    const go = (wait: number) => { const s = ready(); return kinds(play(s, keysFor('d4'), [...keys('n', wait), ...keys('df', 40)], 40)); };
    expect(go(7)).toContain('parry');
    expect(go(0)).not.toContain('parry');
  });

  it('unblockable attacks go through a block', () => {
    const s = ready();
    s.p[0].x = RULES.ring - 1; s.p[1].x = RULES.ring; // nowhere to walk away to
    expect(kinds(play(s, keysFor('b1+2'), [], 90, ['n', 'b']))).toContain('hit');
  });
});

describe('movement in three dimensions', () => {
  it('a sidestep avoids a straight attack but not a homing one', () => {
    const go = (cmd: string) => { const s = ready(1.3); return kinds(play(s, [...keys('n', 4), ...keysFor(cmd)], [...keys('u', 2)], 60)); };
    expect(go('df2')).not.toContain('hit');
    expect(go('b4')).toContain('hit');
  });
  it('up goes away from the camera for both, down towards it', () => {
    for (const side of [0, 1] as const) for (const [dir, sign] of [['u', -1], ['d', 1]] as const) {
      const s = ready(2);
      const k = [...keys(dir, 2), ...keys('n', 20)];
      play(s, side === 0 ? k : [], side === 1 ? k : [], 22);
      expect(Math.sign(s.p[side].z), `${side} ${dir}`).toBe(sign);
      expect(Math.abs(s.p[side].z)).toBeGreaterThan(0.5);
    }
  });
  it('holding up jumps; holding down crouches', () => {
    const s = ready(2);
    play(s, keys('u', 20), keys('d', 20));
    expect(s.p[0].y).toBeGreaterThan(0.3);
    expect(s.p[1].st).toBe('crouch');
  });
  it('the Korean backdash retreats faster than plain backdashes', () => {
    const run = (cycle: Key[], start: Key[] = []) => { const s = ready(1.2); let i = 0; for (let f = 0; f < 80; f++) { const k = start.shift() ?? cycle[i++ % cycle.length]!; step(s, bitsFor(k[0], k[1], 0), 0); } return -s.p[0].x; };
    const plain = run([...keys('b', 2), ...keys('n', 2), ...keys('b', 2), ...keys('n', 19)]);
    const korean = run([...keys('b', 9), ...keys('db', 1)], [...keys('b', 2), ...keys('n', 2)]);
    expect(korean).toBeGreaterThan(plain * 1.1);
  });
  it('nobody leaves the ring', () => {
    const s = ready();
    play(s, keys('b', 600), keys('b', 600));
    for (const f of s.p) expect(Math.hypot(f.x, f.z)).toBeLessThanOrEqual(RULES.ring + 0.001);
  });
});

describe('throws, armour, Rage and Heat', () => {
  const grab = (cmd: string, answer: Key[]) => {
    const s = ready(0.9);
    let q: Key[] | null = null; const a = keysFor(cmd); const fx: FightFx[] = [];
    for (let i = 0; i < 130; i++) {
      if (s.p[1].st === 'grabbed' && !q) q = [...answer];
      const ka = a.shift() ?? ['n', 0] as const; const kb = q?.shift() ?? ['n', 0] as const;
      fx.push(...step(s, bitsFor(ka[0], ka[1], 0), bitsFor(kb[0], kb[1], 1)));
    }
    return { k: kinds(fx), hp: s.p[1].hp };
  };
  const press = (b: number): Key[] => [...keys('n', 6), ...keys('n', 3, b)];
  it('each throw is escaped with its own button', () => {
    expect(grab('1+3', press(BTN.b1)).k).toContain('break');
    expect(grab('2+4', press(BTN.b2)).k).toContain('break');
    expect(grab('ff1+2', press(BTN.b1 | BTN.b2)).k).toContain('break');
    expect(grab('1+3', press(BTN.b2)).hp).toBeLessThan(RULES.hp);
    expect(grab('1+3', press(BTN.b1 | BTN.b2)).hp).toBeLessThan(RULES.hp);
    expect(grab('1+3', [...keys('n', 25), ...keys('n', 3, BTN.b1)]).hp).toBeLessThan(RULES.hp);
  });
  it('crouching avoids a throw; standing guard does not', () => {
    const go = (dir: Dir) => { const s = ready(0.9); return kinds(play(s, [...keys('n', 6), ...keysFor('1+3')], [], 40, ['n', dir])); };
    expect(go('d')).not.toContain('grab');
    expect(go('b')).toContain('grab');
  });
  it('two buttons pressed one frame apart count as together', () => {
    const s = ready(0.9);
    play(s, [['n', BTN.b1], ['n', BTN.b1 | BTN.b3], ['n', BTN.b1 | BTN.b3]], [], 5);
    expect(s.p[0].mv).toBe('throwL');
  });
  it('a power crush takes the damage and keeps going, except against lows', () => {
    const go = (cmd: string) => { const s = ready(); const fx = play(s, keysFor('b1'), [...keys('n', 3), ...keysFor(cmd)], 70); return { k: kinds(fx), s }; };
    const mid = go('1');
    expect(mid.k).toContain('armor');
    expect(mid.s.p[0].hp).toBeLessThan(RULES.hp);
    expect(mid.s.p[1].hp).toBeLessThan(RULES.hp);
    expect(go('d4').s.p[1].hp).toBe(RULES.hp);
  });
  it('Rage: only with little health, once, and with armour', () => {
    const s = ready();
    play(s, keysFor('df1+2'), [], 4);
    expect(s.p[0].mv).not.toBe('rage');
    const r = ready(); r.p[0].hp = 40;
    play(r, keysFor('df1+2'), [], 80);
    expect(r.p[0].rageUsed).toBe(true);
    expect(r.p[1].hp).toBeLessThan(RULES.hp - 54);
  });
  it('Heat: once per round, hurts through a block and never knocks out', () => {
    const s = ready();
    play(s, keysFor('2+3'), [], 60, ['n', 'b']);
    expect(s.p[0].heatUsed).toBe(true);
    expect(s.p[1].hp).toBe(RULES.hp - Math.round(12 * RULES.heatChip));
    s.p[1].hp = 1; s.p[1].x = s.p[0].x + 1;
    play(s, keysFor('df1'), [], 40, ['n', 'b']);
    expect(s.p[1].hp).toBe(1);
    play(s, keysFor('2+3'), [], 80, ['n', 'b']);
    expect(s.p[0].heat).toBe(0);
    play(s, keysFor('2+3'), [], 10, ['n', 'b']);
    expect(s.p[0].heat).toBe(0);
  });
});

describe('on the ground', () => {
  const floored = () => { const s = ready(1); play(s, keysFor('1+2'), [], 200, ['n', 'n'], (x) => { if (x.p[1].st === 'down') x.p[1].t = Math.min(x.p[1].t, 5); }); s.p[1].t = 20; return s; };
  it.each([['u', 0, 'stand'], ['b', 0, 'back'], ['f', 0, 'fwd'], ['n', BTN.b1, 'in'], ['n', BTN.b2, 'out']] as const)('%s + %i gets up: %s', (dir, btn, kind) => {
    const s = floored();
    expect(s.p[1].st).toBe('down');
    play(s, [], [[dir, btn]], 1);
    expect(s.p[1]).toMatchObject({ st: 'getup', kind });
  });
  it('kicks while getting up, stays down, and gets up alone in the end', () => {
    const s = floored(); play(s, [], [['n', BTN.b3]], 1); expect(s.p[1].mv).toBe('wake3');
    const r = floored(); play(r, [], [], 60); expect(r.p[1].st).toBe('down');
    play(r, [], [], 120); expect(r.p[1].st).toBe('idle');
  });
  it('a button on landing is a tech roll', () => {
    const s = ready(1); let teched = false;
    play(s, keysFor('1+2'), [], 0);
    const a = keysFor('1+2');
    for (let i = 0; i < 90; i++) { const k = a.shift() ?? ['n', 0] as const; const f = s.p[1]; const now = f.st === 'air' && f.vy < 0 && f.y < 0.1; if (step(s, bitsFor(k[0], k[1], 0), now ? BTN.b1 : 0).some((e) => e.k === 'tech')) teched = true; }
    expect(teched).toBe(true);
  });
});
