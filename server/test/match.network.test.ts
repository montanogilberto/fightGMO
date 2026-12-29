import { Client } from '@colyseus/sdk';
import { BTN, RULES, type InputWire } from '@fgmo/shared';
import { describe, expect, it } from 'vitest';
import { InputQueue } from '../src/InputQueue.ts';
import { URL_, connect, cut, host, pair, playing, post, sleep, until, type GRoom } from './harness.ts';

describe('InputQueue', () => {
  it('gives one input per frame, repeats the last one when late, and acknowledges what it used', () => {
    const q = new InputQueue();
    expect(q.take()).toBe(0);
    q.push([10, 1, 2, 3], 12);
    expect([q.take(), q.ack, q.take(), q.ack, q.take(), q.ack, q.take(), q.ack]).toEqual([1, 10, 2, 11, 3, 12, 3, 12]);
    q.push([12, 9, 4], 12); // frame 12 arrives twice
    expect([q.take(), q.ack]).toEqual([4, 13]);
  });
  it('never delays more than ten frames nor loses a press', () => {
    const q = new InputQueue();
    for (let n = 0; n < 30; n++) q.push([n, n === 5 ? BTN.b1 : 0], 12);
    const got = Array.from({ length: 10 }, () => q.take());
    expect(got.some((b) => b & BTN.b1)).toBe(true);
    expect(q.ack).toBe(29);
  });
  it('ignores anything that is not a list of small numbers', () => {
    const q = new InputQueue();
    for (const bad of [null, 'x', [], [1], [1, 'a'], [1, NaN], [-1, 2], { length: 3 }, [0, ...Array<number>(50).fill(1)], [1.5, 1]]) q.push(bad, 12);
    expect(q.take()).toBe(0);
    expect(q.ack).toBe(-1);
  });
});

/** Sends inputs at 60 per second, two at a time, like the browser. */
function drive(room: GRoom, bits: (n: number) => number) {
  let n = 0;
  const from = performance.now();
  const id = setInterval(() => { while (n < (performance.now() - from) * 0.06) { room.send('in', [n, bits(n), bits(n + 1)] satisfies InputWire); n += 2; } }, 15);
  return () => clearInterval(id);
}

describe('a match between two browsers', () => {
  it('both see the same fight, moved by the inputs of each one', async () => {
    const { h, g } = await playing({ character: 'gael', stage: 'volcano' }, { character: 'gilbertito' });
    expect(h.room.state.stage).toBe('volcano');
    const stop = [drive(h.room, (n) => BTN.right | (n % 40 < 3 ? BTN.b1 : 0)), drive(g.room, () => 0)];
    await until(() => h.p.snaps.some((m) => m.s.p[1].hp < RULES.hp), 9000);
    stop.forEach((f) => f());
    const last = h.p.snaps.at(-1)!;
    expect(last.s.p.map((p) => p.c)).toEqual(['gael', 'gilbertito']);
    expect(last.ack).toBeGreaterThan(30);
    await until(() => g.snaps.some((m) => m.s.f === last.s.f));
    expect(g.snaps.find((m) => m.s.f === last.s.f)!.s).toEqual(last.s);
  });

  it('runs at 60 frames per second and sends every other one', async () => {
    const { h } = await playing();
    const from = h.p.snaps.at(-1)!; const t = performance.now();
    await sleep(2000);
    const to = h.p.snaps.at(-1)!;
    const fps = (to.s.f - from.s.f) / ((performance.now() - t) / 1000);
    expect(fps).toBeGreaterThan(54); expect(fps).toBeLessThan(66);
  });

  it('a dropped player pauses the fight and returns to the same frame', async () => {
    const { h, g } = await playing();
    await until(() => h.p.snaps.length > 5);
    g.room.reconnection.enabled = false;
    const token = g.room.reconnectionToken;
    cut(g.room);
    await until(() => h.room.state.phase === 'suspended');
    const frozen = h.p.snaps.at(-1)!.s.f;
    await sleep(300);
    expect(h.p.snaps.at(-1)!.s.f).toBe(frozen);
    const back = await new Client(URL_).reconnect(token) as unknown as GRoom;
    back.onMessage('*', () => undefined);
    await until(() => h.room.state.phase === 'playing');
    await until(() => h.p.snaps.at(-1)!.s.f > frozen);
  });

  it('whoever leaves the match loses it, and the other can invite someone else', async () => {
    const { h, g } = await playing();
    await h.room.leave();
    await until(() => g.room.state.phase === 'over');
    expect(g.room.state).toMatchObject({ winner: 1, forfeit: true });
    g.room.send('lobby');
    await until(() => g.invites.length > 0);
    const res = await post('/api/invites/redeem', { invite: (g.invites[0] as { token: string }).token, name: 'Other' });
    expect(res.status).toBe(200);
    await connect(res.body);
    await until(() => g.room.state.players.size === 2);
    expect([...g.room.state.players.values()].map((p) => p.slot).sort()).toEqual([0, 1]);
  });
});

describe('lobby', () => {
  it('starts only when both are ready and the host says so', async () => {
    const { h, g } = await pair();
    h.room.send('ready', true); h.room.send('start');
    await sleep(150);
    expect(h.room.state.phase).toBe('lobby');
    g.room.send('ready', true); g.room.send('start');
    await sleep(250);
    expect(h.room.state.phase).toBe('lobby');
    h.room.send('start');
    await until(() => h.room.state.phase !== 'lobby');
  });
  it('only the host picks the stage; each player, their own character', async () => {
    const { h, g } = await pair();
    g.room.send('stage', 'rooftop'); g.room.send('character', 'gael'); h.room.send('character', 'nobody');
    await sleep(250);
    expect(h.room.state.stage).toBe('jungle');
    expect([...h.room.state.players.values()].map((p) => p.character)).toEqual(['gael', 'gael']);
    h.room.send('stage', 'rooftop');
    await until(() => g.room.state.stage === 'rooftop');
  });
  it('a third player never enters and an invitation works once', async () => {
    const h = await host();
    const go = () => post('/api/invites/redeem', { invite: h.invite.token, name: 'X' });
    const first = await go();
    expect(first.status).toBe(200);
    await connect(first.body);
    expect((await go()).body.error).toBe('INVITE_USED');
    expect((await post('/matchmake/joinById/' + h.room.roomId, {})).status).toBeGreaterThanOrEqual(400);
  });
});
