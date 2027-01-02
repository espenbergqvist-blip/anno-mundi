/**
 * npm run bake-coast — the drawn shoreline of the 3D map, from the cached NOAA ETOPO 2022 grid (the
 * same source as `bake-relief`) and the map's own tiles (Phase 18a; finer, and with each coast's
 * character, since January 2027).
 *
 * Display only. The tiles still decide what is land and what is sea in the game: the middle of
 * every land tile is drawn as land and the middle of every water tile as water (tested in
 * packages/render3d/src/landform.test.ts), two water tiles side by side are joined by open water, and
 * two land tiles by dry ground, except where a real fjord cuts in. Between, the real coast decides.
 *
 * Output, in packages/render3d/assets/terrain:
 * - coast.bin.gz: one byte per sample, 4 samples per tile edge, row by row from the top: 32 is the
 *   shoreline, 63 firmly land, 0 firmly sea.
 * - shore.bin.gz: the same line at 12 samples per tile edge, only where a shore runs, and what kind
 *   of coast and sea lies where (see packages/render3d/src/shoreData.ts).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fromFile } from 'geotiff';
import { gzipSync } from 'fflate';
import { FLAG, MAP_COLS, MAP_ROWS, TOP_LAT } from '@anno/sim';
import {
  packShore,
  SHORE_BLOCK,
  SHORE_PER,
  SHORE_REACH,
  SHORE_SIDE,
} from '../packages/render3d/src/shoreData.ts';
import { loadBakedMap } from './lib/bakedMap.ts';
import { coastKinds } from './lib/coastKinds.ts';
import { ROOT } from './lib/loadData.ts';

const PER = 4;
const CELLS = 15; // ETOPO 1' cells per tile edge
const EW = MAP_COLS * CELLS;
const EH = MAP_ROWS * CELLS;
const OUT = join(ROOT, 'packages/render3d/assets/terrain');

const { layers, meta } = loadBakedMap();
const WET = new Set(['deep_ocean', 'shallow_sea', 'coastal_water', 'lake']);
const wetId = meta.terrain.map((k) => WET.has(k));
const lakeId = meta.terrain.indexOf('lake');
const wrap = (c: number): number => (c + MAP_COLS) % MAP_COLS;
const at = (c: number, r: number): number =>
  Math.min(MAP_ROWS - 1, Math.max(0, r)) * MAP_COLS + wrap(c);
const wet = (c: number, r: number): boolean => wetId[layers.terrain[at(c, r)]!]!;

console.time('[coast] elevation');
const metres = new Int16Array(EW * EH);
// (Unpacking the grid takes minutes; COAST_CACHE names a file to keep it in between two runs.)
const cache = process.env['COAST_CACHE'];
if (cache && existsSync(cache)) new Uint8Array(metres.buffer).set(readFileSync(cache));
else {
  const image = await (
    await fromFile(join(ROOT, 'tools', '.cache', 'ETOPO_2022_v1_60s_N90W180_surface.tif'))
  ).getImage();
  const BAND = 512;
  for (let top = 0; top < EH; top += BAND) {
    const end = Math.min(EH, top + BAND);
    const from = (90 - TOP_LAT) * 60;
    const band = (
      await image.readRasters({ window: [0, from + top, EW, from + end] })
    )[0] as Float32Array;
    // (In quarter metres, so that the low shores keep their shape.)
    for (let i = 0; i < band.length; i++)
      metres[top * EW + i] = Math.max(-32000, Math.min(32000, Math.round(band[i]! * 4)));
  }
  if (cache) writeFileSync(cache, new Uint8Array(metres.buffer));
}
console.timeEnd('[coast] elevation');

// ---- Which cells are water: those at the level of a sea or lake and joined to it ----

/** The level of each body of water (quarter metres): the oceans, the Caspian, and every lake. */
const level = new Int16Array(MAP_COLS * MAP_ROWS).fill(0);
{
  const lon = (c: number) => c / 4 - 180;
  const lat = (r: number) => TOP_LAT - r / 4;
  const seen = new Uint8Array(level.length);
  for (let i = 0; i < level.length; i++) {
    if (seen[i] || !wetId[layers.terrain[i]!]) continue;
    const body = [i];
    seen[i] = 1;
    for (let k = 0; k < body.length; k++) {
      const c = body[k]! % MAP_COLS;
      const r = Math.floor(body[k]! / MAP_COLS);
      for (const [dc, dr] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const j = at(c + dc, r + dr);
        if (!seen[j] && wetId[layers.terrain[j]!]) {
          seen[j] = 1;
          body.push(j);
        }
      }
    }
    const c0 = i % MAP_COLS;
    const r0 = Math.floor(i / MAP_COLS);
    const caspian = lon(c0) > 46 && lon(c0) < 55.5 && lat(r0) > 36 && lat(r0) < 48;
    let h = 0;
    if (caspian) h = -28 * 4;
    else if (body.some((j) => layers.terrain[j] === lakeId) && body.length < 400) {
      // A lake lies flat: its level is the height met most often in the middle of its tiles.
      const count = new Map<number, number>();
      for (const j of body) {
        const x = (j % MAP_COLS) * CELLS;
        const y = Math.floor(j / MAP_COLS) * CELLS;
        for (let dy = 3; dy < 12; dy++)
          for (let dx = 3; dx < 12; dx++) {
            const e = Math.round(metres[(y + dy) * EW + x + dx]! / 2) * 2;
            count.set(e, (count.get(e) ?? 0) + 1);
          }
      }
      h = [...count].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]![0];
    }
    for (const j of body) level[j] = h;
  }
}

