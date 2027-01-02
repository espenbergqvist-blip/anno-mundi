/**
 * The finer relief (landscape job, January 2027): the real ridges and valleys that the smooth relief
 * (data/map/relief.bin.gz, 2 samples per tile edge) leaves out, at 8 samples per tile edge (about
 * 3.5 km), from the same elevation grid (`npx tsx tools/bake-relief-fine.ts`).
 *
 * Only the difference from the smooth relief is kept, as it is drawn (a cubic spline through its
 * samples, landform.ts), and only in blocks of 4 × 4 tiles where the ground is rugged; everywhere
 * else the difference is nought, and it fades to nought towards those places, so no edge shows.
 * The heights are used twice: for the shape of the ground (`fineAt`) and, as slopes and hollows, for
 * its light (`fineAtlasSteps`, `FINE_GLSL`). Display only: the tiles still decide every rule.
 *
 * Without three.js, so that the light can be worked out beside the page (fineAtlasWorker.ts).
 */
/** Samples per tile edge. */
export const FINE_PER = 8;
/** Tiles along the edge of a block, and samples. */
export const FINE_BLOCK = 4;
export const FINE_SIDE = FINE_PER * FINE_BLOCK;
const CELLS = FINE_SIDE * FINE_SIDE;
/** Metres for the largest code; the codes lie closer together near nought. */
const RANGE = 3000;
/** World units per metre: LAND_SCALE of heights.ts (which will read this file, not the reverse). */
const PER_METRE = 1 / 3000;
const MAGIC = [0x46, 0x52, 0x31]; // "FR1"
/** Bytes before the map of blocks: the mark, samples, tiles of a block, columns and rows. */
const HEAD = 9;

/** One signed byte for a difference in metres, and back. */
export function encodeFine(m: number): number {
  const a = Math.min(127, Math.round(127 * Math.pow(Math.abs(m) / RANGE, 2 / 3)));
  return m < 0 ? -a : a;
}
export function decodeFineMetres(q: number): number {
  return Math.sign(q) * Math.pow(Math.abs(q) / 127, 1.5) * RANGE;
}
/** World height by code (index: the code as an unsigned byte). */
const WORLD = Float32Array.from({ length: 256 }, (_, i) =>
  Math.max(-1, decodeFineMetres(i < 128 ? i : i - 256) * PER_METRE),
);

export interface FineRelief {
  /** Size of the map in tiles. */
  cols: number;
  rows: number;
  /** Per block of the map, row by row: 0 for none, otherwise its place in `data` plus one. */
  index: Uint16Array<ArrayBuffer>;
  /** The blocks' codes, FINE_SIDE × FINE_SIDE each. */
  data: Int8Array<ArrayBuffer>;
  /**
   * How far the valley floors lie below (0 or less) the smooth relief, in world units, per tile.
   * Rivers and towns stand at this height.
   */
  floor: Float32Array<ArrayBuffer>;
  /** In a land cut out for one town (`narrowFine`), per tile: whether the map has a block there. */
  tiles?: Uint8Array<ArrayBuffer>;
}

/** The guess from the samples left, above and above left: the same for packing and unpacking. */
const guess = (d: Int8Array, at: number, x: number, y: number): number => {
  if (!x) return y ? d[at - FINE_SIDE]! : 0;
  if (!y) return d[at - 1]!;
  return (3 * d[at - 1]! + 3 * d[at - FINE_SIDE]! - 2 * d[at - FINE_SIDE - 1]!) >> 2;
};

