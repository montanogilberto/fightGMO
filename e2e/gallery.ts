/** Every pose of a fighter in one image each, to look at the animation without playing. `npx tsx e2e/gallery.ts [fighter] [stage]` */
import { writeFileSync } from 'node:fs';
import { CHARACTERS, MOVES, characterOf } from '../shared/src/index.ts';
import { OUT, Run, inFight } from './kit.ts';

const who = characterOf(process.argv[2], 0);
const run = new Run(28700 + CHARACTERS.indexOf(who));
await run.open();
try {
  const p = await run.page('gallery', { viewport: { width: 480, height: 400 } }, { character: who, rival: CHARACTERS.find((c) => c !== who), quality: 'medium', stage: process.argv[3] ?? 'jungle' });
  await p.goto(`${run.url}/training`);
  await inFight(p);
  await p.addStyleTag({ content: '.hud { display: none }' });
  const images: { name: string; src: string }[] = [];
  const snap = async (name: string) => images.push({ name, src: (await p.screenshot({ type: 'jpeg', quality: 80 })).toString('base64') });
  // The engine stands still and is told what to draw.
  await p.evaluate(() => { const { engine } = (window as any).fgmo; engine.renderer.setAnimationLoop(null); (window as any).put = (patch: object, other: object, x = 0.65) => { const s = (window as any).fgmo.source.fight; const reset = { mv: null, mf: 0, st: 'idle', kind: '', t: 20, stun: 0, low: false, y: 0, z: 0, heat: 0, hp: 180, done: false }; Object.assign(s.p[0], reset, { x: -x }, patch); Object.assign(s.p[1], reset, { x }, other); s.phase = 'fight'; s.t = 50; s.stop = 0; for (let i = 0; i < 24; i++) { engine.time += 1 / 60; engine.draw(s, 1 / 60); } }; });
  const put = (a: object, b: object = {}, x?: number) => p.evaluate(([m, n, d]) => (window as any).put(m, n, d), [a, b, x] as [object, object, number | undefined]);
  for (const [name, a, b] of [
    ['idle', {}, {}], ['crouch', { st: 'crouch' }, { st: 'crouch' }], ['block', { st: 'block', stun: 10, t: 4 }, { st: 'block', low: true, stun: 10, t: 4 }], ['forward / back', { st: 'forward' }, { st: 'back' }], ['dash / backdash', { st: 'dash', t: 7 }, { st: 'backdash', t: 9 }],
    ['step / jump', { st: 'step', kind: 'in', t: 9 }, { st: 'jump', y: 0.8, t: 16 }], ['stun h / m', { st: 'stun', kind: 'h', stun: 14, t: 5 }, { st: 'stun', kind: 'm', stun: 14, t: 5 }], ['stun l / air', { st: 'stun', kind: 'l', stun: 14, t: 5 }, { st: 'air', y: 1, t: 12, vy: 0.02 }],
    ['spin / crumple', { st: 'air', kind: 'spin', y: 0.9, t: 12 }, { st: 'crumple', stun: 30, t: 20 }], ['down / splat', { st: 'down', t: 20 }, { st: 'splat', stun: 30, t: 10 }], ['getup / ko', { st: 'getup', kind: 'stand', t: 10 }, { st: 'ko', t: 60 }], ['grab', { st: 'grab', t: 30, mv: 'throwL' }, { st: 'grabbed', t: 30 }], ['win', { st: 'win', t: 60 }, { st: 'ko', t: 90 }],
  ] as [string, object, object][]) { await put(a, b, 0.75); await snap(name); }
  for (const m of MOVES[who]) for (const [label, mf] of [['wind-up', Math.max(1, Math.round(m.i * 0.55))], ['hit', m.i + 1]] as const) {
    await put({ st: 'attack', mv: m.id, mf, t: mf, y: m.crush?.kind === 'l' ? 0.35 : 0 }, m.h === 'm' ? { st: 'stun', kind: 'm', stun: 12, t: 4 } : {});
    if (label === 'hit' || m.i > 14) await snap(`${m.id} ${m.anim} ${label}`);
  }
  const sheet = await run.page('sheet', { viewport: { width: 1640, height: 900 } });
  for (let i = 0, n = 1; i < images.length; i += 20, n++) {
    await sheet.setContent(`<style>body{margin:0;background:#222;color:#fff;font:14px sans-serif;display:grid;grid-template-columns:repeat(5,1fr);gap:4px}img{width:100%;display:block}</style>${images.slice(i, i + 20).map((x) => `<div><img src="data:image/jpeg;base64,${x.src}">${x.name}</div>`).join('')}`);
    writeFileSync(`${OUT}/gallery-${who}-${n}.png`, await sheet.screenshot({ fullPage: true }));
  }
  console.log(`${images.length} poses`, run.errors);
} finally { await run.close(); }
