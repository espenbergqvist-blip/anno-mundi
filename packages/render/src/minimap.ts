import { viewLeft, viewTop, type Camera, type WorldSize } from './camera.ts';
import { paintChunk } from './chunkPainter.ts';
import type { MapInput } from './types.ts';

/**
 * Whole-world image at one pixel per tile, reused for every minimap redraw. `far` hands over the
 * pieces of the far level where they are painted already (speed pass 5: the 2D map has them all).
 */
export function drawMinimapBase(
  map: MapInput,
  far: (wx: number, cy: number) => HTMLCanvasElement = (wx, cy) => paintChunk(map, wx, cy, 'far'),
): HTMLCanvasElement {
  const base = document.createElement('canvas');
  base.width = map.cols;
  base.height = map.rows;
  const ctx = base.getContext('2d')!;
  for (let cy = 0; cy * 64 < map.rows; cy++) {
    for (let wx = 0; wx * 64 < map.cols; wx++) ctx.drawImage(far(wx, cy), wx * 64, cy * 64);
  }
  return base;
}

/**
 * Phase 17c-3 (J3): the colour of land and sea never known on the minimap and under the 2D map's
 * chart layer: parchment (owner request, 6 December 2026: an old chart; before that black, and
 * first pale vellum). The big maps draw the full chart (uncharted.ts).
 */
export const UNCHARTED_RGB: readonly [number, number, number] = [206, 186, 142];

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

/**
 * The ground, the snow on it and the parchment over what is not known as one image (speed pass 5:
 * mixed when one of them changes, not in every picture of a moving map).
 */
export function mixMinimap(
  base: HTMLCanvasElement,
  snow: HTMLCanvasElement | null,
  unknown: HTMLCanvasElement | null,
): HTMLCanvasElement {
  if (!snow && !unknown) return base;
  const mixed = document.createElement('canvas');
  mixed.width = base.width;
  mixed.height = base.height;
  const ctx = mixed.getContext('2d')!;
  for (const layer of [base, snow, unknown]) if (layer) ctx.drawImage(layer, 0, 0);
  return mixed;
}

/** Draws the minimap: the mixed image, and the frame around what the big map shows. */
export function drawMinimapView(
  canvas: HTMLCanvasElement,
  ground: HTMLCanvasElement,
  cam: Camera,
  world: WorldSize,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const sx = canvas.width / world.cols;
  const sy = canvas.height / world.rows;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(ground, 0, 0, canvas.width, canvas.height);
  const left = ((viewLeft(cam) % world.cols) + world.cols) % world.cols;
  const w = Math.min(world.cols, cam.screenW / cam.ppt);
  const h = cam.screenH / cam.ppt;
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = 1.5;
  for (const offset of [0, -world.cols]) {
    ctx.strokeRect(
      (left + offset) * sx + 0.75,
      viewTop(cam) * sy + 0.75,
      w * sx - 1.5,
      h * sy - 1.5,
    );
  }
}

export function minimapToTile(
  canvas: HTMLCanvasElement,
  ox: number,
  oy: number,
  world: WorldSize,
): { x: number; y: number } {
  const r = canvas.getBoundingClientRect();
  return { x: (ox / r.width) * world.cols, y: (oy / r.height) * world.rows };
}