/** Packs the blocks for the file (before gzip); blocks that are all nought are left out. */
export function packFine(
  cols: number,
  rows: number,
  block: (bx: number, by: number) => Int8Array,
): Uint8Array {
  const nx = cols / FINE_BLOCK;
  const ny = rows / FINE_BLOCK;
  const head = new Uint8Array(HEAD + Math.ceil((nx * ny) / 8));
  head.set([...MAGIC, FINE_PER, FINE_BLOCK, cols >> 8, cols & 255, rows >> 8, rows & 255]);
  const parts: Uint8Array[] = [head];
  for (let by = 0, i = 0; by < ny; by++)
    for (let bx = 0; bx < nx; bx++, i++) {
      const q = block(bx, by);
      if (!q.some((v) => v)) continue;
      head[HEAD + (i >> 3)]! |= 1 << (i & 7);
      const e = new Uint8Array(CELLS);
      for (let y = 0, at = 0; y < FINE_SIDE; y++)
        for (let x = 0; x < FINE_SIDE; x++, at++) {
          // (Round the corner at 256, then folded so that small steps either way are small bytes.)
          const d = ((q[at]! - guess(q, at, x, y)) << 24) >> 24;
          e[at] = (d << 1) ^ (d >> 31);
        }
      parts.push(e);
    }
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** Reads the unpacked file (`fine.bin.gz`), in steps between which the page can paint. */
export function* fineSteps(bytes: Uint8Array): Generator<void, FineRelief> {
  if (
    MAGIC.some((v, i) => bytes[i] !== v) ||
    bytes[3] !== FINE_PER ||
    bytes[4] !== FINE_BLOCK ||
    bytes.length < HEAD
  )
    throw new Error('The finer relief is not in the form this version reads');
  const cols = bytes[5]! * 256 + bytes[6]!;
  const rows = bytes[7]! * 256 + bytes[8]!;
  const blocks = (cols / FINE_BLOCK) * (rows / FINE_BLOCK);
  const index = new Uint16Array(blocks);
  let n = 0;
  for (let i = 0; i < blocks; i++) if (bytes[HEAD + (i >> 3)]! & (1 << (i & 7))) index[i] = ++n;
  const from = HEAD + Math.ceil(blocks / 8);
  if (bytes.length !== from + n * CELLS) throw new Error('The finer relief is cut short');
  const data = new Int8Array(n * CELLS);
  for (let b = 0; b < n; b++) {
    let at = b * CELLS;
    for (let y = 0; y < FINE_SIDE; y++)
      for (let x = 0; x < FINE_SIDE; x++, at++) {
        const v = bytes[from + at]!;
        data[at] = guess(data, at, x, y) + ((v >> 1) ^ -(v & 1));
      }
    if (b % 400 === 399) yield;
  }
  const f: FineRelief = { cols, rows, index, data, floor: new Float32Array(cols * rows) };
  yield;
  yield* floors(f);
  return f;
}

/**
 * Valley floors: per tile a height well below its middle, softened. (Not the very lowest: a river in
 * a pit would be hidden behind its own banks at the camera's slant.)
 */
function* floors(f: FineRelief): Generator<void, void> {
  const { cols, rows } = f;
  const low = new Float32Array(cols * rows);
  const nx = cols / FINE_BLOCK;
  for (let r = 0; r < rows; r++) {
    if (r % 128 === 127) yield;
    for (let c = 0; c < cols; c++) {
      const s = f.index[Math.floor(r / FINE_BLOCK) * nx + Math.floor(c / FINE_BLOCK)]!;
      if (!s) continue;
      const at = (s - 1) * CELLS + ((r % FINE_BLOCK) * FINE_SIDE + (c % FINE_BLOCK)) * FINE_PER;
      let sum = 0;
      let sq = 0;
      for (let y = 0; y < FINE_PER; y++)
        for (let x = 0; x < FINE_PER; x++) {
          const v = WORLD[f.data[at + y * FINE_SIDE + x]! & 255]!;
          sum += v;
          sq += v * v;
        }
      const k = FINE_PER * FINE_PER;
      const mean = sum / k;
      low[r * cols + c] = Math.min(0, mean - 0.6 * Math.sqrt(Math.max(0, sq / k - mean * mean)));
    }
  }
  yield;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      let sum = 0;
      for (let j = -1; j <= 1; j++) {
        const q = Math.min(rows - 1, Math.max(0, r + j)) * cols;
        for (let i = -1; i <= 1; i++)
          sum += low[q + ((c + i + cols) % cols)]! * (2 - Math.abs(i)) * (2 - Math.abs(j));
      }
      f.floor[r * cols + c] = sum / 16;
    }
}

