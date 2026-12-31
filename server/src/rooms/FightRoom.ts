import { CloseCode, Room, ServerError, type Client } from '@colyseus/core';
import {
  CHARACTERS, CLOSE, Cpu, FPS, GameState, LEVELS, MAX_FRAMES_PER_MESSAGE, MAX_TEAM, PlayerState, characterOf, matchWinner, newBrawl, sideOf, skinOf, stageOf, step, teamSizeOf,
  type CharacterId, type CpuLevel, type Fight, type InviteMessage, type Phase, type Snapshot, type StageId, type TeamSize,
} from '@fgmo/shared';
import type { GameEnv } from '../env.ts';
import type { Account } from '../identity.ts';
import type { InviteService } from '../InviteService.ts';
import { placeOf, type MatchReport, type Platform } from '../Platform.ts';
import type { RoomQuota } from '../RoomQuota.ts';
import { InputQueue } from '../InputQueue.ts';
import { voiceServers, voiceSignalOf, voiceStateOf } from '../voice.ts';

const TICK_MS = 1000 / FPS;
/** After a server hitch, simulate at most this much; the rest is dropped. */
const MAX_CATCHUP_TICKS = 8;
/** The fight travels every other frame; who is here and in which phase, ten times per second and when it changes. */
const SNAPSHOT_EVERY = 2;
/** With more fighters each one weighs more, so it travels less often. */
const BRAWL_SNAPSHOT_EVERY = 3;
const PATCH_EVERY = 6;
/** The platform forgets a match it has not heard of for 90 seconds. */
const REPORT_TICKS = 30 * FPS;

export interface RoomDeps { env: GameEnv; invites: InviteService; quota: RoomQuota; platform: Platform | null }
/** Seat options are always written by app.ts, never by the browser: the public join routes are closed. */
interface CreateOptions { stage?: unknown; size?: unknown; level?: unknown }
interface JoinOptions { grant?: string; name?: string; character?: unknown; skin?: unknown; account?: Account | null; /** Who this is for the platform, when they come from it. */ pass?: string | null }

export function cleanName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  return raw.normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 14) || fallback;
}

/**
 * One private session: a lobby, then matches between the same players. The fight itself is `step` from shared/.
 * In a brawl (`size` over 1) the computer plays the seats nobody took, and also covers for whoever drops or leaves, so
 * one bad connection doesn't stop everybody else.
 */
export class FightRoom extends Room<{ state: GameState }> {
  /** Set once at startup (see app.ts): Colyseus builds rooms itself, so they can't be constructor arguments. */
  static deps: RoomDeps;

  override maxClients = 2;
  override maxMessagesPerSecond = 90;
  override patchRate = null;
  override seatReservationTimeout = 15;
  override state = new GameState();

  private readonly deps = FightRoom.deps;
  private fight: Fight | null = null;
  private readonly queues = Array.from({ length: MAX_TEAM * 2 }, () => new InputQueue());
  /** By slot: who plays when there is nobody in the seat. Empty in a duel. */
  private bots: Cpu[] = [];
  private level: CpuLevel = 'normal';
  /** Code of the invitation the host is showing. */
  private openInvite: string | null = null;
  private lobbySinceTick = 0;
  private patchNow = false;
  /** Session id -> tick at which its reconnection window closes. */
  private readonly dropped = new Map<string, number>();
  /** Session id -> verified backend account. Server-only: user ids are never synchronized to clients. */
  private readonly accounts = new Map<string, Account>();
  /** Session ids whose screen still has to show the fight. */
  private readonly loading = new Set<string>();
  /** Session id -> pass of the platform. Never synchronized to clients. */
  private readonly passes = new Map<string, string>();
  /** What the platform knows, and since when. '' = nothing. */
  private reported = '';
  private reportedTick = 0;
  /** The message to the platform on its way: one at a time, so an old one never arrives after the end. */
  private telling: Promise<void> | null = null;
  private closing = false;

