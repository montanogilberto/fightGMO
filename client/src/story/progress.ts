import { Store } from '../utils/store';
import { CHAPTERS, HEROES, type HeroId } from './index';

export interface StoryProgress {
  /** Chapters won by each one. */
  done: Record<HeroId, number>;
  /** The chapter being played. */
  who: HeroId; chapter: number;
}
const KEY = 'fgmo.story';
const fresh = (): StoryProgress => ({ done: Object.fromEntries(HEROES.map((c) => [c, 0])) as Record<HeroId, number>, who: HEROES[0]!, chapter: 0 });

export function readProgress(raw: string | null): StoryProgress {
  const p = fresh();
  try {
    const s = JSON.parse(raw ?? '{}') as Partial<StoryProgress>;
    const whole = (n: unknown, most: number) => (typeof n === 'number' && Number.isInteger(n) ? Math.max(0, Math.min(most, n)) : 0);
    for (const c of HEROES) p.done[c] = whole(s.done?.[c], CHAPTERS[c].length);
    if (s.who && HEROES.includes(s.who)) p.who = s.who;
    p.chapter = Math.min(whole(s.chapter, CHAPTERS[p.who].length - 1), p.done[p.who]);
  } catch { /* unreadable: start again */ }
  return p;
}
const load = () => { try { return readProgress(localStorage.getItem(KEY)); } catch { return fresh(); } };
export const story = new Store<StoryProgress>(load());
function save(next: StoryProgress): void {
  story.set(next);
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode: keep it for this visit */ }
}
/** Chooses what to play. A chapter opens when the one before it is won. */
export function choose(who: HeroId, chapter: number): void {
  const p = story.get();
  save({ ...p, who, chapter: Math.max(0, Math.min(chapter, p.done[who], CHAPTERS[who].length - 1)) });
}
export function win(): void {
  const p = story.get();
  save({ ...p, done: { ...p.done, [p.who]: Math.max(p.done[p.who], p.chapter + 1) } });
}
