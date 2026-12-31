import type { SeatReservation } from '@colyseus/sdk';
import type { ApiErrorCode, CharacterId, CpuLevel, StageId, TeamSize } from '@fgmo/shared';
import { GAME_SERVER_URL } from '../utils/appEnv';

export type ErrorCode = ApiErrorCode | 'NETWORK';
export class ApiError extends Error {
  readonly code: ErrorCode;
  constructor(code: ErrorCode) { super(code); this.code = code; }
}

async function post<T>(path: string, body: object): Promise<T> {
  let res: Response;
  try {
    res = await fetch(GAME_SERVER_URL + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(12_000),
    });
  } catch { throw new ApiError('NETWORK'); }
  const data = await res.json().catch(() => null) as (T & { error?: ErrorCode }) | null;
  if (!res.ok || !data) throw new ApiError(data?.error ?? 'SERVER_ERROR');
  return data;
}

export const createRoom = (room: { name: string; character: CharacterId; skin: string; stage: StageId; /** Fighters on each side. */ size?: TeamSize; /** Of the computer, in the free seats of a brawl. */ level?: CpuLevel }) => post<SeatReservation>('/api/rooms', room);
/** `invite` is the token of a link/QR or the typed code. */
export const redeemInvite = (invite: string, name: string, character: CharacterId, skin: string) => post<SeatReservation>('/api/invites/redeem', { invite, name, character, skin });
