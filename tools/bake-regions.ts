/**
 * npm run bake-regions — assigns land to settled regions, finds neighbours
 * and sea lanes, and writes the region layer into data/map/tiles.bin.gz plus
 * data/map/regions.json. Runs automatically at the end of bake-map.
 */
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'fflate';
import { encodeMap, MapMetaSchema } from '@anno/sim';
import { loadBakedMap } from './lib/bakedMap.ts';
import { DATA, bal, loadData } from './lib/loadData.ts';
import { bakeRegions, MAX_COST, STRAIT_TILES } from './lib/regions.ts';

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
  const result = bakeRegions({
    layers,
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
  const regions = settlements.map((s, k) => ({
    region: k + 1,
    settlement: s.id,
    name: s.regionName,
    tiles: result.regionTiles[k + 1] ?? 0,
  }));
  writeFileSync(
    join(DATA, 'map', 'regions.json'),
    JSON.stringify({
      rules: { maxCost: MAX_COST, straitTiles: STRAIT_TILES },
      unclaimedLandTiles: result.unclaimedLand,
      regions,
      adjacency: result.adjacency,
      seaLanes: result.seaLanes,
    }) + '\n',
  );
  const smallest = [...regions].sort((a, b) => a.tiles - b.tiles).slice(0, 5);
  console.log(
    `[regions] ${regions.length} settled regions · ${result.adjacency.length} neighbour pairs · ${result.seaLanes.length} sea lanes · ${result.unclaimedLand} unclaimed land tiles`,
  );
  console.log(
    `[regions] smallest: ${smallest.map((r) => `${r.settlement} ${r.tiles}`).join(', ')}`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) runRegionBake();