  override onCreate(options: CreateOptions): void {
    void this.setPrivate(true);
    this.state.stage = stageOf(options.stage);
    this.state.size = teamSizeOf(options.size);
    this.maxClients = this.state.size * 2;
    this.level = LEVELS.find((l) => l === options.level) ?? 'normal';

    this.onMessage('in', (client, raw) => {
      const p = this.player(client);
      if (p && this.state.phase === 'playing') this.queues[p.slot]!.push(raw, MAX_FRAMES_PER_MESSAGE);
    });
    this.onMessage('ready', (client, value) => {
      const p = this.player(client);
      if (p && this.state.phase === 'lobby') p.ready = value === true;
    });
    this.onMessage('character', (client, value) => {
      const p = this.player(client);
      if (p && this.state.phase === 'lobby') p.character = characterOf(value, p.slot);
    });
    this.onMessage('stage', (client, value) => { if (this.isHost(client) && this.state.phase === 'lobby') this.state.stage = stageOf(value); });
    this.onMessage('seat', (client, slot) => {
      const p = this.player(client);
      if (!p || !this.brawl || this.state.phase !== 'lobby' || p.ready) return;
      if (typeof slot === 'number' && this.freeSlots().includes(slot)) p.slot = slot;
    });
    this.onMessage('start', (client) => { if (this.isHost(client)) this.startMatch(); });
    this.onMessage('rematch', (client) => {
      const p = this.player(client);
      if (!p || this.state.phase !== 'over' || !this.enough()) return;
      p.ready = true;
      if (this.everyoneReady()) this.beginMatch();
    });
    this.onMessage('lobby', () => { if (this.state.phase === 'over') this.backToLobby(); });
    this.onMessage('loaded', (client, match) => {
      if (this.state.phase !== 'loading' || match !== this.state.match) return;
      this.loading.delete(client.sessionId);
      if (this.loading.size === 0) this.setPhase('playing');
    });
    this.onMessage('latency', (client, ms) => {
      const p = this.player(client);
      if (p && typeof ms === 'number' && Number.isFinite(ms)) p.latency = Math.max(0, Math.min(9999, Math.round(ms)));
    });
    this.onMessage('invite:new', (client) => { if (this.isHost(client) && this.canInvite()) this.issueInvite(); });
    this.onMessage('invite:cancel', (client) => { if (this.isHost(client) && this.state.phase === 'lobby') this.cancelInvite('cancelled'); });
    this.onMessage('cancel', (client) => { if (this.isHost(client)) this.close(CLOSE.hostCancelled); });
    this.onMessage('voice', (client, value) => {
      const p = this.player(client);
      if (!p || this.brawl) return; // voice joins two browsers, not a crowd
      const next = voiceStateOf(value);
      // Before the state says so, because the browser needs them to open the connection.
      if (next && !p.voice) client.send('voice:servers', voiceServers(this.deps.env));
      p.voice = next;
    });
    this.onMessage('voice:signal', (client, raw) => {
      const signal = voiceSignalOf(raw);
      if (!signal || this.brawl || !this.player(client)?.voice) return;
      // Reveals network addresses, so it only reaches someone who also turned voice on.
      for (const other of this.clients) if (other !== client && this.player(other)?.voice) other.send('voice:signal', signal);
    });
    this.onMessage('*', () => { /* unknown messages are ignored */ });

    // Own accumulator over a monotonic clock: Colyseus' fixed timestep reads `room.clock`, which
    // broadcastPatch() also advances, so sending a patch per step made the game run slow.
    let last = performance.now();
    let pending = 0;
    this.setTimestep(() => {
      const now = performance.now();
      pending = Math.min(pending + now - last, MAX_CATCHUP_TICKS * TICK_MS);
      last = now;
      while (pending >= TICK_MS && !this.closing) { pending -= TICK_MS; this.tick(); }
    }, TICK_MS / 2);
  }