/** The code of one sample (x wraps east–west, z is held inside the map). */
function codeAt(f: FineRelief, x: number, z: number): number {
  const w = f.cols * FINE_PER;
  const xx = ((x % w) + w) % w;
  const zz = Math.min(f.rows * FINE_PER - 1, Math.max(0, z));
  const s =
    f.index[Math.floor(zz / FINE_SIDE) * (f.cols / FINE_BLOCK) + Math.floor(xx / FINE_SIDE)]!;
  return s ? f.data[(s - 1) * CELLS + (zz % FINE_SIDE) * FINE_SIDE + (xx % FINE_SIDE)]! : 0;
}

/** Whether the ground at a point has ridges and valleys of its own (its block is not left out). */
export function fineThere(f: FineRelief, x: number, z: number): boolean {
  const r = Math.min(f.rows - 1, Math.max(0, Math.floor(z)));
  const c = ((Math.floor(x) % f.cols) + f.cols) % f.cols;
  if (f.tiles) return f.tiles[r * f.cols + c]! > 0;
  return (
    f.index[Math.floor(r / FINE_BLOCK) * (f.cols / FINE_BLOCK) + Math.floor(c / FINE_BLOCK)]! > 0
  );
}

/** Height of the real ridges and valleys above the smooth relief at a point, in world units. */
export function fineAt(f: FineRelief, x: number, z: number): number {
  const fx = x * FINE_PER - 0.5;
  const fz = Math.min(f.rows * FINE_PER - 1, Math.max(0, z * FINE_PER - 0.5));
  const x0 = Math.floor(fx);
  const z0 = Math.floor(fz);
  const tx = fx - x0;
  const tz = fz - z0;
  const a = WORLD[codeAt(f, x0, z0) & 255]!;
  const b = WORLD[codeAt(f, x0 + 1, z0) & 255]!;
  const c = WORLD[codeAt(f, x0, z0 + 1) & 255]!;
  const d = WORLD[codeAt(f, x0 + 1, z0 + 1) & 255]!;
  return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
}

/** How far the valley floor lies below the smooth relief at a point (0 or less), in world units. */
export function floorAt(f: FineRelief, x: number, z: number): number {
  const fx = x - 0.5;
  const fz = Math.min(f.rows - 1, Math.max(0, z - 0.5));
  const x0 = Math.floor(fx);
  const z0 = Math.floor(fz);
  const tx = fx - x0;
  const tz = fz - z0;
  const a = ((x0 % f.cols) + f.cols) % f.cols;
  const b = a + 1 === f.cols ? 0 : a + 1;
  const r = z0 * f.cols;
  const q = Math.min(f.rows - 1, z0 + 1) * f.cols;
  return (
    (f.floor[r + a]! * (1 - tx) + f.floor[r + b]! * tx) * (1 - tz) +
    (f.floor[q + a]! * (1 - tx) + f.floor[q + b]! * tx) * tz
  );
}

/** No town's level ground reaches further than this from its middle part. */
const LEVEL_REACH = 1.19;
/**
 * How level the ground is at a place beside a town (1 level, 0 as it was), dx and dz tiles from its
 * middle. Level out to the walls and a little beyond; from there the slopes begin sooner on one side
 * and later on the other, each town in its own way, so that no round plate shows.
 */
export function townLevel(
  s: { col: number; row: number; great?: boolean },
  dx: number,
  dz: number,
): number {
  const d = Math.hypot(dx, dz) - (s.great ? 1.3 : 0.95);
  if (d <= 0) return 1;
  if (d >= LEVEL_REACH) return 0;
  const a = Math.atan2(dz, dx);
  const own = s.col * 1.7 + s.row * 2.3;
  const wide = 0.72 + 0.27 * Math.sin(a * 2 + own) + 0.2 * Math.sin(a * 3 - own * 1.9);
  const k = 1 - Math.min(1, d / wide);
  return k * k * (3 - 2 * k);
}

/**
 * Towns stand on level ground: round each the ridges and valleys ease to the height of its valley's
 * floor, over the very ring in which heights.ts levels the smooth relief. Once, before use.
 */
