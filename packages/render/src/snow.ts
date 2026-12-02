import { CHUNK } from './camera.ts';
import { patternMark } from './patterns.ts';
import type { MapInput } from './types.ts';

export interface SnowLevels {
  /** Highest snow tier shown in the northern hemisphere; -1 = none. */
  north: number;
  south: number;
}

export const NO_SNOW_LEVELS: SnowLevels = { north: -1, south: -1 };
const SNOW_RGBA = [242, 247, 255, 214] as const;

export function snowKey(l: SnowLevels): string {
  return `${l.north}:${l.south}`;
}

function snowyAt(map: MapInput, i: number, row: number, l: SnowLevels): boolean {
  const tier = map.snowTier[i]!;
  const level = row < map.equatorRow ? l.north : l.south;
  return tier !== map.noSnow && tier <= level;
}

/** Paints a 1-pixel-per-tile snow mask for a chunk, or null if it has no snow. */
export function paintSnowChunk(
  map: MapInput,
  wx: number,
  cy: number,
  l: SnowLevels,
): HTMLCanvasElement | null {
  const col0 = wx * CHUNK;
  const row0 = cy * CHUNK;
  const cols = Math.min(CHUNK, map.cols - col0);
  const rows = Math.min(CHUNK, map.rows - row0);
  const canvas = document.createElement('canvas');
  canvas.width = cols;
  canvas.height = rows;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(cols, rows);
  let any = false;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const row = row0 + r;
      if (!snowyAt(map, row * map.cols + col0 + c, row, l)) continue;
      img.data.set(SNOW_RGBA, (r * cols + c) * 4);
      any = true;
    }
  }
  if (!any) return null;
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Whole-world snow mask at one pixel per tile, for the minimap. */
export function paintSnowWorld(map: MapInput, l: SnowLevels): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = map.cols;
  canvas.height = map.rows;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(map.cols, map.rows);
  for (let row = 0; row < map.rows; row++) {
    for (let col = 0; col < map.cols; col++) {
      const i = row * map.cols + col;
      if (snowyAt(map, i, row, l)) img.data.set(SNOW_RGBA, i * 4);
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

type Rgba = readonly [number, number, number, number];

/** Phase 12b: realm patterns per region index (colour-blind mode), and pixels per tile. */
export interface PoliticalPatterns {
  /** Pattern number per region index (patterns.ts), or null for a plain fill. */
  region: readonly (number | null)[];
  /** Colour of the marks per region index (patternInk). */
  ink: readonly (Rgba | null)[];
  /** Pixels per tile in the painted texture (1, 2 or 4). */
  scale: number;
}

/**
 * Paints the political tint for a chunk: each claimed tile in its owner's colour, or null if none.
 * Phase 12b: with patterns (colour-blind mode) each tile is `scale` × `scale` pixels and realms
 * carry their pattern in a darker or lighter shade of their colour.
 */
export function paintPoliticalChunk(
  map: MapInput,
  wx: number,
  cy: number,
  regionRgba: readonly (Rgba | null)[],
  patterns: PoliticalPatterns | null = null,
): HTMLCanvasElement | null {
  const col0 = wx * CHUNK;
  const row0 = cy * CHUNK;
  const cols = Math.min(CHUNK, map.cols - col0);
  const rows = Math.min(CHUNK, map.rows - row0);
  const s = patterns ? patterns.scale : 1;
  const w = cols * s;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = rows * s;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, rows * s);
  let any = false;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const region = map.region[(row0 + r) * map.cols + col0 + c]!;
      const rgba = regionRgba[region];
      if (!rgba) continue;
      any = true;
      const p = patterns ? (patterns.region[region] ?? null) : null;
      const ink = patterns ? (patterns.ink[region] ?? rgba) : rgba;
      for (let y = 0; y < s; y++) {
        const gy = (row0 + r) * s + y;
        for (let x = 0; x < s; x++) {
          const mark = p !== null && patternMark(p, (col0 + c) * s + x, gy);
          img.data.set(mark ? ink : rgba, ((r * s + y) * w + c * s + x) * 4);
        }
      }
    }
  }
  if (!any) return null;
  ctx.putImageData(img, 0, 0);
  return canvas;
}
