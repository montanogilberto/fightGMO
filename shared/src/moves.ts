import { CHARACTERS, FIGHTERS, type CharacterId } from './characters.ts';
import type { Move } from './move.ts';

export const MOVES = Object.fromEntries(CHARACTERS.map((c) => [c, FIGHTERS[c].moves])) as Readonly<Record<CharacterId, readonly Move[]>>;

const byId = {} as Record<CharacterId, Map<string, Move>>;
const byCmd = {} as Record<CharacterId, Map<string, Move>>;
for (const id of CHARACTERS) {
  byId[id] = new Map(MOVES[id].map((m) => [m.id, m]));
  byCmd[id] = new Map(MOVES[id].filter((m) => m.cmd).map((m) => [m.cmd!, m]));
}
export const moveOf = (c: CharacterId, id: string): Move => byId[c].get(id)!;
export const moveByCommand = (c: CharacterId, cmd: string): Move | undefined => byCmd[c].get(cmd);
/** Frames from the first to the last. */
export const lengthOf = (m: Move): number => m.i + m.a - 1 + m.r;

/** Every string of a character, for the move list: `1,2,1`. */
export function movelist(c: CharacterId): { cmd: string; hits: Move[] }[] {
  const out: { cmd: string; hits: Move[] }[] = [];
  const walk = (cmd: string, hits: Move[]) => {
    out.push({ cmd, hits });
    for (const [b, id] of Object.entries(hits[hits.length - 1]!.next)) walk(`${cmd},${b}`, [...hits, moveOf(c, id)]);
  };
  for (const m of MOVES[c]) if (m.cmd) walk(m.cmd, [m]);
  return out;
}
