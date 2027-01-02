/**
 * The shape of the land (Phase 18a): one smooth surface built from
 * - the real elevation (data/map/relief.bin.gz), which gives every range its place and height;
 * - the drawn shoreline (assets/terrain/coast.bin.gz, `npm run bake-coast`);
 * - river-cut mountain detail (assets/terrain/mountains.bin.gz, `npm run bake-mountains`);
 * - the valleys of the rivers (rivers.ts), and level ground under the towns.
 * Display only: which tile is land or sea, and what a click means, still comes from the tiles.
 */
import type { MapInput } from '@anno/render';
import { FINE_PER, fineLift, fineThere, type FineRelief } from './fineRelief.ts';
import { coarsen, dryTowns, shoreLineAt, shoreSteps, type ShoreData } from './shoreData.ts';

/** Samples of the drawn shoreline per tile edge. */
export const COAST_PER = 4;
/** Side of the mountain tile in samples, and the map tiles it covers before it repeats. */
export const MOUNT_SIZE = 512;
export const MOUNT_TILES = 14.4; // (100 repeats round the world, so it meets itself at 180°)
/**
 * The mountain tile is laid down bent, by slow waves that also fit round the world a whole number
 * of times, so the same peak never stands in a visible row. The shader does the same (shore.ts).
 */
export const BEND = {
  ax: 1.5,
  fx: 0.23,
  az: 1.4,
  fz: (2 * Math.PI * 47) / 1440,
  bz: 2.4,
  gz: (2 * Math.PI * 19) / 1440,
};
/** The mountain tile's usual height (0–1): detail rises and falls around it. */
const MOUNT_MEAN = 0.3;
/** Largest height of the mountain detail, in tiles (`amp` 255). */
export const AMP_MAX = 1.5;
/** The strip along the shore that stays almost level, on the shoreline's own scale (−1…1). */
const STRAND = 0.3;

export interface Landform {
  cols: number;
  rows: number;
  /** World height of the land per relief sample, continued smoothly under the sea. */
  land: Float32Array;
  /** Depth of the sea floor per relief sample (0 or more), continued smoothly under the land. */
  depth: Float32Array;
  /** Height of the mountain detail per relief sample (0–255 for 0–AMP_MAX). */
  amp: Uint8Array;
  /** Shoreline, COAST_PER samples per tile edge: 128 the shore, 255 firmly land, 0 firmly sea. */
  coast: Uint8Array;
  /** The same line finer, and what kind of coast lies where (shoreData.ts; none in small tests). */
  shore?: ShoreData;
  /** Nearness to a river on the same grid (0 far, 255 in the river's bed). */
  river: Uint8Array;
  /** Mountain tile heights (MOUNT_SIZE square, 0–255). */
  mount: Uint8Array;
  /** The real ridges and valleys (fineRelief.ts); without them the mountain tile stands alone. */
  fine?: FineRelief;
  /** Samples of `land`, `depth` and `amp` per tile edge. */
  per: number;
}

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Bilinear sample of a byte or float grid that wraps east–west. */
export function sampleGrid(
  g: Uint8Array | Float32Array,
  w: number,
  h: number,
  per: number,
  x: number,
  z: number,
): number {
  const fx = x * per - 0.5;
  const fz = Math.min(h - 1, Math.max(0, z * per - 0.5));
  const x0 = Math.floor(fx);
  const z0 = Math.floor(fz);
  const tx = fx - x0;
  const tz = fz - z0;
  const xa = ((x0 % w) + w) % w;
  const xb = xa + 1 === w ? 0 : xa + 1;
  const ra = z0 * w;
  const rb = Math.min(h - 1, z0 + 1) * w;
  const a = g[ra + xa]! * (1 - tx) + g[ra + xb]! * tx;
  const b = g[rb + xa]! * (1 - tx) + g[rb + xb]! * tx;
  return a * (1 - tz) + b * tz;
}

const wx = new Float64Array(4);
const wz = new Float64Array(4);
function spline(t: number, o: Float64Array): void {
  const s = 1 - t;
  o[0] = (s * s * s) / 6;
  o[1] = (3 * t * t * t - 6 * t * t + 4) / 6;
  o[2] = (3 * s * s * s - 6 * s * s + 4) / 6;
  o[3] = (t * t * t) / 6;
}
/** Cubic B-spline sample: no creases along the grid. */
function sampleSmooth(g: Float32Array, w: number, h: number, per: number, x: number, z: number) {
  const fx = x * per - 0.5;
  const fz = Math.min(h - 1, Math.max(0, z * per - 0.5));
  const x0 = Math.floor(fx);
  const z0 = Math.floor(fz);
  spline(fx - x0, wx);
  spline(fz - z0, wz);
  let v = 0;
  for (let j = 0; j < 4; j++) {
    const r = Math.min(h - 1, Math.max(0, z0 - 1 + j)) * w;
    let row = 0;
    for (let i = 0; i < 4; i++) row += wx[i]! * g[r + ((((x0 - 1 + i) % w) + w) % w)]!;
    v += wz[j]! * row;
  }
  return v;
}

/** The shoreline at a point: above 0 land, below 0 sea, ±1 well clear of the shore. */
export function shoreAt(l: Landform, x: number, z: number): number {
  const fine = l.shore ? shoreLineAt(l.shore, x, z) : null;
  if (fine !== null) return fine;
  const v = sampleGrid(l.coast, l.cols * COAST_PER, l.rows * COAST_PER, COAST_PER, x, z);
  return (v - 128) / 127;
}