/** Land that the ice sheets have cut: fjords and skerries (the art guide's rule). */
const iceCut = (c: number, r: number): boolean => {
  const lon = c / 4 - 180;
  const lat = TOP_LAT - r / 4;
  return (
    lat >= 56 ||
    lat < -42 ||
    (lat > 48 && lon < -121 && lon > -170) ||
    (lat > 46 && lon > -75 && lon < -52)
  );
};
/** Reclaimed land below the sea: dry but for a strip along the real shore. */
const polder = (lon: number, lat: number): boolean =>
  lon > 3.3 && lon < 7.3 && lat > 51 && lat < 53.5;

console.time('[coast] water');
/** Steps from the tiles that are water (0 in them), plus one; 0: dry. */
const water = new Uint8Array(EW * EH);
const bed = new Int16Array(EW * EH); // the level of the water that reaches a cell
/** Cells with the sea in them or right beside them, where fjords are: drawn a cell wider. */
const low = new Uint8Array(EW * EH);
for (let y = 1; y < EH - 1; y++) {
  const r = Math.floor(y / CELLS);
  for (let x = 1; x < EW - 1; x++) {
    if (metres[y * EW + x]! > 0) continue;
    if (!iceCut(Math.floor(x / CELLS), r)) continue;
    for (const d of [0, 1, -1, EW, -EW]) low[y * EW + x + d] = 1;
  }
}
{
  let edge: number[] = [];
  for (let y = 0; y < EH; y++)
    for (let x = 0; x < EW; x++) {
      const c = Math.floor(x / CELLS);
      const r = Math.floor(y / CELLS);
      const t = r * MAP_COLS + c;
      const i = y * EW + x;
      bed[i] = level[t]!;
      if (!wetId[layers.terrain[t]!]) continue;
      const lake = layers.terrain[t] === lakeId;
      if (metres[i]! > level[t]! + (lake ? 4 : 0)) continue;
      water[i] = 1;
      const m = [x % CELLS, y % CELLS];
      if (m[0] === 0 || m[1] === 0 || m[0] === CELLS - 1 || m[1] === CELLS - 1) edge.push(i);
    }
  for (let step = 2; step < 64 && edge.length; step++) {
    const next: number[] = [];
    for (const i of edge) {
      const x = i % EW;
      const y = (i - x) / EW;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const yy = y + dy;
        if (yy < 0 || yy >= EH) continue;
        const xx = (x + dx + EW) % EW;
        const j = yy * EW + xx;
        if (water[j]) continue;
        const c = Math.floor(xx / CELLS);
        const r = Math.floor(yy / CELLS);
        const lake = bed[i]! !== 0;
        const ice = !lake && iceCut(c, r);
        // (A fjord is often narrower than the grid can tell: its steep walls raise every cell.)
        if (metres[j]! > bed[i]! + (lake ? 4 : 0) && !(ice && low[j])) continue;
        const dry = !lake && polder(xx / 60 - 180, TOP_LAT - yy / 60);
        if (step > (ice ? 62 : dry ? 7 : 17)) continue;
        water[j] = step;
        bed[j] = bed[i]!;
        next.push(j);
      }
    }
    edge = next;
  }
}
/** −1 (clearly water) … 1 (clearly land): low shores and shoals count for less than deep and high. */
const real = new Int8Array(EW * EH);
for (let i = 0; i < real.length; i++) {
  const h = (metres[i]! - bed[i]!) / 4;
  const k = 0.35 + 0.65 * Math.min(1, Math.abs(h) / 16);
  real[i] = Math.round((water[i] ? -k : k) * 100);
}
console.timeEnd('[coast] water');

