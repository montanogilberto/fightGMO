import { describe, expect, it } from 'vitest';
import { BTN, RULES, keysFor, moveOf, newBrawl, step, type Dir, type Fight, type FightFx } from '@fgmo/shared';
import { keys, kinds, play, ready } from './fightKit.ts';

const BOTH = BTN.b3 | BTN.b4;
const at = (distance: number, ki: number): Fight => { const s = ready(distance); s.p[0].ki = ki; return s; };

describe('ki', () => {
  it('holding 3+4 fills the bar; letting go stops, and it can not be blocked meanwhile', () => {
    const s = at(4, 0);
    play(s, keys('n', 50, BOTH), [], 50);
    expect(s.p[0]).toMatchObject({ st: 'power', kind: 'charge' });
    expect(s.p[0].ki).toBeGreaterThan(40);
    play(s, [], [], 3);
    expect(s.p[0].st).toBe('idle');
    const r = at(1, 0);
    expect(play(r, keys('n', 40, BOTH), [...keys('n', 5), ...keysFor('1')], 40).some((e) => e.k === 'hit' && e.counter)).toBe(true);
  });
  it('the two buttons one frame apart also charge', () => {
    const s = at(4, 0);
    play(s, [['n', BTN.b3], ...keys('n', 20, BOTH)], [], 21);
    expect(s.p[0].kind).toBe('charge');
  });
  it('hitting and being hit give ki', () => {
    const s = at(1.1, 0); s.p[1].ki = 0;
    play(s, keysFor('df1'), [], 30);
    expect(s.p[0].ki).toBeGreaterThan(s.p[1].ki);
    expect(s.p[1].ki).toBeGreaterThan(0);
  });
  it('without enough ki a power charges instead', () => {
    const s = at(4, 10);
    const fx = play(s, keysFor('u3+4'), [], 40);
    expect(kinds(fx)).not.toContain('beam');
    expect(s.p[0].ki).toBeGreaterThan(10);
  });
  it("Gilbertito keeps his ←3+4", () => {
    const s = ready(2, 'gilbertito'); play(s, keysFor('b3+4'), [], 4);
    expect(s.p[0].mv).toBe('b34');
  });
});

describe('ki sphere', () => {
  const go = (dir: Dir, answer = keys(dir, 80)) => { const s = at(4, 100); const fx = kinds(play(s, keysFor('d3+4'), answer, 80, ['n', dir])); return { s, r: fx.includes('block') ? 'block' : fx.includes('hit') ? 'hit' : 'whiff' }; };
  it('crosses the ring, costs ki, and is blocked standing, ducked or sidestepped', () => {
    const { s, r } = go('n');
    expect(r).toBe('hit');
    expect(s.p[1].hp).toBe(RULES.hp - moveOf('gael', 'blast').dmg);
    expect(s.p[0].ki).toBe(85);
    expect(s.shots).toEqual([]);
    expect(go('b').r).toBe('block');
    expect(go('d').r).toBe('whiff');
    expect(go('n', [...keys('n', 22), ...keys('u', 2), ...keys('n', 60)]).r).toBe('whiff');
  });
  it('two spheres cancel each other', () => {
    const s = at(5, 100); s.p[1].ki = 100;
    const fx = kinds(play(s, keysFor('d3+4'), keysFor('d3+4'), 80));
    expect(fx).toContain('clash');
    expect(fx).not.toContain('hit');
  });
  it('the advantage it reports is the real one', () => {
    for (const dir of ['n', 'b'] as const) {
      const s = at(2, 100); s.p[1].x = 1;
      let a = 0; let b = 0; let hit = false; let n = 0;
      play(s, keysFor('d3+4'), [], 120, ['n', dir], (x) => { if (x.stop) return; n++; if (x.last) hit = true; if (!a && hit && x.p[0].st !== 'attack') a = n; if (!b && hit && x.p[1].st !== 'stun' && x.p[1].st !== 'block') b = n; });
      expect(b - a, dir).toBe(s.last!.adv);
    }
  });
});

