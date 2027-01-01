/** The small map in the corner: the ground of the whole world, a pixel for each tile. */
import { afterEach, expect, it, vi } from 'vitest';
import { drawMinimapBase, paintUnknown } from './minimap.ts';
import { OPEN_OCEAN, TERRAIN_COLORS } from './palette.ts';
import type { MapInput } from './types.ts';

/** A page whose canvases remember what was painted on them. */
function paper() {
  const painted: { width: number; height: number; data: Uint8ClampedArray }[] = [];
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({
        createImageData: (width: number, height: number) => ({
          width,
          height,
          data: new Uint8ClampedArray(width * height * 4),
        }),
        putImageData: (img: (typeof painted)[number]) => painted.push(img),
      }),
    }),
  });
  return painted;
}
afterEach(() => vi.unstubAllGlobals());

it('has the colour of each tile, and a darker one for the open ocean', () => {
  const painted = paper();
  const map = {
    cols: 3,
    rows: 2,
    terrain: Uint8Array.from([0, 0, 1, 2, 1, 0]),
    distLand: Uint8Array.from([5, 20, 0, 0, 0, 9]),
    terrainKeys: ['deep_ocean', 'forest', 'desert'],
    openOceanTens: 10,
  } as unknown as MapInput;
  const base = drawMinimapBase(map);
  expect([base.width, base.height]).toEqual([3, 2]);
  const { deep_ocean: sea, forest, desert } = TERRAIN_COLORS;
  expect([...painted[0]!.data]).toEqual(
    [sea!, OPEN_OCEAN, forest!, desert!, forest!, sea!].flatMap((c) => [...c, 255]),
  );
});

it('covers only what was never known', () => {
  const painted = paper();
  expect(paintUnknown(null, 2, 1)).toBeNull();
  expect(paintUnknown(Uint8Array.from([0, 1]), 2, 1)).toBeNull();
  expect(paintUnknown(Uint8Array.from([1, 2]), 2, 1)).not.toBeNull();
  expect([...painted[0]!.data].filter((_, i) => i % 4 === 3)).toEqual([0, 255]);
});
