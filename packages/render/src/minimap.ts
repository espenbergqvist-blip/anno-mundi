import { OPEN_OCEAN, TERRAIN_COLORS } from './palette.ts';
import type { MapInput } from './types.ts';

function colourOf(map: MapInput, i: number): readonly [number, number, number] {
  const key = map.terrainKeys[map.terrain[i]!] ?? 'plains';
  if (key === 'deep_ocean' || key === 'shallow_sea') {
    if (map.distLand[i]! >= map.openOceanTens) return OPEN_OCEAN;
  }
  return TERRAIN_COLORS[key] ?? [255, 0, 255];
}

/** The ground of the whole world at one pixel per tile, reused for every redraw of the small map. */
export function drawMinimapBase(map: MapInput): HTMLCanvasElement {
  const base = document.createElement('canvas');
  base.width = map.cols;
  base.height = map.rows;
  const ctx = base.getContext('2d')!;
  const img = ctx.createImageData(map.cols, map.rows);
  for (let i = 0; i < map.cols * map.rows; i++) {
    const [r, g, b] = colourOf(map, i);
    img.data[i * 4] = r;
    img.data[i * 4 + 1] = g;
    img.data[i * 4 + 2] = b;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return base;
}

/**
 * Phase 17c-3 (J3): the colour of land and sea never known on the minimap: parchment (owner
 * request, 6 December 2026: an old chart; before that black, and first pale vellum). The big map
 * draws the full chart (uncharted.ts).
 */
const UNCHARTED_RGB: readonly [number, number, number] = [206, 186, 142];

/**
 * Phase 17c-3 (J3): land and sea the realm has never heard of, as blank parchment over the minimap
 * (fog value 2); null when nothing is unknown.
 */
export function paintUnknown(
  fog: Uint8Array | null,
  cols: number,
  rows: number,
): HTMLCanvasElement | null {
  if (!fog || !fog.includes(2)) return null;
  const c = document.createElement('canvas');
  c.width = cols;
  c.height = rows;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(cols, rows);
  for (let i = 0; i < fog.length; i++) {
    if (fog[i] !== 2) continue;
    img.data[i * 4] = UNCHARTED_RGB[0];
    img.data[i * 4 + 1] = UNCHARTED_RGB[1];
    img.data[i * 4 + 2] = UNCHARTED_RGB[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