  override onJoin(client: Client, options: JoinOptions = {}): void {
    const { players } = this.state;
    const first = players.size === 0;
    // The first seat belongs to whoever created the room (reserved by the server in POST /api/rooms).
    // Any other seat needs the one-time grant of a valid invitation.
    if (!first) {
      if (this.freeSlots().length === 0 || this.state.phase !== 'lobby') throw new ServerError(4400, 'ROOM_FULL');
      // The same account can't fill two seats. Checked first, so it doesn't burn the invitation.
      for (const a of this.accounts.values()) if (a.userId === options.account?.userId) throw new ServerError(4409, 'ROOM_FULL');
      if (!this.deps.invites.consume(this.roomId, options.grant)) throw new ServerError(4401, 'INVITE_INVALID');
    }
    const slot = this.freeSlots()[0]!;
    if (options.account) this.accounts.set(client.sessionId, options.account);
    // Strangers can meet through the platform: there it says the names, never the players.
    const given = this.deps.platform !== null && Boolean(options.pass || this.hostPass);
    if (options.pass && this.deps.platform) this.passes.set(client.sessionId, options.pass);
    const unnamed = `Jugador ${slot + 1}`;
    players.set(client.sessionId, new PlayerState({ slot, character: characterOf(options.character, slot), skin: skinOf(options.skin), name: given ? unnamed : cleanName(options.account?.name || options.name, unnamed), host: first }));
    if (first) this.issueInvite();
    else if (!this.canInvite()) { this.openInvite = null; this.sendInvite({ status: 'used' }); }
  }

  /** Unexpected disconnection: keep the seat and freeze the match. */
  override async onDrop(client: Client): Promise<void> {
    const p = this.player(client);
    if (!p || this.closing) return;
    p.connection = 'RECONNECTING';
    p.ready = false;
    p.voice = ''; // a reloaded page has no microphone; one that kept it says so when it returns
    const inMatch = this.inMatch();
    const seconds = inMatch ? this.deps.env.reconnectSeconds : this.deps.env.lobbyReconnectSeconds;
    this.dropped.set(client.sessionId, this.state.tick + seconds * FPS);
    if (this.brawl) { this.queues[p.slot]!.clear(); this.stopWaiting(client); } else if (inMatch) this.setPhase('suspended');
    try { await this.allowReconnection(client, seconds); } catch { /* window closed: onLeave runs next */ }
  }

  override onReconnect(client: Client): void {
    const p = this.player(client);
    if (!p) return;
    p.connection = 'CONNECTED';
    this.dropped.delete(client.sessionId);
    // Session id survives a page reload, but invitation details live only in the page.
    if (p.host && this.canInvite()) this.issueInvite();
    if (this.state.phase === 'suspended' && this.dropped.size === 0) this.setPhase('resuming');
    // Their page may have been reloaded, and has nothing to draw yet.
    if (this.brawl && this.fight) this.sendFight();
  }

  /** Left on purpose, or never came back. */
  override onLeave(client: Client): void {
    const p = this.player(client);
    this.dropped.delete(client.sessionId);
    if (!p || this.closing) return;
    this.state.players.delete(client.sessionId);
    this.accounts.delete(client.sessionId);
    this.passes.delete(client.sessionId);
    this.stopWaiting(client);

    if (this.state.phase === 'lobby') {
      if (p.host) { this.close(CLOSE.hostLeft); return; }
      if (!this.brawl) this.state.players.forEach((q) => { q.ready = false; });
      if (this.openInvite === null) this.issueInvite(); else this.deps.invites.extend(this.openInvite);
      return;
    }
    if (this.brawl) {
      for (const q of this.state.players.values()) { if (p.host) q.host = true; break; }
      if (this.state.phase === 'over' && this.everyoneReady()) this.beginMatch();
      return;
    }
    // Leaving a duel in progress loses it.
    if (this.inMatch()) this.finish(1 - p.slot, true);
    for (const q of this.state.players.values()) { q.host = true; q.ready = false; break; }
  }

  override onDispose(): void {
    this.deps.quota.close(this.roomId);
    const { platform } = this.deps;
    if (platform && this.reported) void Promise.resolve(this.telling).then(() => platform.end(this.roomId));
    this.deps.invites.cancel(this.roomId);
  }

  // ---------------------------------------------------------------- phases

