import { describe, expect, it } from 'vitest';
import { Cpu, RULES, cloneFight, newFight, step, type Fight } from '@fgmo/shared';
import { play, ready } from './fightKit.ts';

describe('match', () => {
  it('two rounds win it; time over goes to whoever has more health', () => {
    const s = ready();
    for (let r = 1; r <= 2; r++) {
      while (s.phase !== 'fight') step(s, 0, 0);
      expect(s.round).toBe(r);
      s.p[1].hp -= 10; s.clock = 3;
      play(s, [], [], 5);
      expect(s.result).toEqual({ winner: 0, how: 'time' });
      while ((s.phase as string) === 'ko') step(s, 0, 0);
    }
    expect(s.phase).toBe('over');
    expect(s.wins).toEqual([2, 0]);
  });
  it('a draw at match point is decided in one more round', () => {
    const s = ready(); s.wins = [1, 1]; s.clock = 2;
    play(s, [], [], 5);
    expect(s.wins).toEqual([1, 1]);
    while ((s.phase as string) === 'ko') step(s, 0, 0);
    expect(s.phase).toBe('intro');
  });

  const seeded = (n: number) => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 2 ** 32; };
  it('is deterministic: a copy given the same inputs ends the same', () => {
    const s = ready(); const [a, b] = [new Cpu('normal', 0, seeded(1)), new Cpu('hard', 1, seeded(2))];
    let twin: Fight | null = null;
    for (let i = 0; i < 4000; i++) {
      if (i === 500) twin = JSON.parse(JSON.stringify(cloneFight(s))) as Fight;
      const [x, y] = [a.next(s), b.next(s)];
      step(s, x, y); if (twin) step(twin, x, y);
    }
    expect(twin).toEqual(s);
  });
  it('the computer finishes whole matches, better at higher levels, and its numbers stay sane', () => {
    const wins = { easy: 0, hard: 0 }; const how = new Set<string>(); const used = new Set<string>(); let rounds = 0; let clock = 0;
    for (let n = 0; n < 12; n++) {
      const left = n % 2 === 0;
      const s = newFight(n % 4 < 2 ? 'gael' : 'gilbertito', n % 3 ? 'gilbertito' : 'gael');
      const [a, b] = [new Cpu(left ? 'hard' : 'easy', 0, seeded(n + 5)), new Cpu(left ? 'easy' : 'hard', 1, seeded(n + 50))];
      let guard = 0;
      while (s.phase !== 'over' && guard++ < 60 * 600) {
        step(s, a.next(s), b.next(s));
        for (const f of s.p) { if (![f.x, f.y, f.z, f.fx, f.fz, f.hp].every(Number.isFinite)) throw new Error('not a number'); if (f.mv) used.add(`${f.c}:${f.mv}`); }
        if (s.phase === 'ko' && s.t === RULES.koFrames) { how.add(s.result!.how); rounds++; clock += RULES.roundSeconds - s.clock / 60; }
      }
      expect(s.phase).toBe('over');
      const hardWon = (s.wins[0] > s.wins[1]) === left;
      wins[hardWon ? 'hard' : 'easy']++;
    }
    console.log('hard/easy', wins, 'endings', [...how], 'moves used', used.size, 'mean round s', (clock / rounds).toFixed(1));
    expect(wins.hard).toBeGreaterThanOrEqual(10);
    expect(how.has('ko')).toBe(true);
  });
});
