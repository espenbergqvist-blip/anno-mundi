import { afterEach, expect, it, vi } from 'vitest';

/** Speed pass 5: a data file that cannot be had fails like a map file that cannot be had. */
async function load(answer: () => Promise<Response>) {
  vi.resetModules();
  vi.doMock('./dataFiles.ts', () => ({
    DATA_FILES: { shared: 'data-1.json', rules: 'lanes-1.json', failed: '' },
  }));
  vi.stubGlobal('fetch', answer);
  return (await import('./loadGameData.ts')).loadGameData(false);
}
afterEach(() => {
  vi.doUnmock('./dataFiles.ts');
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('says why the game data could not be read', async () => {
  const gone = () => Promise.resolve(new Response('', { status: 404 }));
  await expect(load(gone)).rejects.toThrow('HTTP 404 for game data');
  const offline = () => Promise.reject(new TypeError('Failed to fetch'));
  await expect(load(offline)).rejects.toThrow('Failed to fetch');
  const cutOff = () => Promise.resolve(new Response('{"settlements":[{"id":"aa'));
  await expect(load(cutOff)).rejects.toThrow(/JSON/);
});

it('has nothing to do in development, where gameData.ts reads the files itself', async () => {
  vi.resetModules();
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  await (await import('./loadGameData.ts')).loadGameData(true);
  expect(fetch).not.toHaveBeenCalled();
});
