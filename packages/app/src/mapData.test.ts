/** Speed pass 5: a file of the 3D map that could not be had once. */
import { afterEach, expect, it, vi } from 'vitest';
import { loadLandShape } from './mapData.ts';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('the shape of the land is loaded once, and asked for again when that has failed', async () => {
  let down = true;
  const asked: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url);
    if (down && url.includes('coast')) throw new TypeError('Failed to fetch');
    return new Response(new Uint8Array([1, 2, 3]));
  });
  await expect(loadLandShape()).rejects.toThrow('Failed to fetch');
  // The line is there again, and the player asks for the map once more.
  down = false;
  const shape = await loadLandShape();
  const { relief, coast, shore, mountains, fine, roads, cover } = shape;
  expect([relief, coast, shore, mountains, fine, roads, cover].map((b) => b?.length)).toEqual(
    Array(7).fill(3),
  );
  expect(asked).toHaveLength(14);
  expect(await loadLandShape()).toBe(shape);
  expect(asked).toHaveLength(14);
});

it('the map opens without the roads and the land cover: they are worked out in the page then', async () => {
  vi.resetModules();
  vi.stubGlobal('fetch', async (url: string) => {
    if (/roads|cover/.test(url)) throw new TypeError('Failed to fetch');
    return new Response(new Uint8Array([1, 2, 3]));
  });
  const fresh = await import('./mapData.ts');
  const shape = await fresh.loadLandShape();
  expect(shape.fine).toHaveLength(3);
  expect(shape.roads).toBeUndefined();
  expect(shape.cover).toBeUndefined();
});
