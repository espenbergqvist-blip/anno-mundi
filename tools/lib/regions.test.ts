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

describe('region types (brief §4)', () => {
  function world(): MapLayers {
    const terrain = new Uint8Array(MAP_TILES).fill(TERRAIN_ID.deep_ocean);
    // A long desert strip on row 300 (lat ≈ -3.1), columns 100..160, and a tiny island at 170–171.
    for (let c = 100; c <= 160; c++) terrain[tileIndex(c, 300)] = TERRAIN_ID.desert;
    terrain[tileIndex(170, 300)] = TERRAIN_ID.plains;
    terrain[tileIndex(171, 300)] = TERRAIN_ID.plains;
    // A far island with nothing near it.
    terrain[tileIndex(700, 300)] = TERRAIN_ID.plains;
    return {
      terrain,
      climate: new Uint8Array(MAP_TILES),
      flags: new Uint8Array(MAP_TILES),
      distLand: new Uint8Array(MAP_TILES),
      region: new Uint16Array(MAP_TILES),
    };
  }
  // Tile centre longitude = -180 + (col + 0.5) / 4: columns 120..140 ≈ -150 .. -145.
  const box = [
    [-150.1, -10],
    [-144.8, -10],
    [-144.8, 5],
    [-150.1, 5],
    [-150.1, -10],
  ];
  const r = bakeRegions({
    layers: world(),
    settlements: [
      { id: 'w', col: 112, row: 300, isPort: false },
      { id: 'e', col: 148, row: 300, isPort: false },
    ],
    specials: [
      { id: 'sand', name: 'Sand sea', type: 'wilderness', terrain: ['desert'], rings: [box] },
    ],
    keepClearTiles: 4,
    openOceanTens: 40,
    seaMaxTiles: 400,
  });

  it('a wilderness polygon reserves its land; settled regions take all the rest of the land mass', () => {
    expect(r.info[3]).toMatchObject({ type: 'wilderness', id: 'sand' });
    expect(r.region[tileIndex(130, 300)]).toBe(3);
    expect(r.region[tileIndex(110, 300)]).toBe(1);
    expect(r.region[tileIndex(150, 300)]).toBe(2);
  });

  it('settled regions on both edges of a wilderness count as neighbours', () => {
    expect(r.adjacency).toContainEqual(['w', 'e']);
  });

  it('a near island joins a settled region; a far one becomes Remote islands', () => {
    expect(r.region[tileIndex(170, 300)]).toBe(2);
    const far = r.region[tileIndex(700, 300)]!;
    expect(r.info[far]).toMatchObject({ type: 'wilderness', id: 'remote_islands' });
    expect(r.unclaimedLand).toBe(0);
  });

  it('wilderness keeps clear of settlements', () => {
    const s = bakeRegions({
      layers: world(),
      settlements: [{ id: 'mid', col: 130, row: 300, isPort: false }],
      specials: [
        { id: 'sand', name: 'Sand sea', type: 'wilderness', terrain: ['desert'], rings: [box] },
      ],
      keepClearTiles: 4,
      openOceanTens: 40,
      seaMaxTiles: 400,
    });
    expect(s.region[tileIndex(133, 300)]).toBe(1);
    expect(s.region[tileIndex(136, 300)]).toBe(2);
  });
});

describe('deep-water lanes (brief §5.8)', () => {
  it('ports separated only by open ocean get a lane marked deep', () => {
    const terrain = new Uint8Array(MAP_TILES).fill(TERRAIN_ID.deep_ocean);
    const distLand = new Uint8Array(MAP_TILES).fill(90); // 900 km: open ocean everywhere…
    for (const c of [20, 80]) {
      terrain[tileIndex(c, 200)] = TERRAIN_ID.plains;
      for (let dc = -3; dc <= 3; dc++)
        for (let dr = -3; dr <= 3; dr++) distLand[tileIndex(c + dc, 200 + dr)] = 5; // …except near the islands
    }
    const r = bakeRegions({
      layers: {
        terrain,
        climate: new Uint8Array(MAP_TILES),
        flags: new Uint8Array(MAP_TILES),
        distLand,
        region: new Uint16Array(MAP_TILES),
      },
      settlements: [
        { id: 'p', col: 20, row: 200, isPort: true },
        { id: 'q', col: 80, row: 200, isPort: true },
      ],
      openOceanTens: 40,
      seaMaxTiles: 400,
    });
    expect(r.seaLanes).toEqual([['p', 'q', expect.any(Number), 1]]);
  });
});
