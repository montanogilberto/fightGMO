import type { CharacterId } from './characters.ts';
import type { Fight } from './fight.ts';
import type { StageId } from './stages.ts';
import type { VoiceState } from './state.ts';

/** Consecutive frames of input. `n`: number of the first one. */
export type InputWire = [n: number, ...bits: number[]];
export const MAX_FRAMES_PER_MESSAGE = 12;

/**
 * The fight as the server knows it, sent every other frame. `ack`: last frame of input of this player already in it;
 * the browser plays the later ones again on top (rollback).
 */
export interface Snapshot { s: Fight; ack: number; /** Number of this match in the room, so leftovers of the last one are ignored. */ match: number }

export interface ClientMessages {
  in: InputWire;
  ready: boolean;
  character: CharacterId;
  /** Host, in the lobby. */
  stage: StageId;
  /** In the lobby: to a free seat, which may be on the other side. */
  seat: number;
  start: null;
  /** After the match: again, with the same people. Starts when everyone asks. */
  rematch: null;
  /** After the match: back to the waiting room. */
  lobby: null;
  /** The match with this number is on this player's screen. */
  loaded: number;
  latency: number;
  'invite:new': null;
  'invite:cancel': null;
  cancel: null;
  voice: VoiceState;
  'voice:signal': VoiceSignal;
}

/**
 * What two browsers tell each other to open a direct audio connection (WebRTC). The server only passes it on.
 * `call` identifies one attempt, so leftovers of an earlier one are ignored.
 */
export type VoiceSignal =
  | { t: 'offer' | 'answer'; call: string; sdp: string }
  | { t: 'ice'; call: string; candidate: string; mid: string | null; line: number | null };

/** Sent as `voice:servers` to a player who turns voice on: helpers for finding a route to the other browser. */
export interface VoiceServer { urls: string[]; username?: string; credential?: string }

/** Sent to the host only. `ttlMs` is relative, so client clock skew doesn't matter. */
export type InviteMessage =
  | { status: 'open'; token: string; code: string; ttlMs: number; baseUrl: string | null }
  | { status: 'cancelled' | 'expired' | 'used' };

/** WebSocket close codes used by the game (application range). */
export const CLOSE = { hostCancelled: 4300, sessionExpired: 4301, hostLeft: 4302 } as const;
/** Most fighters on each side. */
export const MAX_TEAM = 4;
export const TEAM_SIZES = [1, 2, 3, 4] as const;
export type TeamSize = (typeof TEAM_SIZES)[number];
/** Checks a size coming from the network. */
export const teamSizeOf = (raw: unknown): TeamSize => TEAM_SIZES.find((n) => n === raw) ?? 1;
/** Without letters and digits that look alike. */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;

export type ApiErrorCode = 'INVITE_INVALID' | 'INVITE_EXPIRED' | 'INVITE_USED' | 'INVITE_CANCELLED' | 'ROOM_FULL' | 'ROOM_GONE' | 'RATE_LIMITED' | 'SERVER_BUSY' | 'TOO_MANY_ROOMS' | 'AUTH_REQUIRED' | 'AUTH_INVALID' | 'BAD_REQUEST' | 'SERVER_ERROR';
