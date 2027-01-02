/**
 * What lies and grows where (landscape work, January 2027): one map that the ground's shader and the
 * woods (forests.ts) both read, so that they can never disagree.
 *
 * - `cover`, two samples to a tile: R wood (the share of the ground hidden under trees), G dryness
 *   (0 lush, 1 desert), B above 128 sand sea, below it the nearness of a town (`townNear`), A real
 *   height (255 = METRES_MAX).
 * - `clime`, one sample to a tile, eight sheets: the open ground in the local spring, summer, autumn
 *   and winter, then the woods in the same four (landPalette.ts). In the fourth number of the first
 *   five: where the trees end and where the snow never melts (255 = METRES_MAX), and the red, green
 *   and blue of the bare rock; in the sixth how the fields are laid out there (FARM, by 60), in the
 *   seventh the wood without the clearings round the towns, in the eighth how much is under the plough.
 *
 * (Before this the shader guessed sand, wood and grass from the ground's colour, so no colour could
 * be changed without moving the dunes and the woods.) Display only: what a tile is in the game, and
 * what a click means, stays with the tile.
 */
import * as THREE from 'three';
import { atOnce, type MapInput } from '@anno/render';
import { boxBlur, LAND_MIN, LAND_SCALE, type HeightField } from './heights.ts';
import { coneAt, CONES } from './cones.ts';
import { colorCache } from './groundColour.ts';
import { COAST_PER } from './landform.ts';
import {
  coverOf,
  drynessOf,
  farmOf,
  GROUND,
  groundOf,
  linear,
  placeReader,
  rockAt,
  sandAt,
  smooth,
  snowLine,
  tillOf,
  srgb,
  toLinear,
  treeLine,
  WOOD,
  woodOf,
  type Place,
} from './landPalette.ts';

export const METRES_MAX = 6000;
/** Towns are felt this far from their walls (tiles). */
export const TOWN_REACH = 2.4;
const INSIDE = 0.5;
/** The nearness that stands for the wall itself. */
export const AT_WALL = TOWN_REACH / (TOWN_REACH + INSIDE);
/** How near a place is to a town: 1 in its middle, AT_WALL at the walls, 0 beyond TOWN_REACH. */
export const townNear = (fromWall: number): number =>
  Math.min(1, Math.max(0, (TOWN_REACH - fromWall) / (TOWN_REACH + INSIDE)));
/** Walls stand so far from the middle of a town (by its size, 1 to 6), in tiles. */
const WALLS = [0.36, 0.46, 0.6, 0.76, 0.93, 1.08];

/** Sheets of `clime`: four seasons of the open ground, four of the woods. */
export const SHEETS = 8;

export interface LandCover {
  /** Samples across and down, and to a tile (the relief's own grid). */
  w: number;
  h: number;
  per: number;
  cols: number;
  rows: number;
  cover: Uint8Array<ArrayBuffer>;
  clime: Uint8Array<ArrayBuffer>;
}

const cache = new WeakMap<HeightField, LandCover>();
/** The cover of a land, once worked out (or now, in one piece). */
export function landCover(map: MapInput, f: HeightField): LandCover {
  return cache.get(f) ?? atOnce(coverSteps(map, f));
}

const WET = new Set(['deep_ocean', 'shallow_sea', 'coastal_water', 'lake']);
const palette = <K extends string>(p: Record<K, readonly string[]>) =>
  new Map(
    (Object.keys(p) as K[]).map((k) => [k, Float32Array.from(p[k].flatMap((hex) => linear(hex)))]),
  );

/**
 * The cover as the page loads it (cover.bin.gz, `npm run bake-cover`): working it out took a slow
 * computer six seconds of its start. The numbers of one kind stand together, which packs best.
 */
const MAGIC = [0x43, 0x56, 0x31]; // "CV1"
export function packCover(c: LandCover): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(MAGIC.length + c.clime.length + c.cover.length);
  out.set(MAGIC);
  let at = MAGIC.length;
  for (const list of [c.clime, c.cover])
    for (let k = 0; k < 4; k++) for (let i = k; i < list.length; i += 4) out[at++] = list[i]!;
  return out;
}
/** Null for a file that does not fit this map. */
function* unpackCover(
  bytes: Uint8Array,
  climes: number,
  covers: number,
): Generator<void, Pick<LandCover, 'cover' | 'clime'> | null> {
  if (bytes.length !== MAGIC.length + climes + covers || MAGIC.some((m, i) => bytes[i] !== m))
    return null;
  let at = MAGIC.length;
  const lists: Uint8Array<ArrayBuffer>[] = [];
  for (const n of [climes, covers]) {
    const list = new Uint8Array(n);
    for (let k = 0; k < 4; k++) {
      for (let i = k; i < n; i += 4) list[i] = bytes[at++]!;
      yield;
    }
    lists.push(list);
  }
  return { clime: lists[0]!, cover: lists[1]! };
}

