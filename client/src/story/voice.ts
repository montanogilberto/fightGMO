import type { Lang } from '../i18n/strings';
import { settings } from '../utils/settings';
import type { Line } from './index';

/** Recorded lines: `<lang>/<hero>-<chapter>-<before|after>-<scene>-<line>.mp3`, counting from 1. Any that exists is used instead of the voice of the device. */
const FILES = import.meta.glob<string>('../assets/voices/*/*.{mp3,m4a,wav}', { eager: true, query: '?url', import: 'default' });
const RECORDED = new Map(Object.entries(FILES).map(([path, url]) => [path.split('/').slice(-2).join('/').replace(/\.\w+$/, ''), url]));

/** Brings a recording before its turn, so it starts without a wait. */
export function preload(key: string, lang: Lang): void { const url = RECORDED.get(`${lang}/${key}`); if (url) void fetch(url).catch(() => undefined); }

/** Seconds to read a line, for when it cannot be heard. */
export const readingTime = (text: string): number => Math.max(2.2, 1.1 + text.length / 16);

/** Voices that come with systems as a joke or that sound like a robot. */
const ODD = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|trinoids|whisper|wobble|zarvox|superstar|grandma|grandpa|abuel|fred|junior|kathy|ralph|espeak/i;
const GOOD = /natural|enhanced|premium|neural|google|siri|paulina|samantha/i;
/** Who speaks how. `turn`: which of the best voices of the device, so each one has their own when there are enough. */
const CAST: Record<Line['who'], { turn: number; pitch: number; rate: number }> = {
  narrator: { turn: 0, pitch: 0.95, rate: 0.98 }, gael: { turn: 1, pitch: 1.2, rate: 1.06 }, gilbertito: { turn: 3, pitch: 1.4, rate: 1.04 }, commander: { turn: 4, pitch: 0.75, rate: 1.05 }, nebula: { turn: 0, pitch: 0.4, rate: 0.86 },
};
const say = (): SpeechSynthesis | null => ('speechSynthesis' in window ? speechSynthesis : null);

function voicesFor(lang: Lang): SpeechSynthesisVoice[] {
  const accent = lang === 'es' ? /^es[-_](MX|US|419)/i : /^en[-_]US/i;
  const worth = (v: SpeechSynthesisVoice) => (accent.test(v.lang) ? 4 : 0) + (GOOD.test(v.name) ? 2 : 0);
  return (say()?.getVoices() ?? []).filter((v) => v.lang.toLowerCase().startsWith(lang) && !ODD.test(v.name)).sort((a, b) => worth(b) - worth(a));
}
/** The browser loads its voices the first time they are asked for. */
export function warmVoices(): void { say()?.getVoices(); }

interface Heard { /** It can be heard now. */ onStart: () => void; onEnd: () => void; /** There is no way to hear it: it has to be read. */ onSilent: () => void }

/** Says a line. Exactly one of `onEnd` and `onSilent` is called, unless it is stopped first. */
export function speak(key: string, line: Line, lang: Lang, heard: Heard): () => void {
  const volume = Math.min(1, settings.get().volume * 1.5);
  let over = false;
  const timers: ReturnType<typeof setTimeout>[] = [];
  const once = (f: () => void) => () => { if (!over) { over = true; timers.forEach(clearTimeout); f(); } };
  const end = once(heard.onEnd); const silent = once(heard.onSilent);
  const later = (f: () => void, s: number) => { timers.push(setTimeout(f, s * 1000)); };
  if (volume === 0) { later(silent, 0); return () => { over = true; timers.forEach(clearTimeout); }; }

  const url = RECORDED.get(`${lang}/${key}`);
  if (url) {
    const audio = new Audio(url);
    audio.volume = volume;
    audio.onplaying = () => { if (!over) heard.onStart(); }; audio.onended = end; audio.onerror = silent;
    audio.play().catch(silent);
    return () => { over = true; audio.pause(); };
  }
  const synth = say();
  if (!synth) { later(silent, 0); return () => { over = true; timers.forEach(clearTimeout); }; }
  const { turn, pitch, rate } = CAST[line.who];
  const u = new SpeechSynthesisUtterance(line.text);
  const voices = voicesFor(lang);
  if (voices.length) u.voice = voices[turn % voices.length]!;
  u.lang = u.voice?.lang ?? (lang === 'es' ? 'es-MX' : 'en-US');
  // The copies have the voice of the original, flatter and slower.
  u.pitch = line.echo ? pitch * 0.55 : pitch; u.rate = line.echo ? rate * 0.88 : rate; u.volume = volume;
  let began = false;
  u.onstart = () => { began = true; if (!over) heard.onStart(); };
  u.onend = () => { if (began) end(); };
  u.onerror = () => { if (!over) silent(); };
  synth.cancel(); synth.speak(u);
  // Browsers that refuse to speak, or forget to say that they finished.
  later(() => { if (!began) { synth.cancel(); silent(); } }, 2.5);
  later(end, readingTime(line.text) * 2.2 + 3);
  return () => { over = true; timers.forEach(clearTimeout); synth.cancel(); };
}
