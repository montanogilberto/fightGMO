import { describe, expect, it } from 'vitest';
import { BTN, CHARACTERS, MOVES, bitsFor, keysFor, lengthOf, moveByCommand, moveOf, movelist, step, type CharacterId, type Dir, type FightFx } from '@fgmo/shared';
import { keys, play, ready } from './fightKit.ts';

describe('frame data', () => {
  /** Frames until each one is free after `cmd` connects. */
  const advantage = (c: CharacterId, id: string, dir: Dir): number => {
    const s = ready(1.0, c);
    const m = moveOf(c, id);
    step(s, 0, bitsFor(dir, 0, 1));
    Object.assign(s.p[0], { st: 'attack', mv: id, mf: 0, done: false, t: 0 });
    let a = 0; let b = 0;
    for (let i = 1; i < 200 && !(a && b); i++) {
      step(s, 0, bitsFor(dir, 0, 1));
      if (s.stop > 0) continue;
      if (!a && s.p[0].st !== 'attack') a = i;
      if (!b && s.p[0].done && s.p[1].st !== 'block' && s.p[1].st !== 'stun') b = i;
    }
    expect(m.id).toBe(id);
    return b - a;
  };
  it.each(CHARACTERS.flatMap((c) => MOVES[c].filter((m) => m.h !== 't' && !m.unblockable && m.special !== 'blast').map((m) => [c, m.id] as const)))('%s %s: the advantage on block is the one in the table', (c, id) => {
    const m = moveOf(c, id);
    expect(advantage(c, id, m.h === 'l' ? 'db' : 'b')).toBe(m.blk);
  });
  it.each(CHARACTERS.flatMap((c) => MOVES[c].filter((m) => m.h !== 't' && m.on === 'stun' && m.special !== 'blast').map((m) => [c, m.id] as const)))('%s %s: the advantage on hit is the one in the table', (c, id) => {
    expect(advantage(c, id, 'n')).toBe(moveOf(c, id).hit);
  });

  it('a jab hits on frame 10, and only from -10 can a 10-frame jab punish', () => {
    const punished = (blk: number) => {
      const s = ready(0.8);
      step(s, 0, bitsFor('b', 0, 1));
      Object.assign(s.p[0], { st: 'attack', mv: 'df1', mf: 0, done: false });
      while (s.p[1].st !== 'block') step(s, 0, bitsFor('b', 0, 1));
      s.p[1].stun += blk - moveOf('gael', 'df1').blk;
      // Holds back to block as soon as possible, while the other jabs as soon as possible.
      let out: FightFx[] = [];
      for (let i = 0; i < 60; i++) { const free = s.p[1].st !== 'block' || s.p[1].stun <= 1; out = out.concat(step(s, bitsFor('b', 0, 0), free ? BTN.b1 : 0)); }
      return out.some((e) => e.who === 1 && e.k === 'hit');
    };
    expect(punished(-10)).toBe(true);
    expect(punished(-9)).toBe(false);
  });

  it('natural strings can not be blocked after the first hit', () => {
    for (const c of CHARACTERS) {
      const s = ready(1, c);
      const fx = play(s, keysFor('1,2'), keys('n', 10), 60, ['n', 'b']);
      expect(fx.filter((e) => e.k === 'hit')).toHaveLength(2);
    }
  });

  it('counter-hit: hitting someone who is attacking gives more', () => {
    const s = ready();
    // Gael's high kick only launches on a counter-hit.
    play(s, keysFor('4'), [...keys('n', 2), ...keysFor('df2')], 40);
    expect(s.last).toMatchObject({ by: 0, move: '4', result: 'counter' });
    expect(s.p[1].combo.air).toBeGreaterThan(0);
  });
});

describe('move lists', () => {
  it.each(CHARACTERS)('%s: every command and string can be performed', (c) => {
    for (const { cmd, hits } of movelist(c)) {
      const s = ready(cmd.startsWith('ff') ? 2.4 : 1.1, c);
      if (cmd === 'heat') { s.p[0].heat = 300; s.p[0].heatUsed = true; }
      if (cmd === 'df1+2') s.p[0].hp = 30;
      s.p[0].ki = 90;
      const seen: string[] = [];
      play(s, keysFor(cmd === 'heat' ? '2+3' : cmd), [], 150, ['n', 'n'], (x) => { const id = x.p[0].mv; if (id && seen.at(-1) !== id) seen.push(id); });
      expect(seen.slice(-hits.length), cmd).toEqual(hits.map((h) => h.id));
    }
  });
  it('strings point to moves that exist and nothing is instant', () => {
    for (const c of CHARACTERS) for (const m of MOVES[c]) {
      for (const id of Object.values(m.next)) expect(moveOf(c, id)).toBeDefined();
      expect(lengthOf(m)).toBeGreaterThan(20);
      if (m.cmd && !m.special) expect(moveByCommand(c, m.cmd)?.id).toBe(m.id);
    }
  });
});
