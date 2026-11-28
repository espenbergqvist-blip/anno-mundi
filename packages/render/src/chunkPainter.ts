import { CHUNK, LOD_PX, type Lod } from './camera.ts';
import {
  COAST,
  GLYPH_DARK,
  GLYPH_LIGHT,
  GRID,
  OPEN_OCEAN,
  RIVER,
  TERRAIN_COLORS,
  tileHash,
} from './palette.ts';
import type { MapInput } from './types.ts';

let scratch: HTMLCanvasElement | null = null;
/** One reusable small canvas for the 1-pixel-per-tile base image (avoids a new canvas per chunk). */
function scratchCanvas(w: number, h: number): HTMLCanvasElement {
  scratch ??= document.createElement('canvas');
  if (scratch.width !== w || scratch.height !== h) {
    scratch.width = w;
    scratch.height = h;
  }
  return scratch;
}

function colourOf(map: MapInput, i: number): readonly [number, number, number] {
  const key = map.terrainKeys[map.terrain[i]!] ?? 'plains';
  if (key === 'deep_ocean' || key === 'shallow_sea') {
    if (map.distLand[i]! >= map.openOceanTens) return OPEN_OCEAN;
  }
  return TERRAIN_COLORS[key] ?? [255, 0, 255];
}

function isWater(map: MapInput, i: number): boolean {
  const key = map.terrainKeys[map.terrain[i]!] ?? '';
  return key === 'deep_ocean' || key === 'shallow_sea' || key === 'coastal_water' || key === 'lake';
}

/** Paints one 64×64-tile chunk onto a new canvas at the level of detail's resolution. */
export function paintChunk(map: MapInput, wx: number, cy: number, lod: Lod): HTMLCanvasElement {
  const px = LOD_PX[lod];
  const canvas = document.createElement('canvas');
  canvas.width = Math.min(CHUNK, map.cols - wx * CHUNK) * px;
  canvas.height = Math.min(CHUNK, map.rows - cy * CHUNK) * px;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  const col0 = wx * CHUNK;
  const row0 = cy * CHUNK;
  const rows = Math.min(CHUNK, map.rows - row0);
  const cols = Math.min(CHUNK, map.cols - col0);
  const idx = (c: number, r: number) => r * map.cols + (((c % map.cols) + map.cols) % map.cols);

  // Base colours: one pixel per tile, with slight per-tile variation away from
  // the far level so large areas are not flat; scaled up without smoothing.
  const base = scratchCanvas(cols, rows);
  const bctx = base.getContext('2d');
  if (!bctx) throw new Error('2D canvas unavailable');
  const img = bctx.createImageData(cols, rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = idx(col0 + c, row0 + r);
      const [R, G, B] = colourOf(map, i);
      const v = lod === 'far' ? 0 : ((tileHash(i) & 15) - 8) * (isWater(map, i) ? 0.4 : 1);
      const o = (r * cols + c) * 4;
      img.data[o] = R + v;
      img.data[o + 1] = G + v;
      img.data[o + 2] = B + v;
      img.data[o + 3] = 255;
    }
  }
  if (lod === 'far') {
    ctx.putImageData(img, 0, 0);
    return canvas;
  }
  bctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(base, 0, 0, cols * px, rows * px);

  if (lod === 'near') {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++)
        drawGlyph(ctx, map, idx(col0 + c, row0 + r), c * px, r * px, px);
    }
    ctx.strokeStyle = GRID;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let k = 0; k <= cols; k++) {
      ctx.moveTo(k * px + 0.5, 0);
      ctx.lineTo(k * px + 0.5, rows * px);
    }
    for (let k = 0; k <= rows; k++) {
      ctx.moveTo(0, k * px + 0.5);
      ctx.lineTo(cols * px, k * px + 0.5);
    }
    ctx.stroke();
  }

  // Coastlines: a dark line on every land/water edge.
  ctx.strokeStyle = COAST;
  ctx.lineWidth = lod === 'near' ? 2 : 1;
  ctx.beginPath();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = idx(col0 + c, row0 + r);
      const w = isWater(map, i);
      const east = idx(col0 + c + 1, row0 + r);
      if (w !== isWater(map, east)) {
        ctx.moveTo((c + 1) * px, r * px);
        ctx.lineTo((c + 1) * px, (r + 1) * px);
      }
      if (row0 + r + 1 < map.rows && w !== isWater(map, idx(col0 + c, row0 + r + 1))) {
        ctx.moveTo(c * px, (r + 1) * px);
        ctx.lineTo((c + 1) * px, (r + 1) * px);
      }
      if (c === 0 && w !== isWater(map, idx(col0 - 1, row0 + r))) {
        ctx.moveTo(0, r * px);
        ctx.lineTo(0, (r + 1) * px);
      }
      if (r === 0 && row0 > 0 && w !== isWater(map, idx(col0 + c, row0 - 1))) {
        ctx.moveTo(c * px, 0);
        ctx.lineTo((c + 1) * px, 0);
      }
    }
  }
  ctx.stroke();

  // Region borders: a thin line between two different claimed regions on land.
  ctx.strokeStyle = 'rgba(60, 30, 20, 0.45)';
  ctx.lineWidth = lod === 'near' ? 1.5 : 1;
  ctx.setLineDash(lod === 'near' ? [4, 3] : []);
  ctx.beginPath();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = idx(col0 + c, row0 + r);
      const reg = map.region[i]!;
      if (!reg) continue;
      const e = map.region[idx(col0 + c + 1, row0 + r)]!;
      if (e && e !== reg) {
        ctx.moveTo((c + 1) * px, r * px);
        ctx.lineTo((c + 1) * px, (r + 1) * px);
      }
      if (row0 + r + 1 < map.rows) {
        const sReg = map.region[idx(col0 + c, row0 + r + 1)]!;
        if (sReg && sReg !== reg) {
          ctx.moveTo(c * px, (r + 1) * px);
          ctx.lineTo((c + 1) * px, (r + 1) * px);
        }
      }
    }
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // Rivers along tile edges, including edges owned by the neighbouring chunk.
  ctx.strokeStyle = RIVER;
  ctx.lineWidth = lod === 'near' ? 3 : 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const { riverEast, riverSouth } = map.flagBits;
  for (let r = -1; r < rows; r++) {
    for (let c = -1; c < cols; c++) {
      const row = row0 + r;
      if (row < 0 || row >= map.rows) continue;
      const f = map.flags[idx(col0 + c, row)]!;
      if (f & riverEast && r >= 0) {
        ctx.moveTo((c + 1) * px, r * px);
        ctx.lineTo((c + 1) * px, (r + 1) * px);
      }
      if (f & riverSouth && c >= 0) {
        ctx.moveTo(c * px, (r + 1) * px);
        ctx.lineTo((c + 1) * px, (r + 1) * px);
      }
    }
  }
  ctx.stroke();
  return canvas;
}