  private tick(): void {
    const s = this.state;
    s.tick += 1;
    if (s.phase === 'playing' && this.fight) {
      const { fight } = this;
      const here = new Set([...s.players.values()].filter((p) => p.connection === 'CONNECTED').map((p) => p.slot));
      step(fight, ...fight.p.map((_, i) => (this.brawl && !here.has(i) ? this.bots[i]!.next(fight) : this.queues[i]!.take())));
      const winner = matchWinner(this.fight);
      if (winner !== null || this.fight.f % (this.brawl ? BRAWL_SNAPSHOT_EVERY : SNAPSHOT_EVERY) === 0) this.sendFight();
      if (winner !== null) this.finish(winner, false);
    } else if (s.phase === 'loading' || s.phase === 'resuming') {
      s.countdown = Math.max(0, s.countdown - 1 / FPS);
      if (s.countdown === 0) this.setPhase('playing'); // one slow phone can't hold the other player for ever
    } else if (s.phase === 'suspended') {
      const ends = [...this.dropped.values()];
      s.countdown = ends.length ? Math.max(0, (Math.min(...ends) - s.tick) / FPS) : 0;
    }

    if (this.openInvite !== null && this.deps.invites.hasExpired(this.openInvite)) {
      // From the platform people join without seeing the code, so there is always one that works.
      if (this.hostPass && this.canInvite()) this.issueInvite(); else this.cancelInvite('expired');
    }
    if (s.tick % FPS === 0) this.tellPlatform();
    const { lobbyMaxMinutes, sessionMaxMinutes } = this.deps.env;
    if ((s.phase === 'lobby' && !this.hostPass /* fighting the computer meanwhile */ && s.tick - this.lobbySinceTick > lobbyMaxMinutes * 60 * FPS) || s.tick > sessionMaxMinutes * 60 * FPS) {
      this.close(CLOSE.sessionExpired);
      return;
    }
    if (this.patchNow || s.tick % PATCH_EVERY === 0) { this.patchNow = false; this.broadcastPatch(); }
  }

  private sendFight(): void {
    if (!this.fight) return;
    for (const client of this.clients) {
      const p = this.player(client);
      if (p) client.send('snap', { s: this.fight, ack: this.queues[p.slot]!.ack, match: this.state.match } satisfies Snapshot);
    }
  }

  private setPhase(phase: Phase): void {
    this.state.phase = phase;
    this.patchNow = true;
    for (const q of this.queues) q.clear();
    if (phase === 'loading') this.state.countdown = this.deps.env.loadSeconds;
    if (phase === 'resuming') { this.state.countdown = this.deps.env.resumeSeconds; this.sendFight(); }
    if (phase === 'lobby') this.lobbySinceTick = this.state.tick;
  }

  private inMatch(): boolean { return ['loading', 'playing', 'suspended', 'resuming'].includes(this.state.phase); }

  private everyoneReady(): boolean {
    const players = [...this.state.players.values()];
    return this.enough() && players.every((p) => p.ready && p.connection === 'CONNECTED');
  }

  private get brawl(): boolean { return this.state.size > 1; }
  /** A duel needs both; in a brawl the computer fills in. */
  private enough(): boolean { return this.state.players.size >= (this.brawl ? 1 : 2); }
  /** In order, so whoever arrives goes to one side and then the other. */
  private freeSlots(): number[] {
    const taken = new Set([...this.state.players.values()].map((p) => p.slot));
    return Array.from({ length: this.state.size * 2 }, (_, i) => i).filter((i) => !taken.has(i));
  }
  /** Their screen no longer holds up the start. */
  private stopWaiting(client: Client): void {
    if (this.loading.delete(client.sessionId) && this.brawl && this.state.phase === 'loading' && this.loading.size === 0) this.setPhase('playing');
  }

  private startMatch(): void { if (this.state.phase === 'lobby' && this.everyoneReady()) this.beginMatch(); }

