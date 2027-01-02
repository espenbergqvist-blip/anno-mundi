import { gunzipSync } from 'fflate';
import { decodeMap, FLAG, isNorthernRow, MAP_COLS, MAP_ROWS, NO_SNOW, snowTiers } from '@anno/sim';
import type { MapInput } from '@anno/render';
import tilesUrl from '../../../data/map/tiles.bin.gz?url';
import reliefUrl from '../../../data/map/relief.bin.gz?url';
import coastUrl from '../../render3d/assets/terrain/coast.bin.gz?url';
import shoreUrl from '../../render3d/assets/terrain/shore.bin.gz?url';
import mountainsUrl from '../../render3d/assets/terrain/mountains.bin.gz?url';
import roadsUrl from '../../render3d/assets/terrain/roads.bin.gz?url';
import coverUrl from '../../render3d/assets/terrain/cover.bin.gz?url';
import fineUrl from '../../render3d/assets/terrain/fine.bin.gz?url';
import { balanceNumber, mapMeta } from './staticData.ts';

/**
 * The unpacked bytes of a .gz file. Some servers unpack it themselves (then there is nothing left
 * to do); GitHub Pages hands it out packed. Speed pass 4: the browser's own unpacker does it in a
 * quarter of the time, where there is one.
 */
export async function unpack(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  if (typeof DecompressionStream === 'function')
    try {
      const plain = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      return new Uint8Array(await new Response(plain).arrayBuffer());
    } catch {
      /* an engine that cannot after all: below */
    }
  return gunzipSync(bytes);
}

export async function loadMap(): Promise<MapInput> {
  const layers = decodeMap(await loadBytes(tilesUrl, 'map data'));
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
    climate: layers.climate,
    climateKeys: mapMeta.climate,
  };
}

/** The shape of the land for the 3D map: elevation, the drawn shoreline and mountain detail. */
export interface LandShape {
  relief: Uint8Array;
  coast: Uint8Array;
  shore: Uint8Array;
  mountains: Uint8Array;
  /** The real ridges and valleys (fineRelief.ts). */
  fine: Uint8Array;
  /** The ways of the roads (roadFile.ts); without them they are found in the page, which takes longer. */
  roads?: Uint8Array;
  /** What covers the land (landCover.ts); the same. */
  cover?: Uint8Array;
}
let shapePromise: Promise<LandShape> | null = null;

async function loadBytes(url: string, what: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${what}`);
  return unpack(new Uint8Array(await res.arrayBuffer()));
}

/** Loaded once, on first use (Phase 10; the shoreline and mountains since Phase 18a). */
export function loadLandShape(): Promise<LandShape> {
  if (!shapePromise) {
    shapePromise = Promise.all([
      loadBytes(reliefUrl, 'relief data'),
      loadBytes(coastUrl, 'coast data'),
      loadBytes(mountainsUrl, 'mountain data'),
      loadBytes(shoreUrl, 'shoreline data'),
      loadBytes(fineUrl, 'finer relief data'),
      loadBytes(roadsUrl, 'roads').catch(() => undefined),
      loadBytes(coverUrl, 'land cover').catch(() => undefined),
    ]).then(([relief, coast, mountains, shore, fine, roads, cover]) => ({
      relief,
      coast,
      mountains,
      shore,
      fine,
      ...(roads ? { roads } : {}),
      ...(cover ? { cover } : {}),
    }));
    // What failed is asked for again when the map is tried the next time.
    shapePromise.catch(() => (shapePromise = null));
  }
  return shapePromise;
}