/** What stands on the land takes the colour of the open ground in summer (groundColour.ts). */
function* ownColours(clime: Uint8Array, map: MapInput, f: HeightField): Generator<void, void> {
  const { cols, rows } = map;
  const { per, w, h } = f;
  const own = new Float32Array(w * h * 3);
  const summer = clime.subarray(cols * rows * 4, cols * rows * 8);
  const light = Float32Array.from({ length: 256 }, (_, i) => toLinear(i));
  // (Where each sample lies between its two columns of tiles: the same in every row.)
  const left = new Uint16Array(w);
  const right = new Uint16Array(w);
  const share = new Float32Array(w);
  for (let sx = 0; sx < w; sx++) {
    const fx = (sx + 0.5) / per - 0.5;
    const c = Math.floor(fx);
    left[sx] = ((c + cols) % cols) * 4;
    right[sx] = ((c + 1) % cols) * 4;
    share[sx] = fx - c;
  }
  const line = (sy: number) => {
    const fy = Math.min(rows - 1, Math.max(0, (sy + 0.5) / per - 0.5));
    const v = fy % 1;
    const r0 = Math.floor(fy) * cols * 4;
    const r1 = Math.min(rows - 1, Math.floor(fy) + 1) * cols * 4;
    for (let sx = 0; sx < w; sx++) {
      const p = r0 + left[sx]!;
      const q = r0 + right[sx]!;
      const r = r1 + left[sx]!;
      const s = r1 + right[sx]!;
      // (Out at sea there is none. No land is without green.)
      if (!(summer[p + 1]! | summer[q + 1]! | summer[r + 1]! | summer[s + 1]!)) continue;
      const u = share[sx]!;
      const o = (sy * w + sx) * 3;
      for (let k = 0; k < 3; k++)
        own[o + k] =
          (light[summer[p + k]!]! * (1 - u) + light[summer[q + k]!]! * u) * (1 - v) +
          (light[summer[r + k]!]! * (1 - u) + light[summer[s + k]!]! * u) * v;
    }
  };
  for (let sy = 0; sy < h; sy++) {
    line(sy);
    if (sy % 128 === 127) yield;
  }
  colorCache.set(f, own);
}

/** From the file, or else worked out: in steps, between which the page can paint and answer clicks. */
export function* coverSteps(map: MapInput, f: HeightField): Generator<void, LandCover> {
  const { cols, rows } = map;
  const { per, w, h } = f;
  const ready = map.cover && (yield* unpackCover(map.cover, cols * rows * 4 * SHEETS, w * h * 4));
  // (Unpacked, the file is of no more use: 35 MB.)
  if (ready) delete map.cover;
  const { cover, clime } = ready || (yield* workOut(map, f));
  yield* ownColours(clime, map, f);
  const out: LandCover = { w, h, per, cols, rows, cover, clime };
  cache.set(f, out);
  return out;
}

