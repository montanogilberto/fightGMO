import { CHARACTERS, type CharacterId, type CpuLevel, type StageId } from '@fgmo/shared';
import type { Lang } from '../i18n/strings';
import { en } from './en';
import { es } from './es';

/**
 * It goes on from the end of superGMO: NÉBULA was defeated, and a broken satellite turned on a green light. The rivals are the
 * cousins themselves and their "echoes": copies made of light with everything NÉBULA recorded of their fights.
 */
export interface Chapter {
  stage: StageId;
  rival: CharacterId;
  /** Who is behind that face. */
  as: 'cousin' | 'echo' | 'nebula';
  level: CpuLevel;
  /** Rounds that win the fight. */
  need: number;
}
const chapter = (stage: StageId, rival: CharacterId, as: Chapter['as'], level: CpuLevel, need = 2): Chapter => ({ stage, rival, as, level, need });
const chapters = {
  gael: [
    chapter('rooftop', 'gilbertito', 'cousin', 'easy'), chapter('jungle', 'gilbertito', 'echo', 'easy'), chapter('jungle', 'gael', 'echo', 'normal'),
    chapter('volcano', 'gilbertito', 'cousin', 'normal'), chapter('volcano', 'gilbertito', 'echo', 'hard'), chapter('rooftop', 'gael', 'nebula', 'hard', 3),
  ],
  gilbertito: [
    chapter('rooftop', 'gael', 'cousin', 'easy'), chapter('jungle', 'gael', 'echo', 'easy'), chapter('jungle', 'gilbertito', 'echo', 'normal'),
    chapter('volcano', 'gael', 'cousin', 'normal'), chapter('volcano', 'gael', 'echo', 'hard'), chapter('rooftop', 'gilbertito', 'nebula', 'hard', 3),
  ],
} satisfies Partial<Record<CharacterId, readonly Chapter[]>>;
/** The ones with a story of their own. A fighter can do without one. */
export type HeroId = keyof typeof chapters;
export const CHAPTERS: Readonly<Record<HeroId, readonly Chapter[]>> = chapters;
export const HEROES = CHARACTERS.filter((c): c is HeroId => c in chapters);

/** `sky`: a night over the Earth. */
export interface Scene { place: StageId | 'sky'; title: string; lines: readonly string[] }
export interface ChapterText { title: string; before: readonly Scene[]; after: readonly Scene[] }
export type StoryText = Readonly<Record<HeroId, readonly ChapterText[]>>;
export const STORY: Readonly<Record<Lang, StoryText>> = { es, en };

export type Speaker = 'narrator' | 'commander' | 'nebula' | HeroId;
export interface Line { who: Speaker; echo: boolean; text: string }
/** Each line is `speaker:text`: `-` narrator, C commander, G Gael, B Gilbertito, N NÉBULA; in lower case, the echo of g Gael or b Gilbertito. */
const SPEAKERS: Record<string, Speaker> = { '-': 'narrator', C: 'commander', N: 'nebula', G: 'gael', B: 'gilbertito', g: 'gael', b: 'gilbertito' };
export function lineOf(raw: string): Line {
  const who = SPEAKERS[raw[0]!];
  if (!who || raw[1] !== ':') throw new Error(`story line without a speaker: "${raw}"`);
  return { who, echo: raw[0] === 'g' || raw[0] === 'b', text: raw.slice(2) };
}