export function levelTowns(
  f: FineRelief,
  sites: readonly { col: number; row: number; great?: boolean }[],
): void {
  const nx = f.cols / FINE_BLOCK;
  const w = f.cols * FINE_PER;
  const h = f.rows * FINE_PER;
  const R = Math.ceil(2.5 * FINE_PER);
  // (Where a block is left out on one side, the ground there cannot move: the town keeps its height.)
  const whole = (s: { col: number; row: number }): boolean => {
    for (const dz of [-2, 2])
      for (const dx of [-2, 2]) {
        const r = Math.floor(Math.min(f.rows - 1, Math.max(0, s.row + dz)) / FINE_BLOCK);
        const c = Math.floor(((s.col + dx + f.cols) % f.cols) / FINE_BLOCK);
        if (!f.index[r * nx + c]) return false;
      }
    return true;
  };
  const at = sites.map((s) => (whole(s) ? floorAt(f, s.col + 0.5, s.row + 0.5) / PER_METRE : 0));
  sites.forEach((s, n) => {
    const x0 = (s.col + 0.5) * FINE_PER;
    const z0 = (s.row + 0.5) * FINE_PER;
    const most = ((s.great ? 1.3 : 0.95) + LEVEL_REACH) * FINE_PER;
    for (let dz = -R; dz < R; dz++) {
      const z = z0 + dz;
      if (z < 0 || z >= h || Math.abs(dz + 0.5) >= most) continue;
      const wide = Math.ceil(Math.sqrt(most * most - (dz + 0.5) * (dz + 0.5)));
      for (let dx = -Math.min(R, wide + 1); dx < Math.min(R, wide + 1); dx++) {
        const x = (x0 + dx + w) % w;
        const b = f.index[Math.floor(z / FINE_SIDE) * nx + Math.floor(x / FINE_SIDE)]!;
        if (!b) continue;
        const e = townLevel(s, (dx + 0.5) / FINE_PER, (dz + 0.5) / FINE_PER);
        if (e <= 0) continue;
        const i = (b - 1) * CELLS + (z % FINE_SIDE) * FINE_SIDE + (x % FINE_SIDE);
        const m = WORLD[f.data[i]! & 255]! / PER_METRE;
        f.data[i] = encodeFine(m + (at[n]! - m) * e);
      }
    }
  });
}

/**
 * How high the real ridges rise in the drawn ground, against their true height (LAND_SCALE). (Any
 * higher, and the ridges hide the valleys behind them at the camera's slant.)
 */
export const FINE_LIFT = 1;
/** How much of the repeated mountain tile (mountAt) is left beside them: gullies, not mountains. */
export const MOUNT_LEFT = 0.1;

/** The same for the light, close in only: from further off it would blur the real valleys. */
export const MOUNT_SHADE = 0.3;
/** Width of a pixel in tiles at which it begins to fade, and is gone. */
export const MOUNT_FADE: readonly [number, number] = [0.05, 0.1];
/** How much of a real slope the light is given (the smooth relief's own slopes: 2.6, relief.ts). */
export const FINE_SHADE = 1.9;
/** The steepest slope the light is given. */
export const SOFT = 3;

/**
 * What the ridges, the valleys and the repeated tile add to the smooth height at a point: for
 * `landHeight` in place of its own line for the mountain tile. `m` is `mountAt` times `amp`; `bed`
 * is 1 in a river's bed, where the ground lies on the valley's floor.
 */
export function fineLift(
  f: FineRelief,
  x: number,
  z: number,
  m: number,
  amp: number,
  bed: number,
): number {
  const open = bed < 1 ? fineAt(f, x, z) * FINE_LIFT + m * MOUNT_LEFT : 0;
  const low = bed > 0 ? floorAt(f, x, z) * FINE_LIFT - amp * 0.16 * MOUNT_LEFT : 0;
  return open * (1 - bed) + low * bed;
}

// ---- the land round one town, for the worker that builds towns (landPiece.ts) ----

