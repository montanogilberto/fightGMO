import { Cpu, cloneFight, newBrawl, newFight, step, type Fight, type FightFx, type InputWire } from '@fgmo/shared';
import { expect, test } from 'vitest';
import { InputQueue } from '../../server/src/InputQueue.ts';
import { OnlineSource } from '../src/game/sources.ts';

/** A server and two browsers joined by a network that takes `delay` frames each way. */
function play(delay: number, frames: number, input: (who: number, f: number) => number) {
  const server: Fight = newFight('gael', 'gilbertito');
  server.t = 1;
  const queues = [new InputQueue(), new InputQueue()] as const;
  const mail: { at: number; go: () => void }[] = [];
  let now = 0;
  const post = (go: () => void) => mail.push({ at: now + delay, go });
  const shown: [FightFx[], FightFx[]] = [[], []];
  const real: FightFx[] = [];
  const clients = [0, 1].map((me) => {
    const s = new OnlineSource((m: InputWire) => post(() => queues[me as 0 | 1].push(m, 12)));
    s.me = me as 0 | 1; s.running = true;
    s.snapshot({ s: cloneFight(server), ack: 0, match: 1 });
    return s;
  });
  let furthest = 0;
  for (; now < frames; now++) {
    for (const m of mail.splice(0).sort((a, b) => a.at - b.at)) if (m.at <= now) m.go(); else mail.push(m);
    // The last second nobody touches anything, so everything in flight arrives.
    clients.forEach((c, me) => { shown[me as 0 | 1].push(...c.advance(now < frames - 90 ? input(me, now) : 0)); furthest = Math.max(furthest, c.ahead); });
    real.push(...step(server, queues[0].take(), queues[1].take()));
    if (server.f % 2 === 0) { const s = cloneFight(server); const acks = [queues[0].ack, queues[1].ack]; clients.forEach((c, me) => post(() => c.snapshot({ s: cloneFight(s), ack: acks[me]!, match: 1 }))); }
  }
  return { server, clients, shown, real, furthest };
}
const facts = (s: Fight) => s.p.map((p) => [p.hp, p.x.toFixed(3), p.z.toFixed(3), p.heatUsed]).concat([s.wins, [s.round]]);
/** Two people walking in and pressing things, always the same. */
const brawl = (who: number, f: number) => {
  const r = (n: number) => (((Math.floor(f / n) * 2654435761 + who * 40503) >>> 0) % 97) / 97;
  return (r(23) < 0.5 ? (who === 0 ? 2 : 1) : r(23) < 0.65 ? 8 : 0) | (f % 19 < 3 ? 16 << Math.floor(r(19) * 4) : 0);
};

test.each([0, 3, 6])('both screens end like the server with a delay of %i frames each way', (delay) => {
  const { server, clients } = play(delay, 1400, brawl);
  expect(server.p.some((p) => p.hp < 180) || server.round > 1).toBe(true);
  for (const c of clients) expect(facts(c.fight!)).toEqual(facts(server));
});
test('one press answers on the very next frame, however slow the network is', () => {
  const s = new OnlineSource(() => {});
  const f = newFight('gael', 'gilbertito'); f.t = 1;
  s.running = true; s.snapshot({ s: f, ack: 0, match: 1 });
  s.advance(0); s.advance(0); s.advance(16);
  expect(s.fight!.p[0].mv).toBe('jab');
});
test('replaying frames does not repeat the sounds and sparks of a hit', () => {
  const { shown, real } = play(5, 1400, brawl);
  const hits = (l: FightFx[]) => l.filter((e) => e.k === 'hit' || e.k === 'block').length;
  expect(hits(real)).toBeGreaterThan(5);
  for (const list of shown) expect(Math.abs(hits(list) - hits(real))).toBeLessThanOrEqual(Math.ceil(hits(real) * 0.35));
});
test('it waits for a server that stopped answering', () => {
  const s = new OnlineSource(() => {});
  s.running = true; s.snapshot({ s: newFight('gael', 'gilbertito'), ack: 0, match: 1 });
  for (let i = 0; i < 200; i++) s.advance(0);
  expect(s.ahead).toBe(20);
});
test('what is left of an earlier match is ignored', () => {
  const s = new OnlineSource(() => {});
  const second = newFight('gael', 'gael');
  s.snapshot({ s: second, ack: 0, match: 2 });
  s.snapshot({ s: newFight('gilbertito', 'gilbertito'), ack: 9, match: 1 });
  expect(s.fight).toBe(second);
});

test('in a brawl of 3 against 3 each screen ends like the server', () => {
  const server = newBrawl(['gael', 'gilbertito', 'gael', 'gilbertito', 'gael', 'gilbertito']); server.t = 1;
  const DELAY = 4; const people = [0, 3]; let x = 7;
  const bots = server.p.map((_, i) => new Cpu('hard', i, () => { x = (x * 48271) % 2147483647; return x / 2147483647; }));
  const mail: { at: number; go: () => void }[] = []; let now = 0;
  const post = (go: () => void) => mail.push({ at: now + DELAY, go });
  const queues = server.p.map(() => new InputQueue());
  const clients = people.map((me) => { const c = new OnlineSource((m) => post(() => queues[me]!.push(m, 12))); c.me = me; c.running = true; c.snapshot({ s: cloneFight(server), ack: 0, match: 1 }); return c; });
  for (; now < 1500; now++) {
    for (const m of mail.splice(0)) if (m.at <= now) m.go(); else mail.push(m);
    const quiet = now > 1400;
    clients.forEach((c, i) => c.advance(quiet ? 0 : brawl(i, now)));
    step(server, ...server.p.map((_, i) => (people.includes(i) ? queues[i]!.take() : quiet ? 0 : bots[i]!.next(server))));
    if (server.f % 3 === 0) { const s = cloneFight(server); clients.forEach((c, i) => { const ack = queues[people[i]!]!.ack; post(() => c.snapshot({ s: cloneFight(s), ack, match: 1 })); }); }
  }
  expect(server.p.some((p) => p.hp < 180) || server.round > 1).toBe(true);
  for (const c of clients) expect(facts(c.fight!)).toEqual(facts(server));
});
