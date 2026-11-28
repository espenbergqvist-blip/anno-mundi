import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'fflate';
import { decodeMap, MapMetaSchema, type MapLayers, type MapMeta } from '@anno/sim';
import { DATA, parseFile } from './loadData.ts';

export function loadBakedMap(): { layers: MapLayers; meta: MapMeta } {
  const meta = parseFile(join(DATA, 'map', 'tiles.meta.json'), MapMetaSchema);
  const layers = decodeMap(gunzipSync(readFileSync(join(DATA, 'map', 'tiles.bin.gz'))));
  return { layers, meta };
}