function* workOut(
  map: MapInput,
  f: HeightField,
): Generator<void, Pick<LandCover, 'cover' | 'clime'>> {
  const { cols, rows } = map;
  const { per, w, h } = f;
  const n = cols * rows;
  const land = f.form?.land ?? f.y!;
  const wet = map.terrainKeys.map((k) => WET.has(k));
  const grounds = palette(GROUND);
  const woods = palette(WOOD);
  const read = placeReader(map);
  const metresAt = (v: number) => Math.max(0, (v - LAND_MIN) / LAND_SCALE);
  // Each tile by itself: 24 numbers of colour, and how much they count (water does not).
  const colour: Float32Array[] = Array.from({ length: SHEETS * 3 }, () => new Float32Array(n));
  const counts = new Float32Array(n);
  const wood = new Float32Array(n);
  const dry = new Float32Array(n);
  const sand = new Float32Array(n);
  const on = new Float32Array(n);
  const farms = new Uint8Array(n);
  const till = new Float32Array(n);
  /** Tree line, snow line and the colour of the rock: what goes into the sheets' fourth numbers. */
  const high = Array.from({ length: 5 }, () => new Float32Array(n));
  const p: Place = { code: '', terrain: '', lat: 0, lon: 0, metres: 0 };
  const tile = (i: number, row: number) => {
    if (wet[map.terrain[i]!]) return;
    const c = i - row * cols;
    let m = 0;
    for (let y = 0; y < per; y++)
      for (let x = 0; x < per; x++) m += land[(row * per + y) * w + c * per + x]!;
    read(i, metresAt(m / (per * per)), p);
    on[i] = 1;
    wood[i] = coverOf(p);
    dry[i] = drynessOf(p);
    sand[i] = sandAt(p)[0];
    const farm = farmOf(p);
    farms[i] = farm * 60;
    till[i] = tillOf(p, farm);
    high[0]![i] = treeLine(p.lat, p.code) / METRES_MAX;
    high[1]![i] = snowLine(p.lat, p.code) / METRES_MAX;
    rockAt(p).forEach((v, j) => (high[2 + j]![i] = v));
    const mix = groundOf(p);
    let all = 0;
    for (const [, k] of mix) all += k;
    if (all <= 0) return;
    const damp = p.terrain === 'marsh' ? 0.8 : 1;
    counts[i] = 1;
    for (const [key, k] of mix) {
      const q = grounds.get(key)!;
      for (let j = 0; j < 12; j++) colour[j]![i]! += (q[j]! * k * damp) / all;
    }
    const trees = woodOf(p);
    all = 0;
    for (const [, k] of trees) all += k;
    for (const [key, k] of trees) {
      const q = woods.get(key)!;
      for (let j = 0; j < 12; j++) colour[12 + j]![i]! += (q[j]! * k) / all;
    }
    // Near the equator the year has no real dry season.
    const even = 0.5 * (1 - smooth(5, 9, Math.abs(p.lat)));
    if (even > 0)
      for (let j = 0; j < 3; j++)
        for (const s of [0, 12]) {
          const late = colour[s + 9 + j]!;
          late[i] = late[i]! * (1 - even) + colour[s + 3 + j]![i]! * even;
        }
  };
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) tile(r * cols + c, r);
    if (r % 24 === 23) yield;
  }
  // The great volcanoes stand out of their woods, and some are white on top (cones.ts). Their snow
  // line belongs to them alone; their height over the woods is added to the real height below.
  const lifts: { x: number; z: number; r: number; by: number }[] = [];
  if (f.form?.fine && cols === 1440)
    for (const k of CONES) {
      const [x, z] = coneAt(k);
      const c = Math.floor(z) * cols + Math.floor(x);
      const trees = high[0]![c]! * METRES_MAX;
      const s = Math.round((z + 1.1 * k.radius) * per) * w + Math.round(x * per);
      const foot = metresAt(
        Math.min(land[s]!, land[Math.round(z * per) * w + Math.round(x * per)]!),
      );
      // (Heights end at METRES_MAX here: a cone far above it is reckoned lower, as a whole, so
      // that the country's own snow line cuts it where it should. In the Andes cones were white to the
      // foot.)
      const over = Math.max(0, trees - foot - 3000 * k.rise * (1 - k.bare));
      const top = foot + over + 3000 * k.rise;
      const tall = top > METRES_MAX + 400;
      lifts.push({
        x,
        z,
        r: k.radius,
        by: tall ? high[1]![c]! * METRES_MAX + 3000 * k.rise * k.snow - top : over,
      });
      // (Without snow: so high that the top is bare ash and rock, but never white.)
      const white =
        trees +
        3000 * k.rise * (k.snow > 0 ? k.bare - k.snow : k.bare * 0.9) +
        (k.snow > 0 ? 0 : 250);
      if (tall) continue;
      for (let j = -3; j <= 3; j++)
        for (let i = -3; i <= 3; i++)
          if (on[c + j * cols + i]) high[1]![c + j * cols + i] = white / METRES_MAX;
    }
  // Climates run into each other over about a tile and a half; the shader lets the line wander.
  const shares = boxBlur(counts, cols, rows, 1);
  yield;
  // (The colours are carried a few tiles out to sea: the shader reads them up to two tiles aside, and
  // where there were none the coasts were black.)
  const known = Uint8Array.from(shares, (s) => (s > 0.001 ? 1 : 0));
  const carried: [to: number, from: number[]][] = [];
  for (let round = 0; round < 3; round++) {
    const from = carried.length;
    for (let i = 0; i < n; i++) {
      if (known[i]) continue;
      const row = Math.floor(i / cols);
      const c = i - row * cols;
      const beside = [row * cols + ((c + 1) % cols), row * cols + ((c + cols - 1) % cols)];
      if (row > 0) beside.push(i - cols);
      if (row < rows - 1) beside.push(i + cols);
      const good = beside.filter((k) => known[k]);
      if (good.length) carried.push([i, good]);
    }
    for (const [i] of carried.slice(from)) known[i] = 1;
  }
  yield;
  const clime = new Uint8Array(n * 4 * SHEETS).fill(255);
  const bytes = Uint8Array.from({ length: 4097 }, (_, i) => srgb(i / 4096));
  for (let j = 0; j < SHEETS * 3; j++) {
    const soft = boxBlur(colour[j]!, cols, rows, 1);
    colour[j] = soft;
    const sheet = Math.floor(j / 3) * n * 4 + (j % 3);
    for (let i = 0; i < n; i++) {
      const s = shares[i]!;
      if (s > 0.001) soft[i]! /= s;
    }
    for (const [i, from] of carried) {
      let sum = 0;
      for (const k of from) sum += soft[k]!;
      soft[i] = sum / from.length;
    }
    for (let i = 0; i < n; i++) {
      clime[sheet + i * 4] = bytes[Math.min(4096, Math.round(soft[i]! * 4096))]!;
    }
    yield;
  }
  const softly = (g: Float32Array) => boxBlur(boxBlur(g, cols, rows, 1), cols, rows, 1);
  const ons = softly(on);
  yield;
  for (const [sheet, g] of high.entries()) {
    const s = softly(g);
    const o = sheet * n * 4 + 3;
    for (let i = 0; i < n; i++) {
      const v = ons[i]! > 0.001 ? s[i]! / ons[i]! : 0.5;
      clime[o + i * 4] = sheet < 2 ? 255 * Math.min(1, v) : bytes[Math.round(v * 4096)]!;
    }
  }
  for (let i = 0; i < n; i++) clime[(5 * n + i) * 4 + 3] = farms[i]!;
  yield;
  const [woodS, dryS, sandS] = [wood, dry, sand].map((g) => {
    const s = softly(g);
    for (let i = 0; i < n; i++) if (ons[i]! > 0.001) s[i]! /= ons[i]!;
    return s;
  }) as [Float32Array, Float32Array, Float32Array];
  // (The woods without the clearings round the towns: from afar those would be stains.)
  for (let i = 0; i < n; i++) clime[(6 * n + i) * 4 + 3] = 255 * Math.min(1, woodS[i]!);
  const tilled = boxBlur(till, cols, rows, 1);
  for (let i = 0; i < n; i++)
    clime[(7 * n + i) * 4 + 3] =
      shares[i]! > 0.001 ? 255 * Math.min(1, tilled[i]! / shares[i]!) : 0;
  yield;
  // No wood inside the walls; around them it is cleared as far as the plough went, here more, there
  // less (no round plates).
  const open = new Float32Array(w * h).fill(1);
  const towns = new Float32Array(w * h);
  for (const t of map.sites ?? []) {
    // (On a small island the trees stay: there is no room for a clearing as wide as on the mainland.)
    let dry_ = 0;
    for (let j = -2; j <= 2; j++)
      for (let i = -2; i <= 2; i++)
        dry_ +=
          on[Math.min(rows - 1, Math.max(0, t.row + j)) * cols + ((t.col + i + cols) % cols)]!;
    const islet = dry_ < 11;
    const R = islet ? 1.25 : t.great ? 3.2 : 2.7;
    const wall = WALLS[Math.min(6, Math.max(1, t.tier ?? 2)) - 1]!;
    const [x0, z0] = [(t.col + 0.5) * per - 0.5, (t.row + 0.5) * per - 0.5];
    const far = Math.max(R, wall + TOWN_REACH) * per;
    for (let z = Math.ceil(z0 - far); z <= z0 + far; z++)
      for (let x = Math.ceil(x0 - far); x <= x0 + far; x++) {
        if (z < 0 || z >= h) continue;
        const i = z * w + ((x + w) % w);
        const d = Math.hypot(x - x0, z - z0) / per;
        const [px, pz] = [x / per, z / per];
        const ragged = vnoise(px * 0.8 + 7, pz * 0.8 + 7) * 0.6 + vnoise(px * 1.7, pz * 1.7) * 0.4;
        // (Long tongues of it along the lowlands, and the wood close by elsewhere: no discs.)
        const tongue =
          vnoise(px * 0.43 + 19, pz * 0.43 + 41) * 0.65 + vnoise(px * 1.3 + 3, pz * 1.3) * 0.35;
        const near = islet
          ? wall + 0.15 + (tongue - 0.5) * 0.3
          : Math.max(wall + 0.5, (t.great ? 1.35 : 1) + (tongue - 0.5) * 0.9);
        towns[i] = Math.max(towns[i]!, townNear(d - wall));
        open[i] = Math.min(
          open[i]!,
          smooth(near - 0.1, near + 0.35, d) *
            (0.45 + 0.55 * smooth(near, R, d + (ragged - 0.5) * 2 + (tongue - 0.5) * 2.4)),
        );
      }
  }
  yield;
  const cover = new Uint8Array(w * h * 4);
  const [river, coast] = [f.form?.river, f.form?.coast];
  const fine = COAST_PER / per;
  const W = cols * COAST_PER;
  // (Everywhere out at sea all of this is nought: two thirds of the world are passed over.)
  const empty = Uint8Array.from(woodS, (v, i) => (v || dryS[i] || sandS[i] ? 0 : 1));
  const row = (sy: number) => {
    const fy = Math.min(rows - 1, Math.max(0, (sy + 0.5) / per - 0.5));
    const r0 = Math.floor(fy);
    const v = fy % 1;
    const r1 = Math.min(rows - 1, r0 + 1);
    const cones = lifts.filter((k) => Math.abs((sy + 0.5) / per - k.z) < 1.5 * k.r);
    const north = (map.equatorRow - (sy + 0.5) / per) / 4;
    const poleward =
      Math.sign(north) * smooth(15, 30, Math.abs(north)) * (1 - smooth(48, 58, Math.abs(north)));
    for (let sx = 0; sx < w; sx++) {
      const fx = (sx + 0.5) / per - 0.5;
      const c0 = Math.floor(fx);
      const u = fx - c0;
      const a = (c0 + cols) % cols;
      const b = (c0 + 1) % cols;
      const i = sy * w + sx;
      const m = metresAt(land[i]!);
      if (
        empty[r0 * cols + a] &&
        empty[r0 * cols + b] &&
        empty[r1 * cols + a] &&
        empty[r1 * cols + b] &&
        !cones.length
      ) {
        cover[i * 4 + 2] = 128 - 127 * towns[i]!;
        cover[i * 4 + 3] = 255 * Math.min(1, m / METRES_MAX);
        continue;
      }
      const at = (g: Float32Array) =>
        (g[r0 * cols + a]! * (1 - u) + g[r0 * cols + b]! * u) * (1 - v) +
        (g[r1 * cols + a]! * (1 - u) + g[r1 * cols + b]! * u) * v;
      const d = at(dryS);
      let k = at(woodS);
      if (k > 0.005 || d > 0.3) {
        // Woods keep to the slopes that no plough wants, and in dry summers to their shady side.
        const gx =
          (land[sy * w + ((sx + 1) % w)]! - land[sy * w + ((sx + w - 1) % w)]!) * per * 0.5;
        const gz =
          (land[Math.min(h - 1, sy + 1) * w + sx]! - land[Math.max(0, sy - 1) * w + sx]!) *
          per *
          0.5;
        const lively = smooth(0.06, 0.2, k) * (1 - d);
        k +=
          lively *
          (0.28 * smooth(0.03, 0.14, Math.hypot(gx, gz)) +
            0.5 * poleward * Math.max(-0.3, Math.min(0.3, gz)));
        // Trees along the water: both banks green, in dry country as well.
        if (river) {
          const q = river[Math.floor((sy + 0.5) * fine) * W + Math.floor((sx + 0.5) * fine)]! / 255;
          // (In dry country only close to the water: further out they drew an olive rim round the belt.)
          const far = smooth(0.35, 0.7, d);
          if (q > 0.1)
            k +=
              smooth(0.15 + 0.25 * far, 0.55 + 0.3 * far, q) *
              0.3 *
              (1 - k) *
              smooth(0.02, 0.08, k + d * 0.1);
        }
        if (coast) {
          const s =
            (coast[Math.floor((sy + 0.5) * fine) * W + Math.floor((sx + 0.5) * fine)]! - 128) / 127;
          // (In the tropics the trees come down to the beach.)
          k *= Math.abs(north) < 24 ? smooth(0.04, 0.24, s) : smooth(0.1, 0.5, s);
        }
        k *= open[i]!;
      }
      cover[i * 4] = 255 * Math.min(1, Math.max(0, k));
      cover[i * 4 + 1] = 255 * d;
      // (No sand sea beside a town: there the wells are.)
      cover[i * 4 + 2] = 128 + 127 * (at(sandS) * (1 - towns[i]!) - towns[i]!);
      let up = m;
      for (const k of cones) {
        const d = Math.hypot((sx + 0.5) / per - k.x, (sy + 0.5) / per - k.z) / k.r;
        if (d >= 1.5) continue;
        const own = m + k.by * (1 - smooth(0.9, 1.5, d));
        up = k.by < 0 ? Math.min(up, own) : Math.max(up, own);
      }
      cover[i * 4 + 3] = 255 * Math.min(1, up / METRES_MAX);
    }
  };
  for (let sy = 0; sy < h; sy++) {
    row(sy);
    if (sy % 32 === 31) yield;
  }
  return { cover, clime };
}

