/**
 * The manuGames menu opens the game with `#mg=PASS`. The pass tells the menu's server who is playing, and nothing else.
 * It stays with this tab, so a reload keeps it. What comes after the # is never sent to servers in the address.
 */
const KEY = 'fgmo.platform';
let pass: string | null = null;

/** Call before the router starts: it takes the pass out of the address, so a copied link does not carry it. */
export function readPlatformPass(): void {
  const parts = location.hash.slice(1).split('&');
  const given = parts.map((p) => /^mg=([\w-]{20,64})$/.exec(p)?.[1]).find(Boolean) ?? null;
  try {
    if (given) sessionStorage.setItem(KEY, given);
    pass = given ?? sessionStorage.getItem(KEY);
  } catch { pass = given; }
  if (!given) return;
  const rest = parts.filter((p) => !p.startsWith('mg=')).join('&');
  history.replaceState(history.state, '', location.pathname + location.search + (rest && `#${rest}`));
}

/** null = the game was opened on its own. From the menu, nicknames and voice belong to it. */
export const platformPass = (): string | null => pass;
