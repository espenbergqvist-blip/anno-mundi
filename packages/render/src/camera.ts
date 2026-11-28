/**
 * Camera maths for the wrapping world map, in tile units. Pure functions so
 * they can be unit-tested without a browser.
 */
export const CHUNK = 64;

export interface WorldSize {
  cols: number;
  rows: number;
}

export interface Camera {
  /** Tile-space x of the screen centre; wraps freely (not normalised). */
  cx: number;
  /** Tile-space y of the screen centre; clamped so no void shows above or below. */
  cy: number;
  /** Screen pixels per tile. */
  ppt: number;
  screenW: number;
  screenH: number;
}

export const MAX_PPT = 48;

export function minPpt(world: WorldSize, screenH: number): number {
  return Math.max(1, screenH / world.rows);
}

export function normaliseX(x: number, cols: number): number {
  return ((x % cols) + cols) % cols;
}

export function clampCamera(cam: Camera, world: WorldSize): Camera {
  const ppt = Math.min(MAX_PPT, Math.max(minPpt(world, cam.screenH), cam.ppt));
  const halfH = cam.screenH / 2 / ppt;
  const cy = Math.min(world.rows - halfH, Math.max(halfH, cam.cy));
  return { ...cam, ppt, cy, cx: normaliseX(cam.cx, world.cols) };
}

export function panBy(cam: Camera, dxPx: number, dyPx: number, world: WorldSize): Camera {
  return clampCamera({ ...cam, cx: cam.cx - dxPx / cam.ppt, cy: cam.cy - dyPx / cam.ppt }, world);
}

/** Zooms by factor keeping the tile under the screen point fixed. */
export function zoomAt(
  cam: Camera,
  factor: number,
  sx: number,
  sy: number,
  world: WorldSize,
): Camera {
  const before = screenToTile(cam, sx, sy);
  const zoomed = clampCamera({ ...cam, ppt: cam.ppt * factor }, world);
  const after = screenToTile(zoomed, sx, sy);
  return clampCamera(
    { ...zoomed, cx: zoomed.cx + (before.x - after.x), cy: zoomed.cy + (before.y - after.y) },
    world,
  );
}

/** Unwrapped tile coordinates under a screen point. */
export function screenToTile(cam: Camera, sx: number, sy: number): { x: number; y: number } {
  return {
    x: cam.cx + (sx - cam.screenW / 2) / cam.ppt,
    y: cam.cy + (sy - cam.screenH / 2) / cam.ppt,
  };
}

export function viewLeft(cam: Camera): number {
  return cam.cx - cam.screenW / 2 / cam.ppt;
}

export function viewTop(cam: Camera): number {
  return cam.cy - cam.screenH / 2 / cam.ppt;
}

export interface VisibleChunk {
  /** Unwrapped tile x of the chunk's left edge (includes the world-copy offset). */
  x: number;
  /** Chunk column used for the texture (0 .. ceil(cols/CHUNK)-1). */
  wx: number;
  cy: number;
  /** Tile columns in this chunk (the last chunk of a row may be narrower). */
  width: number;
}

/** Chunks overlapping the view, repeating whole world copies for the east–west wrap. */
export function visibleChunks(cam: Camera, world: WorldSize): VisibleChunk[] {
  const chunkCols = Math.ceil(world.cols / CHUNK);
  const chunkRows = Math.ceil(world.rows / CHUNK);
  const left = viewLeft(cam);
  const right = left + cam.screenW / cam.ppt;
  const top = viewTop(cam);
  const y0 = Math.max(0, Math.floor(top / CHUNK));
  const y1 = Math.min(chunkRows - 1, Math.floor((top + cam.screenH / cam.ppt) / CHUNK));
  const out: VisibleChunk[] = [];
  for (let copy = Math.floor(left / world.cols); copy * world.cols < right; copy++) {
    for (let wx = 0; wx < chunkCols; wx++) {
      const x = copy * world.cols + wx * CHUNK;
      const width = Math.min(CHUNK, world.cols - wx * CHUNK);
      if (x + width <= left || x >= right) continue;
      for (let cy = y0; cy <= y1; cy++) out.push({ x, wx, cy, width });
    }
  }
  return out;
}

export type Lod = 'far' | 'mid' | 'near';
export const LOD_PX: Readonly<Record<Lod, number>> = { far: 1, mid: 6, near: 16 };

export function lodFor(ppt: number): Lod {
  if (ppt < 5) return 'far';
  if (ppt < 12) return 'mid';
  return 'near';
}