/** An empty finer relief, `cols` tiles wide, with a place for every block (see NarrowLand). */
export function narrowFine(cols: number, rows: number): FineRelief {
  const blocks = (cols / FINE_BLOCK) * (rows / FINE_BLOCK);
  return {
    cols,
    rows,
    index: Uint16Array.from({ length: blocks }, (_, i) => i + 1),
    data: new Int8Array(blocks * CELLS),
    floor: new Float32Array(cols * rows),
    tiles: new Uint8Array(cols * rows),
  };
}
export interface FinePiece {
  top: number;
  /** Whether the map has a block there, per tile. */
  tiles: Uint8Array<ArrayBuffer>;
  /** Codes and floors of `side` × `side` tiles; columns keep their place modulo `side`. */
  codes: Int8Array<ArrayBuffer>;
  floor: Float32Array<ArrayBuffer>;
}
/** Cuts out `side` tiles square from a column (may lie past the date line) and a row. */
export function cutFine(f: FineRelief, left: number, top: number, side: number): FinePiece {
  const n = side * FINE_PER;
  const codes = new Int8Array(n * n);
  const floor = new Float32Array(side * side);
  const tiles = new Uint8Array(side * side);
  const mod = (a: number, m: number) => ((a % m) + m) % m;
  for (let z = 0; z < n; z++)
    for (let i = 0; i < n; i++) {
      const x = left * FINE_PER + i;
      codes[z * n + mod(x, n)] = codeAt(f, x, top * FINE_PER + z);
    }
  for (let z = 0; z < side; z++)
    for (let i = 0; i < side; i++) {
      const to = z * side + mod(left + i, side);
      floor[to] = f.floor[(top + z) * f.cols + mod(left + i, f.cols)]!;
      tiles[to] = fineThere(f, left + i, top + z) ? 1 : 0;
    }
  return { top, codes, floor, tiles };
}
/** Lays a piece into a narrow relief (`narrowFine`) as wide as the piece. */
export function layFine(f: FineRelief, p: FinePiece): void {
  const side = f.cols;
  const n = side * FINE_PER;
  for (let z = 0; z < n; z++) {
    const zz = p.top * FINE_PER + z;
    for (let x = 0; x < n; x += FINE_SIDE) {
      const b = Math.floor(zz / FINE_SIDE) * (side / FINE_BLOCK) + x / FINE_SIDE;
      const s = f.index[b]! - 1;
      f.data.set(
        p.codes.subarray(z * n + x, z * n + x + FINE_SIDE),
        s * CELLS + (zz % FINE_SIDE) * FINE_SIDE,
      );
    }
  }
  f.floor.set(p.floor, p.top * side);
  f.tiles?.set(p.tiles, p.top * side);
}

// ---- the light ----

/** A block on the graphics card has one sample of its neighbours all round. */
const CELL = FINE_SIDE + 2;
const ACROSS = 120;
/** Samples round a block that its slopes and hollows are worked out from. */
const PAD = 4;
const WIDE = FINE_SIDE + 2 * PAD;

/** A slope of any steepness in a byte, closest together where the ground is gentle. */
const slopeByte = (s: number): number => Math.round(128 + (s / (1 + Math.abs(s))) * 127);

/** The two levels of the picture that `fineAtlasSteps` makes. */
export interface FineAtlas {
  width: number;
  height: number;
  full: Uint8Array<ArrayBuffer>;
  half: Uint8Array<ArrayBuffer>;
}

/**
 * One picture for the ground's light: every block side by side, with a second, half-size level.
 * R, G: slope of the ridges and valleys east–west and north–south; B: how open the point lies
 * (255 open, lower in valleys); A: height above (over 128) or below the smooth relief, ±1 unit.
 * The first rows say where each block of the map lies. In steps.
 */
