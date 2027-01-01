import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'fflate';
import type { MapInput } from '@anno/render';
import {
  decodeMap,
  FLAG,
  MAP_COLS,
  MAP_ROWS,
  MapMetaSchema,
  NO_SNOW,
  TOP_LAT,
  type MapLayers,
  type MapMeta,
} from '@anno/sim';
import { DATA, parseFile, ROOT } from './loadData.ts';

export function loadBakedMap(): { layers: MapLayers; meta: MapMeta } {
  const meta = parseFile(join(DATA, 'map', 'tiles.meta.json'), MapMetaSchema);
  const layers = decodeMap(gunzipSync(readFileSync(join(DATA, 'map', 'tiles.bin.gz'))));
  return { layers, meta };
}

const packed = (f: string) => gunzipSync(readFileSync(f));
/** The map as the 3D view gets it, without snow and without the finer relief (for the bake tools). */
export function bakedInput(): MapInput {
  const { layers, meta } = loadBakedMap();
  const great = new Set(
    (readdirSync(join(DATA, 'settlements'), { recursive: true }) as string[])
      .filter((f) => f.endsWith('.json'))
      .flatMap(
        (f) =>
          JSON.parse(readFileSync(join(DATA, 'settlements', f), 'utf8')) as {
            id: string;
            greatCity: boolean;
          }[],
      )
      .filter((t) => t.greatCity)
      .map((t) => t.id),
  );
  const sites = Object.entries(meta.settlements).map(([id, t]) => ({
    col: t.col,
    row: t.row,
    great: great.has(id),
  }));
  const terrainDir = join(ROOT, 'packages/render3d/assets/terrain');
  return {
    cols: MAP_COLS,
    rows: MAP_ROWS,
    terrain: layers.terrain,
    flags: layers.flags,
    distLand: layers.distLand,
    terrainKeys: meta.terrain,
    openOceanTens: 40,
    flagBits: { riverEast: FLAG.riverEast, riverSouth: FLAG.riverSouth, coastal: FLAG.coastal },
    snowTier: new Uint8Array(MAP_COLS * MAP_ROWS).fill(NO_SNOW),
    noSnow: NO_SNOW,
    equatorRow: TOP_LAT * 4,
    region: layers.region,
    relief: packed(join(DATA, 'map/relief.bin.gz')),
    reliefPerTile: 2,
    coast: packed(join(terrainDir, 'coast.bin.gz')),
    mountains: packed(join(terrainDir, 'mountains.bin.gz')),
    sites,
  };
}
