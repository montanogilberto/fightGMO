import { CHARACTERS, LEVELS, STAGES, TEAM_SIZES, skinOf, type CharacterId, type CpuLevel, type StageId, type TeamSize } from '@fgmo/shared';
import type { Lang } from '../i18n/strings';
import { Store } from './store';

export interface Settings {
  lang: Lang; name: string; /** null = never chosen. */ character: CharacterId | null; /** The one being worn; '' = original. */ skin: string; /** Designed on this device. */ skins: string[]; rival: CharacterId; level: CpuLevel; stage: StageId; /** Fighters on each side of a brawl. */ size: TeamSize;
  volume: number; music: number; voiceVolume: number; /** Text of the scenes of the story, besides the voices. */ subtitles: boolean; quality: 'low' | 'medium' | 'high';
}
const KEY = 'fgmo.settings';
const defaults: Settings = { lang: 'es', name: '', character: null, skin: '', skins: [], rival: 'gilbertito', level: 'normal', stage: 'jungle', size: 2, volume: 0.6, music: 0.5, voiceVolume: 1, subtitles: false, quality: matchMedia('(pointer: coarse)').matches ? 'low' : 'medium' };

function load(): Settings {
  try {
    const s = { ...defaults, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) };
    // Saved by another version of the game.
    if (s.character && !CHARACTERS.includes(s.character)) s.character = null;
    if (!CHARACTERS.includes(s.rival)) s.rival = defaults.rival;
    s.skin = skinOf(s.skin);
    s.skins = Array.isArray(s.skins) ? s.skins.map(skinOf).filter(Boolean) : [];
    if (!LEVELS.includes(s.level)) s.level = defaults.level;
    if (!STAGES.includes(s.stage)) s.stage = defaults.stage;
    if (s.size < 2 || !TEAM_SIZES.includes(s.size)) s.size = defaults.size;
    return s;
  } catch { return defaults; }
}
export const settings = new Store<Settings>(load());
export function updateSettings(patch: Partial<Settings>): void {
  const next = { ...settings.get(), ...patch };
  settings.set(next);
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode: keep it for this visit */ }
}