const kinds = coastKinds(layers, meta);

// ---- The line itself ----

/** Smooth noise (−1…1) from a fixed hash, for what the elevation cannot draw. */
function hash(x: number, y: number): number {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
}
function noise(x: number, y: number, per: number): number {
  const n = MAP_COLS * per;
  x = ((x * per) % n) + n;
  y = y * per + per * 1000;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const s = (t: number) => t * t * (3 - 2 * t);
  const u = s(x - x0);
  const v = s(y - y0);
  const g = (i: number, j: number) => hash((x0 + i) % n, y0 + j);
  const a = g(0, 0) * (1 - u) + g(1, 0) * u;
  const b = g(0, 1) * (1 - u) + g(1, 1) * u;
  return a * (1 - v) + b * v;
}
const ease = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** The real coast at a point (tiles), softened over a cell so that its line has no steps. */
function realAt(x: number, y: number): number {
  const fx = x * CELLS - 0.5;
  const fy = y * CELLS - 0.5;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const w = (t: number) => [
    ((1 - t) * (1 - t) * (1 - t)) / 6,
    (4 - 6 * t * t + 3 * t * t * t) / 6,
    (1 + 3 * t + 3 * t * t - 3 * t * t * t) / 6,
    (t * t * t) / 6,
  ];
  const wx = w(tx);
  const wy = w(ty);
  let v = 0;
  for (let j = 0; j < 4; j++) {
    const row = Math.min(EH - 1, Math.max(0, y0 - 1 + j)) * EW;
    for (let i = 0; i < 4; i++)
      v += wx[i]! * wy[j]! * real[row + ((((x0 - 1 + i) % EW) + EW) % EW)]!;
  }
  return v / 100;
}

/** Corners of tiles where a river reaches the sea: open water there, a small estuary. */
const mouths = new Set<number>();
for (let r = 1; r < MAP_ROWS; r++)
  for (let c = 0; c < MAP_COLS; c++) {
    const river =
      layers.flags[at(c - 1, r - 1)]! & FLAG.riverEast ||
      layers.flags[at(c - 1, r)]! & FLAG.riverEast ||
      layers.flags[at(c - 1, r - 1)]! & FLAG.riverSouth ||
      layers.flags[at(c, r - 1)]! & FLAG.riverSouth;
    if (river && (wet(c, r) || wet(c - 1, r) || wet(c, r - 1) || wet(c - 1, r - 1)))
      mouths.add(at(c, r));
  }

/**
 * Lakes that the tiles break where the real one does not: open water along the edge between two land
 * tiles (columns and rows of tile corners, as a river runs; every tile keeps its middle dry).
 */
