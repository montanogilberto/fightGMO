import { bitsFor, newFight, step, type CharacterId, type Dir, type Fight, type FightFx, type Key } from '@fgmo/shared';

export const keys = (dir: Dir, n: number, btn = 0): Key[] => Array.from({ length: n }, () => [dir, btn] as const);
/** A fight already started, with both at `distance`. */
export function ready(distance = 1.1, a: CharacterId = 'gael', b: CharacterId = 'gael'): Fight {
  const s = newFight(a, b);
  while (s.phase === 'intro') step(s, 0, 0);
  s.p[0].x = -distance / 2; s.p[1].x = distance / 2;
  return s;
}
/** Plays both lists of keys; whoever runs out keeps the last direction given by `rest`. */
export function play(s: Fight, a: Key[], b: Key[], frames = Math.max(a.length, b.length), rest: [Dir, Dir] = ['n', 'n'], each?: (s: Fight) => void): FightFx[] {
  const out: FightFx[] = [];
  let ia = 0; let ib = 0;
  for (let i = 0; i < frames; i++) {
    const ka = a[ia] ?? [rest[0], 0] as const; const kb = b[ib] ?? [rest[1], 0] as const;
    if (s.stop === 0) { ia++; ib++; }
    out.push(...step(s, bitsFor(ka[0], ka[1], 0), bitsFor(kb[0], kb[1], 1)));
    each?.(s);
  }
  return out;
}
export const kinds = (fx: FightFx[]) => fx.map((e) => e.k);
