/**
 * Heights for the 3D map (Phase 10; reshaped in Phase 18a). The relief bake stores one byte per
 * sample (see tools/bake-relief.ts); this turns it into world units, where one tile is one unit.
 * Heights are exaggerated, as campaign maps do, so that mountains read at a glance. The shape of
 * the coast, the mountains and the valleys is put together in landform.ts.
 */
import { atOnce, type MapInput } from '@anno/render';
import { AMP_MAX, COAST_PER, drawnHeight, MOUNT_SIZE, type Landform } from './landform.ts';
import { coneAt, CONES } from './cones.ts';
import { fineSteps, levelTowns, townLevel } from './fineRelief.ts';
import {
  buildRivers,
  RIVERS_AT_ONCE,
  riverSteps,
  stampFans,
  stampRivers,
  type River,
} from './riverNetwork.ts';

/** World units per metre above sea level (a 3,000 m range rises one tile). */
export const LAND_SCALE = 1 / 3000;
/** Lowest land stands this far above the water so coasts never flood. */
export const LAND_MIN = 0.025;
/** Sea floor in the deep ocean. */
export const SEA_DEPTH = 0.9;

export function decodeMetres(b: number): number {
  if (b >= 128) {
    const t = (b - 128) / 127;
    return t * t * 8900;
  }
  const t = (127 - b) / 127;
  return -t * t * 11000;
}

const WATER_KEYS = new Set(['deep_ocean', 'shallow_sea', 'coastal_water', 'lake']);

/** How far the river-cut detail rises, by terrain (in tiles, from ravine to ridge). */
const RELIEF: Record<string, number> = {
  hills: 0.34,
  mountains: 1.05,
  high_mountains: 1.45,
  tundra: 0.06,
  forest: 0.06,
  jungle: 0.06,
  grassland: 0.04,
  steppe: 0.05,
  plains: 0.03,
  desert: 0.07,
  ice: 0.12,
};

export interface HeightField {
  /** Samples per row and rows (relief grid). */
  w: number;
  h: number;
  per: number;
  /**
   * World-unit height per sample (water samples are below 0), only in small test fields without a
   * landform. (Speed pass 4: the real map worked out three million of these that nobody read.)
   */
  y?: Float32Array;
  /** The full shape of the land. */
  form?: Landform;
  /** The rivers as they run now, and the map's flags they were worked out from. */
  rivers?: River[];
  carved?: Uint8Array;
}

/** Box blur of a grid that wraps east–west, `rad` samples each way (running sums). */
export function boxBlur(src: Float32Array, w: number, h: number, rad: number): Float32Array {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const n = rad * 2 + 1;
  for (let y = 0; y < h; y++) {
    const r = y * w;
    let sum = 0;
    for (let d = -rad; d <= rad; d++) sum += src[r + ((d + w) % w)]!;
    for (let x = 0; x < w; x++) {
      tmp[r + x] = sum / n;
      // (Speed pass 4: the wrap is worked out only at the two ends of a row.)
      const add = x + rad + 1;
      const sub = x - rad;
      sum += src[r + (add < w ? add : add % w)]! - src[r + (sub >= 0 ? sub : (sub + w) % w)]!;
    }
  }
  // Row by row (in memory order): each column's running sum in one array.
  const col = new Float64Array(w);
  for (let d = -rad; d <= rad; d++) {
    const r = Math.min(h - 1, Math.max(0, d)) * w;
    for (let x = 0; x < w; x++) col[x]! += tmp[r + x]!;
  }
  for (let y = 0; y < h; y++) {
    const r = y * w;
    const add = Math.min(h - 1, y + rad + 1) * w;
    const sub = Math.max(0, y - rad) * w;
    for (let x = 0; x < w; x++) {
      out[r + x] = col[x]! / n;
      col[x]! += tmp[add + x]! - tmp[sub + x]!;
    }
  }
  return out;
}

/** The shoreline drawn from the tiles alone, when the baked one is missing (tests, old builds). */
function coastFromTiles(wet: Uint8Array, cols: number, rows: number): Uint8Array {
  const W = cols * COAST_PER;
  const out = new Uint8Array(W * rows * COAST_PER);
  const at = (c: number, r: number) =>
    wet[Math.min(rows - 1, Math.max(0, r)) * cols + ((c + cols) % cols)]! ? -1 : 1;
  for (let y = 0; y < rows * COAST_PER; y++)
    for (let x = 0; x < W; x++) {
      const tx = (x + 0.5) / COAST_PER - 0.5;
      const ty = (y + 0.5) / COAST_PER - 0.5;
      const c = Math.floor(tx);
      const r = Math.floor(ty);
      const u = tx - c;
      const v = ty - r;
      const s =
        (at(c, r) * (1 - u) + at(c + 1, r) * u) * (1 - v) +
        (at(c, r + 1) * (1 - u) + at(c + 1, r + 1) * u) * v;
      out[y * W + x] = Math.round(128 + s * 127);
    }
  return out;
}

