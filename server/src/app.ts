import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import express, { type Request, type Response } from 'express';
import { Server, matchMaker } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { type ApiErrorCode } from '@fgmo/shared';
import type { GameEnv } from './env.ts';
import { TicketVerifier, type Account } from './identity.ts';
import { InviteError, InviteService } from './InviteService.ts';
import { Platform, passOf } from './Platform.ts';
import { Presence } from './Presence.ts';
import { rateLimit } from './rateLimit.ts';
import { RoomQuota, visitorKey } from './RoomQuota.ts';
import { FightRoom } from './rooms/FightRoom.ts';

const HTTP_STATUS: Partial<Record<ApiErrorCode, number>> = {
  BAD_REQUEST: 400, AUTH_REQUIRED: 401, AUTH_INVALID: 401, INVITE_INVALID: 404, INVITE_EXPIRED: 410, INVITE_USED: 409, INVITE_CANCELLED: 410, ROOM_FULL: 409, ROOM_GONE: 410, SERVER_BUSY: 503, TOO_MANY_ROOMS: 429,
};
const fail = (res: Response, code: ApiErrorCode) => { res.status(HTTP_STATUS[code] ?? 500).json({ error: code }); };

export interface AppOptions { env: GameEnv; /** Folder with the built client; skipped when missing (dev uses Vite). */ clientDir?: string; trustProxy?: number; latencyMs?: number }

export function createApp({ env, clientDir, trustProxy = 0, latencyMs = 0 }: AppOptions): Server {
  const invites = new InviteService();
  const quota = new RoomQuota();
  const presence = new Presence();
  const platform = env.platform && new Platform(env.platform.url, env.platform.key);
  FightRoom.deps = { env, invites, quota, platform };
  const tickets = env.ticketPublicKey ? new TicketVerifier(env.ticketPublicKey) : null;

  /** Who is calling: a verified account, null for a guest, or an error code. */
  const identify = (req: Request): { account: Account | null } | { error: ApiErrorCode } => {
    const [scheme, ticket] = (req.headers.authorization ?? '').split(' ');
    if (scheme?.toLowerCase() === 'bearer' && ticket) {
      const account = tickets?.verify(ticket) ?? null;
      return account ? { account } : { error: 'AUTH_INVALID' };
    }
    return env.allowGuests ? { account: null } : { error: 'AUTH_REQUIRED' };
  };

  // Rooms are only reachable through the two endpoints below. Colyseus' own create/join/joinById
  // routes stay closed; `reconnect` is needed by the client SDK and requires a reconnection token.
  matchMaker.controller.exposedMethods = ['reconnect'];

  const server = new Server({
    greet: false,
    transport: new WebSocketTransport({ server: createServer(), pingInterval: 2500, pingMaxRetries: 2, /* a WebRTC offer takes 2-6 KB */ maxPayload: 8192 }),
    express: (app) => {
      app.set('trust proxy', trustProxy);
      app.disable('x-powered-by');
      app.use((_req, res, next) => {
        // The invitation token is in the URL: never leak it through the Referer header.
        res.set({ 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY' });
        next();
      });
      app.get('/health', (_req, res) => { res.json({ status: 'ok' }); });

      // Every open page of the game says it is still there, whatever the player is doing. The limit is for a whole network.
      const beats = rateLimit(600);
      app.post('/api/presence/:id', beats, (req, res) => { if (presence.beat(String(req.params.id))) res.status(204).end(); else fail(res, 'BAD_REQUEST'); });
      app.post('/api/presence/:id/leave', beats, (req, res) => { presence.leave(String(req.params.id)); res.status(204).end(); });

      // How many people are playing right now. Only the total, so any site (the manuGames menu) may read it.
      app.get('/api/online', async (_req, res) => {
        res.set({ 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' });
        try {
          const rooms = await matchMaker.query({ name: 'fight' });
          // Pages opened before this version send no presence, but their rooms still count.
          res.json({ players: Math.max(presence.count(), rooms.reduce((sum, r) => sum + r.clients, 0)) });
        } catch (e) {
          console.error('[online] count failed:', (e as Error).message);
          fail(res, 'SERVER_ERROR');
        }
      });

      app.post('/api/rooms', rateLimit(env.createLimit), express.json({ limit: '2kb' }), async (req, res) => {
        const who = identify(req);
        if ('error' in who) return fail(res, who.error);
        try {
          const rooms = await matchMaker.query({ name: 'fight' });
          if (rooms.length >= env.maxRooms) return fail(res, 'SERVER_BUSY');
          const body = (req.body ?? {}) as { name?: unknown; character?: unknown; skin?: unknown; stage?: unknown; size?: unknown; level?: unknown; pass?: unknown };
          const seat = await quota.open(visitorKey(req.ip), env.maxRoomsPerIp,
            () => matchMaker.create('fight', { name: body.name, character: body.character, skin: body.skin, stage: body.stage, size: body.size, level: body.level, account: who.account, pass: passOf(body.pass) }));
          if (!seat) return fail(res, 'TOO_MANY_ROOMS');
          res.status(201).json(seat);
        } catch (e) {
          console.error('[rooms] create failed:', (e as Error).message);
          fail(res, 'SERVER_ERROR');
        }
      });

      app.post('/api/invites/redeem', rateLimit(env.redeemLimit), express.json({ limit: '2kb' }), async (req, res) => {
        const who = identify(req);
        if ('error' in who) return fail(res, who.error);
        const { invite, name, character, skin, pass } = (req.body ?? {}) as { pass?: unknown; invite?: unknown; name?: unknown; character?: unknown; skin?: unknown };
        if (typeof invite !== 'string' || invite.length < 6 || invite.length > 100) return fail(res, 'BAD_REQUEST');
        let grant: string | null = null;
        try {
          const claim = invites.claim(invite);
          grant = claim.grant;
          const room = await matchMaker.getRoomById(claim.roomId);
          if (!room) throw new InviteError('ROOM_GONE');
          if (room.clients >= room.maxClients) throw new InviteError('ROOM_FULL');
          res.json(await matchMaker.joinById(claim.roomId, { grant, name, character, skin, account: who.account, pass: passOf(pass) }));
        } catch (e) {
          if (grant) invites.release(grant);
          if (e instanceof InviteError) return fail(res, e.code);
          console.error('[invites] redeem failed:', (e as Error).message);
          fail(res, 'ROOM_GONE');
        }
      });

      app.use('/api', (_req, res) => fail(res, 'BAD_REQUEST'));

      if (clientDir && existsSync(join(clientDir, 'index.html'))) {
        app.use(express.static(clientDir, { index: false, setHeaders: (res, path) => {
          if (path.includes('/assets/')) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } }));
        app.get(/^\/(?!matchmake|api).*/, (req, res, next) => {
          if (!req.accepts('html')) return next();
          res.set('Cache-Control', 'no-cache').sendFile(join(clientDir, 'index.html'));
        });
      }
    },
  });
  server.define('fight', FightRoom);
  if (latencyMs > 0) server.simulateLatency(latencyMs);
  return server;
}
