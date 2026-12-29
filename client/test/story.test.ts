import { readFileSync, readdirSync } from 'node:fs';
import { RULES, cloneFight, matchWinner, newFight, setTerms, step } from '@fgmo/shared';
import { expect, test } from 'vitest';
import { CHAPTERS, HEROES, STORY, lineOf, type ChapterText } from '../src/story/index.ts';
import { shotsOf } from '../src/story/shots.ts';
import { readProgress } from '../src/story/progress.ts';

const speakers = (c: ChapterText) => [...c.before, ...c.after].map((s) => [s.place, s.lines.map((l) => l[0])]);

test.each(HEROES)('the story of %s has text for every chapter, the same scenes in both languages', (who) => {
  for (const lang of ['es', 'en'] as const) {
    expect(STORY[lang][who]).toHaveLength(CHAPTERS[who].length);
    for (const c of STORY[lang][who]) for (const s of [...c.before, ...c.after]) for (const l of s.lines) expect(lineOf(l).text.length).toBeGreaterThan(0);
  }
  expect(STORY.en[who].map(speakers)).toEqual(STORY.es[who].map(speakers));
});
test('whoever speaks as an echo or as NÉBULA is the rival of that chapter', () => {
  for (const who of HEROES) CHAPTERS[who].forEach((c, i) => {
    const said = STORY.es[who][i]!.before.flatMap((s) => s.lines.map(lineOf));
    const echoes = said.filter((l) => l.echo);
    expect(echoes.length > 0).toBe(c.as === 'echo');
    for (const l of echoes) expect(l.who).toBe(c.rival);
    expect(said.some((l) => l.who === 'nebula')).toBe(c.as === 'nebula');
  });
});
test('a fight can be to two rounds', () => {
  const s = newFight('gael', 'gilbertito');
  setTerms(s, 2, false);
  for (let i = 0; i < 2000 && s.phase !== 'over'; i++) { if (s.phase === 'fight') s.p[1].hp = 0; step(s, 0, 0); }
  expect([s.wins, matchWinner(s)]).toEqual([[2, 0], 0]);
});
test('the last rival starts every round in Heat, and nobody else does', () => {
  const s = newFight('gael', 'gael');
  setTerms(s, 3, true);
  expect([s.p[0].heat, s.p[1].heat]).toEqual([0, RULES.heatFrames]);
  for (let i = 0; i < 1000 && s.round === 1; i++) { if (s.phase === 'fight') s.p[0].hp = 0; step(s, 0, 0); }
  expect([s.round, s.p[0].heat, s.p[1].heat]).toEqual([2, 0, RULES.heatFrames]);
  expect(cloneFight(s).charged).toBe(true);
});
test('progress that was damaged or edited is brought back to something playable', () => {
  expect(readProgress('{oops')).toEqual({ done: { gael: 0, gilbertito: 0 }, who: 'gael', chapter: 0 });
  expect(readProgress('{"done":{"gael":99,"gilbertito":-3},"who":"nobody","chapter":50}')).toEqual({ done: { gael: 6, gilbertito: 0 }, who: 'gael', chapter: 5 });
  expect(readProgress('{"done":{"gael":1},"who":"gael","chapter":4}').chapter).toBe(1);
});

const everyScene = HEROES.flatMap((c) => CHAPTERS[c].flatMap((chapter, i) => (['before', 'after'] as const).map((act) => ({ hero: c, i, act, chapter }))));
test.each(everyScene)('$hero $i $act: each line is filmed with whoever says it on screen', ({ hero, i, act, chapter }) => {
  const scenes = STORY.es[hero][i]![act];
  const shots = shotsOf(scenes, hero, chapter, act);
  expect(shots.map((s) => s.length)).toEqual(scenes.map((s) => s.lines.length));
  scenes.forEach((scene, at) => scene.lines.map(lineOf).forEach((l, n) => {
    const shot = shots[at]![n]!;
    if (l.who === 'narrator') { expect(shot.speaker).toBeNull(); return; }
    expect(shot.set).toBe('stage');
    if (l.who === 'commander') { expect(shot.radio).toBe(true); return; }
    expect(shot.cast).toContain(shot.speaker);
    // The body on screen is that of the one who speaks; NÉBULA uses the copy.
    expect(shot[shot.speaker!]).toBe(l.who === 'nebula' ? chapter.rival : l.who);
    expect(shot.speaker === 'echo').toBe(l.echo || l.who === 'nebula');
    if (shot.speaker === 'echo') expect(shot.state).not.toBe('gone');
  }));
});

test('every Spanish line has a recording that says the same (otherwise run tools/story-voices)', () => {
  const folder = new URL('../src/assets/voices/es/', import.meta.url);
  const recorded = JSON.parse(readFileSync(new URL('lines.json', folder), 'utf8')) as Record<string, string>;
  const wanted = Object.fromEntries(everyScene.flatMap(({ hero, i, act }) => STORY.es[hero][i]![act].flatMap((s, at) => s.lines.map((l, n) => [`${hero}-${i + 1}-${act}-${at + 1}-${n + 1}`, lineOf(l).text]))));
  expect(recorded).toEqual(wanted);
  const files = readdirSync(folder).map((f) => f.replace(/\.\w+$/, ''));
  expect(Object.keys(wanted).filter((id) => !files.includes(id))).toEqual([]);
});
