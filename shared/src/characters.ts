import { chaman } from './fighters/chaman.ts';
import { gael } from './fighters/gael.ts';
import { gilbertito } from './fighters/gilbertito.ts';
import { trol } from './fighters/trol.ts';
import type { FighterDef } from './move.ts';

/** Everyone who can fight, in the order they are shown. The README explains how to add one. */
export const FIGHTERS = { gael, gilbertito, trol, chaman } satisfies Record<string, FighterDef>;
export type CharacterId = keyof typeof FIGHTERS;
export const CHARACTERS = Object.keys(FIGHTERS) as readonly CharacterId[];

/** Checks a choice coming from the network. Without a valid one, each seat gets a different character. */
export function characterOf(raw: unknown, slot: number): CharacterId {
  return CHARACTERS.find((c) => c === raw) ?? CHARACTERS[slot % CHARACTERS.length]!;
}
