/**
 * The map as the page hands it to the 3D view (packages/app/src/mapData.ts and App.tsx), for the tools
 * that work something out for it beforehand and for the tests of what they made.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'fflate';
import { FLAG, MAP_COLS, MAP_ROWS, NO_SNOW, TOP_LAT } from '@anno/sim';
import type { MapInput } from '@anno/render';
import { loadBakedMap } from './bakedMap.ts';
import { DATA, loadData, ROOT } from './loadData.ts';

export const ASSETS = join(ROOT, 'packages/render3d/assets/terrain');
const unpacked = (dir: string, name: string) => gunzipSync(readFileSync(join(dir, name)));

/** (Without what these tools make: the roads and the land cover.) */
export function mapInput(): { map: MapInput; towns: Map<string, { col: number; row: number }> } {
  const { layers, meta } = loadBakedMap();
  const known = new Map(loadData().settlements.map((s) => [s.id, s]));
  const towns = new Map(
    Object.entries(meta.settlements).map(([id, t]) => [id, { col: t.col, row: t.row }] as const),
  );
  return {
    towns,
    map: {
      cols: MAP_COLS,
      rows: MAP_ROWS,
      terrain: layers.terrain,
      flags: layers.flags,
      distLand: layers.distLand,
      terrainKeys: meta.terrain,
      openOceanTens: 50,
      flagBits: { riverEast: FLAG.riverEast, riverSouth: FLAG.riverSouth, coastal: FLAG.coastal },
      snowTier: new Uint8Array(MAP_COLS * MAP_ROWS),
      noSnow: NO_SNOW,
      equatorRow: TOP_LAT * 4,
      region: layers.region,
      climate: layers.climate,
      climateKeys: meta.climate,
      relief: unpacked(join(DATA, 'map'), 'relief.bin.gz'),
      reliefPerTile: 2,
      coast: unpacked(ASSETS, 'coast.bin.gz'),
      shore: unpacked(ASSETS, 'shore.bin.gz'),
      mountains: unpacked(ASSETS, 'mountains.bin.gz'),
      fine: unpacked(ASSETS, 'fine.bin.gz'),
      sites: [...towns].map(([id, t]) => ({
        ...t,
        great: known.get(id)?.greatCity ?? false,
        tier: known.get(id)?.tier ?? 2,
      })),
    },
  };
}
