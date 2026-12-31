import type { StageId, TeamSize } from '@fgmo/shared';

/** A match, as the platform (the manuGames menu) needs to know it. The contract is in its README and is the same for every game. */
export interface MatchReport {
  session: string;
  /** Passes: who is playing, for the platform only. */
  host: string; guests: string[];
  /** null = nobody can enter now. */
  code: string | null;
  players: number; max: number; place: string;
}

/** For the menu, which is in Spanish. */
const STAGE_LABELS: Record<StageId, string> = { jungle: 'Ruinas de la Selva', volcano: 'Corazón del Volcán', rooftop: 'Azotea GMO' };
/** The menu shows at most 40 characters. */
export const placeOf = (size: TeamSize, stage: StageId): string => `${size > 1 ? `Batalla ${size} contra ${size}` : 'Pelea'} · ${STAGE_LABELS[stage]}`;

const PATIENCE_MS = 10_000;
const MAX_NICK = 30;
/** Travels from the menu to here after the # of the address (see client/src/utils/platform.ts). */
export const passOf = (raw: unknown): string | null => (typeof raw === 'string' && /^[\w-]{20,64}$/.test(raw) ? raw : null);

/**
 * Tells the platform about the matches of the people who came from it. Who may join them is decided there, by each player.
 * The game works the same without it: a failure is only written down, without passes or the key.
 */
export class Platform {
  private readonly url: string;
  private readonly key: string;
  constructor(url: string, key: string) { this.url = url; this.key = key; }

  /** Returns the nicknames that the players have in the platform, by pass. */
  async report(match: MatchReport): Promise<Record<string, string>> {
    const { nicks } = (await this.post('match', match)) as { nicks?: Record<string, unknown> };
    return Object.fromEntries(Object.entries(nicks ?? {}).filter((e): e is [string, string] => typeof e[1] === 'string' && e[1] !== '' && e[1].length <= MAX_NICK));
  }
  async end(session: string): Promise<void> { await this.post('end', { session }); }

  private async post(action: 'match' | 'end', body: object): Promise<object> {
    try {
      const res = await fetch(`${this.url}/api/games/${action}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.key}` }, body: JSON.stringify(body), signal: AbortSignal.timeout(PATIENCE_MS),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return ((await res.json()) ?? {}) as object;
    } catch (e) {
      console.warn(`[platform] ${action} failed:`, (e as Error).message);
      return {};
    }
  }
}
