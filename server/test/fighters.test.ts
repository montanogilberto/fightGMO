import { describe, expect, it } from 'vitest';
import { CHARACTERS, FIGHTERS, MOVES, keysFor, movelist } from '@fgmo/shared';
import { play, ready } from './fightKit.ts';

/** What the rules and the computer take for granted of anyone in the roster. */
describe.each(CHARACTERS)('%s is complete', (c) => {
  const commands = new Set(movelist(c).map((m) => m.cmd));
  it('has no repeated moves or commands', () => {
    const ids = MOVES[c].map((m) => m.id); const cmds = MOVES[c].flatMap((m) => m.cmd ?? []);
    expect([ids.length, cmds.length]).toEqual([new Set(ids).size, new Set(cmds).size]);
  });
  it('has the moves the computer always counts on, and a Heat Smash', () => {
    expect(['1,2', 'df1', 'df2', 'df4', 'heat'].filter((x) => !commands.has(x))).toEqual([]);
  });
  it('the combos of the computer use its own moves', () => {
    const { punish, chase, chaseLate, tornado, ender, juggle } = FIGHTERS[c].tactics;
    expect(juggle.length).toBeGreaterThan(0);
    expect([punish, chase, chaseLate, tornado, ender, ...juggle].filter((x) => !commands.has(x))).toEqual([]);
    expect(MOVES[c].find((m) => m.cmd === tornado)?.tornado).toBe(true);
  });
  it('df2 launches', () => {
    const s = ready(1, c);
    let top = 0;
    play(s, keysFor('df2'), [], 60, ['n', 'n'], (x) => { top = Math.max(top, x.p[1].y); });
    expect(top).toBeGreaterThan(0.5);
  });
});
