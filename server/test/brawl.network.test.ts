import { Client } from '@colyseus/sdk';
import { BTN, type InputWire } from '@fgmo/shared';
import { expect, it, test } from 'vitest';
import { InviteService } from '../src/InviteService.ts';
import { URL_, connect, cut, host, post, sleep, until, type GRoom } from './harness.ts';

const enter = async (invite: string, name: string) => { const res = await post('/api/invites/redeem', { invite, name }); if (res.status !== 200) throw new Error(res.body.error); return connect(res.body); };
const slots = (room: GRoom) => [...room.state.players.values()].map((p) => p.slot).sort();

test('an invitation with several uses lets in exactly that many', () => {
  let now = 0;
  const s = new InviteService(() => now);
  const i = s.issue('r', 60_000, 2);
  const [a, b] = [s.claim(i.token).grant, s.claim(i.code).grant];
  expect(() => s.claim(i.token)).toThrow('INVITE_USED');
  expect(s.consume('r', a)).toBe(true); expect(s.consume('r', a)).toBe(false);
  // The second one never arrives: their place is free again.
  now = 15_001;
  const c = s.claim(i.token).grant;
  expect(s.consume('r', b)).toBe(false); expect(s.consume('r', c)).toBe(true);
  expect(() => s.claim(i.token)).toThrow('INVITE_USED');
});

it('one link fills a room of 2 against 2, and nobody else enters', async () => {
  const h = await host({}, { size: 2 });
  await Promise.all(['B', 'C', 'D'].map((n) => enter(h.invite.token, n)));
  await until(() => h.room.state.players.size === 4);
  expect(slots(h.room)).toEqual([0, 1, 2, 3]);
  await expect(enter(h.invite.token, 'E')).rejects.toThrow(/INVITE_USED|ROOM_FULL/);
});

it('whoever leaves the lobby frees a place in the same link, and seats can be changed', async () => {
  const h = await host({}, { size: 2 });
  const b = await enter(h.invite.token, 'B');
  b.room.send('seat', 0); await sleep(120); // taken
  b.room.send('seat', 9); await sleep(120); // does not exist
  expect(slots(h.room)).toEqual([0, 1]);
  b.room.send('seat', 2);
  await until(() => slots(h.room).join() === '0,2');
  await b.room.leave();
  await until(() => h.room.state.players.size === 1);
  for (const n of ['C', 'D', 'E']) await enter(h.invite.token, n);
  await until(() => h.room.state.players.size === 4);
});

/** A brawl of 2 against 2 with two people, on the same side. */
async function brawl() {
  const h = await host({}, { size: 2, level: 'hard' });
  const g = await enter(h.invite.token, 'B');
  g.room.send('seat', 2);
  await until(() => slots(h.room).join() === '0,2');
  h.room.send('ready', true); g.room.send('ready', true);
  await until(() => [...h.room.state.players.values()].every((p) => p.ready));
  h.room.send('start');
  await until(() => h.room.state.phase === 'playing' && h.p.snaps.length > 0);
  return { h, g };
}
it('the computer plays the free seats and people play theirs', async () => {
  const { h, g } = await brawl();
  let n = 0;
  const id = setInterval(() => { g.room.send('in', [n, BTN.up, BTN.up] satisfies InputWire); n += 2; }, 33);
  await until(() => { const s = h.p.snaps.at(-1)!.s; return s.phase === 'fight' && s.p[1].bits !== 0 && s.p[2]!.bits === BTN.up; }, 8000);
  clearInterval(id);
  expect(h.p.snaps.at(-1)!.s.p).toHaveLength(4);
  expect(JSON.stringify(h.p.snaps.at(-1)!.s).length).toBeLessThan(8000);
});
it('a drop does not stop the others; they return to the same seat', async () => {
  const { h, g } = await brawl();
  g.room.reconnection.enabled = false;
  const token = g.room.reconnectionToken;
  cut(g.room);
  await until(() => [...h.room.state.players.values()].some((p) => p.connection === 'RECONNECTING'));
  const f = h.p.snaps.at(-1)!.s.f;
  await until(() => h.p.snaps.at(-1)!.s.f > f + 30);
  expect(h.room.state.phase).toBe('playing');
  await until(() => h.p.snaps.at(-1)!.s.p[2]!.bits !== 0, 6000); // the computer covers
  const back = await new Client(URL_).reconnect(token) as unknown as GRoom;
  back.onMessage('*', () => undefined);
  await until(() => [...h.room.state.players.values()].every((p) => p.connection === 'CONNECTED'));
  expect(slots(h.room)).toEqual([0, 2]);
});
it('the host leaving hands the room over and the fight goes on', async () => {
  const { h, g } = await brawl();
  await h.room.leave();
  await until(() => g.room.state.players.size === 1);
  expect([g.room.state.phase, [...g.room.state.players.values()][0]!.host]).toEqual(['playing', true]);
});
it('one person can start alone in a brawl, never in a duel', async () => {
  const [a, b] = [await host({}, { size: 4 }), await host({}, { size: 99 })];
  expect([a.room.state.size, b.room.state.size]).toEqual([4, 1]);
  for (const r of [a, b]) { r.room.send('ready', true); r.room.send('start'); }
  await until(() => a.room.state.phase !== 'lobby');
  await sleep(150);
  expect(b.room.state.phase).toBe('lobby');
});