describe('wave', () => {
  it('reaches across the ring, spends half a bar, and knocks down', () => {
    const s = at(9, 60);
    const fx = play(s, keysFor('u3+4'), [], 80);
    expect(kinds(fx)).toContain('beam');
    expect(s.p[0].ki).toBe(10);
    expect(s.p[1].hp).toBe(RULES.hp - 45);
    expect(['air', 'down', 'splat']).toContain(s.p[1].st);
  });
  it('takes time to arrive', () => {
    const when = (d: number) => { const s = at(d, 60); return play(s, keysFor('u3+4'), [], 80).find((e: FightFx) => e.k === 'hit')!.f - s.f; };
    expect(when(10)).toBeGreaterThan(when(2) + 4);
  });
  it('blocked, hurts a little and never knocks out', () => {
    const s = at(4, 60);
    play(s, keysFor('u3+4'), [], 80, ['n', 'b']);
    expect(s.p[1].hp).toBe(RULES.hp - 9);
    const r = at(4, 60); r.p[1].hp = 1;
    play(r, keysFor('u3+4'), [], 80, ['n', 'b']);
    expect(r.p[1].hp).toBe(1);
  });
  it('a late sidestep avoids it, and a hit while loading stops it', () => {
    const s = at(4, 60);
    expect(kinds(play(s, keysFor('u3+4'), [...keys('n', 22), ...keys('u', 2), ...keys('n', 60)], 80))).not.toContain('hit');
    const r = at(1.1, 60);
    expect(kinds(play(r, keysFor('u3+4'), [...keys('n', 6), ...keysFor('1')], 60))).not.toContain('beam');
  });
  it('goes through a sphere', () => {
    const s = at(8, 60); s.p[1].ki = 100;
    const fx = play(s, keysFor('u3+4'), [...keys('n', 12), ...keysFor('d3+4')], 90);
    expect(kinds(fx)).toContain('clash');
    expect(s.p[0].hp).toBe(RULES.hp);
    expect(s.p[1].hp).toBeLessThan(RULES.hp);
  });
});

describe('Super', () => {
  it('spends a full bar, can not be hit while it starts, and does more damage for a while', () => {
    const s = at(1.1, 100);
    const fx = kinds(play(s, keys('n', 3, BOTH), [...keys('n', 4), ...keysFor('1')], RULES.superStart + 2));
    expect(fx).toContain('super');
    expect(fx).not.toContain('hit');
    expect(s.p[0].sup).toBeGreaterThan(400);
    expect(s.p[0].ki).toBeLessThan(5);
    s.p[1].x = s.p[0].x + 1; s.p[1].hp = 180;
    play(s, keysFor('df1'), [], 40);
    expect(s.p[1].hp).toBe(RULES.hp - Math.round(11 * RULES.superDamage));
    play(s, [], [], RULES.superFrames);
    expect(s.p[0].sup).toBe(0);
  });
  it('everything about ki starts again with each round', () => {
    const s = at(4, 100); s.p[0].sup = 100; s.p[1].hp = 1; s.clock = 2;
    play(s, [], [], RULES.koFrames + 5);
    expect(s.p[0]).toMatchObject({ ki: RULES.kiStart, sup: 0 });
    expect(s.shots).toEqual([]);
  });
});

it('Heat and Rage also start when their two buttons arrive one frame apart', () => {
  const s = ready();
  play(s, [['n', BTN.b2], ...keys('n', 3, BTN.b2 | BTN.b3)], [], 10);
  expect(s.p[0].heatUsed).toBe(true);
  expect(s.p[0].heat).toBeGreaterThan(0);
});

describe('ki in a brawl', () => {
  const brawl = () => { const s = newBrawl(['gael', 'gilbertito', 'gilbertito', 'gael']); while (s.phase === 'intro') step(s, 0, 0, 0, 0); for (const f of s.p) f.ki = 100; return s; };
  it('a sphere passes through friends, hits the first rival, and stops only whoever it hits', () => {
    const s = brawl(); const [a, b, c, d] = s.p as [typeof s.p[0], typeof s.p[0], typeof s.p[0], typeof s.p[0]];
    Object.assign(a, { x: -3, z: 0 }); Object.assign(c, { x: -1, z: 0 }); Object.assign(d, { x: 1, z: 0 }); Object.assign(b, { x: 3, z: 0 });
    s.shots.push({ n: 1, by: 0, x: -2, y: 1.3, z: 0, fx: 1, fz: 0 });
    for (let i = 0; i < 40 && d.hp === RULES.hp; i++) step(s, 0, 0, 0, 0);
    expect(d.hp).toBe(RULES.hp - 10);
    expect([a.hp, b.hp, c.hp]).toEqual([RULES.hp, RULES.hp, RULES.hp]);
    expect([a.stop, d.stop > 0]).toEqual([0, true]);
    expect(s.shots).toEqual([]);
  });
});
