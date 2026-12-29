/** What the scripts in this folder share: a real server and real Chrome windows. */
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium, type Browser, type BrowserContextOptions, type Page } from 'playwright-core';
import type { Fight } from '../shared/src/index.ts';

export const OUT = 'e2e/artifacts';
mkdirSync(OUT, { recursive: true });
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const phone: BrowserContextOptions = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
export const portrait: BrowserContextOptions = { ...phone, viewport: { width: 390, height: 844 } };

export class Run {
  readonly url: string;
  readonly errors: string[] = [];
  private server: ChildProcess | null = null;
  private browser!: Browser;
  private readonly port: number;
  /** Set E2E_URL to use a server that is already running (or a published game). */
  constructor(port: number) { this.port = port; this.url = process.env.E2E_URL?.replace(/\/$/, '') ?? `http://localhost:${port}`; }

  async open(env: Record<string, string> = {}): Promise<void> {
    if (!process.env.E2E_URL) {
      const server = spawn('node', ['server/dist/index.js'], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, PORT: String(this.port), ...env } });
      this.server = server;
      await new Promise<void>((resolve, reject) => {
        server.stdout!.on('data', (d: Buffer) => { if (String(d).includes('listening')) resolve(); });
        server.on('exit', (code) => reject(new Error(`the server stopped (${code})`)));
      });
    }
    this.browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', /* a microphone that beeps, already allowed */ '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  }
  async page(name: string, options: BrowserContextOptions = {}, settings: object = {}): Promise<Page> {
    const context = await this.browser.newContext({ viewport: { width: 1280, height: 720 }, ...options });
    await context.addInitScript((s) => { localStorage.setItem('fgmo.debug', '1'); if (!localStorage.getItem('fgmo.settings')) localStorage.setItem('fgmo.settings', s); }, JSON.stringify(settings));
    context.setDefaultTimeout(25_000);
    const page = await context.newPage();
    page.on('pageerror', (e) => this.errors.push(`${name}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/ERR_INTERNET|WebSocket|Failed to load/.test(m.text())) this.errors.push(`${name}: ${m.text()}`); });
    return page;
  }
  async close(): Promise<void> { await this.browser?.close(); this.server?.kill(); }
}
/** On the page that is on screen: Ionic keeps the others mounted. */
export const at = (p: Page, id: string) => p.locator(`.ion-page:not(.ion-page-hidden) [data-testid="${id}"]`);
export const shot = (p: Page, name: string) => p.screenshot({ path: `${OUT}/${name}.png` });
export const fight = (p: Page): Promise<Fight | null> => p.evaluate(() => { const f = (window as any).fgmo?.source.fight; return f ? JSON.parse(JSON.stringify(f)) : null; });
export const inFight = (p: Page, phase = 'fight') => p.waitForFunction((want) => (window as any).fgmo?.source.fight?.phase === want, phase, { timeout: 45_000 });
