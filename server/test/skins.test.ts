import { parseSkin, skinCode, skinOf } from '@fgmo/shared';
import { expect, it } from 'vitest';
import { pair, until } from './harness.ts';

const SKIN = '1f6feb-ffd23f-stripes-crown-ffc53d';

it('a skin is only what the editor offers', () => {
  expect(skinCode(parseSkin(SKIN)!)).toBe(SKIN);
  for (const bad of [null, 7, {}, '', 'x', `${SKIN}-extra`, SKIN.replace('stripes', 'rude words'), SKIN.replace('1f6feb', 'url(x)'), SKIN.replace('crown', '__proto__'), 'a'.repeat(10_000)]) expect(skinOf(bad)).toBe('');
});
it('everybody in the room sees the skin each one designed, and an invalid one is the original', async () => {
  const { h, g } = await pair({ skin: SKIN }, { skin: '<img src=x>' });
  await until(() => g.room.state.players.size === 2);
  expect([...g.room.state.players.values()].map((p) => p.skin)).toEqual([SKIN, '']);
  expect(h.room.state.players.get(h.room.sessionId)!.skin).toBe(SKIN);
});
