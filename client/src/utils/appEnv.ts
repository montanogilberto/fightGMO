/**
 * Origin of the game server (Colyseus). Empty = the page's own origin, which is how both the dev proxy
 * and the production container work. Only set it if the client is hosted somewhere else.
 */
export const GAME_SERVER_URL: string = (import.meta.env.VITE_GAME_SERVER_URL as string | undefined)?.replace(/\/$/, '') || window.location.origin;

/** The manuGames menu, where every game is opened from. This is its only definition; nothing is ever added to it (codes, tickets, names). */
export const HOME_URL: string = (import.meta.env.VITE_HOME_URL as string | undefined)?.trim() || (import.meta.env.DEV ? 'http://localhost:5194' : 'https://manugames.azurewebsites.net');
