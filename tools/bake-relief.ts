/**
 * Relief bake for the 3D map (Phase 10): elevation and sea depth at 0.125° (2 samples per tile
 * edge), from the cached NOAA ETOPO 2022 60 arc-second grid (run `npm run bake-map` first).
 * Output: data/map/relief.bin.gz, one byte per sample, row by row from the top latitude:
 *   128 + round(√(h / 8900) × 127) for heights h ≥ 0 m, 127 − round(√(−h / 11000) × 127) below sea level.
 *   npm run bake-relief
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fromFile } from 'geotiff';
import { gzipSync } from 'fflate';
import { MAP_COLS, MAP_ROWS, TOP_LAT } from '@anno/sim';
import { DATA, ROOT } from './lib/loadData.ts';

export const RELIEF_PER_TILE = 2;
const W = MAP_COLS * RELIEF_PER_TILE;
const H = MAP_ROWS * RELIEF_PER_TILE;
const CELL = 60 / (4 * RELIEF_PER_TILE); // ETOPO 1' cells per sample edge (7.5)
const ROW_OFFSET = (90 - TOP_LAT) * 60;

export function encodeHeight(h: number): number {
  if (h >= 0) return 128 + Math.round(Math.sqrt(Math.min(h, 8900) / 8900) * 127);
  return 127 - Math.round(Math.sqrt(Math.min(-h, 11000) / 11000) * 127);
}

const image = await (
  await fromFile(join(ROOT, 'tools', '.cache', 'ETOPO_2022_v1_60s_N90W180_surface.tif'))
).getImage();
const out = new Uint8Array(W * H);
for (let y = 0; y < H; y++) {
  const y0 = ROW_OFFSET + Math.floor(y * CELL);
  const y1 = ROW_OFFSET + Math.floor((y + 1) * CELL);
  const band = (await image.readRasters({ window: [0, y0, 21600, y1] }))[0] as Float32Array;
  const rows = y1 - y0;
  for (let x = 0; x < W; x++) {
    const x0 = Math.floor(x * CELL);
    const x1 = Math.floor((x + 1) * CELL);
    let sum = 0;
    let n = 0;
    for (let r = 0; r < rows; r++)
      for (let c = x0; c < x1; c++) {
        sum += band[r * 21600 + c]!;
        n++;
      }
    out[y * W + x] = encodeHeight(n ? sum / n : 0);
  }
  if (y % 128 === 0) console.log(`[relief] row ${y}/${H}`);
}
const gz = gzipSync(out, { level: 9 });
writeFileSync(join(DATA, 'map', 'relief.bin.gz'), gz);
console.log(`[relief] ${W}×${H} samples, ${(gz.length / 1048576).toFixed(2)} MB compressed`);
