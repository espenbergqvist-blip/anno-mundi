import { CHUNK } from './camera.ts';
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

/** Paints the political tint for a chunk: each claimed tile in its owner's colour, or null if none. */
export function paintPoliticalChunk(
  map: MapInput,
  wx: number,
  cy: number,
  regionRgba: readonly (readonly [number, number, number, number] | null)[],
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
      const rgba = regionRgba[map.region[(row0 + r) * map.cols + col0 + c]!];
      if (!rgba) continue;
      img.data.set(rgba, (r * cols + c) * 4);
      any = true;
    }
  }
  if (!any) return null;
  ctx.putImageData(img, 0, 0);
  return canvas;
}
