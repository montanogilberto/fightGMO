import { sideOf, type Fight } from '@fgmo/shared';

/**
 * The two fighters the screen is about: [left, right]. In a duel, both. In a brawl, whoever holds this device and the
 * rival they are looking at; once knocked out, a teammate who is still standing.
 */
export function frontOf(s: Fight, me: number): [number, number] {
  if (s.p.length === 2) return [0, 1];
  let who = me;
  if (s.p[me]!.st === 'ko') {
    const mate = s.p.findIndex((f, i) => sideOf(i) === sideOf(me) && f.hp > 0);
    if (mate >= 0) who = mate;
  }
  const { foe } = s.p[who]!;
  return sideOf(who) === 0 ? [who, foe] : [foe, who];
}
