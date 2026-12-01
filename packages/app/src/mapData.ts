import { gunzipSync } from 'fflate';
import { decodeMap, FLAG, isNorthernRow, MAP_COLS, MAP_ROWS, NO_SNOW, snowTier } from '@anno/sim';
import type { MapInput } from '@anno/render';
import tilesUrl from '../../../data/map/tiles.bin.gz?url';
import reliefUrl from '../../../data/map/relief.bin.gz?url';
import { balanceNumber, mapMeta } from './staticData.ts';

export async function loadMap(): Promise<MapInput> {
  const res = await fetch(tilesUrl);
  if (!res.ok) throw new Error(`HTTP ${res.status} for map data`);
  let bytes = new Uint8Array(await res.arrayBuffer());
  // Some servers decompress .gz transparently; only gunzip when the gzip magic number is present.
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = gunzipSync(bytes);
  const layers = decodeMap(bytes);
  // Snow tier per tile. (Speed pass: within a row the answer depends only on the climate and the
  // terrain, so each pair is worked out once per row and looked up for the row's other tiles,
  // instead of running the climate rule for all 830,000 tiles.)
  const tiers = new Uint8Array(MAP_COLS * MAP_ROWS);
  const terrains = mapMeta.terrain.length;
  const known = new Int16Array(256 * terrains);
  for (let row = 0; row < MAP_ROWS; row++) {
    known.fill(-1);
    for (let col = 0; col < MAP_COLS; col++) {
      const i = row * MAP_COLS + col;
      const climate = layers.climate[i]!;
      const terrain = layers.terrain[i]!;
      if (terrain >= terrains) {
        tiers[i] = snowTier(climate, '', row);
        continue;
      }
      const k = climate * terrains + terrain;
      let tier = known[k]!;
      if (tier < 0) known[k] = tier = snowTier(climate, mapMeta.terrain[terrain]!, row);
      tiers[i] = tier;
    }
  }
  let equatorRow = 0;
  while (isNorthernRow(equatorRow)) equatorRow++;
  return {
    cols: MAP_COLS,
    rows: MAP_ROWS,
    terrain: layers.terrain,
    flags: layers.flags,
    distLand: layers.distLand,
    terrainKeys: mapMeta.terrain,
    openOceanTens: Math.ceil(balanceNumber('map.openOceanKm') / 10),
    flagBits: { riverEast: FLAG.riverEast, riverSouth: FLAG.riverSouth, coastal: FLAG.coastal },
    snowTier: tiers,
    region: layers.region,
    noSnow: NO_SNOW,
    equatorRow,
  };
}

let reliefPromise: Promise<Uint8Array> | null = null;

/** Elevation for the 3D map (Phase 10), loaded once on first use. */
export function loadRelief(): Promise<Uint8Array> {
  reliefPromise ??= (async () => {
    const res = await fetch(reliefUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status} for relief data`);
    let bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = gunzipSync(bytes);
    return bytes;
  })();
  return reliefPromise;
}