export interface CoverTextures {
  uCover: { value: THREE.DataTexture };
  uClime: { value: THREE.DataArrayTexture };
}
export function coverTextures(c: LandCover): CoverTextures {
  const cover = new THREE.DataTexture(c.cover, c.w, c.h, THREE.RGBAFormat);
  cover.wrapS = THREE.RepeatWrapping;
  cover.magFilter = THREE.LinearFilter;
  cover.minFilter = THREE.LinearMipmapLinearFilter;
  cover.generateMipmaps = true;
  cover.needsUpdate = true;
  const clime = new THREE.DataArrayTexture(c.clime, c.cols, c.rows, SHEETS);
  clime.wrapS = THREE.RepeatWrapping;
  clime.magFilter = clime.minFilter = THREE.LinearFilter;
  clime.colorSpace = THREE.SRGBColorSpace;
  clime.needsUpdate = true;
  return { uCover: { value: cover }, uClime: { value: clime } };
}

const NOISE = 256;
let noise: Uint8Array<ArrayBuffer> | null = null;
/** The bytes of the tiling noise picture (fixed hash, so the ground looks the same every time). */
export function noiseBytes(): Uint8Array<ArrayBuffer> {
  if (noise) return noise;
  noise = new Uint8Array(NOISE * NOISE);
  for (let i = 0; i < NOISE * NOISE; i++) {
    let h = Math.imul(i ^ 0x27d4eb2d, 0x85ebca6b);
    h ^= h >>> 15;
    h = Math.imul(h, 0xc2b2ae35);
    noise[i] = (h ^ (h >>> 13)) & 255;
  }
  return noise;
}
/** The shader's `vnoise`, here. */
export function vnoise(x: number, z: number): number {
  const d = noiseBytes();
  const [x0, z0] = [Math.floor(x), Math.floor(z)];
  const [u, v] = [x - x0, z - z0];
  const M = NOISE - 1;
  const at = (i: number, j: number) => d[((z0 + j) & M) * NOISE + ((x0 + i) & M)]!;
  return (
    ((at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v) / 255
  );
}

/** Bilinear sample of one of the four numbers of the cover (0–1). */
export function coverAt(c: LandCover, x: number, z: number, channel: 0 | 1 | 2 | 3): number {
  const fx = x * c.per - 0.5;
  const fz = Math.min(c.h - 1, Math.max(0, z * c.per - 0.5));
  const [x0, z0] = [Math.floor(fx), Math.floor(fz)];
  const [u, v] = [fx - x0, fz - z0];
  const xa = ((x0 % c.w) + c.w) % c.w;
  const xb = (xa + 1) % c.w;
  const ra = z0 * c.w;
  const rb = Math.min(c.h - 1, z0 + 1) * c.w;
  const g = (i: number) => c.cover[i * 4 + channel]!;
  return (
    ((g(ra + xa) * (1 - u) + g(ra + xb) * u) * (1 - v) +
      (g(rb + xa) * (1 - u) + g(rb + xb) * u) * v) /
    255
  );
}

/** The waves that shape the woods: place across, place down, size. They add up to 1. */
const SHAPE = [
  [0.37, 11, 0.3],
  [0.95, 37, 0.35],
  [2.3, 5, 0.2],
  [5.1, 71, 0.15],
] as const;
/**
 * How thickly trees stand at a place (0–1). Where the climate is moist, woods are blocks with ragged
 * edges and clearings; where it is dry, trees stand apart. The shader has the same (`woodShare`).
 */
export function woodShare(x: number, z: number, wood: number, dry: number): number {
  let n = 0;
  for (const [f, o, k] of SHAPE) n += vnoise(x * f + o, z * f + o) * k;
  n = Math.min(1, Math.max(0, (n - 0.5) * 2 + 0.5));
  const block = Math.max(
    smooth(-0.11, 0.11, wood * 1.24 - 0.12 - n),
    copse(x, z) * smooth(0.02, 0.1, wood),
  );
  const apart = Math.min(1, wood * (0.35 + 1.3 * n));
  const k = smooth(0.15, 0.32, dry);
  return block * (1 - k) + apart * k;
}

/** Open farmland is not bare: small copses, and single trees between them (0–1). */
const copse = (x: number, z: number): number =>
  0.022 + 0.6 * smooth(0.75, 0.84, vnoise(x * 2.7 + 133, z * 2.7 + 133));

/** The noise without its corners, turned out of the map's own lines. */
export function roundNoise(x: number, z: number): number {
  const a = 0.79 * x + 0.61 * z;
  const b = 0.79 * z - 0.61 * x;
  const [i, j] = [Math.floor(a), Math.floor(b)];
  const [u, v] = [a - i, b - j];
  return vnoise(i + u * u * (3 - 2 * u), j + v * v * (3 - 2 * v));
}
/** The shader's `bits`: a chance number (0–1) for a place in a grid, in whole numbers. */
function bits(c: number, r: number, k: number): number {
  let h = Math.imul(c, 0x9e3779b1) ^ Math.imul(r, 0x85ebca77) ^ Math.imul(k, 0xc2b2ae3d);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return (Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 16) / 65535;
}
/** Main beds lie so far apart, and the side beds that run into them (tiles). */
const BEDS = 6.4;
const SIDE_BEDS = 2.3;
/**
 * The dry river beds of the deserts and the grassy gullies of the steppe (0–1): thin winding lines
 * that come and go. They are main beds side by side with side beds that run into them on a slant,
 * as water does: such lines can never close in a ring. The shader has the same.
 */
export function drainAt(x: number, z: number): number {
  const goes = smooth(0.34, 0.52, vnoise(x * 0.17 + 151, z * 0.17 + 151));
  if (goes <= 0) return 0;
  const way = (o: number): number =>
    4.4 * vnoise(x * 0.2 + o, z * 0.2 + o) +
    1.3 * vnoise(x * 0.61 + o, z * 0.61 + o) +
    0.16 * vnoise(x * 2.3 + o, z * 2.3 + o);
  const wx = x + way(11);
  const wz = z + way(83);
  const t = (wx * 0.89 - wz * 0.456) / BEDS;
  const k = Math.floor(t + 0.5);
  const d = (t - k) * BEDS;
  const off = Math.abs(d);
  const u = (wx * 0.456 + wz * 0.89 + off * 1.15) / SIDE_BEDS + bits(k, 0, 21);
  const j = Math.floor(u + 0.5);
  const reach = 0.2 + 2.7 * bits(k * 2 + (d > 0 ? 1 : 0), j, 22);
  const side = (Math.abs(u - j) * SIDE_BEDS) / 1.52;
  return (
    Math.max(
      1 - smooth(0.012, 0.012 + 0.05 * goes, off),
      0.8 *
        (1 - smooth(0.006, 0.006 + 0.032 * goes, side)) *
        (1 - smooth(reach * 0.55, reach, off)),
    ) * goes
  );
}

/** The real height where the trees end, at a place. */
export function treeLineAt(c: LandCover, x: number, z: number): number {
  const fx = x - 0.5;
  const fz = Math.min(c.rows - 1, Math.max(0, z - 0.5));
  const [x0, z0] = [Math.floor(fx), Math.floor(fz)];
  const [u, v] = [fx - x0, fz - z0];
  const xa = ((x0 % c.cols) + c.cols) % c.cols;
  const xb = (xa + 1) % c.cols;
  const zb = Math.min(c.rows - 1, z0 + 1);
  const g = (a: number, r: number) => c.clime[(r * c.cols + a) * 4 + 3]!;
  const t =
    (g(xa, z0) * (1 - u) + g(xb, z0) * u) * (1 - v) + (g(xa, zb) * (1 - u) + g(xb, zb) * u) * v;
  return (t / 255) * METRES_MAX;
}
/**
 * How well trees can stand at a place (0–1): not above the tree line, nor on a cliff. `above`: metres
 * above the tree line; `steep`: how far the drawn ground falls in one tile. The shader has the same.
 */
export const foothold = (above: number, steep: number): number =>
  (1 - smooth(-300, 120, above)) * (1 - smooth(1.5, 2.3, steep));

/**
 * Trees stand as near to a river as this (riverAt); a closed forest (jungle, taiga) comes right down
 * to the water, elsewhere there is a meadow between. The shader has the same.
 */
export const riverEdge = (wood: number): number => 0.9 + 0.07 * smooth(0.8, 0.95, wood);

/** Trees show up to this far from the camera, fewer and fewer from the nearer distance on. */
export const TREES_FULL = 16;
export const TREES_GONE = 64;
/** The share of the trees that is drawn so far from the camera. */
export const treesShown = (d: number): number =>
  (1 - Math.min(1, Math.max(0, (d - TREES_FULL) / (TREES_GONE - TREES_FULL)))) ** 2;

/** GLSL for the trees and the ground: how many trees show at a distance. */
export const SHOWN_GLSL = /* glsl */ `
float treesShown(float d) { float t = clamp((${TREES_GONE.toFixed(1)} - d) / ${(TREES_GONE - TREES_FULL).toFixed(1)}, 0.0, 1.0); return t * t; }
`;
const num = (v: number) => (Number.isInteger(v) ? v.toFixed(1) : String(v));
/**
 * GLSL: `climeAt(first, uv, lat)` the colour of the ground (first 0) or of the woods (4) in the
 * season there; `woodShare(p, wood, dry)` as above. Needs `vnoise` and `seasonHere` (seasons.ts).
 */
export const COVER_GLSL = /* glsl */ `
uniform sampler2D uCover;
uniform highp sampler2DArray uClime;
// A chance number (0-1) for a place in a grid, worked out in whole numbers: alike on every graphics
// chip, and far quicker than asking a picture for each.
uint mixed(ivec2 c, int k) {
  uint h = uint(c.x) * 0x9E3779B1u ^ uint(c.y) * 0x85EBCA77u ^ uint(k) * 0xC2B2AE3Du;
  h = (h ^ (h >> 15)) * 0x2C1B3C6Du;
  return (h ^ (h >> 12)) * 0x297A2D39u;
}
float bits(ivec2 c, int k) { return float(mixed(c, k) >> 16) / 65535.0; }
vec2 bits2(ivec2 c) { uint h = mixed(c, 1); return vec2(h >> 16, h & 0xFFFFu) / 65535.0; }
// (Turned out of the grid and eased between its samples, or hills and rock would look like brickwork.)
float roundNoise(vec2 p) {
  p = mat2(0.79, -0.61, 0.61, 0.79) * p;
  vec2 f = fract(p);
  return vnoise(floor(p) + f * f * (3.0 - 2.0 * f));
}
// Dry river beds in the desert, grassy gullies on the steppe (drainAt).
// (valley: the green meadows on both sides of a stream, wider further down.)
float drainAt(vec2 p, float px, out float valley) {
  valley = 0.0;
  float goes = smoothstep(0.34, 0.52, vnoise(p * 0.17 + 151.0));
  if (goes <= 0.0 || px > 0.12) return 0.0;
  vec2 w = p + 4.4 * vec2(vnoise(p * 0.2 + 11.0), vnoise(p * 0.2 + 83.0)) + 1.3 * vec2(vnoise(p * 0.61 + 11.0), vnoise(p * 0.61 + 83.0)) + 0.16 * vec2(vnoise(p * 2.3 + 11.0), vnoise(p * 2.3 + 83.0));
  float t = dot(w, vec2(0.89, -0.456)) / ${BEDS.toFixed(1)};
  float k = floor(t + 0.5);
  float d = (t - k) * ${BEDS.toFixed(1)}, off = abs(d);
  float u = (dot(w, vec2(0.456, 0.89)) + off * 1.15) / ${SIDE_BEDS.toFixed(1)} + bits(ivec2(int(k), 0), 21);
  float j = floor(u + 0.5);
  float reach = 0.2 + 2.7 * bits(ivec2(int(k) * 2 + (d > 0.0 ? 1 : 0), int(j)), 22);
  if (off < 0.46 && px < 0.12) valley = goes * (1.0 - smoothstep(0.02, 0.16 + 0.2 * goes, off + 0.16 * (vnoise(p * 3.1 + 70.0) - 0.5))) * (1.0 - smoothstep(0.06, 0.12, px));
  float side = abs(u - j) * ${(SIDE_BEDS / 1.52).toFixed(4)};
  return max(1.0 - smoothstep(0.012, 0.012 + 0.05 * goes + px * 0.5, off), 0.8 * (1.0 - smoothstep(0.006, 0.006 + 0.032 * goes + px * 0.5, side)) * (1.0 - smoothstep(reach * 0.55, reach, off)) * (1.0 - smoothstep(0.03, 0.06, px))) * goes * (1.0 - smoothstep(0.05, 0.12, px));
}
// The land under the colour of its realm or faith (owner: colour and strength). The land is calmed
// first: dark woods and pale fields made two colours of one realm.
vec3 tinted(vec3 c, vec4 owner, float cover, float on, float paper) {
  float calm = dot(c, vec3(0.3, 0.6, 0.1));
  vec3 quiet = mix(c, vec3(calm), 0.7) * mix(1.0, 0.17 / max(0.03, calm), 0.72);
  c = mix(c, quiet, owner.a * on * (1.0 - paper));
  return mix(c, owner.rgb, owner.a * (cover + 0.08 - 0.18 * paper) * on);
}
// Open dry land is a patchwork too: on the steppe and in the savanna taller and shorter, greener and
// strawier grass and bare places; in the desert darker gravel and paler clay. g: the dryness there.
vec3 openLand(vec3 c, vec2 p, float g, float px) {
  float grassy = smoothstep(0.1, 0.24, g) * (1.0 - smoothstep(0.55, 0.8, g));
  float stony = smoothstep(0.6, 0.85, g);
#ifdef PLAIN
  return c;
#endif
  if (grassy + stony < 0.01) return c;
  float small = 1.0 - smoothstep(0.03, 0.11, px);
  float a = roundNoise(p * 0.43 + 7.0) * 0.62 + mix(0.5, roundNoise(p * 1.37 + 31.0), 1.0 - smoothstep(0.1, 0.3, px)) * 0.26 + mix(0.5, vnoise(p * 5.3 + 3.0), small) * 0.12;
  float b = roundNoise(p * 0.71 + 90.0) * 0.55 + mix(0.5, roundNoise(p * 2.3 + 57.0), small) * 0.3 + mix(0.5, vnoise(p * 8.7 + 21.0), small) * 0.15;
  vec3 grass = mix(vec3(0.82, 0.94, 0.80), vec3(1.0), smoothstep(0.33, 0.47, a));
  grass = mix(grass, vec3(1.12, 1.07, 0.98), smoothstep(0.52, 0.66, a));
  grass *= mix(vec3(1.0), vec3(0.89, 0.95, 1.04), smoothstep(0.56, 0.66, b) * 0.8);
  grass = mix(grass, vec3(1.18, 1.06, 0.98), (1.0 - smoothstep(0.27, 0.37, b)) * 0.6);
  vec3 stones = mix(vec3(0.8, 0.77, 0.76), vec3(1.0), smoothstep(0.36, 0.5, a));
  stones = mix(stones, vec3(1.13, 1.12, 1.12), smoothstep(0.6, 0.68, b));
  // (From afar the small patches would be camouflage: wide soft ones take over.)
  float far = smoothstep(0.034, 0.072, px);
  if (far > 0.0) {
    float wide = roundNoise(p * 0.075 + 17.0) * 0.6 + vnoise(p * 0.19 + 61.0) * 0.4;
    stones = mix(stones, mix(vec3(0.88, 0.86, 0.85), vec3(1.07, 1.06, 1.05), smoothstep(0.3, 0.7, wide)), far);
    grass = mix(grass, vec3(1.0), far * 0.5);
  }
  return c * mix(vec3(1.0), grass, grassy) * mix(vec3(1.0), stones, stony);
}
vec3 climeAt(int first, vec2 uv, float lat) {
  vec4 w = seasonHere(lat);
  vec3 c = vec3(0.0);
  for (int k = 0; k < 4; k++) if (w[k] > 0.004) c += w[k] * textureLod(uClime, vec3(uv, float(first + k)), 0.0).rgb;
  return c;
}
// (copses: how much of them the ground shows; from afar they would be dark scraps. soft: 0 near, 1
// from afar, where no single trees are drawn: no small holes any more, and the edge is a wide one.)
float woodShare(vec2 p, float wood, float dry, float copses, float soft) {
  float n = ${SHAPE.slice(0, 2)
    .map(([f, o, k]) => `vnoise(p * ${num(f)} + ${num(o)}) * ${num(k)}`)
    .join(' + ')};
  n += soft < 1.0 ? mix(${SHAPE.slice(2)
    .map(([f, o, k]) => `vnoise(p * ${num(f)} + ${num(o)}) * ${num(k)}`)
    .join(
      ' + ',
    )}, ${num(SHAPE[2][2] + SHAPE[3][2])} * 0.5, soft) : ${num(SHAPE[2][2] + SHAPE[3][2])} * 0.5;
  n = clamp((n - 0.5) * 2.0 + 0.5, 0.0, 1.0);
  float copse = copses > 0.0 && wood > 0.02 && wood < 0.9 ? (0.022 + 0.6 * smoothstep(0.75, 0.84, vnoise(p * 2.7 + 133.0))) * copses : 0.0;
  float block = max(smoothstep(-0.11 - 0.2 * soft, 0.11 + 0.2 * soft, wood * 1.24 - 0.12 - n), copse * smoothstep(0.02, 0.1, wood));
  float apart = min(1.0, wood * (0.35 + 1.3 * n));
  return mix(block, apart, smoothstep(0.15, 0.32, dry));
}
float foothold(float above, float steep) {
  return (1.0 - smoothstep(-300.0, 120.0, above)) * (1.0 - smoothstep(1.5, 2.3, steep));
}
${SHOWN_GLSL}`;