function drawGlyph(
  ctx: CanvasRenderingContext2D,
  map: MapInput,
  i: number,
  x: number,
  y: number,
  s: number,
): void {
  const key = map.terrainKeys[map.terrain[i]!] ?? '';
  const h = tileHash(i);
  const jx = ((h >>> 4) & 3) - 1.5;
  const jy = ((h >>> 6) & 3) - 1.5;
  ctx.lineWidth = 1;
  switch (key) {
    case 'mountains':
    case 'high_mountains': {
      ctx.fillStyle = key === 'high_mountains' ? GLYPH_LIGHT : GLYPH_DARK;
      ctx.beginPath();
      ctx.moveTo(x + s * 0.15 + jx, y + s * 0.8);
      ctx.lineTo(x + s * 0.5 + jx, y + s * 0.2 + jy);
      ctx.lineTo(x + s * 0.85 + jx, y + s * 0.8);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'hills': {
      ctx.strokeStyle = GLYPH_DARK;
      ctx.beginPath();
      ctx.arc(x + s * 0.5 + jx, y + s * 0.75, s * 0.3, Math.PI, 0);
      ctx.stroke();
      break;
    }
    case 'forest':
    case 'jungle': {
      ctx.fillStyle = key === 'jungle' ? 'rgba(10,50,20,0.6)' : 'rgba(25,60,25,0.6)';
      for (const [dx, dy] of [
        [0.3, 0.35],
        [0.7, 0.4],
        [0.5, 0.72],
      ] as const) {
        ctx.beginPath();
        ctx.arc(x + s * dx + jx, y + s * dy + jy, s * 0.13, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'marsh': {
      ctx.strokeStyle = 'rgba(40,80,90,0.6)';
      ctx.beginPath();
      for (const dy of [0.4, 0.7]) {
        ctx.moveTo(x + s * 0.2, y + s * dy);
        ctx.lineTo(x + s * 0.8, y + s * dy);
      }
      ctx.stroke();
      break;
    }
    case 'desert': {
      if (h & 1) {
        ctx.strokeStyle = 'rgba(150,110,60,0.45)';
        ctx.beginPath();
        ctx.arc(x + s * 0.5 + jx, y + s * 0.8, s * 0.35, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
      break;
    }
    case 'steppe':
    case 'grassland': {
      if (h & 2) {
        ctx.strokeStyle = 'rgba(80,90,40,0.4)';
        ctx.beginPath();
        ctx.moveTo(x + s * 0.4 + jx, y + s * 0.7);
        ctx.lineTo(x + s * 0.35 + jx, y + s * 0.5);
        ctx.moveTo(x + s * 0.5 + jx, y + s * 0.7);
        ctx.lineTo(x + s * 0.55 + jx, y + s * 0.48);
        ctx.stroke();
      }
      break;
    }
    case 'tundra': {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(x + s * 0.3 + jx, y + s * 0.5 + jy, s * 0.4, s * 0.12);
      break;
    }
    default:
      break;
  }
}
