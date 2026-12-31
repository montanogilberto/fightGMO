import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { matchMaker } from '@colyseus/core';
import { STAGES, TEAM_SIZES } from '@fgmo/shared';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadEnv } from '../src/env.ts';
import { Platform, passOf, placeOf, type MatchReport } from '../src/Platform.ts';
import { FightRoom } from '../src/rooms/FightRoom.ts';
import { connect, env, host, post, sleep, until } from './harness.ts';

const KEY = 'only-for-automated-tests-1234';
const HOST = 'h'.repeat(24);
const GUEST = 'g'.repeat(24);
/** Stands for the menu's server. */
let menu: Server;
let url = '';
let slow = 0;
let got: { path: string; auth: string | undefined; body: MatchReport }[] = [];
const reports = (session: string) => got.filter((g) => g.path === '/api/games/match' && g.body.session === session).map((g) => g.body);
const ended = (session: string) => got.some((g) => g.path === '/api/games/end' && g.body.session === session);

beforeAll(async () => {
  menu = createServer((req, res) => {
    let text = '';
    req.on('data', (d) => { text += d; }).on('end', () => {
      got.push({ path: req.url!, auth: req.headers.authorization, body: JSON.parse(text) as MatchReport });
      setTimeout(() => res.setHeader('Content-Type', 'application/json').end(JSON.stringify({ nicks: { [HOST]: 'Jaguar Veloz 27', [GUEST]: 'Lobo Audaz 31' } })), slow);
    });
  });
  await new Promise<void>((r) => menu.listen(0, r));
  url = `http://127.0.0.1:${(menu.address() as AddressInfo).port}`;
});
beforeEach(() => { FightRoom.deps = { ...FightRoom.deps, env: { ...env, inviteTtlSeconds: 60 }, platform: new Platform(url, KEY) }; });
afterAll(() => { menu.close(); });
afterEach(() => { got = []; slow = 0; vi.unstubAllEnvs(); vi.restoreAllMocks(); });

const redeem = (code: string, body = {}) => post('/api/invites/redeem', { invite: code, name: 'Otro nombre', ...body });
const names = (h: Awaited<ReturnType<typeof host>>) => [...h.room.state.players.values()].map((p) => p.name);