const STRAITS: readonly (readonly [lon: number, lat: number])[][] = [
  // Lake Baikal, off the mouth of the Selenga.
  [
    [106.6, 52.55],
    [106.5, 52.5],
    [106.25, 52.5],
    [106.15, 52.42],
  ],
];
const narrows = STRAITS.map((way) =>
  way.map(([lon, lat]) => [(lon + 180) * 4, (TOP_LAT - lat) * 4] as const),
);
/** Two lake tiles that meet only at this corner: one lake all the same. */
const lakeCorner = (c: number, r: number): boolean => {
  const l = (i: number, j: number) => layers.terrain[at(c + i, r + j)] === lakeId;
  return (l(-1, -1) && l(0, 0)) || (l(0, -1) && l(-1, 0));
};
const byLake = (c: number, r: number): boolean =>
  [0, -1].some((j) => [0, -1].some((i) => layers.terrain[at(c + i, r + j)] === lakeId));
/** How much of the land round a point is water by the tiles, 0–1, without a trace of their edges. */
function wetShare(x: number, y: number): number {
  const fx = x - 0.5;
  const fy = y - 0.5;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const w = (t: number) => [
    ((1 - t) * (1 - t) * (1 - t)) / 6,
    (4 - 6 * t * t + 3 * t * t * t) / 6,
    (1 + 3 * t + 3 * t * t - 3 * t * t * t) / 6,
    (t * t * t) / 6,
  ];
  const wx = w(fx - x0);
  const wy = w(fy - y0);
  let v = 0;
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 4; i++) if (wet(x0 - 1 + i, y0 - 1 + j)) v += wx[i]! * wy[j]!;
  return v;
}

/** A place whose side is fixed: the field is raised or lowered round it, out to `rim`. */
interface Hold {
  x: number;
  y: number;
  side: number;
  core: number;
  rim: number;
  want: number;
}
const sides = new Map<number, boolean>();
/** All tiles round this one are of its own kind. */
const inner = (c: number, r: number): boolean => {
  const k = at(c, r);
  let v = sides.get(k);
  if (v === undefined) {
    v = true;
    const own = wet(c, r);
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) if (wet(c + dc, r + dr) !== own) v = false;
    sides.set(k, v);
  }
  return v;
};

function holdsIn(c0: number, r0: number, c1: number, r1: number): Hold[] {
  const out: Hold[] = [];
  const middles: Hold[] = [];
  for (let r = r0; r <= r1; r++)
    for (let c = c0; c <= c1; c++) {
      const w = wet(c, r);
      const side = w ? -1 : 1;
      const fjord = !w && iceCut(c, r) && kinds.steep(c, r);
      middles.push({
        x: c + 0.5,
        y: r + 0.5,
        side,
        core: fjord ? 0.19 : 0.21,
        rim: fjord ? 0.42 : w ? 0.72 : 0.5,
        want: 0.32,
      });
      for (const [dc, dr] of [
        [1, 0],
        [0, 1],
      ] as const) {
        if (wet(c + dc, r + dr) !== w) continue;
        const x = c + 0.5 + dc / 2;
        const y = r + 0.5 + dr / 2;
        // (Two tiles of land that the real coast parts are joined by a neck only: the Cyclades are
        // islands strung together, not one square of land.)
        if (!fjord)
          out.push({
            x,
            y,
            side,
            core: w ? 0.13 : 0.09,
            rim: w ? 0.48 : 0.3,
            want: w ? 0.25 : 0.2,
          });
      }
      if (lakeCorner(c, r)) out.push({ x: c, y: r, side: -1, core: 0.17, rim: 0.48, want: 0.3 });
      // (And from there it is open water as far as the nearest tile of sea.)
      if (mouths.has(at(c, r)) && !byLake(c, r)) {
        const [dc, dr] = [
          [0, 0],
          [-1, 0],
          [0, -1],
          [-1, -1],
        ].find(([i, j]) => wet(c + i!, r + j!))!;
        out.push({
          x: c + (dc! + 0.5) * 0.5,
          y: r + (dr! + 0.5) * 0.5,
          side: -1,
          core: 0.1,
          rim: 0.36,
          want: 0.3,
        });
      }
      if (mouths.has(at(c, r)))
        out.push(
          // (A river ends in its lake, not beside it.)
          byLake(c, r)
            ? { x: c, y: r, side: -1, core: 0.14, rim: 0.5, want: 0.3 }
            : { x: c, y: r, side: -1, core: 0.05, rim: 0.34, want: 0.3 },
        );
    }
  for (const way of narrows)
    for (let k = 1; k < way.length; k++) {
      const [a, b] = [way[k - 1]!, way[k]!];
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.12);
      for (let i = 0; i <= n; i++) {
        const x = a[0] + ((b[0] - a[0]) * i) / n;
        const y = a[1] + ((b[1] - a[1]) * i) / n;
        if (x > c0 - 1 && x < c1 + 2 && y > r0 - 1 && y < r1 + 2)
          out.push({ x, y, side: -1, core: 0.19, rim: 0.42, want: 0.35 });
      }
    }
  // (The middles last: nothing may speak against them.)
  return [...out, ...middles];
}

