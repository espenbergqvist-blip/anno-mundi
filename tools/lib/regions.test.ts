import { describe, expect, it } from 'vitest';
import { MAP_COLS, MAP_TILES, TERRAIN_ID, tileIndex, type MapLayers } from '@anno/sim';
import { bakeRegions } from './regions.ts';

function layers(): MapLayers {
  const terrain = new Uint8Array(MAP_TILES).fill(TERRAIN_ID.deep_ocean);
  // An island strip of plains, columns 10..40 on row 100, with a 6-tile impassable wall at 23–28
  // (wider than any strait) and a 2-tile strait at 41–42.
  for (let c = 10; c <= 40; c++) terrain[tileIndex(c, 100)] = TERRAIN_ID.plains;
  for (let c = 23; c <= 28; c++) terrain[tileIndex(c, 100)] = TERRAIN_ID.high_mountains;
  for (let c = 43; c <= 50; c++) terrain[tileIndex(c, 100)] = TERRAIN_ID.plains;
  return {
    terrain,
    climate: new Uint8Array(MAP_TILES),
    flags: new Uint8Array(MAP_TILES),
    distLand: new Uint8Array(MAP_TILES),
    region: new Uint16Array(MAP_TILES),
  };
}

describe('region bake', () => {
  const r = bakeRegions({
    layers: layers(),
    settlements: [
      { id: 'a', col: 12, row: 100, isPort: true },
      { id: 'b', col: 30, row: 100, isPort: false },
      { id: 'c', col: 48, row: 100, isPort: true },
    ],
    openOceanTens: 40,
    seaMaxTiles: 400,
  });

  it('every reachable land tile gets exactly one region; impassable peaks stay unclaimed', () => {
    expect(r.region[tileIndex(12, 100)]).toBe(1);
    expect(r.region[tileIndex(30, 100)]).toBe(2);
    expect(r.region[tileIndex(25, 100)]).toBe(0);
    expect(r.regionTiles[1]).toBe(13); // 10..22
    expect(r.unclaimedLand).toBe(6);
  });

  it('regions split by a peak are not neighbours; a short strait links them', () => {
    expect(r.adjacency).toContainEqual(['b', 'c']);
    expect(r.adjacency.find(([x, y]) => x === 'a' && y === 'b')).toBeUndefined();
  });

  it('ports are joined by sea lanes with a route length', () => {
    const lane = r.seaLanes.find(([x, y]) => x === 'a' && y === 'c');
    expect(lane).toBeDefined();
    expect(lane![2]).toBeGreaterThan(0);
    expect(MAP_COLS).toBeGreaterThan(50);
  });
});
