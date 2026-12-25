import { gunzipSync } from 'fflate';
import { decodeMap, FLAG, isNorthernRow, MAP_COLS, MAP_ROWS, NO_SNOW, snowTiers } from '@anno/sim';
import type { MapInput } from '@anno/render';
import tilesUrl from '../../../data/map/tiles.bin.gz?url';
import reliefUrl from '../../../data/map/relief.bin.gz?url';
import coastUrl from '../../render3d/assets/terrain/coast.bin.gz?url';
import mountainsUrl from '../../render3d/assets/terrain/mountains.bin?url';
import { balanceNumber, mapMeta } from './staticData.ts';

export async function loadMap(): Promise<MapInput> {
  const res = await fetch(tilesUrl);
  if (!res.ok) throw new Error(`HTTP ${res.status} for map data`);
  let bytes = new Uint8Array(await res.arrayBuffer());
  // Some servers decompress .gz transparently; only gunzip when the gzip magic number is present.
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = gunzipSync(bytes);
  const layers = decodeMap(bytes);
  // Snow tier per tile, with the snowline's gentle waviness (Phase 17a: no more straight lines).
  const tiers = snowTiers(
    layers.climate,
    layers.terrain,
    mapMeta.terrain,
    balanceNumber('climate.snowWobbleTiles'),
  );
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

/** The shape of the land for the 3D map: elevation, the drawn shoreline and mountain detail. */
export interface LandShape {
  relief: Uint8Array;
  coast: Uint8Array;
  mountains: Uint8Array;
}
let shapePromise: Promise<LandShape> | null = null;

async function loadBytes(url: string, what: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${what}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  return bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes;
}

/** Loaded once, on first use (Phase 10; the shoreline and mountains since Phase 18a). */
export function loadLandShape(): Promise<LandShape> {
  shapePromise ??= Promise.all([
    loadBytes(reliefUrl, 'relief data'),
    loadBytes(coastUrl, 'coast data'),
    loadBytes(mountainsUrl, 'mountain data'),
  ]).then(([relief, coast, mountains]) => ({ relief, coast, mountains }));
  return shapePromise;
}
