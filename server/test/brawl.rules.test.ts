import { BTN, Cpu, RULES, cloneFight, matchWinner, newBrawl, sideOf, step, type CharacterId, type Fight, type FightFx } from '@fgmo/shared';
import { describe, expect, it, test } from 'vitest';

const cast = (n: number) => Array.from({ length: n * 2 }, (_, i): CharacterId => (i % 4 < 2 ? 'gael' : 'gilbertito'));
function ready(n: number): Fight {
  const s = newBrawl(cast(n));
  while (s.phase === 'intro') step(s);
  return s;
}
/** Everybody else far away, in line. */
const place = (s: Fight, at: Record<number, [number, number]>) => s.p.forEach((f, i) => { [f.x, f.z] = at[i] ?? [sideOf(i) ? 6 : -6, i - 3]; });
const run = (s: Fight, frames: number, bits: Record<number, number> = {}) => { const out: FightFx[] = []; for (let i = 0; i < frames; i++) out.push(...step(s, ...s.p.map((_, j) => bits[j] ?? 0))); return out; };
const rng = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

test.each([2, 3, 4])('%i against %i starts in two lines, each one in front of a rival, without touching', (n) => {
  const s = ready(n);
  expect(s.p).toHaveLength(n * 2);
  s.p.forEach((f, i) => {
    expect(sideOf(f.foe)).not.toBe(sideOf(i));
    expect(Math.hypot(f.x, f.z)).toBeLessThan(RULES.ring);
    s.p.forEach((g, j) => { if (i !== j) expect(Math.hypot(f.x - g.x, f.z - g.z)).toBeGreaterThan(RULES.body); });
  });
});
test('uneven sides are refused', () => { expect(() => newBrawl(['gael', 'gael', 'gael'])).toThrow(); });

describe('hits', () => {
  it('never reach a teammate', () => {
    const s = ready(2);
    place(s, { 0: [0, 0], 2: [0.9, 0], 1: [5, 0] });
    s.p[0].foe = 1;
    run(s, 40, { 0: BTN.b1 });
    expect(s.p[2]!.hp).toBe(RULES.hp);
  });
  it('freeze only those involved', () => {
    const s = ready(2);
    place(s, { 0: [-0.5, 0], 1: [0.5, 0] });
    let guard = 0;
    while (s.p[1].hp === RULES.hp && guard++ < 60) step(s, BTN.b1);
    expect([s.p[0].stop > 0, s.p[1].stop > 0, s.p[2]!.stop, s.p[3]!.stop, s.stop]).toEqual([true, true, 0, 0, 0]);
  });
  it('are blocked from the front but not from behind', () => {
    const hurt = (x: number) => {
      const s = ready(2);
      // Slot 1 guards against slot 0, on its left; slot 2 attacks from `x`.
      place(s, { 0: [-1.6, 0], 1: [0, 0], 2: [x, 0] });
      s.p[2]!.foe = 1; s.p[1].lock = 999;
      // For slot 1, back is to the right of the screen.
      for (let i = 0; i < 14; i++) { step(s, 0, BTN.right, BTN.b1); s.p[1].x = 0; }
      return s.p[1].hp < RULES.hp;
    };
    expect(hurt(-1)).toBe(false);
    expect(hurt(1)).toBe(true);
  });
});

describe('the rival they look at', () => {
  it('changes with the button, going round those still standing', () => {
    const s = ready(3);
    const seen = [s.p[0].foe];
    for (let i = 0; i < 3; i++) { step(s, BTN.swap); step(s); seen.push(s.p[0].foe); }
    expect(seen).toEqual([1, 3, 5, 1]);
    s.p[3]!.hp = 0;
    step(s, BTN.swap); step(s);
    expect(s.p[0].foe).toBe(5);
  });
  it('is another one when theirs is out', () => {
    const s = ready(2);
    s.p[1].hp = 0; step(s);
    expect(s.p[0].foe).toBe(3);
  });
  it('is somebody much closer, unless they chose', () => {
    const s = ready(2);
    place(s, { 0: [0, 0], 1: [4, 0], 3: [1, 0] });
    step(s, BTN.swap); s.p[0].foe = 1;
    step(s); expect(s.p[0].foe).toBe(1);
    s.p[0].lock = 0; step(s); expect(s.p[0].foe).toBe(3);
  });
});

describe('rounds', () => {
  it('go on until a whole side is out', () => {
    const s = ready(2);
    s.p[1].hp = 0; step(s);
    expect(s.phase).toBe('fight');
    s.p[3]!.hp = 0; step(s);
    expect([s.phase, s.result?.winner, s.wins]).toEqual(['ko', 0, [1, 0]]);
    run(s, RULES.koFrames + 1);
    expect([s.round, ...s.p.map((f) => f.hp)]).toEqual([2, ...Array<number>(4).fill(RULES.hp)]);
  });
  it('are for the side with more health in total when time runs out', () => {
    const s = ready(2);
    s.p[0].hp = 0; s.p[2]!.hp = 170; s.p[1].hp = 80; s.p[3]!.hp = 80; s.clock = 1;
    step(s);
    expect(s.result).toEqual({ winner: 0, how: 'time' });
  });
  it('announce the K.O. only with the last one', () => {
    const s = ready(2);
    const finish = (slot: number) => { place(s, { 0: [-0.5, 0], [slot]: [0.5, 0] }); s.p[0].foe = slot; s.p[slot]!.hp = 1; return run(s, 30, { 0: BTN.b1 }).map((e) => e.k); };
    const first = finish(1);
    expect(first).toContain('out'); expect(first).not.toContain('ko');
    run(s, 40);
    expect(finish(3)).toContain('ko');
  });
});

test('a throw in the middle of the crowd always ends, for both', () => {
  const s = ready(3);
  place(s, { 0: [-0.45, 0], 1: [0.45, 0], 2: [-0.45, 0.9], 3: [0.45, 0.9] });
  const fx = run(s, 30, { 0: BTN.b1 | BTN.b3 });
  expect(fx.map((e) => e.k)).toContain('grab');
  run(s, 200);
  expect(s.p.filter((f) => f.st === 'grab' || f.st === 'grabbed')).toEqual([]);
  expect(s.p[1].hp).toBeLessThan(RULES.hp);
});

test.each([[2, 1], [2, 2], [3, 3], [3, 4], [4, 5], [4, 6]])('%i against %i played by the computer reaches the end, and twice the same (seed %i)', (n, seed) => {
  const play = () => {
    const s = newBrawl(cast(n));
    const bots = s.p.map((_, i) => new Cpu('hard', i, rng(seed * 100 + i)));
    let frames = 0;
    for (; matchWinner(s) === null && frames < 40_000; frames++) {
      step(s, ...bots.map((b) => b.next(s)));
      for (const [i, f] of s.p.entries()) {
        if (!Number.isFinite(f.x + f.y + f.z + f.fx + f.fz) || Math.hypot(f.x, f.z) > RULES.ring + 0.5) throw new Error(`slot ${i} is lost at frame ${s.f}`);
        // Longer than any state that ends by itself.
        if (['grab', 'grabbed', 'stun', 'block', 'attack', 'air', 'splat', 'crumple'].includes(f.st) && f.t > 400) throw new Error(`slot ${i} is stuck in ${f.st}`);
      }
    }
    return s;
  };
  const s = play();
  expect(matchWinner(s)).not.toBeNull();
  expect(play()).toEqual(cloneFight(s));
});