/** Builds the land from the relief bytes, the drawn shoreline and the tiles. */
export function buildHeights(map: MapInput): HeightField {
  return atOnce(heightSteps(map));
}

/** The same in steps, between which the page can paint and answer clicks (speed pass 5). */
export function* heightSteps(map: MapInput): Generator<void, HeightField> {
  const { cols, rows } = map;
  const per = map.reliefPerTile ?? 2;
  const w = cols * per;
  const h = rows * per;
  const relief = map.relief;
  const wetKey = map.terrainKeys.map((k) => WATER_KEYS.has(k));
  const wet = new Uint8Array(cols * rows);
  for (let i = 0; i < wet.length; i++) wet[i] = wetKey[map.terrain[i]!] ? 1 : 0;
  let coast: Uint8Array;
  if (map.coast) {
    // 0–63 with the shore at 32, spread to bytes with the shore at 128.
    const lut = new Uint8Array(256);
    for (let i = 0; i < 64; i++)
      lut[i] = Math.max(0, Math.min(255, Math.round(128 + ((i - 32) / 31) * 127)));
    coast = new Uint8Array(map.coast.length);
    for (let i = 0; i < coast.length; i++) coast[i] = lut[map.coast[i]!]!;
  } else coast = coastFromTiles(wet, cols, rows);
  yield;

  // A town stands on dry ground out to its walls, however ragged the shore beside it.
  for (const t of map.sites ?? []) {
    const n = COAST_PER;
    for (let dz = -n; dz < 2 * n; dz++)
      for (let dx = -n; dx < 2 * n; dx++) {
        const ex = (dx + 0.5) / n - 0.5;
        const ez = (dz + 0.5) / n - 0.5;
        // (Uneven, each town in its own way, so a small island is not a disc.)
        const a = Math.atan2(ez, ex);
        const own = t.col * 1.7 + t.row * 2.3;
        const d =
          Math.hypot(ex, ez) - 0.13 * Math.sin(a * 2 + own) - 0.1 * Math.sin(a * 5 + own * 3);
        const v = 128 + Math.round(110 * Math.min(1, ((t.great ? 1.45 : 1.08) - d) * 2.2));
        const zz = t.row * n + dz;
        if (v <= 128 || zz < 0 || zz >= rows * n) continue;
        const i = zz * cols * n + ((t.col * n + dx + cols * n) % (cols * n));
        if (coast[i]! < v) coast[i] = v;
      }
  }

  // Elevation and depth as two sheets, each carried on under the other so they meet at the shore.
  const metres = new Float32Array(256);
  for (let b = 0; b < 256; b++) metres[b] = decodeMetres(b);
  const rough = new Float32Array(w * h);
  const landRaw = new Float32Array(w * h);
  const depthRaw = new Float32Array(w * h);
  const roughOf = map.terrainKeys.map((k) => RELIEF[k] ?? 0);
  const sheets = (sy: number) => {
    for (let sx = 0; sx < w; sx++) {
      const i = sy * w + sx;
      const t = Math.floor(sy / per) * cols + Math.floor(sx / per);
      const m = relief ? metres[relief[i]!]! : 0;
      landRaw[i] = LAND_MIN + Math.max(0, m) * LAND_SCALE;
      depthRaw[i] = wet[t] ? Math.sqrt(Math.max(0, -m) / 11000) * SEA_DEPTH : 0;
      rough[i] = roughOf[map.terrain[t]!]!;
    }
  };
  for (let sy = 0; sy < h; sy++) {
    sheets(sy);
    if (sy % 128 === 127) yield;
  }
  // (The great volcanoes are rock, whatever the tile under them is called.)
  if (map.fine)
    for (const k of CONES) {
      const [x, z] = coneAt(k).map((v) => v * per - 0.5) as [number, number];
      const R = (k.radius + 0.3) * per;
      for (let j = Math.ceil(z - R); j <= z + R; j++)
        for (let i = Math.ceil(x - R); i <= x + R; i++) {
          if (j < 0 || j >= h || Math.hypot(i - x, j - z) > R) continue;
          const o = j * w + ((i + w) % w);
          rough[o] = Math.max(rough[o]!, 1.15);
        }
    }
  const depth = boxBlur(depthRaw, w, h, 2);
  yield;
  const once = boxBlur(rough, w, h, 1);
  yield;
  const roughSoft = boxBlur(once, w, h, 1);
  yield;
  const land = landRaw;
  const amp = new Uint8Array(w * h);
  for (let i = 0; i < amp.length; i++)
    amp[i] = Math.min(255, Math.round((roughSoft[i]! / AMP_MAX) * 255));
  yield;
  // Towns stand on level ground: the slope eases to the height of the town's own spot.
  const centres = (map.sites ?? []).map((s) => {
    const x = (s.col + 0.5) * per;
    const z = (s.row + 0.5) * per;
    let sum = 0;
    let n = 0;
    for (let dz = -1; dz <= 0; dz++)
      for (let dx = -1; dx <= 0; dx++) {
        sum += landRaw[Math.min(h - 1, Math.max(0, z + dz)) * w + ((x + dx + w) % w)]!;
        n++;
      }
    return { x, z, y: sum / n, site: s };
  });
  for (const c of centres) {
    const R = 2.5 * per;
    for (let dz = -Math.ceil(R); dz <= R; dz++)
      for (let dx = -Math.ceil(R); dx <= R; dx++) {
        const e = townLevel(c.site, (dx + 0.5) / per, (dz + 0.5) / per);
        const zz = c.z + dz;
        if (e <= 0 || zz < 0 || zz >= h) continue;
        const i = zz * w + ((c.x + dx + w) % w);
        amp[i] = Math.round(amp[i]! * (1 - e));
        land[i] = land[i]! + (c.y - land[i]!) * e * 0.85;
      }
  }
  const fine = map.fine ? yield* fineSteps(map.fine) : undefined;
  if (fine) {
    levelTowns(fine, map.sites ?? []);
    yield;
  }
  const form: Landform = {
    cols,
    rows,
    land,
    depth,
    amp,
    coast,
    river: new Uint8Array(cols * rows * COAST_PER * COAST_PER),
    mount: map.mountains ?? new Uint8Array(MOUNT_SIZE * MOUNT_SIZE).fill(76),
    ...(fine ? { fine } : {}),
    per,
  };
  yield;
  // As `setRivers` does it. (From a copy of the flags: the game may change them between two steps.)
  const carved = map.flags.slice();
  const rivers = yield* riverSteps({ ...map, flags: carved });
  for (let i = 0; i < rivers.length; i += RIVERS_AT_ONCE) {
    stampRivers(rivers.slice(i, i + RIVERS_AT_ONCE), form);
    yield;
  }
  stampFans(form);
  return { w, h, per, form, carved, rivers };
}

