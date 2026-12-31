import { session } from '../net/GameSession';
import { HOME_URL } from './appEnv';
import { Store } from './store';

/** On the way to the manuGames menu: its buttons wait, on whatever screen is left behind. */
export const goingHome = new Store(false);
/** If the menu never answers, the button can be pressed again. */
const GIVE_UP_MS = 20_000;

/** Closes the room, if there is one, the same way every other exit does, and opens the menu in this tab. */
export async function goHome(): Promise<void> {
  if (goingHome.get()) return;
  goingHome.set(true);
  setTimeout(() => goingHome.set(false), GIVE_UP_MS);
  try { await session.leave(); } catch (e) { console.warn('[home] the room did not close cleanly', e); }
  window.location.assign(HOME_URL);
}
// Coming back with the browser's button may show this same page, as it was left.
addEventListener('pageshow', (e) => { if (e.persisted) goingHome.set(false); });
