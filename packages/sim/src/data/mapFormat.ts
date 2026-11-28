import { z } from 'zod';

/**
 * Grid constants: 0.25° tiles from 72°N to 56°S, wrapping east–west.
 * Owner decision 28 Nov 2026 (brief §4 specified 0.5°). Everything else
 * derives from TILES_PER_DEG, so the grid can change in one place.
 */
export const TILES_PER_DEG = 4;
export const TOP_LAT = 72;
export const BOTTOM_LAT = -56;
export const TILE_DEG = 1 / TILES_PER_DEG;
export const MAP_COLS = 360 * TILES_PER_DEG;
export const MAP_ROWS = (TOP_LAT - BOTTOM_LAT) * TILES_PER_DEG;
export const MAP_TILES = MAP_COLS * MAP_ROWS;

/** Integer latitude unit used by rules: 1 / LAT_UNITS_PER_DEG of a degree. */
export const LAT_UNITS_PER_DEG = 2 * TILES_PER_DEG;

/** Latitude of a row's centre in LAT_UNITS (positive north), as an exact integer. */
export function rowLatUnits(row: number): number {
  return 2 * TOP_LAT * TILES_PER_DEG - 2 * row - 1;
}

export const TERRAIN_KEYS = [
  'deep_ocean',
  'shallow_sea',
  'coastal_water',
  'lake',
  'plains',
  'grassland',
  'steppe',
  'desert',
  'forest',
  'jungle',
  'hills',
  'mountains',
  'high_mountains',
  'marsh',
  'tundra',
  'ice',
] as const;
export type TerrainKey = (typeof TERRAIN_KEYS)[number];
export const TERRAIN_ID: Readonly<Record<TerrainKey, number>> = Object.fromEntries(
  TERRAIN_KEYS.map((k, i) => [k, i]),
) as Record<TerrainKey, number>;
export const WATER_TERRAINS: ReadonlySet<number> = new Set([0, 1, 2, 3]);

/** Bit flags in the flags layer. */
export const FLAG = {
  riverEast: 1,
  riverSouth: 2,
  riverCrossing: 4,
  islandRule: 8,
  forcedLand: 16,
  coastal: 32,
} as const;

/** Layer order inside tiles.bin (after gunzip). region is u16 little-endian. */
export interface MapLayers {
  terrain: Uint8Array;
  climate: Uint8Array;
  flags: Uint8Array;
  /** Great-circle distance to the nearest land tile, in tens of km, capped at 255. */
  distLand: Uint8Array;
  region: Uint16Array;
}

export const MAP_BYTES = MAP_TILES * 6;

export function tileIndex(col: number, row: number): number {
  return row * MAP_COLS + col;
}

/** Wraps a column into 0..MAP_COLS-1. */
export function wrapCol(col: number): number {
  return ((col % MAP_COLS) + MAP_COLS) % MAP_COLS;
}

export function encodeMap(layers: MapLayers): Uint8Array {
  const out = new Uint8Array(MAP_BYTES);
  out.set(layers.terrain, 0);
  out.set(layers.climate, MAP_TILES);
  out.set(layers.flags, MAP_TILES * 2);
  out.set(layers.distLand, MAP_TILES * 3);
  for (let i = 0; i < MAP_TILES; i++) {
    const v = layers.region[i] ?? 0;
    out[MAP_TILES * 4 + i * 2] = v & 0xff;
    out[MAP_TILES * 4 + i * 2 + 1] = v >>> 8;
  }
  return out;
}

export function decodeMap(bytes: Uint8Array): MapLayers {
  if (bytes.length !== MAP_BYTES) {
    throw new Error(`map data has ${bytes.length} bytes, expected ${MAP_BYTES}`);
  }
  const region = new Uint16Array(MAP_TILES);
  for (let i = 0; i < MAP_TILES; i++) {
    region[i] =
      (bytes[MAP_TILES * 4 + i * 2] ?? 0) | ((bytes[MAP_TILES * 4 + i * 2 + 1] ?? 0) << 8);
  }
  // Views into the decoded bytes (no copies): keeps load-time memory churn low.
  return {
    terrain: bytes.subarray(0, MAP_TILES),
    climate: bytes.subarray(MAP_TILES, MAP_TILES * 2),
    flags: bytes.subarray(MAP_TILES * 2, MAP_TILES * 3),
    distLand: bytes.subarray(MAP_TILES * 3, MAP_TILES * 4),
    region,
  };
}

export const MapMetaSchema = z
  .object({
    format: z.literal(1),
    cols: z.literal(MAP_COLS),
    rows: z.literal(MAP_ROWS),
    topLat: z.literal(TOP_LAT),
    tileDeg: z.literal(TILE_DEG),
    layers: z.array(z.string()),
    terrain: z.array(z.string()),
    climate: z.array(z.string()),
    flags: z.record(z.string(), z.number().int()),
    rowWidthPct: z.array(z.number().int().min(25).max(100)).length(MAP_ROWS),
    settlements: z.record(
      z.string(),
      z.object({ col: z.number().int(), row: z.number().int(), landForced: z.boolean() }).strict(),
    ),
    sources: z.array(
      z.object({ name: z.string(), file: z.string(), bytes: z.number().int() }).strict(),
    ),
    bakedOn: z.string(),
    sha: z.string(),
  })
  .strict();
export type MapMeta = z.infer<typeof MapMetaSchema>;
