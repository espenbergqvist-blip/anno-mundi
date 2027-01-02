/**
 * The finer shoreline and the character of every coast and sea (landscape work, January 2027), as
 * `npm run bake-coast` packs them into assets/terrain/shore.bin.gz. Display only: which tile is
 * land or sea still comes from the tiles.
 *
 * - The line: 12 samples per tile edge (about 2.3 km), only in blocks of 2 × 2 tiles through which a
 *   shore runs. Each sample holds its distance from the line: 128 on it, 255 at SHORE_REACH tiles
 *   inland or more, 1 as far out at sea. Elsewhere the coarse line (coast.bin.gz) says enough.
 * - The kinds: eight numbers for every 2 × 2 tiles (see KIND), and the colour of the sea there at
 *   the shore, over the shelf and in the deep.
 */

/** Samples of the finer line per tile edge. */
export const SHORE_PER = 12;
/** Tiles along the edge of a block, and samples. */
export const SHORE_BLOCK = 2;
export const SHORE_SIDE = SHORE_PER * SHORE_BLOCK;
/** Samples of the neighbouring blocks kept round each block, for a smooth curve through them. */
export const SHORE_PAD = 2;
export const SHORE_CELL = SHORE_SIDE + 2 * SHORE_PAD;
/** The line's numbers run to this distance from it, in tiles. */
export const SHORE_REACH = 0.7;

/** What is known of each coast, 0–255 each. */
export const KIND = {
  /** Bare rock at the water: cliffs (255), rocky shores with pocket beaches (about 150). */
  rock: 0,
  /** Width of the strand, for 0 to 0.2 tiles. */
  sand: 1,
  /** Mud flats, marsh and mangroves. */
  mud: 2,
  /** Colour of the strand, from black volcanic sand by grey and gold to white coral and chalk. */
  tone: 3,
  /** Open water in so many directions: how hard the waves come in. */
  exposure: 4,
  /** A coral reef offshore. */
  reef: 5,
  /** Silt that a great river brings. */
  silt: 6,
  /** Cut by the ice sheets: dark, deep water close in, rounded grey rock. */
  ice: 7,
} as const;
export const KINDS = 8;
/** Three colours of three numbers. */
export const SEA_GRIDS = 9;

export interface ShoreData {
  /** Size of the map in tiles. */
  cols: number;
  rows: number;
  /** Per block of the map, row by row: 0 for none, otherwise its place in `data` plus one. */
  index: Uint16Array<ArrayBuffer>;
  /** The blocks with the samples round them, SHORE_CELL × SHORE_CELL each. */
  data: Uint8Array<ArrayBuffer>;
  /** KINDS grids of (cols / 2) × (rows / 2), one after the other; empty in a worker's piece. */
  kinds: Uint8Array;
  /** SEA_GRIDS grids of the same size: red, green and blue (square roots) of the three depths. */
  seas: Uint8Array;
}

const MAGIC = [0x53, 0x48, 0x31]; // "SH1"
const HEAD = 7;
const CELLS = SHORE_SIDE * SHORE_SIDE;

/** The guess from the samples left, above and above left: the same for packing and unpacking. */
const guess = (d: Uint8Array, at: number, x: number, y: number): number => {
  if (!x) return y ? d[at - SHORE_SIDE]! : 128;
  if (!y) return d[at - 1]!;
  return Math.max(0, Math.min(255, d[at - 1]! + d[at - SHORE_SIDE]! - d[at - SHORE_SIDE - 1]!));
};

