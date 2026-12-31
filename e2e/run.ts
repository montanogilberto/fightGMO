/**
 * Drives the built game in real Chrome windows against a real server.
 *   npm run build && npx tsx e2e/run.ts <scenario>    scenarios: menus | versus | training | story | online | brawl | skins | ki | platform | previews
 */
import { writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { Page } from 'playwright-core';
import { STAGES, keysFor, bitsFor, type Fight } from '../shared/src/index.ts';
import { Run, at, fight, inFight, phone, portrait, shot, sleep } from './kit.ts';

const SCENARIOS = ['menus', 'versus', 'training', 'online', 'previews', 'story', 'brawl', 'skins', 'ki', 'platform'];
const scenario = process.argv[2] ?? 'versus';
const run = new Run(Number(process.env.E2E_PORT ?? 28500) + SCENARIOS.indexOf(scenario));
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}`); if (!ok) process.exitCode = 1; };
/** Until something is true of the fight on this page. */
const until = async (p: Page, what: string, test: (s: Fight) => boolean, ms = 30_000): Promise<Fight | null> => {
  const end = Date.now() + ms;
  for (;;) { const s = await fight(p); if (s && test(s)) return s; if (Date.now() > end) { check(false, `${what} (timeout)`); return null; } await sleep(30); }
};
/** Next to each other, so attacks reach. */
const close = (p: Page) => p.evaluate(() => { const [a, b] = (window as any).fgmo.source.fight.p; [a.x, a.z, b.x, b.z] = [-0.5, 0, 0.5, 0]; });
/** Plays a command exactly, one step of the game after another, whatever the speed of this computer. A number waits that many frames. */
const command = (p: Page, ...cmds: (string | number)[]) => p.evaluate((steps) => new Promise<void>((done) => {
  const { input } = (window as any).fgmo.engine; const original = input.sample; let i = 0;
  input.sample = () => { if (i < steps.length) return steps[i++]; input.sample = original; done(); return 0; };
}), cmds.flatMap((c) => (typeof c === 'number' ? Array<number>(c).fill(0) : keysFor(c).flatMap(([dir, btn]) => { const bits = bitsFor(dir, btn, 0); return [bits, bits]; }))));

/** Stands for the server of the manuGames menu, which names whoever comes from it. */
const [HOST, GUEST] = ['h'.repeat(24), 'g'.repeat(24)];
const told: { path: string; code?: string | null; players?: number }[] = [];
const menu = createServer((req, res) => {
  let text = '';
  req.on('data', (d) => { text += d; }).on('end', () => { told.push({ path: req.url!, ...JSON.parse(text) as object }); res.setHeader('Content-Type', 'application/json').end(JSON.stringify({ nicks: { [HOST]: 'Jaguar Veloz 27', [GUEST]: 'Lobo Audaz 31' } })); });
});
if (scenario === 'platform') await new Promise<void>((r) => menu.listen(28490, r));

await run.open(scenario === 'platform' ? { PLATFORM_URL: 'http://127.0.0.1:28490', PLATFORM_KEY: 'only-for-automated-tests-1234' } : scenario === 'online' ? { SIMULATE_LATENCY_MS: '80', LOAD_SECONDS: '40' } : {});
try {
  if (scenario === 'menus') {
    const p = await run.page('menu');
    await p.goto(run.url);
    await at(p, 'menu-duel').waitFor(); await shot(p, 'menu');
    // One tap, with nothing chosen before.
    await at(p, 'menu-play').click(); await inFight(p, 'intro'); check(new URL(p.url()).pathname === '/versus', 'one tap on Play starts a fight');
    await p.goto(run.url); await at(p, 'character-gilbertito').click(); await at(p, 'menu-change').click();
    await at(p, 'character-trol').click(); await at(p, 'level-easy').click(); await shot(p, 'menu-rival'); await at(p, 'wizard-next').click();
    await at(p, 'stage-volcano').click(); await sleep(200); await shot(p, 'menu-stage');
    await at(p, 'wizard-start').click(); await inFight(p, 'intro');
    await p.goto(run.url); await at(p, 'menu-play').click(); await inFight(p, 'intro');
    const last = await fight(p); check(last?.p[0].c === 'gilbertito' && last.p[1].c === 'trol', 'and Play goes on with the last choice');
    await p.goto(run.url); await at(p, 'menu-duel').click(); await at(p, 'fight-cpu').waitFor();
    await at(p, 'cpu-level').click(); check(await at(p, 'cpu-level').getAttribute('data-level') === 'normal', 'the difficulty is chosen in the room'); await sleep(300); await shot(p, 'lobby-alone');
    await at(p, 'fight-cpu').click(); await inFight(p, 'intro');
    const s = await fight(p);
    check(s?.p[0].c === 'gilbertito' && s.p[1].c === 'trol', 'the chosen fighters are in the ring');
    await p.goto(`${run.url}/moves`); await at(p, 'move-table').waitFor(); await shot(p, 'moves');
    check(await at(p, 'move-table').locator('tbody tr').count() > 30, 'the move list has every move');
    await p.goto(`${run.url}/how-to-play`); await at(p, 'how').waitFor(); await shot(p, 'how');
    const small = await run.page('phone', portrait);
    await small.goto(run.url); await at(small, 'menu-duel').waitFor(); await sleep(300); await shot(small, 'phone-menu');
    const box = (await at(small, 'menu-play').boundingBox())!; check(box.y + box.height < 844 / 2, 'Play is at the top on a phone');
    await at(small, 'menu-change').click(); await at(small, 'wizard-next').click(); await sleep(200); await shot(small, 'phone-stage'); await small.goto(run.url);
    await at(small, 'menu-duel').click(); await at(small, 'fight-cpu').waitFor(); await sleep(400); await shot(small, 'phone-lobby-alone');
    await small.setViewportSize({ width: 844, height: 390 }); await sleep(400); await shot(small, 'phone-lobby-alone-wide'); await small.setViewportSize({ width: 390, height: 844 });
    await at(small, 'cancel').click(); await small.locator('ion-toast').getByRole('button').last().click(); await at(small, 'menu-duel').waitFor();
    await small.goto(`${run.url}/moves`); await at(small, 'move-table').waitFor(); await shot(small, 'phone-moves');
    check(await small.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing overflows on a phone');
  }

  if (scenario === 'versus') {
    const p = await run.page('versus', {}, { character: 'gael', rival: 'gilbertito', level: 'hard', stage: 'volcano', quality: 'low' });
    await p.goto(`${run.url}/versus`);
    await inFight(p, 'intro'); await sleep(900); await shot(p, 'versus-intro');
    await inFight(p);
    const before = await fight(p);
    await p.keyboard.down('KeyD'); await sleep(500); await p.keyboard.up('KeyD');
    check((await fight(p))!.p[0].x > before!.p[0].x + 0.2, 'D walks towards the rival');
    await sleep(1500); await shot(p, 'versus-fight');
    await p.keyboard.press('Escape'); await at(p, 'pause').waitFor(); await sleep(150);
    const f1 = (await fight(p))!.f; await sleep(400);
    check((await fight(p))!.f === f1, 'Escape pauses the fight'); await shot(p, 'versus-pause');
    await at(p, 'resume').click();
    const speed = await p.evaluate(async () => { const { source } = (window as any).fgmo; const [f, t] = [source.fight.f, performance.now()]; await new Promise((r) => setTimeout(r, 2000)); return ((source.fight.f - f) * 1000) / (performance.now() - t); });
    check(speed > 50 && speed < 62, `the simulation runs at 60 per second (${speed.toFixed(1)})`);
    // The computer wins alone: nobody touches the keyboard. The clock is shortened to not wait for two minutes.
    await p.evaluate(() => { const s = (window as any).fgmo.source.fight; s.wins = [0, 1]; s.p[0].hp = 30; });
    await until(p, 'the K.O. arrives', (s) => s.phase === 'ko', 40_000); await sleep(500); await shot(p, 'versus-ko');
    await until(p, 'the match ends', (s) => s.phase === 'over'); await at(p, 'again').waitFor(); await sleep(1700); await shot(p, 'versus-result');
    check(await at(p, 'result').getAttribute('data-won') === 'false', 'losing two rounds loses the match');
    await at(p, 'again').click(); await until(p, 'again starts over', (s) => s.phase === 'intro' && s.wins[1] === 0);
    await at(p, 'exit').click(); await at(p, 'to-menu').click(); await at(p, 'menu-duel').waitFor();
    check(await p.locator('canvas').count() === 0, 'leaving frees the 3D engine');
  }

  if (scenario === 'training') {
    const p = await run.page('training', {}, { character: 'gael', rival: 'gilbertito', stage: 'rooftop', quality: 'low' });
    await p.goto(`${run.url}/training`); await inFight(p);
    await close(p); await command(p, '1'); await until(p, 'the jab lands', (s) => s.last?.move === 'jab');
    await sleep(300); check((await at(p, 'advantage').innerText()).trim() === '+8', 'the frame data shows +8 after a jab');
    await sleep(700); await close(p);
    await command(p, 'df2'); const up = await until(p, 'the uppercut launches', (s) => s.p[1].st === 'air' && s.p[1].y > 0.5);
    check(!!up, 'the uppercut launches the rival'); await shot(p, 'training-launch');
    await until(p, 'the rival gets up', (s) => s.p[1].st === 'idle', 8000); await sleep(1500); await close(p);
    await command(p, 'df2', 30, 'df1', 22, 'b2'); await until(p, 'the combo goes on', (s) => s.p[1].combo.hits >= 2);
    await at(p, 'combo').waitFor({ timeout: 3000 });
    check(Number(await at(p, 'combo').getAttribute('data-hits')) >= 2, 'the combo counter shows the hits'); await shot(p, 'training-combo');
    await until(p, 'the rival gets up', (s) => s.p[1].st === 'idle', 8000);
    await p.keyboard.press('Escape'); await at(p, 'dummy-guard').click(); await sleep(200); await shot(p, 'training-pause'); await at(p, 'resume').click();
    await close(p); await command(p, 'uf4'); await until(p, 'the hopkick is blocked', (s) => s.last?.move === 'uf4' && s.last.result === 'block');
    await sleep(250); check((await at(p, 'advantage').innerText()).startsWith('-13'), 'a blocked hopkick is -13'); await shot(p, 'training-block');
    await sleep(700); await close(p); await command(p, '2+3'); await sleep(900); await shot(p, 'training-heat'); check((await fight(p))!.p[0].heat > 0, 'Heat is on');
    const m = await run.page('phone', phone, { stage: 'jungle' });
    await m.goto(`${run.url}/versus`); await inFight(m); await sleep(500); await shot(m, 'phone-fight');
    await m.touchscreen.tap(...(await at(m, 'pad-1').boundingBox().then((b) => [b!.x + b!.width / 2, b!.y + b!.height / 2] as const)));
    await until(m, 'touching 1 throws a jab', (s) => s.p[0].mv === 'jab' || s.last?.move === 'jab', 3000);
    const v = await run.page('portrait', portrait, { stage: 'jungle' });
    await v.goto(`${run.url}/versus`); await inFight(v); await sleep(500); await shot(v, 'phone-portrait');
  }

  if (scenario === 'ki') {
    const p = await run.page('ki', {}, { character: 'gael', rival: 'gilbertito', stage: 'rooftop', quality: 'medium' });
    await p.goto(`${run.url}/training`); await inFight(p);
    const apart = (ki: number) => p.evaluate((k) => { const [a, b] = (window as any).fgmo.source.fight.p; [a.x, a.z, b.x, b.z, a.ki] = [-2.2, 0, 2.2, 0, k]; }, ki);
    /** Stops the game on the frame where this is true, to look at it. */
    const freeze = async (what: string, test: string) => {
      await p.evaluate((code) => { const { engine, source } = (window as any).fgmo; const go = source.advance.bind(source); const is = new Function('s', `return ${code}`); source.advance = (b: number) => { const out = go(b); if (is(source.fight)) { source.advance = go; engine.paused = true; } return out; }; }, test);
      return async () => { await p.waitForFunction(() => (window as any).fgmo.engine.paused, null, { timeout: 8000 }).then(() => check(true, what), () => check(false, what)); await sleep(60); await shot(p, `ki-${what.replaceAll(' ', '-')}`); await p.evaluate(() => { (window as any).fgmo.engine.paused = false; }); };
    };
    await apart(0); let seen = await freeze('charging', "s.p[0].st === 'power' && s.p[0].t === 40"); await p.keyboard.down('KeyL'); await seen(); await p.keyboard.up('KeyL');
    await until(p, 'he lets go', (s) => s.p[0].st === 'idle');
    await apart(60); seen = await freeze('sphere', 's.shots.length > 0 && s.shots[0].x > 0.2'); await p.keyboard.press('KeyN'); await seen();
    await until(p, 'the sphere lands', (s) => s.last?.move === 'blast');
    await until(p, 'both are free', (s) => s.p.every((f) => f.st === 'idle'));
    await apart(60); seen = await freeze('wave loading', "s.p[0].mv === 'beam' && s.p[0].mf === 24"); await p.keyboard.press('KeyM'); await seen();
    seen = await freeze('wave', "s.p[0].mv === 'beam' && s.p[0].mf === 44"); await seen();
    await until(p, 'both are free again', (s) => s.p.every((f) => f.st === 'idle'), 9000);
    await apart(100); seen = await freeze('super', "s.p[0].st === 'power' && s.p[0].kind === 'super' && s.p[0].t === 34"); await p.keyboard.press('KeyL'); await seen();
    await sleep(900); await shot(p, 'ki-super-fight'); check((await fight(p))!.p[0].sup > 0, 'Super is on');
    for (const [name, size] of [['ki-phone', phone], ['ki-portrait', portrait]] as const) {
      const m = await run.page(name, size, { stage: 'jungle' });
      await m.goto(`${run.url}/versus`); await inFight(m); await sleep(300); await shot(m, name);
      const b = (await m.locator('.pad-ki').first().boundingBox())!;
      await m.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
      await until(m, 'touching Ki charges', (s) => s.p[0].st === 'power' || s.p[0].ki > 31, 3000);
    }
  }

  if (scenario === 'online') {
    const a = await run.page('P1', {}, { name: 'Ana', character: 'gael', quality: 'low' });
    await a.goto(run.url); await at(a, 'menu-duel').click();
    await at(a, 'invite-code').waitFor(); await sleep(400); await shot(a, 'online-lobby');
    // Alone, against the computer, until somebody comes. A reload keeps the room.
    await at(a, 'fight-cpu').click(); await inFight(a, 'intro'); await a.reload(); await inFight(a, 'intro');
    await a.waitForFunction(() => sessionStorage.getItem('fgmo.reconnect') !== null); await sleep(1500);
    await a.keyboard.press('Escape'); await at(a, 'to-menu').click(); await at(a, 'fight-cpu').waitFor(); check(true, 'leaving that fight returns to the room');
    // The host's page gets a new code after a reload.
    const code = await at(a, 'invite-code').innerText(); await at(a, 'fight-cpu').click(); await inFight(a, 'intro');
    const b = await run.page('P2', {}, { name: 'Beto', character: 'gilbertito', quality: 'low' });
    await b.goto(`${run.url}/join`); await b.locator('.ion-page:not(.ion-page-hidden) input:not([type=radio])').first().fill(code); await shot(b, 'online-join'); await at(b, 'join').click();
    await at(a, 'ready').waitFor(); check(true, 'a rival who joins ends the fight against the computer');
    await at(a, 'voice-toggle').click(); await at(b, 'voice-toggle').click();
    await Promise.all([a, b].map((p) => p.waitForFunction(() => document.querySelector('.ion-page:not(.ion-page-hidden) [data-testid=voice]')?.getAttribute('data-status') === 'on'))); check(true, 'they can hear each other'); await shot(a, 'online-voice');
    await at(b, 'ready').click(); await at(a, 'ready').click(); await at(a, 'start').click();
    await Promise.all([inFight(a), inFight(b)]);
    check(true, 'both windows are in the same fight');
    await a.keyboard.down('KeyD'); await b.keyboard.down('ArrowLeft'); await sleep(700); await a.keyboard.up('KeyD'); await b.keyboard.up('ArrowLeft');
    const [sa, sb] = [await fight(a), await fight(b)];
    check(sa!.p[0].x > -1 && sb!.p[1].x < 1, 'each one moves their own fighter');
    for (let i = 0; i < 24; i++) { const keys = ['KeyU', 'KeyI', 'KeyJ', 'KeyK']; await Promise.all([a.keyboard.press(keys[i % 4]!, { delay: 40 }), b.keyboard.press(keys[(i * 3 + 1) % 4]!, { delay: 40 })]); if (i === 12) await shot(a, 'online-fight'); await sleep(140); }
    await sleep(900);
    const [ea, eb] = [await fight(a), await fight(b)];
    const facts = (s: Fight) => JSON.stringify([s.round, s.wins, s.p.map((x) => [x.hp, Math.round(x.x * 100), Math.round(x.z * 100)])]);
    check(facts(ea!) === facts(eb!), `with 80 ms of latency both screens agree (${facts(ea!)} ${facts(eb!)})`);
    check(ea!.p.some((x) => x.hp < 180) || ea!.wins.some((w) => w > 0), 'somebody has been hit');
    // The guest reloads the page in the middle of the fight.
    await b.reload(); await at(a, 'notice-suspended').waitFor({ timeout: 8000 }).catch(() => undefined);
    await until(b, 'the guest is back in the fight', (s) => s.phase !== 'over'); await a.waitForFunction(() => (window as any).fgmo?.source.running, null, { timeout: 20_000 });
    check(true, 'a reload returns to the same fight'); await shot(b, 'online-back');
    const p0 = (await fight(b))!.p[1].x; await b.keyboard.down('ArrowRight'); await sleep(900); await b.keyboard.up('ArrowRight');
    check(Math.abs((await fight(b))!.p[1].x - p0) > 0.1 || (await fight(b))!.p[1].st !== 'idle', 'and still controls their fighter');
    await at(b, 'exit').click(); await b.locator('ion-toast').getByRole('button').last().click();
    await at(a, 'result').waitFor(); await sleep(1700); await shot(a, 'online-forfeit');
    check(await at(a, 'result').getAttribute('data-won') === 'true', 'whoever stays wins when the rival leaves');
    await at(a, 'to-lobby').click(); await at(a, 'invite-code').waitFor(); check(true, 'and can invite somebody else');
  }

  if (scenario === 'brawl') {
    const open = async (p: Page, size: number) => { await p.goto(run.url); await at(p, 'menu-brawl').click(); await at(p, `size-${size}`).click(); await at(p, 'level-hard').click(); };
    const a = await run.page('P1', {}, { name: 'Ana', character: 'gael', quality: 'low' });
    await open(a, 2); await shot(a, 'brawl-size'); await at(a, 'wizard-next').click(); await at(a, 'wizard-start').click();
    const code = await at(a, 'invite-code').innerText();
    const b = await run.page('P2', {}, { name: 'Beto', character: 'gilbertito', quality: 'low' });
    await b.goto(`${run.url}/join`); await b.locator('.ion-page:not(.ion-page-hidden) input:not([type=radio])').first().fill(code); await at(b, 'join').click();
    await at(b, 'sit-2').click(); await at(a, 'sit-1').waitFor(); await sleep(300); await shot(a, 'brawl-lobby');
    check(await at(a, 'seat-2').innerText().then((x) => x.includes('Beto')), 'a player can change sides');
    // Alone, 4 against 4, on a phone.
    const m = await run.page('phone', phone, { quality: 'low', stage: 'volcano' });
    await open(m, 4); await at(m, 'wizard-next').click(); await at(m, 'wizard-start').click(); await at(m, 'ready').click(); await sleep(300); await shot(m, 'brawl-phone-lobby');
    await at(m, 'start').click(); await inFight(m); await sleep(2500); await shot(m, 'brawl-phone');
    check((await fight(m))!.p.length === 8, 'eight fighters, seven of them played by the computer');
    await m.close();
    await at(b, 'ready').click(); await at(a, 'ready').click(); await at(a, 'start').click();
    await Promise.all([inFight(a), inFight(b)]); await shot(a, 'brawl-start');
    const foe = (await fight(a))!.p[0].foe; await a.keyboard.press('KeyQ', { delay: 60 });
    check(!!await until(a, 'Q changes the rival', (s) => s.p[0].foe !== foe, 3000), 'Q changes the rival');
    await a.keyboard.down('KeyD'); await sleep(900); await a.keyboard.up('KeyD'); await shot(a, 'brawl-fight'); await shot(b, 'brawl-fight-b');
    const speed = await a.evaluate(async () => { const { source } = (window as any).fgmo; const [f, t] = [source.fight.f, performance.now()]; await new Promise((r) => setTimeout(r, 2000)); return ((source.fight.f - f) * 1000) / (performance.now() - t); });
    check(speed > 50 && speed < 66, `the fight runs at 60 per second (${speed.toFixed(1)})`);
    // Nobody touches anything: the computer wins.
    await Promise.race([at(a, 'out').waitFor({ timeout: 60_000 }), at(b, 'out').waitFor({ timeout: 60_000 })]).then(async () => { await Promise.all([shot(a, 'brawl-out-a'), shot(b, 'brawl-out-b')]); check(true, 'whoever is out keeps watching'); });
    await at(a, 'result').waitFor({ timeout: 150_000 }); await sleep(1700); await shot(a, 'brawl-result');
    check(await at(a, 'result').getAttribute('data-won') === 'false' && await at(b, 'result').getAttribute('data-won') === 'false', 'both teammates lose together');
    await at(a, 'again').click(); await at(b, 'again').click(); await until(b, 'everyone asks and it starts again', (s) => s.phase === 'intro' && s.round === 1);
  }

  // Every line of a chapter, to look at how it is filmed: npx tsx e2e/run.ts scenes gael 5
  if (scenario === 'scenes') {
    const [who, number] = [process.argv[3] ?? 'gael', Number(process.argv[4] ?? 1)];
    const p = await run.page('scenes', {}, { quality: 'low', volume: 0 });
    await p.addInitScript(({ who, chapter }) => localStorage.setItem('fgmo.story', JSON.stringify({ done: { gael: 5, gilbertito: 5 }, who, chapter })), { who, chapter: number - 1 });
    await p.goto(`${run.url}/story/play`);
    for (const act of ['before', 'after']) {
      if (act === 'after') { await inFight(p); await p.evaluate(() => new Promise<void>((done) => { const id = setInterval(() => { const s = (window as any).fgmo.source.fight; s.p[1].hp = 0; s.t = Math.min(s.t, 5); if (s.phase === 'over') { clearInterval(id); done(); } }, 10); })); }
      await at(p, 'scene').waitFor();
      for (let last = ''; await at(p, 'scene').count();) {
        const now = await at(p, 'scene').getAttribute('data-line').catch(() => null);
        if (now === null) break;
        if (now === last) { await sleep(50); continue; }
        last = now; await sleep(now.endsWith('-0') ? 2500 : 1400); await shot(p, `scene-${who}-${number}-${act}-${now}`);
        if (await at(p, 'scene').getAttribute('data-line').catch(() => null) === now) await p.keyboard.press('Enter');
        await sleep(150); if (!(await at(p, 'scene').count())) break;
        if (act === 'after' && (await at(p, 'scene').getAttribute('data-line').catch(() => '')) === '0-0') break;
      }
    }
  }

  if (scenario === 'story') {
    const p = await run.page('story', {}, { quality: 'low', volume: 0 });
    const read = async (name?: string) => { await at(p, 'scene').waitFor(); if (name) { await sleep(500); await shot(p, name); } await p.keyboard.press('Enter'); check(await at(p, 'scene').getAttribute('data-line') !== '0-0', 'Enter goes on'); await at(p, 'scene-skip').click(); };
    /** One player is knocked out as soon as the round starts, until the fight ends. */
    const knock = (loser: number) => p.evaluate((who) => new Promise<void>((done) => { const id = setInterval(() => { const s = (window as any).fgmo.source.fight; if (s.phase === 'fight') s.p[who].hp = 0; else if (s.phase === 'intro') s.t = Math.min(s.t, 5); else if (s.phase === 'ko') s.t = Math.min(s.t, 5); else { clearInterval(id); done(); } }, 10); }), loser);
    await p.goto(run.url); await at(p, 'menu-story').click(); await at(p, 'story-play').waitFor(); await sleep(300); await shot(p, 'story-chapters');
    check(await at(p, 'chapter-2').isDisabled(), 'the second chapter is locked at first');
    await at(p, 'story-play').click(); await at(p, 'scene').waitFor();
    await p.waitForFunction(() => (window as any).fgmo?.engine.paused); await sleep(700); await shot(p, 'story-sky');
    check((await fight(p))!.phase === 'intro', 'the fight waits for the scene');
    check(await at(p, 'scene').getAttribute('data-line') !== null && await at(p, 'subtitle').count() === (await at(p, 'scene').getAttribute('data-silent') === 'true' ? 1 : 0), 'text appears only when the voice cannot be heard');
    await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await sleep(3000);
    await read('story-scene'); await inFight(p, 'fight'); await knock(1);
    await at(p, 'scene').waitFor(); check(true, 'winning goes on to the next scene'); await read();
    await at(p, 'scene').waitFor(); await read(); await inFight(p, 'fight'); await sleep(700); await shot(p, 'story-echo');
    check(JSON.parse((await p.evaluate(() => localStorage.getItem('fgmo.story')))!).done.gael === 1, 'the chapter is saved');
    await knock(0); await at(p, 'again').click(); await until(p, 'again starts over', (s) => s.phase !== 'over'); await knock(0);
    await at(p, 'easier').waitFor({ timeout: 4000 }).catch(() => undefined); check(await at(p, 'easier').count() === 0, 'the first rival is already the easiest');
    await at(p, 'to-menu').click(); await at(p, 'chapter-2').waitFor(); check(await at(p, 'chapter-2').isEnabled(), 'leaving returns to the chapters');
    // The last chapter, with the ones before already won.
    await p.evaluate(() => localStorage.setItem('fgmo.story', JSON.stringify({ done: { gael: 5, gilbertito: 0 }, who: 'gael', chapter: 5 })));
    await p.reload(); await at(p, 'story-play').click(); await read('story-nebula'); await inFight(p, 'fight');
    check((await fight(p))!.p[1].heat > 0, 'NÉBULA starts in Heat'); await sleep(500); await shot(p, 'story-boss');
    await knock(0); await at(p, 'again').click(); await until(p, 'again', (s) => s.phase !== 'over'); await knock(0);
    await sleep(1700); await shot(p, 'story-lost'); await at(p, 'easier').click(); await until(p, 'easier starts over', (s) => s.phase !== 'over'); check(true, 'after two defeats an easier rival is offered');
    await knock(1); await at(p, 'scene').waitFor(); await read(); await at(p, 'story-done').waitFor(); await sleep(400); await shot(p, 'story-done');
    check(true, 'the story ends');
    const m = await run.page('phone', phone, { quality: 'low', volume: 0 }); await m.goto(`${run.url}/story/play`); await at(m, 'scene').waitFor(); for (let i = 0; i < 3; i++) await at(m, 'scene').tap(); await sleep(3000); await shot(m, 'story-phone');
    const v = await run.page('portrait', portrait, { quality: 'low', volume: 0 }); await v.goto(`${run.url}/story/play`); await at(v, 'scene').waitFor(); for (let i = 0; i < 3; i++) await at(v, 'scene').tap(); await sleep(3000); await shot(v, 'story-portrait');
  }

  if (scenario === 'skins') {
    const ready = (p: Page) => p.waitForFunction(() => document.querySelector('[data-testid="skins-preview"]')?.getAttribute('data-status') === 'ready');
    const saved = (p: Page) => p.evaluate(() => { const { skin, skins } = JSON.parse(localStorage.getItem('fgmo.settings')!) as { skin: string; skins: string[] }; return { skin, skins }; });
    const a = await run.page('designer', {}, { character: 'gael', volume: 0 }); await a.goto(run.url); await at(a, 'menu-skins').click(); await ready(a);
    await at(a, 'skin-create').click(); await at(a, 'color-main').locator('[aria-label="#7048e8"]').click(); await at(a, 'color-accent').locator('[aria-label="#f05fa8"]').click();
    await at(a, 'pattern-zigzag').click(); await at(a, 'hat-horns').click(); await ready(a); await sleep(500); await shot(a, 'skins-editor');
    await at(a, 'skin-save').click();
    const mine = '7048e8-f05fa8-zigzag-horns-ffc53d';
    check((await saved(a)).skin === mine, 'a skin is designed, saved and worn');
    await at(a, 'skin-surprise').click(); check((await saved(a)).skins.length === 1, 'trying something else saves nothing');
    await a.reload(); await ready(a); check(await at(a, 'skin-chip').count() === 2, 'it is still there after a reload');
    // Each browser draws the skin of the other.
    await a.goto(run.url); await at(a, 'menu-duel').click();
    const code = (await at(a, 'invite-code').innerText()).replace(/\W/g, '');
    const theirs = '2fb344-23262d-camo-mohawk-e5383b';
    const b = await run.page('rival', {}, { character: 'gilbertito', volume: 0, skin: theirs, skins: [theirs] });
    await b.goto(`${run.url}/join`); await b.locator('.ion-page:not(.ion-page-hidden) input:not([type=radio])').first().fill(code); await at(b, 'join').click();
    await at(a, 'ready').waitFor(); await at(b, 'ready').click(); await at(a, 'ready').click(); await at(a, 'start').click();
    await Promise.all([inFight(a), inFight(b)]); await sleep(600); await shot(a, 'skins-online-a'); await shot(b, 'skins-online-b');
    for (const [who, p] of [['the designer', a], ['the rival', b]] as const) check((await p.evaluate(() => (window as any).fgmo.engine.skins.join())) === `${mine},${theirs}`, `${who} sees both skins`);
    await a.close(); await b.close();
    // Deleting the one being worn returns to the original.
    const m = await run.page('phone', portrait, { character: 'gilbertito', volume: 0, skin: theirs, skins: [theirs] }); await m.goto(`${run.url}/skins`); await ready(m); await sleep(500); await shot(m, 'skins-phone');
    check(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'it fits a phone');
    await at(m, 'skin-delete').click(); await m.locator('ion-toast').getByRole('button').last().click(); await at(m, 'skin-create').waitFor();
    check((await saved(m)).skin === '' && (await saved(m)).skins.length === 0, 'a deleted skin is no longer worn');
    const s = await run.page('story', {}, { character: 'gael', volume: 0, skin: mine, skins: [mine] }); await s.goto(`${run.url}/story/play`); await at(s, 'scene').waitFor(); for (let i = 0; i < 3; i++) await at(s, 'scene').click(); await sleep(3000); await shot(s, 'skins-story');
  }

  if (scenario === 'platform') {
    const heard = async (what: string, test: (m: (typeof told)[number]) => boolean) => { const end = Date.now() + 8000; while (!told.length || !test(told.at(-1)!)) { if (Date.now() > end) { check(false, what); return; } await sleep(50); } check(true, what); };
    const a = await run.page('from the menu', {}, { name: 'Mi nombre real', quality: 'low' });
    await a.goto(`${run.url}/#mg=${HOST}`); await at(a, 'menu-play').waitFor();
    check(!a.url().includes(HOST), 'the pass leaves the address');
    await at(a, 'menu-play').click(); await inFight(a, 'intro'); check(new URL(a.url()).pathname === '/versus', 'one tap starts a fight, also from the menu');
    await heard('and the menu knows others can join', (m) => !!m.code && m.players === 1);
    await a.reload(); await inFight(a, 'intro'); await a.waitForFunction(() => sessionStorage.getItem('fgmo.reconnect') !== null); await sleep(1500);
    await a.keyboard.press('Escape'); await at(a, 'to-menu').click(); await at(a, 'menu-play').waitFor(); await sleep(500);
    check(new URL(a.url()).pathname === '/', 'leaving returns to the first screen, not to a room never seen');
    await heard('and the menu hears that it ended', (m) => m.path === '/api/games/end');
    await at(a, 'menu-play').click(); await inFight(a, 'intro'); await heard('a new match is open', (m) => !!m.code);
    const b = await run.page('guest', portrait, { name: 'Otro nombre', quality: 'low' });
    await b.goto(`${run.url}/join/${told.at(-1)!.code}#mg=${GUEST}`); await at(b, 'join').waitFor(); await sleep(300); await shot(b, 'platform-join');
    check(await at(b, 'name-input').count() === 0, 'the name is not asked');
    await at(b, 'join').click(); await at(a, 'ready').waitFor(); await at(b, 'ready').waitFor();
    await at(a, 'seat-1').getByText('Lobo Audaz 31').waitFor(); await at(b, 'seat-0').getByText('Jaguar Veloz 27').waitFor(); check(true, 'both see the nicknames of the menu'); await shot(a, 'platform-lobby'); await shot(b, 'platform-lobby-phone');
    check(await at(a, 'voice').count() === 0, 'the voice chat is the one of the menu');
    await at(b, 'ready').click(); await at(a, 'ready').click(); await at(a, 'start').click(); await Promise.all([inFight(a), inFight(b)]); await shot(a, 'platform-fight');
    await heard('nobody can enter in the middle', (m) => m.code === null && m.players === 2);
  }

  if (scenario === 'previews') {
    // The pictures of the stages in the menus.
    const p = await run.page('previews', { viewport: { width: 800, height: 600 } }, { quality: 'high' });
    for (const stage of STAGES) {
      await p.goto(run.url); await p.evaluate((s) => localStorage.setItem('fgmo.settings', JSON.stringify({ quality: 'high', stage: s })), stage);
      await p.goto(`${run.url}/training`); await inFight(p); await p.addStyleTag({ content: '.hud { display: none }' });
      await p.evaluate(() => { const { engine } = (window as any).fgmo; for (const v of engine.views) v.rig.root.visible = false; });
      await sleep(600);
      writeFileSync(`client/src/assets/stages/${stage}.jpg`, await p.screenshot({ type: 'jpeg', quality: 72 }));
    }
  }
  check(run.errors.length === 0, `no errors in the console ${run.errors.join(' | ')}`);
} catch (e) {
  console.error('FAIL ', e); process.exitCode = 1;
} finally { await run.close(); menu.close(); }
