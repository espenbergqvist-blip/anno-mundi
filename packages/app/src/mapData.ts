import { gunzipSync } from 'fflate';
import { decodeMap, FLAG, MAP_COLS, MAP_ROWS } from '@anno/sim';
import type { MapInput } from '@anno/render';
import tilesUrl from '../../../data/map/tiles.bin.gz?url';
import { balanceNumber, mapMeta } from './staticData.ts';

export async function loadMap(): Promise<MapInput> {
  const res = await fetch(tilesUrl);
  if (!res.ok) throw new Error(`HTTP ${res.status} for map data`);
  let bytes = new Uint8Array(await res.arrayBuffer());
  // Some servers decompress .gz transparently; only gunzip when the gzip magic number is present.
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = gunzipSync(bytes);
  const layers = decodeMap(bytes);
  return {
    cols: MAP_COLS,
    rows: MAP_ROWS,
    terrain: layers.terrain,
    flags: layers.flags,
    distLand: layers.distLand,
    terrainKeys: mapMeta.terrain,
    openOceanTens: Math.ceil(balanceNumber('map.openOceanKm') / 10),
    flagBits: { riverEast: FLAG.riverEast, riverSouth: FLAG.riverSouth, coastal: FLAG.coastal },
  };
}