/**
 * Works the rivers out from the map's flags again, with their valleys (a river changed course).
 * False when the flags are the ones they were worked out from, so nothing has changed (speed pass
 * 4: on opening, the rivers of the first year were carved twice).
 */
export function setRivers(map: MapInput, f: HeightField): boolean {
  const l = f.form;
  if (!l) return false;
  const was = f.carved;
  if (was && was.length === map.flags.length && was.every((v, i) => v === map.flags[i]))
    return false;
  f.carved = map.flags.slice();
  f.rivers = buildRivers(map);
  l.river.fill(0);
  stampRivers(f.rivers, l);
  stampFans(l);
  return true;
}

/** Height at a world point (x wraps east–west). */
export function heightAt(f: HeightField, x: number, z: number): number {
  if (f.form) return drawnHeight(f.form, x, z);
  const y = f.y!;
  const fx = x * f.per - 0.5;
  const fz = Math.min(f.h - 1, Math.max(0, z * f.per - 0.5));
  const x0 = Math.floor(fx);
  const z0 = Math.floor(fz);
  const tx = fx - x0;
  const tz = fz - z0;
  const z1 = Math.min(f.h - 1, z0 + 1);
  const xa = ((x0 % f.w) + f.w) % f.w;
  const xb = (xa + 1) % f.w;
  const a = y[z0 * f.w + xa]!;
  const b = y[z0 * f.w + xb]!;
  const c = y[z1 * f.w + xa]!;
  const d = y[z1 * f.w + xb]!;
  return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
}

/** Ground height for an object on a tile: never below the water surface. */
export function groundAt(f: HeightField, x: number, z: number): number {
  return Math.max(0, heightAt(f, x, z));
}
