import { describe, expect, it } from 'vitest';
import {
  isSnowy,
  MAP_COLS,
  snowLevels,
  snowShift,
  snowTiers,
  TILES_PER_DEG,
  TOP_LAT,
} from '@anno/sim';
import { loadBakedMap } from '../../tools/lib/bakedMap.ts';
import { loadData } from '../../tools/lib/loadData.ts';

/**
 * Phase 17a (owner request M4): "Snow in Central Asia is just one straight line every year." On
 * the real map, the southern edge of the snow across Central Asia must bend, and move from one
 * winter to the next.
 */
describe('the Central Asian snowline on the real map', () => {
  const { layers, meta } = loadBakedMap();
  const wobble = loadData().balance['climate.snowWobbleTiles']!.value as number;
  const colOf = (lon: number) => Math.round((lon + 180) * TILES_PER_DEG);
  const rowOf = (lat: number) => Math.floor((TOP_LAT - lat) * TILES_PER_DEG);
  /** For each column from 55°E to 85°E, the southernmost white row between 55°N and 36°N. */
  function edges(tiers: Uint8Array, level: number): number[] {
    const out: number[] = [];
    for (let c = colOf(55); c <= colOf(85); c++) {
      let edge = -1;
      for (let r = rowOf(55); r <= rowOf(36); r++)
        if (isSnowy(tiers[r * MAP_COLS + c]!, level)) edge = r;
      out.push(edge);
    }
    return out;
  }
  /** The longest run of neighbouring columns whose snow edge lies on the same row. */
  function longestStraight(e: number[]): number {
    let best = 1;
    let run = 1;
    for (let i = 1; i < e.length; i++) {
      run = e[i] === e[i - 1] && e[i] !== -1 ? run + 1 : 1;
      best = Math.max(best, run);
    }
    return best;
  }
  const normal = snowLevels('winter', 1).north;

  it('the old rule drew a long straight edge (the test can see the problem)', () => {
    const flat = snowTiers(layers.climate, layers.terrain, meta.terrain, 0);
    expect(longestStraight(edges(flat, normal))).toBeGreaterThan(30);
  });

  it('the snow edge bends: no straight run longer than 5° of longitude', () => {
    const tiers = snowTiers(layers.climate, layers.terrain, meta.terrain, wobble);
    expect(longestStraight(edges(tiers, normal))).toBeLessThanOrEqual(20);
  });

  it('the snow edge lies differently in different winters of the same kind', () => {
    const tiers = snowTiers(layers.climate, layers.terrain, meta.terrain, wobble);
    const seen = new Set<string>();
    for (let turn = 1; turn < 40; turn += 2) {
      const level = snowLevels('winter', 1, snowShift(16016, turn, 4)).north;
      seen.add(edges(tiers, level).join());
    }
    expect(seen.size).toBeGreaterThan(3);
  });
});