  /** Nothing moves until every screen shows the fight. */
  private beginMatch(): void {
    const s = this.state;
    // The computer goes on with the character of whoever left before a rematch (the browsers have it loaded). In a new
    // room it brings both characters to each side.
    const before = this.fight?.p;
    const who = (slot: number): CharacterId => {
      const p = [...s.players.values()].find((q) => q.slot === slot);
      return p ? characterOf(p.character, slot) : before?.[slot]?.c ?? CHARACTERS[(slot + Math.floor(slot / 2)) % CHARACTERS.length]!;
    };
    this.fight = newBrawl(Array.from({ length: s.size * 2 }, (_, slot) => who(slot)));
    this.bots = this.brawl ? this.fight.p.map((_, slot) => new Cpu(this.level, slot)) : [];
    s.match += 1;
    s.winner = -1;
    s.forfeit = false;
    s.players.forEach((p) => { p.ready = false; });
    this.loading.clear();
    for (const key of s.players.keys()) this.loading.add(key);
    this.setPhase('loading');
    this.sendFight();
  }

  /** `winner`: side. */
  private finish(winner: number, forfeit: boolean): void {
    this.state.winner = winner;
    this.state.forfeit = forfeit;
    for (const p of this.state.players.values()) if (sideOf(p.slot) === winner) p.wins += 1;
    this.setPhase('over');
  }

  private backToLobby(): void {
    this.fight = null;
    this.state.players.forEach((p) => { p.ready = false; });
    this.setPhase('lobby');
    if (this.canInvite()) this.issueInvite();
  }

  // ---------------------------------------------------------------- platform

  private get hostPass(): string | undefined {
    for (const [key, p] of this.state.players) if (p.host) return this.passes.get(key);
    return undefined;
  }

  /** Looked at every second; sent when something changed, and now and then so the platform knows it goes on. */
  private tellPlatform(): void {
    const { platform } = this.deps;
    if (!platform || this.closing || this.telling) return;
    const s = this.state;
    const host = this.hostPass;
    if (!host) {
      if (this.reported) { this.reported = ''; this.tell(platform.end(this.roomId)); }
      return;
    }
    const match: MatchReport = {
      session: this.roomId, host, guests: [...this.passes.values()].filter((pass) => pass !== host),
      code: this.canInvite() ? this.openInvite : null, players: s.players.size, max: this.maxClients, place: placeOf(s.size as TeamSize, s.stage as StageId),
    };
    const text = JSON.stringify(match);
    if (text === this.reported && s.tick - this.reportedTick < REPORT_TICKS) return;
    this.reported = text;
    this.reportedTick = s.tick;
    this.tell(platform.report(match).then((nicks) => {
      for (const [key, pass] of this.passes) { const p = s.players.get(key); if (p && nicks[pass]) p.name = nicks[pass]; }
    }));
  }
  private tell(message: Promise<void>): void { this.telling = message.finally(() => { this.telling = null; }); }

  // ---------------------------------------------------------------- players & invitations

  private player(client: Client): PlayerState | undefined { return this.state.players.get(client.sessionId); }
  private isHost(client: Client): boolean { return this.player(client)?.host === true; }

  private canInvite(): boolean {
    return this.state.phase === 'lobby' && this.freeSlots().length > 0;
  }

  private issueInvite(): void {
    const { invites, env } = this.deps;
    const invite = invites.issue(this.roomId, env.inviteTtlSeconds * 1000, this.freeSlots().length);
    this.openInvite = invite.code;
    this.sendInvite({ status: 'open', ...invite, baseUrl: env.publicUrl });
  }

  private cancelInvite(status: 'cancelled' | 'expired'): void {
    this.openInvite = null;
    // An expired token keeps its own status in the service, so the guest reads "expired".
    if (status === 'cancelled') this.deps.invites.cancel(this.roomId);
    this.sendInvite({ status });
  }

  private sendInvite(message: InviteMessage): void {
    for (const client of this.clients) if (this.isHost(client)) client.send('invite', message);
  }

  private close(code: number): void {
    if (this.closing) return;
    this.closing = true;
    this.deps.invites.cancel(this.roomId);
    void this.disconnect(code as CloseCode);
  }
}
