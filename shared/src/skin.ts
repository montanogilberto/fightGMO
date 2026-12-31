/** What a player can design. A skin is only colours and choices from these lists, never text or pictures, so nothing unsuitable can be shown to others. */
export const PATTERNS = ['camo', 'plain', 'stripes', 'checks', 'dots', 'zigzag', 'split'] as const;
export type PatternId = (typeof PATTERNS)[number];
export const HATS = ['none', 'crown', 'horns', 'halo', 'ears', 'mohawk', 'antenna'] as const;
export type HatId = (typeof HATS)[number];
/** Colours are 'rrggbb'. The vest is not here: it always shows the side. */
export interface Skin { main: string; accent: string; pattern: PatternId; hat: HatId; hatColor: string }

const COLOR = /^[0-9a-f]{6}$/;
/** How it is saved and sent: `1f6feb-ffd23f-stripes-crown-ffc53d`. An empty text is the original look. */
export const skinCode = (s: Skin): string => [s.main, s.accent, s.pattern, s.hat, s.hatColor].join('-');
/** null when it is not a skin, and also for the original look. */
export function parseSkin(raw: unknown): Skin | null {
  if (typeof raw !== 'string' || raw.length > 60) return null;
  const [main = '', accent = '', p, h, hatColor = '', ...rest] = raw.split('-');
  const pattern = PATTERNS.find((x) => x === p);
  const hat = HATS.find((x) => x === h);
  if (!pattern || !hat || rest.length || ![main, accent, hatColor].every((c) => COLOR.test(c))) return null;
  return { main, accent, pattern, hat, hatColor };
}
/** Checks a skin coming from the network: the same code, or '' (original). */
export const skinOf = (raw: unknown): string => { const s = parseSkin(raw); return s ? skinCode(s) : ''; };
