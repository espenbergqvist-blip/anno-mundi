/**
 * npm run bake-regions — assigns land to settled regions, finds neighbours
 * and sea lanes, and writes the region layer into data/map/tiles.bin.gz plus
 * data/map/regions.json. Runs automatically at the end of bake-map.
 */
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'fflate';
import { encodeMap, MapMetaSchema, MAP_ROWS, tileIndex, WATER_TERRAINS, wrapCol } from '@anno/sim';
import { loadBakedMap } from './lib/bakedMap.ts';
import { DATA, bal, loadData } from './lib/loadData.ts';
import {
  ACROSS_WILDERNESS_TILES,
  bakeRegions,
  ISLAND_COST,
  STRAIT_TILES,
  type SpecialRegionInput,
} from './lib/regions.ts';

export function runRegionBake(): void {
  const data = loadData();
  const { layers, meta } = loadBakedMap();
  const settlements = [...data.settlements]
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .map((s) => {
      const t = meta.settlements[s.id];
      if (!t) throw new Error(`${s.id} is not in the baked map; run npm run bake-map`);
      return { id: s.id, col: t.col, row: t.row, isPort: s.isPort, regionName: s.regionName };
    });
  // Owner request (Phase 6b): every city next to water (sea or large lake) may build a port, as
  // may historical river ports flagged in the data. They all get sea lanes.
  const nextToWater = (col: number, row: number) => {
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        const r = row + dr;
        if (r < 0 || r >= MAP_ROWS) continue;
        if (WATER_TERRAINS.has(layers.terrain[tileIndex(wrapCol(col + dc), r)]!)) return true;
      }
    return false;
  };
  for (const s of settlements) s.isPort = s.isPort || nextToWater(s.col, s.row);
  const ports = settlements.filter((s) => s.isPort).map((s) => s.id);
  const specials: SpecialRegionInput[] = data.regionPolygons.features.map((f) => ({
    id: f.properties.id,
    name: f.properties.name,
    type: f.properties.type,
    terrain: f.properties.terrain,
    rings: (f.geometry.type === 'Polygon'
      ? f.geometry.coordinates
      : (f.geometry.coordinates as unknown[][]).flat()) as number[][][],
  }));
  const result = bakeRegions({
    layers,
    specials,
    keepClearTiles: data.regionPolygons.keepClearTiles,
    settlements,
    openOceanTens: Math.ceil(bal(data.balance, 'map.openOceanKm') / 10),
    seaMaxTiles: bal(data.balance, 'economy.seaTradeMaxTiles'),
  });
  const bin = encodeMap({ ...layers, region: result.region });
  writeFileSync(join(DATA, 'map', 'tiles.bin.gz'), gzipSync(bin, { level: 9, mtime: 0 }));
  const newMeta = MapMetaSchema.parse({
    ...meta,
    sha: createHash('sha256').update(bin).digest('hex').slice(0, 16),
  });
  writeFileSync(join(DATA, 'map', 'tiles.meta.json'), JSON.stringify(newMeta, null, 2) + '\n');
  const regions = result.info.slice(1).map((r) =>
    r.type === 'settled'
      ? {
          region: r.region,
          type: r.type,
          settlement: r.id,
          name: settlements[r.region - 1]!.regionName,
          tiles: result.regionTiles[r.region] ?? 0,
        }
      : {
          region: r.region,
          type: r.type,
          settlement: null,
          id: r.id,
          name: r.name,
          tiles: result.regionTiles[r.region] ?? 0,
        },
  );
  writeFileSync(
    join(DATA, 'map', 'regions.json'),
    JSON.stringify({
      rules: {
        islandCost: ISLAND_COST,
        straitTiles: STRAIT_TILES,
        acrossWildernessTiles: ACROSS_WILDERNESS_TILES,
      },
      unclaimedLandTiles: result.unclaimedLand,
      regions,
      ports,
      adjacency: result.adjacency,
      seaLanes: result.seaLanes,
    }) + '\n',
  );
  const settled = regions.filter((r) => r.type === 'settled');
  const smallest = [...settled].sort((a, b) => a.tiles - b.tiles).slice(0, 5);
  const largest = [...settled].sort((a, b) => b.tiles - a.tiles).slice(0, 5);
  console.log(
    `[regions] ${settled.length} settled + ${regions.length - settled.length} other regions · ${result.adjacency.length} neighbour pairs · ${result.seaLanes.length} sea lanes · ${result.unclaimedLand} unclaimed land tiles`,
  );
  console.log(
    `[regions] smallest: ${smallest.map((r) => `${r.settlement} ${r.tiles}`).join(', ')}`,
  );
  console.log(`[regions] largest: ${largest.map((r) => `${r.settlement} ${r.tiles}`).join(', ')}`);
  for (const r of regions.filter((x) => x.type !== 'settled'))
    console.log(`[regions] ${r.type} ${r.name}: ${r.tiles} tiles`);
}

if (import.meta.url === `file://${process.argv[1]}`) runRegionBake();