const coarse = new Uint8Array(MAP_COLS * PER * MAP_ROWS * PER);
for (let r = 0; r < MAP_ROWS; r++)
  for (let c = 0; c < MAP_COLS; c++) {
    if (wet(c, r)) continue;
    for (let j = 0; j < PER; j++)
      coarse.fill(
        63,
        (r * PER + j) * MAP_COLS * PER + c * PER,
        (r * PER + j) * MAP_COLS * PER + (c + 1) * PER,
      );
  }

// (Wide enough for the distance to the line, and for the rounding before it.)
const MARGIN = Math.max(Math.ceil(SHORE_REACH * SHORE_PER) + 2, 20);
/** The made-up shore is rounded over so many samples each way. */
const ROUND = 5;
const N = SHORE_SIDE + MARGIN * 2;
const field = new Float32Array(N * N);
const bentX = new Float64Array(N * N);
const bentY = new Float64Array(N * N);
const rimLand = new Float64Array(N * N);
const rimWater = new Float64Array(N * N);
/** The field softened over ROUND samples each way, high ground and deep water counting no more than low. */
function blurred(f: Float32Array): Float32Array {
  const bell = Array.from({ length: 2 * ROUND + 1 }, (_, i) =>
    Math.exp(-(((i - ROUND) / ROUND) ** 2) * 2),
  );
  const sum = bell.reduce((a, b) => a + b, 0);
  let from = f.map((v) => Math.max(-0.5, Math.min(0.5, v)));
  for (const step of [1, N]) {
    const to = new Float32Array(N * N);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const at = step === 1 ? i : j;
        let v = 0;
        for (let k = -ROUND; k <= ROUND; k++)
          v +=
            bell[k + ROUND]! *
            from[j * N + i + (Math.min(N - 1, Math.max(0, at + k)) - at) * step]!;
        to[j * N + i] = v / sum;
      }
    from = to;
  }
  return from;
}
/** The field of every block by itself, and which of its samples the open water reaches. */
const fields = new Map<number, Float32Array>();
const WX = MAP_COLS * SHORE_PER;
const WY = MAP_ROWS * SHORE_PER;
const reached = new Uint8Array(WX * WY); // 1: water, 2: water joined to a water tile
const blocks = new Map<number, Uint8Array>();
const BX = MAP_COLS / SHORE_BLOCK;
const BY = MAP_ROWS / SHORE_BLOCK;
console.time('[coast] line');
for (let by = 0; by < BY; by++) {
  for (let bx = 0; bx < BX; bx++) {
    const c0 = bx * SHORE_BLOCK;
    const r0 = by * SHORE_BLOCK;
    let near = false;
    for (let r = r0 - 1; r <= r0 + SHORE_BLOCK && !near; r++)
      for (let c = c0 - 1; c <= c0 + SHORE_BLOCK; c++)
        if (r >= 0 && r < MAP_ROWS && !inner(c, r)) near = true;
    // (A fjord may reach further in than the tiles beside the sea.)
    if (!near && iceCut(c0, r0))
      for (
        let y = Math.max(0, r0 * CELLS - 4);
        y < Math.min(EH, (r0 + SHORE_BLOCK) * CELLS + 4) && !near;
        y += 2
      )
        for (let x = c0 * CELLS - 4; x < (c0 + SHORE_BLOCK) * CELLS + 4; x += 2) {
          const k = y * EW + ((x + EW) % EW);
          if (
            water[k] &&
            !wetId[
              layers.terrain[
                Math.floor(y / CELLS) * MAP_COLS + Math.floor(((x + EW) % EW) / CELLS)
              ]!
            ]
          )
            near = true;
        }
    if (!near) continue;
    const X0 = c0 - MARGIN / SHORE_PER;
    const Y0 = r0 - MARGIN / SHORE_PER;
    const px = (i: number) => X0 + (i + 0.5) / SHORE_PER;
    const py = (j: number) => Y0 + (j + 0.5) / SHORE_PER;
    const forced = new Float32Array(N * N);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const x = px(i);
        const y = py(j);
        const c = Math.floor(x);
        const r = Math.floor(y);
        let v = realAt(x, y);
        // Real land out in the open sea, or a lake the map does not know, stays undrawn. (By the
        // share of water round about, which changes softly: by the tile itself, the real shore was
        // cut off along straight edges where it ran on into the next tile but one.)
        const share = wetShare(x, y);
        v -= 1.5 * ease(0.8, 0.985, share);
        if (!iceCut(c, r)) v += 1.5 * (1 - ease(0.015, 0.2, share));
        field[j * N + i] = v;
      }
    const all = holdsIn(c0 - 3, r0 - 3, c0 + SHORE_BLOCK + 2, r0 + SHORE_BLOCK + 2);
    const made = new Float32Array(N * N);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const x = px(i);
        const y = py(j);
        const at = j * N + i;
        // (Bent ground, so that a made-up shore never shows the squares of the tiles.)
        bentX[at] = x + 0.2 * noise(x + 11, y, 1.5) + 0.08 * noise(x, y + 23, 4);
        bentY[at] = y + 0.2 * noise(x, y + 37, 1.5) + 0.08 * noise(x + 41, y, 4);
        // Ragged, never a disc: the rim wanders in and out.
        const fine = 1 + 0.18 * noise(x, y + 70, 5);
        rimLand[at] = fine + 0.3 * noise(x + 50, y, 2);
        rimWater[at] = fine + 0.3 * noise(x - 50, y, 2);
      }
    const hold = (h: Hold): void => {
      const reach = h.rim * 1.3;
      const i0 = Math.max(0, Math.floor((h.x - reach - X0) * SHORE_PER));
      const i1 = Math.min(N - 1, Math.ceil((h.x + reach - X0) * SHORE_PER));
      const j0 = Math.max(0, Math.floor((h.y - reach - Y0) * SHORE_PER));
      const j1 = Math.min(N - 1, Math.ceil((h.y + reach - Y0) * SHORE_PER));
      if (i0 > i1 || j0 > j1) return;
      // How far the real coast speaks against it there (worst point of its core).
      let need = 0;
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++)
          if (Math.hypot(px(i) - h.x, py(j) - h.y) <= h.core + 0.04)
            need = Math.max(need, h.want - h.side * field[j * N + i]!);
      if (need <= 0) return;
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const x = px(i);
          const y = py(j);
          const at = j * N + i;
          const d = Math.min(
            Math.hypot(x - h.x, y - h.y) + 0.06,
            Math.hypot(bentX[at]! - h.x, bentY[at]! - h.y),
          );
          const rim = h.rim * (h.side > 0 ? rimLand : rimWater)[at]!;
          const w = 1 - ease(h.core, Math.max(h.core + 0.15, rim), d);
          field[j * N + i]! += h.side * need * w;
          forced[j * N + i] = Math.max(forced[j * N + i]!, need * w * (1 - w) * 4);
          made[j * N + i] = Math.max(made[j * N + i]!, Math.min(1, need * 2) * Math.min(1, w * 4));
        }
    };
    all.forEach(hold);
    // Where the map's tiles have made the shore it is rounded: islands and bays of a few tiles used to
    // be swollen squares. Then whatever must stay dry or wet is held once more, closer round itself.
    const soft = blurred(field);
    for (let k = 0; k < field.length; k++) field[k]! += (soft[k]! - field[k]!) * made[k]!;
    for (const h of all) hold({ ...h, rim: Math.min(h.rim, 0.46), want: h.want * 0.8 });
    // Small coves and points where the line is the map's own or the shore is low.
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const x = px(i);
        const y = py(j);
        const n = noise(x, y, 3) * 0.5 + noise(x + 31, y, 6) * 0.32 + noise(x, y + 17, 12) * 0.18;
        const k = j * N + i;
        const rough = kinds.rough(Math.floor(x), Math.floor(y));
        let v = field[k]! + n * (0.1 + 0.42 * Math.min(1, forced[k]!)) * rough;
        const dx = Math.abs(x - Math.floor(x) - 0.5);
        const dy = Math.abs(y - Math.floor(y) - 0.5);
        if (dx < 0.21 && dy < 0.21) {
          const side = wet(Math.floor(x), Math.floor(y)) ? -1 : 1;
          v = side * Math.max(0.2, side * v);
        }
        field[k] = v;
      }
    const own = new Float32Array(SHORE_SIDE * SHORE_SIDE);
    for (let j = 0; j < SHORE_SIDE; j++)
      for (let i = 0; i < SHORE_SIDE; i++) {
        const v = field[(j + MARGIN) * N + i + MARGIN]!;
        own[j * SHORE_SIDE + i] = v;
        if (v < 0) reached[(r0 * SHORE_PER + j) * WX + c0 * SHORE_PER + i] = 1;
      }
    fields.set(by * BX + bx, own);
  }
  if (by % 32 === 31) console.log(`[coast] row ${(by + 1) * SHORE_BLOCK}/${MAP_ROWS}`);
}
console.timeEnd('[coast] line');

