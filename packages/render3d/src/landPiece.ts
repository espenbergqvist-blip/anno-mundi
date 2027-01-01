/**
 * Speed pass 5: the land round one town, for the worker that builds towns (townWorker.ts).
 *
 * The whole land is some 90 MB (heights, shore, rivers, ground colours), and a town reads no more of
 * it than five tiles round itself. So every order brings these few tiles along (30 KB). The worker
 * need not hold the land, nor hear of a river that changes its course.
 *
 * The worker lays them into a land of its own that is as high as the world but only PIECE tiles wide
 * and, like the world, comes round again. In it every tile keeps the row and the column it has on the
 * map, so heights.ts and landform.ts reckon with the true places and find the very same numbers: the
 * heights are those of the page to the last bit.
 */
import { colorCache } from './groundColour.ts';
import { cutFine, layFine, narrowFine, type FinePiece } from './fineRelief.ts';
import type { HeightField } from './heights.ts';
import { COAST_PER, MOUNT_SIZE } from './landform.ts';
import { SHORE_BLOCK, SHORE_CELL } from './shoreData.ts';

/** Tiles across a piece, and from top to bottom. */
export const PIECE = 16;
/** Its first column and row lie so many tiles before the town's own. */
const BEFORE = PIECE / 2 - 1;
/**
 * No further from the town than this, in tiles and in every direction, may a builder ask for the
 * height or the colour of the land: beyond lies, unmarked, what is left of other towns' pieces. (What
 * is asked for is blended from samples up to 1.5 tiles away.)
 */
export const PIECE_REACH = 5.5;

type Numbers = Uint8Array<ArrayBuffer> | Float32Array<ArrayBuffer>;

/** What is the same for every town. */
export interface LandBase {
  /** The page has the finer shoreline (shoreData.ts): then every piece brings its part of it. */
  shore?: boolean;
  /** The world's height in tiles, and samples to a tile. */
  rows: number;
  per: number;
  /** The mountain tile, which repeats over the world (none in small test fields). */
  mount: Uint8Array<ArrayBuffer> | null;
  /** The land has its real ridges and valleys (fineRelief.ts). */
  fine?: boolean;
}

/** The land round one town: each grid of the land, cut out (see `grids`). */
export interface LandPiece {
  /** Its first row on the map. */
  top: number;
  grids: (Numbers | null)[];
  fine: FinePiece | null;
  /** The blocks of the finer shoreline: for each its place in the narrow land, one after the other. */
  shore?: {
    at: Int32Array<ArrayBuffer>;
    has: Uint8Array<ArrayBuffer>;
    data: Uint8Array<ArrayBuffer>;
  };
}

/** Blocks of the finer shoreline across the narrow land, and the numbers of one. */
const ACROSS = PIECE / SHORE_BLOCK;
const BLOCK = SHORE_CELL * SHORE_CELL;

/** Cuts out the blocks of the finer shoreline that a builder may ask for. */
function cutShore(f: HeightField, col: number, row: number): LandPiece['shore'] {
  const s = f.form?.shore;
  if (!s) return undefined;
  const nx = s.cols / SHORE_BLOCK;
  const from = Math.floor((col - 6) / SHORE_BLOCK);
  const to = Math.floor((col + 7) / SHORE_BLOCK);
  const top = Math.max(0, Math.floor((row - 6) / SHORE_BLOCK));
  const end = Math.min(s.rows / SHORE_BLOCK - 1, Math.floor((row + 7) / SHORE_BLOCK));
  const n = (to - from + 1) * (end - top + 1);
  const at = new Int32Array(n);
  const has = new Uint8Array(n);
  const data = new Uint8Array(n * BLOCK);
  let i = 0;
  for (let bz = top; bz <= end; bz++)
    for (let bx = from; bx <= to; bx++, i++) {
      at[i] = bz * ACROSS + round(bx, ACROSS);
      const k = s.index[bz * nx + round(bx, nx)]!;
      if (!k) continue;
      has[i] = 1;
      data.set(s.data.subarray((k - 1) * BLOCK, k * BLOCK), i * BLOCK);
    }
  return { at, has, data };
}

/** The grids a town is built on: their samples to a tile, and the numbers of each sample. */
function grids(
  f: HeightField,
): [grid: Uint8Array | Float32Array | undefined, per: number, k: number][] {
  const l = f.form;
  return [
    [l?.coast, COAST_PER, 1],
    [l?.river, COAST_PER, 1],
    [l?.land, f.per, 1],
    [l?.depth, f.per, 1],
    [l?.amp, f.per, 1],
    [f.y, f.per, 1],
    [colorCache.get(f), f.per, 3],
  ];
}

