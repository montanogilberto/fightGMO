import { CHARACTERS, MOVES } from '@fgmo/shared';
import { expect, test, vi } from 'vitest';

vi.stubGlobal('matchMedia', () => ({ matches: false }));
const { translated, notation } = await import('../src/i18n/moveNames.ts');

test('every move has its name in English', () => {
  expect(CHARACTERS.flatMap((c) => MOVES[c]).filter((m) => !translated(m.name)).map((m) => m.name)).toEqual([]);
});
test('commands read like in the arcade', () => {
  expect([notation('df1,2'), notation('ff2'), notation('b1+2'), notation('1,2,1'), notation('ws4')]).toEqual(['↘ 1, 2', '→→ 2', '← 1+2', '1, 2, 1', 'WS 4']);
});