// Ponds cut off from the sea and the lakes are no water the map knows: they are filled in.
{
  const todo: number[] = [];
  for (let r = 0; r < MAP_ROWS; r++)
    for (let c = 0; c < MAP_COLS; c++) {
      const i = (r * SHORE_PER + SHORE_PER / 2) * WX + c * SHORE_PER + SHORE_PER / 2;
      if (wet(c, r) && reached[i] === 1) {
        reached[i] = 2;
        todo.push(i);
      }
    }
  while (todo.length) {
    const i = todo.pop()!;
    const x = i % WX;
    for (const j of [x ? i - 1 : i + WX - 1, x < WX - 1 ? i + 1 : i - WX + 1, i - WX, i + WX])
      if (reached[j] === 1) {
        reached[j] = 2;
        todo.push(j);
      }
  }
}
/** The field anywhere: from its block, or by the tile where no shore is near. */
const fieldAt = (x: number, y: number): number => {
  y = Math.min(WY - 1, Math.max(0, y));
  x = (x + WX) % WX;
  const b = fields.get(Math.floor(y / SHORE_SIDE) * BX + Math.floor(x / SHORE_SIDE));
  if (!b) return wet(Math.floor(x / SHORE_PER), Math.floor(y / SHORE_PER)) ? -1 : 1;
  const v = b[(y % SHORE_SIDE) * SHORE_SIDE + (x % SHORE_SIDE)]!;
  return v < 0 && reached[y * WX + x] !== 2 ? 0.1 - v : v;
};