/**
 * Lays the finer shoreline over the coarse one, once the land is there (in steps, between which the
 * page can paint). Without it, in small tests, the coarse line says all.
 */
export function* fineShoreSteps(
  map: Pick<MapInput, 'shore' | 'sites'>,
  l: Landform,
): Generator<void, void> {
  if (!map.shore) return;
  const coarse = l.coast;
  const far = (x: number, z: number): number =>
    sampleGrid(coarse, l.cols * COAST_PER, l.rows * COAST_PER, COAST_PER, x, z);
  const shore = yield* shoreSteps(map.shore, far);
  dryTowns(shore, map.sites ?? [], (x, z) => far(x, z) < 128);
  l.shore = shore;
  yield;
  // The coarse line says the same as the fine one wherever there is one (round the towns it changed).
  coarsen(shore, l.coast, COAST_PER);
}

export function riverAt(l: Landform, x: number, z: number): number {
  return sampleGrid(l.river, l.cols * COAST_PER, l.rows * COAST_PER, COAST_PER, x, z) / 255;
}

/** The mountain tile's height around its usual level, at a point on the map. */
export function mountAt(l: Landform, x: number, z: number): number {
  const k = MOUNT_SIZE / MOUNT_TILES;
  const fx = (x + BEND.ax * Math.sin(z * BEND.fx)) * k - 0.5;
  const fz = (z + BEND.az * Math.sin(x * BEND.fz) + BEND.bz * Math.sin(x * BEND.gz)) * k - 0.5;
  const x0 = Math.floor(fx);
  const z0 = Math.floor(fz);
  const tx = fx - x0;
  const tz = fz - z0;
  const M = MOUNT_SIZE - 1;
  const at = (i: number, j: number) => l.mount[((z0 + j) & M) * MOUNT_SIZE + ((x0 + i) & M)]!;
  const a = at(0, 0) * (1 - tx) + at(1, 0) * tx;
  const b = at(0, 1) * (1 - tx) + at(1, 1) * tx;
  return (a * (1 - tz) + b * tz) / 255 - MOUNT_MEAN;
}

/** Height of the drawn ground (or sea floor, below 0) at a point. `detail` false: without ridges. */
export function landHeight(l: Landform, x: number, z: number, detail = true): number {
  const w = l.cols * l.per;
  const h = l.rows * l.per;
  const s = shoreAt(l, x, z);
  if (s < 0) {
    const d = sampleGrid(l.depth, w, h, l.per, x, z);
    return -0.004 - 0.03 * Math.min(1, -s / STRAND) - d * smooth(0.1, 0.95, -s);
  }
  const strand = 0.002 + 0.01 * Math.min(1, s / STRAND);
  const amp = (sampleGrid(l.amp, w, h, l.per, x, z) / 255) * AMP_MAX;
  // (Mountains and hills go down to the water's edge; low land rises slowly behind its strand.)
  const steep = smooth(0.12, 0.55, amp);
  const inland = smooth(STRAND * 0.5 * (1 - 0.85 * steep), 0.95 - 0.62 * steep, s);
  if (inland <= 0) return strand;
  let y = sampleSmooth(l.land, w, h, l.per, x, z);
  const rv = riverAt(l, x, z);
  // (A river in high mountains runs in a narrow gorge, in low country in a broad vale.)
  const bed = smooth(0.05 + 0.67 * Math.min(1, amp * 1.4), 0.75 + 0.2 * Math.min(1, amp * 1.4), rv);
  if (detail) {
    const m = amp > 0.002 ? mountAt(l, x, z) * amp : 0;
    if (l.fine) y += fineLift(l.fine, x, z, m, amp, bed);
    // Along a river the ground lies at the foot of the slopes, not on them.
    else if (amp > 0.002) y += m * (1 - bed) - amp * 0.16 * bed;
  }
  y -= bed * Math.min(0.05, y * 0.3);
  return strand + inland * Math.max(0.012, y - 0.012);
}

/**
 * The height of the ground as it is drawn close in, for all that stands on it. In the mountains the
 * mesh has one corner to each sample of the real relief and flat triangles between them
 * (buildChunkGeometry), and a tree or a road on the true curve would float or sink. `slope`, if given,
 * takes how the triangle rises there, per tile east and south (nought on gentle land).
 */
export function drawnHeight(l: Landform, x: number, z: number, slope?: [number, number]): number {
  if (!l.fine || !fineThere(l.fine, x, z)) {
    if (slope) slope[0] = slope[1] = 0;
    return landHeight(l, x, z);
  }
  const fx = x * FINE_PER - 0.5;
  const fz = z * FINE_PER - 0.5;
  const x0 = Math.floor(fx);
  const z0 = Math.floor(fz);
  const u = fx - x0;
  const v = fz - z0;
  const at = (i: number, j: number) =>
    landHeight(l, (x0 + i + 0.5) / FINE_PER, (z0 + j + 0.5) / FINE_PER);
  const b = at(1, 0);
  const c = at(0, 1);
  const first = u + v < 1;
  const a = first ? at(0, 0) : at(1, 1);
  if (slope) {
    slope[0] = (first ? b - a : a - c) * FINE_PER;
    slope[1] = (first ? c - a : a - b) * FINE_PER;
  }
  return first ? a * (1 - u - v) + b * u + c * v : a * (u + v - 1) + b * (1 - v) + c * (1 - u);
}
