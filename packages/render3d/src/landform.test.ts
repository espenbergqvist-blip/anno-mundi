/** Phase 18a: the drawn land agrees with the tiles, which alone decide the game. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { decodeMap } from '@anno/sim';
import meta from '../../../data/map/tiles.meta.json';

const ROOT = join(import.meta.dirname, '../../..');
const WET = new Set(['deep_ocean', 'shallow_sea', 'coastal_water', 'lake']);

describe('the drawn shoreline', () => {
  const layers = decodeMap(gunzipSync(readFileSync(join(ROOT, 'data/map/tiles.bin.gz'))));
  const coast = gunzipSync(
    readFileSync(join(ROOT, 'packages/render3d/assets/terrain/coast.bin.gz')),
  );
  const COLS = 1440;
  const ROWS = 512;
  const wet = meta.terrain.map((k) => WET.has(k));

  it('covers the whole map at four samples per tile edge', () => {
    expect(coast.length).toBe(COLS * 4 * ROWS * 4);
  });

  it('draws the middle of every land tile as land and of every water tile as water', () => {
    const wrong: number[] = [];
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const water = wet[layers.terrain[r * COLS + c]!]!;
        for (const [dx, dy] of [
          [1, 1],
          [2, 1],
          [1, 2],
          [2, 2],
        ] as const) {
          const v = coast[(r * 4 + dy) * COLS * 4 + c * 4 + dx]!;
          if (water ? v >= 32 : v <= 32) {
            wrong.push(r * COLS + c);
            break;
          }
        }
      }
    expect(wrong).toEqual([]);
  });
});
