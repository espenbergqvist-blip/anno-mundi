/**
 * The political and faith colours of the 2D map: each claimed tile in its realm's or faith's colour,
 * painted in pieces of 64 × 64 tiles (Phase 12b: with a pattern over it in colour-blind mode).
 *
 * Speed pass 5: a town that changes hands changes one region, yet every piece in view was thrown
 * away and painted again, all in one picture. Now the new colours are held against the old: the same
 * colours do nothing, and otherwise only the pieces that hold a changed region are painted again.
 */
import { CHUNK } from './camera.ts';
import { PATTERN_COUNT, patternInk, patternMark } from './patterns.ts';
import type { MapInput } from './types.ts';

type Rgba = readonly [number, number, number, number];
/** How much the colours cover the ground, of 255. */
const TINT_ALPHA = 110;
/** `Tint.mark` of a region without a pattern. */
const PLAIN = 255;

/** The colours, ready to paint: per region index, whole pixels as one 32-bit number each. */
export interface Tint {
  /** The colour, or 0 where the region has none. */
  fill: Uint32Array;
  /** The number of its pattern (patterns.ts), or PLAIN, and the colour of the pattern's marks. */
  mark: Uint8Array;
  ink: Uint32Array;
  /** Whether any region carries a pattern: the pieces are then painted finer (tintScale). */
  patterned: boolean;
}

const bytes = new Uint8Array(4);
const word = new Uint32Array(bytes.buffer);
/** A pixel as one number, in the byte order of this computer (a picture keeps red, green, blue, cover). */
function pixel(c: Rgba): number {
  bytes.set(c);
  return word[0]!;
}

/** Takes a CSS colour (#rrggbb) and a pattern number per region index, null for none. */
export function packTint(
  colors: readonly (string | null)[],
  patterns: readonly (number | null)[] | null = null,
): Tint {
  const tint: Tint = {
    fill: new Uint32Array(colors.length),
    mark: new Uint8Array(colors.length).fill(PLAIN),
    ink: new Uint32Array(colors.length),
    patterned: false,
  };
  colors.forEach((c, i) => {
    if (!c) return;
    const v = parseInt(c.slice(1), 16);
    const rgba = [(v >> 16) & 255, (v >> 8) & 255, v & 255, TINT_ALPHA] as const;
    tint.fill[i] = pixel(rgba);
    const p = patterns?.[i] ?? null;
    if (p === null || p < 0 || p >= PATTERN_COUNT) return;
    tint.mark[i] = p;
    tint.ink[i] = pixel(patternInk(rgba));
  });
  tint.patterned = patterns?.some((p) => p !== null) ?? false;
  return tint;
}

/** The regions that are painted differently by the two. */
export function changedRegions(a: Tint, b: Tint): number[] {
  const out: number[] = [];
  for (let i = 0; i < Math.max(a.fill.length, b.fill.length); i++)
    if (
      (a.fill[i] ?? 0) !== (b.fill[i] ?? 0) ||
      (a.mark[i] ?? PLAIN) !== (b.mark[i] ?? PLAIN) ||
      (a.ink[i] ?? 0) !== (b.ink[i] ?? 0)
    )
      out.push(i);
  return out;
}

/** Pixels per tile at a zoom: fine marks near, tile-sized marks far out; one without patterns. */
export function tintScale(tint: Tint, ppt: number): number {
  if (!tint.patterned) return 1;
  return ppt >= 12 ? 4 : ppt >= 4 ? 2 : 1;
}

/** Pieces are numbered from the north-west, row by row. */
export const piecesAcross = (map: Pick<MapInput, 'cols'>) => Math.ceil(map.cols / CHUNK);

/** Which pieces each region lies in. */
export function piecesOfRegions(map: Pick<MapInput, 'cols' | 'rows' | 'region'>): number[][] {
  const across = piecesAcross(map);
  const out: number[][] = [];
  for (let piece = 0; piece < across * Math.ceil(map.rows / CHUNK); piece++) {
    const col0 = (piece % across) * CHUNK;
    const row0 = Math.floor(piece / across) * CHUNK;
    for (let row = row0; row < Math.min(row0 + CHUNK, map.rows); row++)
      for (let col = col0; col < Math.min(col0 + CHUNK, map.cols); col++) {
        const there = (out[map.region[row * map.cols + col]!] ??= []);
        if (there[there.length - 1] !== piece) there.push(piece);
      }
  }
  return out;
}

/** The patterns' marks, eight cells by eight (every pattern begins again after that). */
let marks: Uint8Array[] | null = null;
const marksOf = (p: number): Uint8Array => {
  marks ??= Array.from({ length: PATTERN_COUNT }, (_, n) =>
    Uint8Array.from({ length: 64 }, (_, i) => (patternMark(n, i & 7, i >> 3) ? 1 : 0)),
  );
  return marks[p]!;
};

/**
 * Writes one piece into `out` (empty pixels, `scale` × `scale` to a tile); false when no region in
 * it has a colour. The patterns run on unbroken from piece to piece.
 */
export function writeTint(
  out: Uint32Array,
  map: Pick<MapInput, 'cols' | 'rows' | 'region'>,
  piece: number,
  tint: Tint,
  scale: number,
): boolean {
  const across = piecesAcross(map);
  const col0 = (piece % across) * CHUNK;
  const row0 = Math.floor(piece / across) * CHUNK;
  const cols = Math.min(CHUNK, map.cols - col0);
  const rows = Math.min(CHUNK, map.rows - row0);
  const width = cols * scale;
  let any = false;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const region = map.region[(row0 + r) * map.cols + col0 + c]!;
      const fill = tint.fill[region];
      if (!fill) continue;
      any = true;
      const at = r * scale * width + c * scale;
      if (scale === 1 && tint.mark[region] === PLAIN) {
        out[at] = fill;
        continue;
      }
      const cells = tint.mark[region] === PLAIN ? null : marksOf(tint.mark[region]!);
      const ink = tint.ink[region]!;
      for (let y = 0; y < scale; y++) {
        const line = (((row0 + r) * scale + y) & 7) << 3;
        for (let x = 0; x < scale; x++)
          out[at + y * width + x] = cells?.[line | (((col0 + c) * scale + x) & 7)] ? ink : fill;
      }
    }
  return any;
}