console.time('[coast] distance');
for (let by = 0; by < BY; by++) {
  for (let bx = 0; bx < BX; bx++) {
    if (!fields.has(by * BX + bx)) continue;
    const c0 = bx * SHORE_BLOCK;
    const r0 = by * SHORE_BLOCK;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++)
        field[j * N + i] = fieldAt(c0 * SHORE_PER + i - MARGIN, r0 * SHORE_PER + j - MARGIN);
    // The distance to the line, in tiles: every crossing between two samples is a point of it, and
    // each sample learns the nearest from its neighbours (two sweeps).
    const nx = new Float32Array(N * N).fill(1e6);
    const ny = new Float32Array(N * N).fill(1e6);
    const offer = (k: number, i: number, j: number, x: number, y: number) => {
      if (Math.hypot(x - i, y - j) < Math.hypot(nx[k]! - i, ny[k]! - j)) {
        nx[k] = x;
        ny[k] = y;
      }
    };
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const k = j * N + i;
        const v = field[k]!;
        for (const [di, dj] of [
          [1, 0],
          [0, 1],
        ] as const) {
          if (i + di >= N || j + dj >= N) continue;
          const u = field[k + di + dj * N]!;
          if (v < 0 === u < 0) continue;
          const t = v / (v - u);
          offer(k, i, j, i + di * t, j + dj * t);
          offer(k + di + dj * N, i + di, j + dj, i + di * t, j + dj * t);
        }
      }
    const sweep = (from: number, to: number, step: number) => {
      for (let j = from; j !== to; j += step)
        for (const dir of [1, -1])
          for (let i = dir > 0 ? 0 : N - 1; i >= 0 && i < N; i += dir) {
            const k = j * N + i;
            for (const [di, dj] of [
              [-dir, 0],
              [0, -step],
              [-dir, -step],
              [dir, -step],
            ] as const) {
              const a = i + di;
              const b = j + dj;
              if (a < 0 || b < 0 || a >= N || b >= N) continue;
              offer(k, i, j, nx[b * N + a]!, ny[b * N + a]!);
            }
          }
    };
    sweep(0, N, 1);
    sweep(N - 1, -1, -1);
    const out = new Uint8Array(SHORE_SIDE * SHORE_SIDE);
    let close = false;
    for (let j = 0; j < SHORE_SIDE; j++)
      for (let i = 0; i < SHORE_SIDE; i++) {
        const k = (j + MARGIN) * N + i + MARGIN;
        const d = Math.hypot(nx[k]! - i - MARGIN, ny[k]! - j - MARGIN) / SHORE_PER / SHORE_REACH;
        const s = Math.min(1, d) * (field[k]! < 0 ? -1 : 1);
        if (Math.abs(s) < 0.8) close = true;
        // (Never on the line itself, so the side is always told.)
        const b = Math.round(128 + s * 127);
        out[j * SHORE_SIDE + i] = b === 128 ? (field[k]! < 0 ? 127 : 129) : Math.max(1, b);
        if (i % 3 === 1 && j % 3 === 1) {
          const e = ((j - 1) / 3 + r0 * PER) * MAP_COLS * PER + (i - 1) / 3 + c0 * PER;
          const q = Math.round(32 + s * 31);
          coarse[e] = q === 32 ? (field[k]! < 0 ? 31 : 33) : q;
        }
      }
    if (close) blocks.set(by * BX + bx, out);
  }
}
console.timeEnd('[coast] distance');

const save = (name: string, bytes: Uint8Array) => {
  const gz = gzipSync(bytes, { level: 9 });
  writeFileSync(join(OUT, name), gz);
  console.log(`[coast] ${name}: ${(gz.length / 1024).toFixed(0)} KB compressed`);
};
save('coast.bin.gz', coarse);
save('shore.bin.gz', packShore(MAP_COLS, MAP_ROWS, blocks, kinds.grids));
console.log(`[coast] ${blocks.size} blocks of ${SHORE_BLOCK} × ${SHORE_BLOCK} tiles with a shore`);
