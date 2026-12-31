import { characterOf, skinOf, stageOf, teamSizeOf, type CharacterId, type Connection, type GameState, type Phase, type StageId, type TeamSize, type VoiceState } from '@fgmo/shared';

export interface PlayerView {
  slot: number; name: string; character: CharacterId; skin: string; me: boolean; host: boolean; ready: boolean; connection: Connection; latency: number; /** Matches won in this room. */ wins: number;
  /** Voice chat. */ voice: VoiceState;
}
/** What React shows of the room. The fight itself goes straight to the engine. */
/** `size`: fighters on each side. `winner`: side. */
export interface GameView { phase: Phase; stage: StageId; size: TeamSize; match: number; winner: number; forfeit: boolean; countdown: number; players: PlayerView[] }

export function toView(s: GameState, me: string, meConnection: Connection): GameView {
  const players: PlayerView[] = [];
  s.players.forEach((p, key) => players.push({
    slot: p.slot, name: p.name, character: characterOf(p.character, p.slot), skin: skinOf(p.skin), me: key === me, host: p.host, ready: p.ready, connection: key === me ? meConnection : p.connection as Connection,
    latency: Math.round(p.latency / 10) * 10, wins: p.wins, voice: p.voice as VoiceState,
  }));
  players.sort((a, b) => a.slot - b.slot);
  return { phase: s.phase as Phase, stage: stageOf(s.stage), size: teamSizeOf(s.size), match: s.match, winner: s.winner, forfeit: s.forfeit, countdown: Math.ceil(s.countdown), players };
}
