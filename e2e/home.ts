/**
 * The way back to the manuGames menu, from every screen that has one. The menu itself is replaced by an empty page.
 *   npm run build && npx tsx e2e/home.ts
 */
import type { BrowserContextOptions, Page } from 'playwright-core';
import { Run, at, inFight, phone, portrait, shot, sleep } from './kit.ts';

const HOME = process.env.VITE_HOME_URL ?? 'https://manugames.azurewebsites.net';
const run = new Run(28540);
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}`); if (!ok) process.exitCode = 1; };
const open = async (name: string, options: BrowserContextOptions = {}, settings: object = {}): Promise<Page> => {
  const p = await run.page(name, options, { quality: 'low', ...settings });
  await p.context().route(`${HOME}/**`, (r) => r.fulfill({ contentType: 'text/html', body: '<h1>manuGames</h1>' }));
  return p;
};
const arrives = async (p: Page, what: string) => { await p.waitForURL(`${HOME}/**`); check(p.url() === `${HOME}/` && p.context().pages().length === 1, `${what} opens the menu in the same tab, with a clean address`); };
/** The whole button is on screen, and nothing covers it. */
const reachable = async (p: Page, id: string, what: string) => check(await at(p, id).evaluate((el) => {
  const r = el.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && top !== null && el.contains(top);
}), `${what}: the button is on screen and can be pressed`);
const answer = (p: Page, which: 'first' | 'last') => p.locator('ion-toast').getByRole('button')[which]().click();

await run.open();
try {
  const menus = async () => {
    for (const [name, size] of [['wide', { viewport: { width: 1280, height: 720 } }], ['phone', phone], ['portrait', portrait], ['small', { ...phone, viewport: { width: 568, height: 320 } }], ['short', { ...portrait, viewport: { width: 360, height: 640 } }]] as const) {
      const p = await open(name, size);
      await p.goto(run.url); await at(p, 'home').waitFor(); await sleep(400); await shot(p, `home-menu-${name}`);
      await reachable(p, 'home', `menu, ${name}`);
      check(await at(p, 'home').evaluate((el) => { const b = el.getBoundingClientRect(); const l = document.querySelector('.menu header')!.getBoundingClientRect(); return b.bottom <= l.top || b.right <= l.left; }), `menu, ${name}: the button does not cover the title`);
      if (name !== 'phone') { await at(p, 'home').click(); await arrives(p, `the main menu (${name})`); continue; }
      await p.goto(`${run.url}/training`); await inFight(p); await at(p, 'exit').click(); await at(p, 'pause').waitFor(); await sleep(300); await shot(p, 'home-pause-phone');
      await at(p, 'home').scrollIntoViewIfNeeded(); await reachable(p, 'home', 'pause, phone');
      await at(p, 'home').click(); await arrives(p, 'the pause menu');
    }
  };
  const online = async () => {
    const a = await open('P1', phone, { name: 'Ana', character: 'gael' });
    await a.goto(run.url); await at(a, 'menu-duel').click(); await at(a, 'wizard-next').click(); await at(a, 'wizard-start').click();
    const code = await at(a, 'invite-code').innerText();
    const b = await open('P2', phone, { name: 'Beto', character: 'gilbertito' });
    await b.goto(`${run.url}/join`); await b.locator('.ion-page:not(.ion-page-hidden) input:not([type=radio])').first().fill(code); await at(b, 'join').click();
    await at(b, 'ready').click(); await at(a, 'ready').click(); await at(a, 'start').click();
    await Promise.all([inFight(a), inFight(b)]);
    await shot(b, 'home-online-phone'); await reachable(b, 'exit-home', 'online fight, phone');
    await at(b, 'exit-home').click(); await b.locator('ion-toast').waitFor(); await sleep(400); await shot(b, 'home-online-confirm');
    await answer(b, 'first'); await sleep(600);
    check(b.url().startsWith(run.url) && await at(a, 'result').count() === 0, 'saying no keeps the fight');
    await at(b, 'exit-home').click(); await answer(b, 'last'); await arrives(b, 'leaving an online fight');
    await at(a, 'result').waitFor({ timeout: 5000 });
    check(await at(a, 'result').getAttribute('data-won') === 'true', 'the server is told at once: the rival wins, without waiting for a reconnection');
    await sleep(1600); await shot(a, 'home-result-phone'); await reachable(a, 'home', 'result, phone');
    await at(a, 'home').click(); await arrives(a, 'the result');
    await b.goto(run.url); await at(b, 'home').waitFor(); check(await b.evaluate(() => sessionStorage.getItem('fgmo.reconnect')) === null, 'the match is not resumed on coming back');
  };
  const waiting = async () => {
    const p = await open('host', {}, { character: 'gael' });
    await p.goto(run.url); await at(p, 'menu-duel').click(); await at(p, 'wizard-next').click(); await at(p, 'wizard-start').click();
    const code = await at(p, 'invite-code').innerText(); await at(p, 'fight-cpu').click(); await inFight(p);
    await p.keyboard.press('Escape'); await at(p, 'pause').waitFor(); await sleep(300); await shot(p, 'home-pause-wide');
    await at(p, 'home').click(); await answer(p, 'last'); await arrives(p, 'a fight that waits for a rival');
    const res = await fetch(`${run.url}/api/invites/redeem`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ invite: code }) });
    check(!res.ok, `the room it had open is closed (${res.status})`);
  };
  await Promise.all([menus(), online(), waiting()]);
  check(run.errors.length === 0, `no errors in the console ${run.errors.join(' | ')}`);
} catch (e) {
  console.error('FAIL ', e); process.exitCode = 1;
} finally { await run.close(); }