export function* fineAtlasSteps(
  f: Pick<FineRelief, 'cols' | 'rows' | 'index' | 'data'>,
): Generator<void, FineAtlas> {
  const n = f.data.length / CELLS;
  const nx = f.cols / FINE_BLOCK;
  const ny = f.rows / FINE_BLOCK;
  const W = ACROSS * CELL;
  const head = 2 * Math.ceil((nx * ny) / W / 2);
  const H = head + Math.max(1, Math.ceil(n / ACROSS)) * CELL;
  const out = new Uint8Array(W * H * 4);
  for (let i = 0; i < nx * ny; i++) {
    out[i * 4] = f.index[i]! & 255;
    out[i * 4 + 1] = f.index[i]! >> 8;
  }
  const g = new Float32Array(WIDE * WIDE);
  const codes = new Uint8Array(WIDE * WIDE);
  // (Heights come in 256 codes only: the byte of every slope between two of them is worked out once.)
  const slopes = new Uint8Array(65536);
  for (let a = 0, i = 0; a < 256; a++)
    for (let b = 0; b < 256; b++) slopes[i++] = slopeByte(((WORLD[a]! - WORLD[b]!) * FINE_PER) / 2);
  const heights = Uint8Array.from(WORLD, (v) => Math.round(128 + Math.min(1, v) * 127));
  const mid = new Float32Array(WIDE * WIDE);
  const soft = new Float32Array(WIDE * WIDE);
  /** Samples x0…x1 and z0…z1 (counted from the block's own first) out of one block into `g`. */
  const take = (bx: number, by: number, dx: number, dz: number): void => {
    const s = by + dz < 0 || by + dz >= ny ? 0 : f.index[(by + dz) * nx + ((bx + dx + nx) % nx)]!;
    const xa = dx < 0 ? 0 : dx ? PAD + FINE_SIDE : PAD;
    const xb = dx < 0 ? PAD : dx ? WIDE : PAD + FINE_SIDE;
    const za = dz < 0 ? 0 : dz ? PAD + FINE_SIDE : PAD;
    const zb = dz < 0 ? PAD : dz ? WIDE : PAD + FINE_SIDE;
    for (let z = za; z < zb; z++) {
      if (!s) {
        g.fill(0, z * WIDE + xa, z * WIDE + xb);
        codes.fill(0, z * WIDE + xa, z * WIDE + xb);
        continue;
      }
      const row = (s - 1) * CELLS + (z - PAD - dz * FINE_SIDE) * FINE_SIDE - PAD - dx * FINE_SIDE;
      for (let x = xa; x < xb; x++) {
        const code = f.data[row + x]! & 255;
        codes[z * WIDE + x] = code;
        g[z * WIDE + x] = WORLD[code]!;
      }
    }
  };
  const B = PAD - 1;
  const block = (bx: number, by: number, slot: number): void => {
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) take(bx, by, dx, dz);
    // The mean height round about (a square of 7 samples), in two passes.
    for (let z = 0; z < WIDE; z++) {
      let sum = 0;
      for (let x = 0; x < 2 * B; x++) sum += g[z * WIDE + x]!;
      for (let x = B; x < WIDE - B; x++) {
        sum += g[z * WIDE + x + B]!;
        mid[z * WIDE + x] = sum;
        sum -= g[z * WIDE + x - B]!;
      }
    }
    for (let x = B; x < WIDE - B; x++) {
      let sum = 0;
      for (let z = 0; z < 2 * B; z++) sum += mid[z * WIDE + x]!;
      for (let z = B; z < WIDE - B; z++) {
        sum += mid[(z + B) * WIDE + x]!;
        soft[z * WIDE + x] = sum / ((2 * B + 1) * (2 * B + 1));
        sum -= mid[(z - B) * WIDE + x]!;
      }
    }
    const ox = (slot % ACROSS) * CELL;
    const oz = head + Math.floor(slot / ACROSS) * CELL;
    for (let z = 0; z < CELL; z++)
      for (let x = 0; x < CELL; x++) {
        const i = (z + PAD - 1) * WIDE + x + PAD - 1;
        const o = ((oz + z) * W + ox + x) * 4;
        out[o] = slopes[(codes[i + 1]! << 8) | codes[i - 1]!]!;
        out[o + 1] = slopes[(codes[i + WIDE]! << 8) | codes[i - WIDE]!]!;
        const low = soft[i]! - g[i]!;
        out[o + 2] = low > 0 ? (0.5 + 255 / (1 + 2.2 * low)) | 0 : 255;
        out[o + 3] = heights[codes[i]!]!;
      }
  };
  for (let by = 0, i = 0; by < ny; by++) {
    for (let bx = 0; bx < nx; bx++, i++) {
      const s = f.index[i]!;
      if (s) block(bx, by, s - 1);
    }
    if (by % 3 === 2) yield;
  }
  // The half-size level. (A block's first sample there is the mean of its own edge and its
  // neighbour's, and so is the neighbour's last: the two meet without a seam.)
  const w = W / 2;
  const h = H / 2;
  const half = new Uint8Array(w * h * 4);
  for (let z = head / 2; z < h; z++) {
    for (let x = 0; x < w; x++) {
      const a = (2 * z * W + 2 * x) * 4;
      const b = a + W * 4;
      const o = (z * w + x) * 4;
      for (let k = 0; k < 4; k++)
        half[o + k] = (out[a + k]! + out[a + 4 + k]! + out[b + k]! + out[b + 4 + k]! + 2) >> 2;
    }
    if (z % 512 === 511) yield;
  }
  return { width: W, height: H, full: out, half };
}

