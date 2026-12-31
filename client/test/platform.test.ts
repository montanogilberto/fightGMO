import { beforeEach, expect, test, vi } from 'vitest';

const PASS = 'p'.repeat(24);
const kept = new Map<string, string>();
const open = async (path: string) => {
  const at = new URL(path, 'http://game.test');
  const location = { hash: at.hash, pathname: at.pathname, search: at.search };
  const replaceState = vi.fn();
  vi.stubGlobal('location', location);
  vi.stubGlobal('history', { state: null, replaceState });
  vi.stubGlobal('sessionStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } });
  vi.resetModules();
  const { platformPass, readPlatformPass } = await import('../src/utils/platform.ts');
  readPlatformPass();
  return { pass: platformPass(), address: replaceState.mock.calls[0]?.[2] as string | undefined };
};
beforeEach(() => kept.clear());

test('takes the pass out of the address, and keeps it after a reload', async () => {
  expect(await open(`/join/ABC234#mg=${PASS}`)).toEqual({ pass: PASS, address: '/join/ABC234' });
  expect(await open('/join/ABC234')).toEqual({ pass: PASS, address: undefined });
});
test('leaves the rest of the address alone', async () => {
  expect(await open(`/story?x=1#top&mg=${PASS}`)).toEqual({ pass: PASS, address: '/story?x=1#top' });
});
test('opened on its own, or with something else, there is no pass', async () => {
  expect(await open('/')).toEqual({ pass: null, address: undefined });
  expect((await open('/#mg=no')).pass).toBeNull();
});