export function landBase(f: HeightField): LandBase {
  return {
    shore: Boolean(f.form?.shore),
    rows: f.h / f.per,
    per: f.per,
    mount: f.form ? new Uint8Array(f.form.mount.subarray(0, MOUNT_SIZE * MOUNT_SIZE)) : null,
    fine: Boolean(f.form?.fine),
  };
}

const round = (a: number, n: number): number => ((a % n) + n) % n;

/** Cuts out the land round a tile. */
export function cutLand(f: HeightField, col: number, row: number): LandPiece {
  const rows = f.h / f.per;
  const top = Math.max(0, Math.min(rows - PIECE, row - BEFORE));
  const shore = cutShore(f, col, row);
  return {
    top,
    fine: f.form?.fine ? cutFine(f.form.fine, col - BEFORE, top, PIECE) : null,
    ...(shore ? { shore } : {}),
    grids: grids(f).map(([grid, per, k]) => {
      if (!grid) return null;
      const n = PIECE * per;
      const w = (f.w / f.per) * per;
      const out =
        grid instanceof Uint8Array ? new Uint8Array(n * n * k) : new Float32Array(n * n * k);
      for (let i = 0; i < n; i++) {
        // (Counted on past the date line, a column keeps its place in the narrow land.)
        const x = (col - BEFORE) * per + i;
        const from = round(x, w);
        const to = round(x, n);
        for (let z = 0; z < n; z++)
          for (let j = 0; j < k; j++)
            out[(z * n + to) * k + j] = grid[((top * per + z) * w + from) * k + j]!;
      }
      return out;
    }),
  };
}

/** The buffers of a piece, to be handed over instead of copied. */
export const pieceBuffers = (p: LandPiece): ArrayBuffer[] => [
  ...p.grids.flatMap((g) => (g ? [g.buffer] : [])),
  ...(p.fine ? [p.fine.codes.buffer, p.fine.floor.buffer, p.fine.tiles.buffer] : []),
  ...(p.shore ? [p.shore.at.buffer, p.shore.has.buffer, p.shore.data.buffer] : []),
];

/** The worker's own land, as high as the world and PIECE tiles wide. */
export class NarrowLand {
  private readonly field: HeightField;
  private readonly colour: Float32Array<ArrayBuffer>;

  constructor(base: LandBase) {
    const { rows, per } = base;
    const [w, h] = [PIECE * per, rows * per];
    const shore = PIECE * COAST_PER * rows * COAST_PER;
    this.colour = new Float32Array(w * h * 3);
    this.field = {
      w,
      h,
      per,
      ...(base.mount
        ? {
            form: {
              cols: PIECE,
              rows,
              land: new Float32Array(w * h),
              depth: new Float32Array(w * h),
              amp: new Uint8Array(w * h),
              coast: new Uint8Array(shore),
              river: new Uint8Array(shore),
              mount: base.mount,
              ...(base.fine ? { fine: narrowFine(PIECE, rows) } : {}),
              per,
              ...(base.shore
                ? {
                    shore: {
                      cols: PIECE,
                      rows,
                      index: new Uint16Array((ACROSS * rows) / SHORE_BLOCK),
                      data: new Uint8Array(((ACROSS * rows) / SHORE_BLOCK) * BLOCK),
                      kinds: new Uint8Array(0),
                      seas: new Uint8Array(0),
                    },
                  }
                : {}),
            },
          }
        : { y: new Float32Array(w * h) }),
    };
  }

  /** Lays a town's piece of the land in its place. Good until the next is laid. */
  lay(p: LandPiece): HeightField {
    const f = this.field;
    if (p.grids.at(-1)) colorCache.set(f, this.colour);
    else colorCache.delete(f);
    grids(f).forEach(([grid, per, k], i) => {
      const cut = p.grids[i];
      if (grid && cut) grid.set(cut, p.top * per * PIECE * per * k);
    });
    if (f.form?.fine && p.fine) layFine(f.form.fine, p.fine);
    const line = f.form?.shore;
    if (line && p.shore)
      p.shore.at.forEach((to, i) => {
        line.index[to] = p.shore!.has[i] ? to + 1 : 0;
        if (p.shore!.has[i])
          line.data.set(p.shore!.data.subarray(i * BLOCK, (i + 1) * BLOCK), to * BLOCK);
      });
    return f;
  }
}
