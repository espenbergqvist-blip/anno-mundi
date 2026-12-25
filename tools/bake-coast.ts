/**
 * npm run bake-coast — the drawn shoreline of the 3D map (Phase 18a, G2): how far each quarter tile
 * is on the land or the sea side of the shore, from the cached NOAA ETOPO 2022 grid (the same
 * source as `bake-relief`) and the map's own tiles.
 *
 * Display only. The tiles still decide what is land and what is sea in the game: the middle of
 * every land tile is drawn as land and the middle of every water tile as water (tested in
 * packages/render3d/src/landform.test.ts); only between the middles does the real coast decide.
 * Output: packages/render3d/assets/terrain/coast.bin.gz, one byte per sample, 4 samples per tile
 * edge, row by row from the top: 32 is the shoreline, 63 firmly land, 0 firmly sea.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fromFile } from 'geotiff';
import { gzipSync } from 'fflate';
import { MAP_COLS, MAP_ROWS, TOP_LAT } from '@anno/sim';
import { loadBakedMap } from './lib/bakedMap.ts';
import { ROOT } from './lib/loadData.ts';

const PER = 4;
const W = MAP_COLS * PER;
const H = MAP_ROWS * PER;
const CELL = 60 / (4 * PER); // ETOPO 1' cells per sample edge (3.75)
const ROW_OFFSET = (90 - TOP_LAT) * 60;

const { layers, meta } = loadBakedMap();
const WET = new Set(['deep_ocean', 'shallow_sea', 'coastal_water', 'lake']);
const wetId = meta.terrain.map((k) => WET.has(k));
const water = Uint8Array.from(layers.terrain, (t) => (wetId[t] ? 1 : 0));
const lakeId = meta.terrain.indexOf('lake');
/** Inland waters stand above (or, for the Caspian, below) the sea, so sea level cannot draw them. */
const lakeNear = (c: number, r: number): boolean => {
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      const rr = Math.min(MAP_ROWS - 1, Math.max(0, r + dr));
      if (layers.terrain[rr * MAP_COLS + ((c + dc + MAP_COLS) % MAP_COLS)] === lakeId) return true;
    }
  return false;
};
/** The Caspian's level, about 28 m below the oceans, within its basin. */
const CASPIAN = -28;
const caspian = (x: number, y: number): boolean => {
  const lon = x / (4 * PER) - 180;
  const lat = TOP_LAT - y / (4 * PER);
  return lon > 46 && lon < 55.5 && lat > 36 && lat < 48;
};
const tile = (c: number, r: number): number =>
  water[Math.min(MAP_ROWS - 1, Math.max(0, r)) * MAP_COLS + ((c + MAP_COLS) % MAP_COLS)]! ? -1 : 1;

const image = await (
  await fromFile(join(ROOT, 'tools', '.cache', 'ETOPO_2022_v1_60s_N90W180_surface.tif'))
).getImage();
const real = new Float32Array(W * H);
// Read in broad bands: the file is stored in blocks, and row by row would unpack each many times.
const BAND = 256;
for (let top = 0; top < H; top += BAND) {
  const end = Math.min(H, top + BAND);
  const from = ROW_OFFSET + Math.floor(top * CELL);
  const to = ROW_OFFSET + Math.ceil(end * CELL);
  const band = (await image.readRasters({ window: [0, from, 21600, to] }))[0] as Float32Array;
  for (let y = top; y < end; y++) {
    const y0 = ROW_OFFSET + Math.floor(y * CELL) - from;
    const y1 = ROW_OFFSET + Math.floor((y + 1) * CELL) - from;
    for (let x = 0; x < W; x++) {
      const x0 = Math.floor(x * CELL);
      const x1 = Math.floor((x + 1) * CELL);
      let sum = 0;
      let n = 0;
      const sea = caspian(x, y) ? CASPIAN : 0;
      for (let r = y0; r < y1; r++)
        for (let c = x0; c < x1; c++) {
          // Land above the sea counts +1, sea −1; low ground and shallows count a little less.
          sum += Math.max(-1, Math.min(1, (band[r * 21600 + c]! - sea) / 12));
          n++;
        }
      real[y * W + x] = sum / n;
    }
  }
  console.log(`[coast] row ${end}/${H}`);
}

/** Smooth noise (−1…1) from a fixed hash, for coasts the elevation cannot draw. */
function hash(x: number, y: number): number {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
}
function noise(x: number, y: number, wrapAt: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const s = (t: number) => t * t * (3 - 2 * t);
  const u = s(x - x0);
  const v = s(y - y0);
  const at = (i: number, j: number) => hash((x0 + i) % wrapAt, y0 + j);
  const a = at(0, 0) * (1 - u) + at(1, 0) * u;
  const b = at(0, 1) * (1 - u) + at(1, 1) * u;
  return a * (1 - v) + b * v;
}

const out = new Uint8Array(W * H);
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const tx = (x + 0.5) / PER - 0.5;
    const ty = (y + 0.5) / PER - 0.5;
    const own = tile(Math.round(tx), Math.round(ty));
    let coast = false;
    for (let dr = -1; dr <= 1 && !coast; dr++)
      for (let dc = -1; dc <= 1; dc++)
        if (tile(Math.round(tx) + dc, Math.round(ty) + dr) !== own) coast = true;
    if (!coast) {
      out[y * W + x] = own > 0 ? 63 : 0;
      continue;
    }
    // What the tiles say, blended between their middles (±1 at a middle, 0 on the way across),
    // looked up a little to one side by a wandering noise, so no shore follows the tile grid.
    const mx = x / PER;
    const my = y / PER;
    const wander = (ox: number, oy: number) =>
      noise(mx * 0.75 + ox, my * 0.75 + oy, MAP_COLS) * 0.5 +
      noise(mx * 1.5 + ox, my * 1.5 + oy, MAP_COLS * 2) * 0.32;
    const wx = tx + wander(0, 400);
    const wy = ty + wander(0, 900);
    const c = Math.floor(wx);
    const r = Math.floor(wy);
    const ease = (t: number) => t * t * (3 - 2 * t);
    const u = ease(wx - c);
    const v = ease(wy - r);
    const say =
      (tile(c, r) * (1 - u) + tile(c + 1, r) * u) * (1 - v) +
      (tile(c, r + 1) * (1 - u) + tile(c + 1, r + 1) * u) * v;
    const wob =
      noise((x / PER) * 2.5, (y / PER) * 2.5, MAP_COLS * 2.5) * 0.65 +
      noise((x / PER) * 5, (y / PER) * 5, MAP_COLS * 5) * 0.35;
    // At a tile's own middle `say` outweighs the rest; elsewhere the real coast draws the line.
    // Lakes have no line in the elevation: theirs is rounded and wandering instead.
    const lake = lakeNear(Math.round(tx), Math.round(ty)) && !caspian(x, y);
    let field = lake ? say * 1.2 + wob * 0.8 : say * 1.1 + real[y * W + x]! * 0.8 + wob * 0.45;
    // The middle of each tile is what the tile is.
    if (Math.abs(tx - Math.round(tx)) < 0.2 && Math.abs(ty - Math.round(ty)) < 0.2)
      field = own * Math.max(0.3, own * field);
    out[y * W + x] = Math.round(32 + Math.max(-1, Math.min(1, field / 1.3)) * 31);
  }
const gz = gzipSync(out, { level: 9 });
writeFileSync(join(ROOT, 'packages/render3d/assets/terrain/coast.bin.gz'), gz);
console.log(`[coast] ${W}×${H} samples, ${(gz.length / 1024).toFixed(0)} KB compressed`);
