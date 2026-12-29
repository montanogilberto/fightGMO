import { readFileSync } from 'node:fs';
import { CHARACTERS } from '@fgmo/shared';
import { expect, test } from 'vitest';
import { BONES } from '../src/game/rig.ts';
import { ROSTER } from '../src/game/roster.ts';

/** The description at the start of a .glb: a 12-byte header, then the length and type of the JSON. */
function describe(url: string): { nodes: { name?: string }[]; materials: { name?: string }[] } {
  const file = readFileSync(new URL(`../src/assets/${url.split('/').at(-1)!.split('?')[0]}`, import.meta.url));
  return JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString());
}
test.each(CHARACTERS)('the model of %s has every bone, and something to paint with the colour of the side', (c) => {
  const { nodes, materials } = describe(ROSTER[c].model);
  expect(BONES.filter((b) => !nodes.some((n) => n.name === b))).toEqual([]);
  expect(materials.map((m) => m.name)).toContain('Team');
});