/** A piece as a picture, painted into the one it had where that is given; null when it is empty. */
export function paintTint(
  map: MapInput,
  piece: number,
  tint: Tint,
  scale: number,
  into: HTMLCanvasElement | null = null,
): HTMLCanvasElement | null {
  const across = piecesAcross(map);
  const w = Math.min(CHUNK, map.cols - (piece % across) * CHUNK) * scale;
  const h = Math.min(CHUNK, map.rows - Math.floor(piece / across) * CHUNK) * scale;
  const img = new ImageData(w, h);
  if (!writeTint(new Uint32Array(img.data.buffer), map, piece, tint, scale)) return null;
  const canvas = into ?? document.createElement('canvas');
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  canvas.getContext('2d')!.putImageData(img, 0, 0);
  return canvas;
}

/** At least so many pieces are painted in one picture, */
const PIECES_AT_ONCE = 16;
/** all that are due within so many pictures, */
const PICTURES = 4;
/** and after so long (ms) whatever is left at once: a slow computer shows no half-old colours either. */
const PATIENCE_MS = 100;
/** Pieces kept that are out of view, times the pixels of a tile (64 of the finest: 17 MB). */
const KEEP = 1024;

/**
 * The painted pieces, and which of them still hold. `T` is what a piece is drawn from (a texture;
 * the tests keep plain pixels).
 */
export class TintPieces<T> {
  private tint: Tint | null = null;
  private readonly pieces = new Map<number, { made: T | null; scale: number; stale: boolean }>();
  private regions: number[][] | null = null;
  private readonly map: Pick<MapInput, 'cols' | 'rows' | 'region'>;
  /** Paints a piece, over what it was drawn from where that is of the same size; null: empty. */
  private readonly paint: (piece: number, tint: Tint, scale: number, old: T | null) => T | null;
  private readonly drop: (made: T) => void;
  /** Since when some pieces have been waiting (-1: none), and how many are painted in a picture. */
  private since = -1;
  private share = 0;

  constructor(
    map: Pick<MapInput, 'cols' | 'rows' | 'region'>,
    paint: (piece: number, tint: Tint, scale: number, old: T | null) => T | null,
    drop: (made: T) => void,
  ) {
    this.map = map;
    this.paint = paint;
    this.drop = drop;
  }

  /** The colours to show from now on (null: none). Returns whether that changes the picture. */
  tell(next: Tint | null): boolean {
    const before = this.tint;
    if (!before && !next) return false;
    this.tint = next;
    if (!next) return true;
    if (!before) {
      // (Switched off and on again before a picture was drawn: what is painted is of the old colours.)
      for (const p of this.pieces.values()) p.stale = true;
      return true;
    }
    const changed = changedRegions(before, next);
    // (Patterns on or off paint the pieces finer or coarser: `scale` then tells them apart.)
    if (!changed.length) return before.patterned !== next.patterned;
    this.regions ??= piecesOfRegions(this.map);
    for (const region of changed)
      for (const n of this.regions[region] ?? []) {
        const p = this.pieces.get(n);
        if (p) p.stale = true;
      }
    return true;
  }

  /**
   * Paints what is missing or no longer holds of the pieces in view (each once, the most important
   * first), a share of it if there is much; true when some are left for the next picture.
   */
  work(inView: readonly number[], ppt: number, now: number): boolean {
    const { tint, pieces } = this;
    if (!tint) {
      this.clear();
      return false;
    }
    const scale = tintScale(tint, ppt);
    const holds = (n: number) => {
      const p = pieces.get(n);
      return p !== undefined && !p.stale && p.scale === scale;
    };
    const due = inView.filter((n) => !holds(n));
    if (this.since < 0) {
      this.since = now;
      this.share = PIECES_AT_ONCE;
    }
    this.share = Math.max(this.share, Math.ceil(due.length / PICTURES));
    const count = now - this.since > PATIENCE_MS ? due.length : this.share;
    for (const n of due.slice(0, count)) {
      const p = pieces.get(n);
      const old = p?.scale === scale ? p.made : null;
      const made = this.paint(n, tint, scale, old);
      if (p?.made && p.made !== made) this.drop(p.made);
      pieces.set(n, { made, scale, stale: false });
    }
    if (due.length > count) return true;
    this.since = -1;
    // Out of view, only what still holds is kept, and not too much of it.
    const seen = new Set(inView);
    for (const [n, p] of pieces) {
      if (seen.has(n) || (holds(n) && pieces.size * scale * scale <= KEEP)) continue;
      if (p.made) this.drop(p.made);
      pieces.delete(n);
    }
    return false;
  }

  /** Lets go of every piece. */
  clear(): void {
    for (const p of this.pieces.values()) if (p.made) this.drop(p.made);
    this.pieces.clear();
    this.since = -1;
  }

  /** What a piece is drawn from; null when it is empty or not painted yet. */
  at(piece: number): T | null {
    return this.pieces.get(piece)?.made ?? null;
  }

  /** Pieces kept now (tests). */
  get size(): number {
    return this.pieces.size;
  }
}