describe('platform', () => {
  it('reports a duel from opening to end, with the nicknames of the menu', async () => {
    const h = await host({}, { name: 'Mi nombre real', pass: HOST, stage: 'volcano' });
    const { roomId } = h.room;
    const last = () => reports(roomId).at(-1);
    expect(names(h)).toEqual(['Jugador 1']);
    await until(() => !!last());
    expect(last()).toEqual({ session: roomId, host: HOST, guests: [], code: h.invite.code, players: 1, max: 2, place: 'Pelea · Corazón del Volcán' });
    expect(got.every((g) => g.auth === `Bearer ${KEY}`)).toBe(true);
    const res = await redeem(last()!.code!, { pass: GUEST });
    expect(res.status).toBe(200);
    const g = await connect(res.body);
    await until(() => last()?.players === 2);
    expect(last()).toMatchObject({ code: null, guests: [GUEST] });
    await until(() => names(h).join() === 'Jaguar Veloz 27,Lobo Audaz 31');
    expect(JSON.stringify([h.room.state, g.room.state])).not.toMatch(new RegExp(`${GUEST}|${HOST}|real|Otro`));
    // Nobody enters in the middle of a fight, and leaving frees the seat again.
    h.room.send('ready', true); g.room.send('ready', true);
    await until(() => [...h.room.state.players.values()].every((p) => p.ready));
    h.room.send('start');
    await until(() => h.room.state.phase === 'playing');
    await g.room.leave();
    await until(() => h.room.state.phase === 'over');
    await until(() => last()?.players === 1);
    expect(last()).toMatchObject({ code: null, guests: [] });
    h.room.send('lobby');
    await until(() => !!last()?.code);
    await h.room.leave();
    await until(() => ended(roomId));
  });

  it('says it goes on every 30 seconds, and nothing meanwhile', async () => {
    const h = await host({}, { pass: HOST });
    await until(() => reports(h.room.roomId).length === 1);
    await sleep(1300);
    expect(reports(h.room.roomId)).toHaveLength(1);
    (matchMaker.getLocalRoomById(h.room.roomId) as FightRoom).state.tick += 30 * 60;
    await until(() => reports(h.room.roomId).length === 2);
    await h.room.leave();
  });

  it('a brawl keeps its code until it is full or it starts', async () => {
    const h = await host({}, { pass: HOST, size: 2 });
    const last = () => reports(h.room.roomId).at(-1);
    await until(() => !!last());
    expect(last()).toMatchObject({ players: 1, max: 4, place: 'Batalla 2 contra 2 · Ruinas de la Selva' });
    const g = await connect((await redeem(last()!.code!, { pass: GUEST })).body);
    await until(() => last()?.players === 2);
    expect(last()!.code).toBe(h.invite.code);
    h.room.send('ready', true); g.room.send('ready', true);
    await until(() => [...h.room.state.players.values()].every((p) => p.ready));
    h.room.send('start');
    await until(() => last()?.code === null);
    await g.room.leave(); await h.room.leave();
  });

  it('there is always a code that works, unless the host cancels it', async () => {
    FightRoom.deps.env = { ...env, inviteTtlSeconds: 1 };
    const h = await host({}, { pass: HOST });
    const last = () => reports(h.room.roomId).at(-1);
    await until(() => !!last()?.code && last()!.code !== h.invite.code);
    h.room.send('invite:cancel');
    await until(() => last()?.code === null);
    await h.room.leave();
  });

  it('nobody shows a name of their own in a room of the menu', async () => {
    const h = await host({}, { pass: HOST });
    const g = await connect((await redeem(h.invite.code)).body);
    await until(() => names(h).join() === 'Jaguar Veloz 27,Jugador 2');
    expect(reports(h.room.roomId).at(-1)!.guests).toEqual([]);
    await g.room.leave(); await h.room.leave();
  });

  it('says nothing of rooms that did not come from the menu', async () => {
    const [alone, wrong] = [await host({}, { name: 'Ana' }), await host({}, { name: 'Beto', pass: 'x' })];
    await sleep(1300);
    expect(got).toEqual([]);
    expect([names(alone), names(wrong)]).toEqual([['Ana'], ['Beto']]);
    await alone.room.leave(); await wrong.room.leave();
  });

  it('without the variables, a pass changes nothing', async () => {
    FightRoom.deps.platform = null;
    const h = await host({}, { name: 'Ana', pass: HOST });
    await sleep(1300);
    expect(got).toEqual([]);
    expect(names(h)).toEqual(['Ana']);
    await h.room.leave();
  });

  it('the end is the last thing the menu hears, even when it is slow', async () => {
    slow = 700;
    const h = await host({}, { pass: HOST });
    await until(() => reports(h.room.roomId).length === 1);
    await h.room.leave();
    await until(() => ended(h.room.roomId));
    await sleep(900);
    expect(got.map((g) => g.path)).toEqual(['/api/games/match', '/api/games/end']);
  });

  it('the fight goes on when the menu does not answer, and the logs keep the secrets', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    FightRoom.deps.platform = new Platform('http://127.0.0.1:9', KEY);
    const h = await host({}, { pass: HOST });
    const g = await connect((await redeem(h.invite.code, { pass: GUEST })).body);
    h.room.send('ready', true); g.room.send('ready', true);
    await until(() => [...h.room.state.players.values()].every((p) => p.ready));
    h.room.send('start');
    await until(() => h.room.state.phase === 'playing' && warn.mock.calls.length > 0);
    expect(warn.mock.calls.join()).not.toMatch(new RegExp(`${KEY}|${HOST}|${GUEST}`));
    await g.room.leave(); await h.room.leave();
  });
});

describe('settings', () => {
  const set = (PLATFORM_URL: string, PLATFORM_KEY: string) => { vi.stubEnv('PLATFORM_URL', PLATFORM_URL); vi.stubEnv('PLATFORM_KEY', PLATFORM_KEY); };

  it('is off by default, and needs both', () => {
    set('', ''); expect(loadEnv().platform).toBeNull();
    expect(env.platform).toBeNull();
    set('https://menu.test/', KEY); expect(loadEnv().platform).toEqual({ url: 'https://menu.test', key: KEY });
    set('https://menu.test', ''); expect(loadEnv).toThrow('go together');
    set('', KEY); expect(loadEnv).toThrow('go together');
  });
  it('rejects a bad key without showing it', () => {
    for (const bad of ['short-key', `${KEY}\nmore-of-it`, `${KEY} spaced`]) {
      set('https://menu.test', bad);
      expect(loadEnv).toThrow('PLATFORM_KEY needs 24');
      try { loadEnv(); } catch (e) { expect((e as Error).message).not.toContain(bad); }
    }
  });
  it('takes only passes that look like one, and places fit the menu', () => {
    expect([passOf(HOST), passOf('x'), passOf(`${HOST}/..`), passOf(7), passOf(undefined)]).toEqual([HOST, null, null, null, null]);
    for (const size of TEAM_SIZES) for (const stage of STAGES) expect(placeOf(size, stage).length).toBeLessThanOrEqual(40);
  });
});