/**
 * GLSL: `fineRelief(p, px)` gives the slope of the real ridges and valleys (xy, in the world's own
 * steepness), how open the point lies (z: 1 open, less in valleys) and its height above or below
 * the smooth relief (w, world units). `px` is the width of a pixel in tiles; where the ridges are
 * finer than that they fade out. Needs `uCols` and `uRows`.
 * `fineSlope` adds the slopes of the smooth relief (`base`), the ridges and the repeated tile for
 * the light, softened so that no slope is so steep that its light side turns dark.
 */
export const FINE_GLSL = /* glsl */ `
uniform sampler2D uFine;
vec4 fineRelief(vec2 p, float px) {
  float show = 1.0 - smoothstep(0.3, 0.7, px);
  if (show <= 0.0) return vec4(0.0, 0.0, 1.0, 0.0);
  vec2 q = vec2(mod(p.x, uCols), clamp(p.y, 0.0, uRows - 0.001));
  ivec2 b = ivec2(q / ${FINE_BLOCK.toFixed(1)});
  ivec2 size = textureSize(uFine, 0);
  int across = int(uCols) / ${FINE_BLOCK};
  int i = b.y * across + min(b.x, across - 1);
  vec2 e = texelFetch(uFine, ivec2(i % size.x, i / size.x), 0).rg;
  int slot = int(e.r * 255.0 + 0.5) + 256 * int(e.g * 255.0 + 0.5) - 1;
  if (slot < 0) return vec4(0.0, 0.0, 1.0, 0.0);
  int blocks = across * (int(uRows) / ${FINE_BLOCK});
  int head = 2 * ((blocks + 2 * size.x - 1) / (2 * size.x));
  vec2 at = vec2(ivec2(slot % ${ACROSS}, slot / ${ACROSS}) * ${CELL} + ivec2(1, head + 1));
  at += (q - vec2(b) * ${FINE_BLOCK.toFixed(1)}) * ${FINE_PER.toFixed(1)};
  vec4 t = textureLod(uFine, at / vec2(size), clamp(log2(px * ${(FINE_PER * 0.6).toFixed(1)}), 0.0, 1.0));
  vec2 s = clamp((t.xy * 255.0 - 128.0) / 127.0, -0.95, 0.95);
  return vec4(s / (1.0 - abs(s)) * show, mix(1.0, t.z, show), (t.w * 255.0 - 128.0) / 127.0 * show);
}
vec2 fineSlope(vec2 base, vec2 fine, vec2 mount, float px) {
  vec2 s = base + fine * ${FINE_SHADE.toFixed(2)}
    + mount * ${MOUNT_SHADE.toFixed(2)} * (1.0 - smoothstep(${MOUNT_FADE[0]}, ${MOUNT_FADE[1]}, px));
  return s / sqrt(1.0 + dot(s, s) / ${(SOFT * SOFT).toFixed(1)});
}
`;
