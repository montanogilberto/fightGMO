import { describe, expect, it } from 'vitest';
import { CHARACTERS, MOVES, RULES, bitsFor, keysFor, step, type CharacterId } from '@fgmo/shared';
import { kinds, play, ready } from './fightKit.ts';

describe('juggles', () => {
  const combo = (c: CharacterId, launcher: string, then: string[]) => {
    const s = ready(1, c, 'gael');
    let top = 0; let ended = false; const queue = keysFor(launcher); const next = [...then];
    let worst = 0;
    for (let i = 0; i < 700 && !ended; i++) {
      const me = s.p[0];
      if (s.stop === 0 && queue.length === 0 && next.length && me.st !== 'attack') queue.push(...keysFor(next.shift()!));
      const k = s.stop > 0 ? [me.dir, 0] as const : queue.shift() ?? ['n', 0] as const;
      step(s, bitsFor(k[0], k[1], 0), 0);
      top = Math.max(top, s.p[1].y); worst = Math.max(worst, s.p[1].combo.dmg);
      if (s.p[1].st === 'down' || s.p[1].st === 'ko') ended = true;
    }
    return { dmg: worst, hits: s.p[1].combo.hits, torn: s.p[1].combo.torn, ended };
  };
  it('a launcher leads to a scaled combo with one tornado', () => {
    const g = combo('gael', 'df2', ['1,2', 'b2', 'df1,2']);
    const t = combo('gilbertito', 'uf4', ['4', 'b4', '1,2,4']);
    for (const r of [g, t]) {
      expect(r.hits).toBeGreaterThanOrEqual(4);
      expect(r.torn).toBe(true);
      expect(r.dmg).toBeGreaterThan(38);
      expect(r.dmg).toBeLessThan(RULES.hp * 0.5);
      expect(r.ended).toBe(true);
    }
  });
  it('no combo lasts for ever, whatever is pressed', () => {
    for (const c of CHARACTERS) for (const m of MOVES[c]) {
      if (!m.cmd || m.h === 't') continue;
      const r = combo(c, 'df2', Array<string>(30).fill(m.cmd === 'heat' ? '2+3' : m.cmd));
      expect(r.ended, `${c} ${m.cmd}`).toBe(true);
      expect(r.dmg, `${c} ${m.cmd}`).toBeLessThan(RULES.hp * 0.62);
    }
  });
  it('a body thrown against the wall sticks to it, once', () => {
    const s = ready(1);
    s.p[0].x = RULES.ring - 1.6; s.p[1].x = RULES.ring - 0.6;
    const fx = kinds(play(s, keysFor('1+2'), [], 60));
    expect(fx).toContain('splat');
    expect(s.p[1].combo.wall).toBe(true);
  });
});