/** Packs the blocks (by place, row by row) and the grids for the file, before gzip. */
export function packShore(
  cols: number,
  rows: number,
  blocks: ReadonlyMap<number, Uint8Array>,
  grids: readonly Uint8Array[],
): Uint8Array {
  const n = (cols / SHORE_BLOCK) * (rows / SHORE_BLOCK);
  const head = new Uint8Array(HEAD + Math.ceil(n / 8));
  head.set([...MAGIC, cols >> 8, cols & 255, rows >> 8, rows & 255]);
  const parts: Uint8Array[] = [head];
  for (const k of [...blocks.keys()].sort((a, b) => a - b)) {
    head[HEAD + (k >> 3)]! |= 1 << (k & 7);
    const d = blocks.get(k)!;
    const e = new Uint8Array(CELLS);
    for (let y = 0, at = 0; y < SHORE_SIDE; y++)
      for (let x = 0; x < SHORE_SIDE; x++, at++) e[at] = (d[at]! - guess(d, at, x, y)) & 255;
    parts.push(e);
  }
  // (Each grid as the steps from its left neighbour: it changes slowly.)
  for (const g of grids) parts.push(g.map((v, i) => (i ? (v - g[i - 1]!) & 255 : v)));
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

const round = (a: number, n: number): number => ((a % n) + n) % n;

/** Unpacks the file in steps, between which the page can paint. `far`: the coarse line elsewhere. */
export function* shoreSteps(
  bytes: Uint8Array,
  far: (x: number, z: number) => number,
): Generator<void, ShoreData> {
  if (MAGIC.some((m, i) => bytes[i] !== m)) throw new Error('not a shoreline file');
  const cols = bytes[3]! * 256 + bytes[4]!;
  const rows = bytes[5]! * 256 + bytes[6]!;
  const nx = cols / SHORE_BLOCK;
  const ny = rows / SHORE_BLOCK;
  const index = new Uint16Array(nx * ny);
  let count = 0;
  for (let i = 0; i < index.length; i++)
    if (bytes[HEAD + (i >> 3)]! & (1 << (i & 7))) index[i] = ++count;
  let at = HEAD + Math.ceil(index.length / 8);
  if (bytes.length !== at + count * CELLS + index.length * (KINDS + SEA_GRIDS))
    throw new Error('the shoreline file is cut short');
  const core = new Uint8Array(count * CELLS);
  for (let b = 0; b < count; b++) {
    const d = core.subarray(b * CELLS, (b + 1) * CELLS);
    for (let y = 0, i = 0; y < SHORE_SIDE; y++)
      for (let x = 0; x < SHORE_SIDE; x++, i++) d[i] = bytes[at++]! + guess(d, i, x, y);
    if (b % 2048 === 2047) yield;
  }
  const grids = bytes.slice(at);
  for (let g = 0; g < KINDS + SEA_GRIDS; g++)
    for (let i = g * index.length + 1; i < (g + 1) * index.length; i++) grids[i]! += grids[i - 1]!;
  yield;
  const data = new Uint8Array(count * SHORE_CELL * SHORE_CELL);
  /** A sample of the whole map, from whichever block holds it. */
  const sample = (x: number, y: number): number => {
    y = Math.min(rows * SHORE_PER - 1, Math.max(0, y));
    x = round(x, cols * SHORE_PER);
    const k = index[Math.floor(y / SHORE_SIDE) * nx + Math.floor(x / SHORE_SIDE)]!;
    if (!k) return far((x + 0.5) / SHORE_PER, (y + 0.5) / SHORE_PER);
    return core[(k - 1) * CELLS + (y % SHORE_SIDE) * SHORE_SIDE + (x % SHORE_SIDE)]!;
  };
  for (let i = 0, done = 0; i < index.length; i++) {
    const k = index[i]!;
    if (!k) continue;
    const to = (k - 1) * SHORE_CELL * SHORE_CELL;
    const x0 = (i % nx) * SHORE_SIDE - SHORE_PAD;
    const y0 = Math.floor(i / nx) * SHORE_SIDE - SHORE_PAD;
    for (let y = 0; y < SHORE_CELL; y++) {
      const inside = y >= SHORE_PAD && y < SHORE_PAD + SHORE_SIDE;
      for (let x = 0; x < SHORE_CELL; x++) {
        if (inside && x === SHORE_PAD) {
          const from = (k - 1) * CELLS + (y - SHORE_PAD) * SHORE_SIDE;
          data.set(core.subarray(from, from + SHORE_SIDE), to + y * SHORE_CELL + x);
          x += SHORE_SIDE - 1;
        } else data[to + y * SHORE_CELL + x] = sample(x0 + x, y0 + y);
      }
    }
    if (++done % 1024 === 0) yield;
  }
  return {
    cols,
    rows,
    index,
    data,
    kinds: grids.subarray(0, index.length * KINDS),
    seas: grids.subarray(index.length * KINDS),
  };
}

/** The finer line at a point (tiles): −1 … 1 within SHORE_REACH; null where only the coarse is. */
export function shoreLineAt(s: ShoreData, x: number, z: number): number | null {
  const nx = s.cols / SHORE_BLOCK;
  const bx = Math.floor(x / SHORE_BLOCK);
  const bz = Math.floor(z / SHORE_BLOCK);
  if (bz < 0 || bz >= s.rows / SHORE_BLOCK) return null;
  const k = s.index[bz * nx + round(bx, nx)]!;
  if (!k) return null;
  const fx = x * SHORE_PER - bx * SHORE_SIDE + SHORE_PAD - 0.5;
  const fz = z * SHORE_PER - bz * SHORE_SIDE + SHORE_PAD - 0.5;
  const x0 = Math.floor(fx);
  const z0 = Math.floor(fz);
  const tx = fx - x0;
  const tz = fz - z0;
  const i = (k - 1) * SHORE_CELL * SHORE_CELL + z0 * SHORE_CELL + x0;
  const d = s.data;
  const v =
    (d[i]! * (1 - tx) + d[i + 1]! * tx) * (1 - tz) +
    (d[i + SHORE_CELL]! * (1 - tx) + d[i + SHORE_CELL + 1]! * tx) * tz;
  return (v - 128) / 127;
}

/** One of the kinds (KIND) at a point, 0–1, blended between its samples. */
export function shoreKindAt(s: ShoreData, kind: number, x: number, z: number): number {
  const nx = s.cols / SHORE_BLOCK;
  const ny = s.rows / SHORE_BLOCK;
  const fx = x / SHORE_BLOCK - 0.5;
  const fz = Math.min(ny - 1, Math.max(0, z / SHORE_BLOCK - 0.5));
  const x0 = Math.floor(fx);
  const z0 = Math.floor(fz);
  const at = (i: number, j: number) =>
    s.kinds[kind * nx * ny + Math.min(ny - 1, z0 + j) * nx + round(x0 + i, nx)]!;
  const tx = fx - x0;
  const tz = fz - z0;
  return (
    ((at(0, 0) * (1 - tx) + at(1, 0) * tx) * (1 - tz) +
      (at(0, 1) * (1 - tx) + at(1, 1) * tx) * tz) /
    255
  );
}

/**
 * A town stands on dry ground out to its walls, however ragged the shore beside it: the same
 * uneven rounds that heights.ts lays into the coarse line.
 */
export function dryTowns(
  s: ShoreData,
  sites: readonly { col: number; row: number; great?: boolean }[],
  wet: (x: number, z: number) => boolean,
): void {
  const nx = s.cols / SHORE_BLOCK;
  const ny = s.rows / SHORE_BLOCK;
  const size = SHORE_CELL * SHORE_CELL;
  // (A round that reaches into a block without a shore gives it one: open sea but for the round.)
  const fresh: number[] = [];
  let count = s.data.length / size;
  for (const t of sites) {
    const far = (t.great ? 1.4 : 1.03) + 0.21 + SHORE_REACH;
    for (let bz = Math.floor((t.row + 0.5 - far) / 2); bz <= (t.row + 0.5 + far) / 2; bz++)
      for (let bx = Math.floor((t.col + 0.5 - far) / 2); bx <= (t.col + 0.5 + far) / 2; bx++) {
        if (bz < 0 || bz >= ny) continue;
        const b = bz * nx + round(bx, nx);
        if (s.index[b] || !wet(bx * SHORE_BLOCK + 1, bz * SHORE_BLOCK + 1)) continue;
        s.index[b] = ++count;
        fresh.push(b);
      }
  }
  if (fresh.length) {
    const data = new Uint8Array(count * size).fill(1);
    data.set(s.data);
    s.data = data;
  }
  for (const t of sites) {
    const own = t.col * 1.7 + t.row * 2.3;
    const wall = t.great ? 1.4 : 1.03;
    // (Further out the line says nothing of the round.)
    const reach = wall + 0.21 + SHORE_REACH * 1.02;
    for (let bz = Math.floor((t.row - 2) / 2); bz <= Math.floor((t.row + 3) / 2); bz++)
      for (let bx = Math.floor((t.col - 2) / 2); bx <= Math.floor((t.col + 3) / 2); bx++) {
        const k = bz >= 0 && bz < ny ? s.index[bz * nx + round(bx, nx)]! : 0;
        if (!k) continue;
        for (let j = 0; j < SHORE_CELL; j++) {
          const ez = bz * SHORE_BLOCK + (j - SHORE_PAD + 0.5) / SHORE_PER - t.row - 0.5;
          if (Math.abs(ez) > reach) continue;
          for (let i = 0; i < SHORE_CELL; i++) {
            const ex = bx * SHORE_BLOCK + (i - SHORE_PAD + 0.5) / SHORE_PER - t.col - 0.5;
            if (ex * ex + ez * ez > reach * reach) continue;
            const at = (k - 1) * SHORE_CELL * SHORE_CELL + j * SHORE_CELL + i;
            // (As far out as the round may reach at all, 0.21, it is land or as near already: most are.)
            const most = 129 + (127 * (wall + 0.21 - Math.sqrt(ex * ex + ez * ez))) / SHORE_REACH;
            if (most <= s.data[at]! || s.data[at] === 255) continue;
            const a = Math.atan2(ez, ex);
            const d =
              Math.hypot(ex, ez) -
              0.1 * Math.sin(a * 2 + own) -
              0.07 * Math.sin(a * 5 + own * 3) -
              0.04 * Math.sin(a * 11 + own * 5);
            // (The distance from the round's edge, as everywhere on this line.)
            const v = 128 + Math.round((127 * (wall - d)) / SHORE_REACH);
            if (v > s.data[at]!) s.data[at] = Math.min(255, v);
          }
        }
      }
  }
}

/** Takes the samples of the coarse line (`per` a tile) from the finer one, where that is. */
export function coarsen(s: ShoreData, coast: Uint8Array, per: number): void {
  const nx = s.cols / SHORE_BLOCK;
  const k = SHORE_PER / per;
  const n = SHORE_BLOCK * per;
  for (let b = 0; b < s.index.length; b++) {
    if (!s.index[b]) continue;
    const from = (s.index[b]! - 1) * SHORE_CELL * SHORE_CELL;
    const to = Math.floor(b / nx) * n * s.cols * per + (b % nx) * n;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++)
        coast[to + j * s.cols * per + i] =
          s.data[
            from + (SHORE_PAD + j * k + (k >> 1)) * SHORE_CELL + SHORE_PAD + i * k + (k >> 1)
          ]!;
  }
}
