import { schema, t, type SchemaType } from '@colyseus/schema';

export type Phase = 'lobby' | 'loading' | 'playing' | 'suspended' | 'resuming' | 'over';
export type Connection = 'CONNECTING' | 'CONNECTED' | 'RECONNECTING' | 'DISCONNECTED';
/** Voice chat: '' = not using it. */
export type VoiceState = '' | 'on' | 'muted';

/** Synchronized room state: who is here and what is going on. The fight itself travels in snapshots. Never put invitation secrets here. */
export const PlayerState = schema({
  /** Even = left side (blue), odd = right side (red). See `sideOf`. */
  slot: t.uint8(),
  name: t.string(),
  character: t.string().default('gael'),
  /** Code of the skin the player designed; '' = original. See skin.ts. */
  skin: t.string().default(''),
  host: t.boolean().default(false),
  /** In the lobby: wants to start. After a match: wants another. */
  ready: t.boolean().default(false),
  connection: t.string().default('CONNECTED'),
  latency: t.uint16().default(0),
  /** VoiceState. The audio itself never passes through the server. */
  voice: t.string().default(''),
  /** Matches won in this room. */
  wins: t.uint16().default(0),
}, 'PlayerState');
export type PlayerState = SchemaType<typeof PlayerState>;

export const GameState = schema({
  phase: t.string().default('lobby'),
  stage: t.string().default('jungle'),
  tick: t.uint32().default(0),
  match: t.uint16().default(0),
  /** Fighters on each side. Over 1 it is a brawl, and the computer plays the seats nobody took. */
  size: t.uint8().default(1),
  /** Side that won the last match; -1 = none yet. */
  winner: t.int8().default(-1),
  /** The rival left in the middle of the match. */
  forfeit: t.boolean().default(false),
  /** Seconds left to reconnect (suspended), to continue (resuming) or to load (loading). */
  countdown: t.float32().default(0),
  players: t.map(PlayerState),
}, 'GameState');
export type GameState = SchemaType<typeof GameState>;
