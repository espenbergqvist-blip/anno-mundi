import { describe, expect, it } from 'vitest';
import { CHUNK } from './camera.ts';
import { patternInk, patternMark } from './patterns.ts';
import {
  changedRegions,
  packTint,
  piecesAcross,
  piecesOfRegions,
  TintPieces,
  tintScale,
  writeTint,
  type Tint,
} from './tint.ts';

let seed = 1;
const dice = (n: number) => (seed = (seed * 48271) % 2147483647) % n;

interface Ground {
  cols: number;
  rows: number;
  region: Uint16Array;
}
const REGIONS = 60;
/** Blocks of land of all sizes, sea (or more land) between them; the last pieces are narrower and lower. */
function ground(cols = 300, rows = 170, between = 0): Ground {
  const region = new Uint16Array(cols * rows).fill(between);
  for (let k = 0; k < 150; k++) {
    const [c0, r0, w, h] = [dice(cols), dice(rows), 1 + dice(50), 1 + dice(40)];
    const id = 1 + dice(REGIONS);
    for (let r = r0; r < Math.min(rows, r0 + h); r++)
      for (let c = c0; c < Math.min(cols, c0 + w); c++) region[r * cols + c] = id;
  }
  return { cols, rows, region };
}

type Colours = (string | null)[];
type Marks = (number | null)[];
const colour = () => `#${(dice(0x1000000) | 0x1000000).toString(16).slice(1)}`;
const colours = (): Colours =>
  Array.from({ length: REGIONS + 1 }, (_, i) =>
    i === 0 || (i > 1 && dice(6) === 0) ? null : colour(),
  );
const patterns = (): Marks =>
  Array.from({ length: REGIONS + 1 }, () => (dice(3) === 0 ? null : dice(8)));

/** The painting as it was until speed pass 5, word for word but for the canvas: a piece's bytes. */
function asBefore(
  map: Ground,
  wx: number,
  cy: number,
  regionColors: Colours,
  regionPatterns: Marks | null,
  scale: number,
): Uint8ClampedArray | null {
  type Rgba = readonly [number, number, number, number];
  const regionRgba = regionColors.map((c) => {
    if (!c) return null;
    const v = parseInt(c.slice(1), 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255, 110] as const;
  });
  const patterns = regionPatterns?.some((p) => p !== null)
    ? {
        region: [...regionPatterns],
        ink: regionRgba.map((c): Rgba | null => (c ? patternInk(c) : null)),
        scale,
      }
    : null;
  const col0 = wx * CHUNK;
  const row0 = cy * CHUNK;
  const cols = Math.min(CHUNK, map.cols - col0);
  const rows = Math.min(CHUNK, map.rows - row0);
  const s = patterns ? patterns.scale : 1;
  const w = cols * s;
  const data = new Uint8ClampedArray(w * rows * s * 4);
  let any = false;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const region = map.region[(row0 + r) * map.cols + col0 + c]!;
      const rgba = regionRgba[region];
      if (!rgba) continue;
      any = true;
      const p = patterns ? (patterns.region[region] ?? null) : null;
      const ink = patterns ? (patterns.ink[region] ?? rgba) : rgba;
      for (let y = 0; y < s; y++) {
        const gy = (row0 + r) * s + y;
        for (let x = 0; x < s; x++) {
          const mark = p !== null && patternMark(p, (col0 + c) * s + x, gy);
          data.set(mark ? ink : rgba, ((r * s + y) * w + c * s + x) * 4);
        }
      }
    }
  }
  return any ? data : null;
}
const pieceOf = (map: Ground, wx: number, cy: number) => cy * piecesAcross(map) + wx;
const everyPiece = (map: Ground) =>
  Array.from({ length: piecesAcross(map) * Math.ceil(map.rows / CHUNK) }, (_, i) => i);
const before = (map: Ground, n: number, c: Colours, p: Marks | null, ppt: number) =>
  asBefore(
    map,
    n % piecesAcross(map),
    Math.floor(n / piecesAcross(map)),
    c,
    p,
    ppt >= 12 ? 4 : ppt >= 4 ? 2 : 1,
  );
const bytesOf = (made: Uint32Array | null) =>
  made && Buffer.from(made.buffer, made.byteOffset, made.byteLength);
const same = (made: Uint32Array | null, want: Uint8ClampedArray | null) =>
  made === null || want === null
    ? made === want
    : bytesOf(made)!.equals(Buffer.from(want.buffer, want.byteOffset, want.byteLength));

/** The pieces kept as plain pixels, with a note of every one painted and let go. */
function book(map: Ground) {
  const painted: number[] = [];
  const alive = new Set<Uint32Array>();
  const pieces = new TintPieces<Uint32Array>(
    map,
    (n, tint, scale, old) => {
      painted.push(n);
      if (old && !alive.has(old)) throw new Error('painted over a piece that was let go');
      const w = Math.min(CHUNK, map.cols - (n % piecesAcross(map)) * CHUNK);
      const h = Math.min(CHUNK, map.rows - Math.floor(n / piecesAcross(map)) * CHUNK);
      const fresh = new Uint32Array(w * h * scale * scale);
      if (!writeTint(fresh, map, n, tint, scale)) return null;
      // Painted over the old one where there is one, as the map does with its canvas.
      const into = old ?? fresh;
      if (into.length !== fresh.length) throw new Error('painted over a piece of another size');
      into.set(fresh);
      alive.add(into);
      return into;
    },
    (made) => {
      if (!alive.delete(made)) throw new Error('let go twice');
    },
  );
  return { pieces, painted, alive };
}

describe('the realm and faith colours of the 2D map', { timeout: 60_000 }, () => {
  it('are painted to the byte as before: any land, colours, patterns and fineness', () => {
    for (let round = 0; round < 2; round++) {
      const map = ground();
      const c = colours();
      for (const p of [null, patterns()])
        for (const ppt of [2, 6, 20]) {
          const tint = packTint(c, p);
          const scale = tintScale(tint, ppt);
          expect(scale).toBe(p ? (ppt >= 12 ? 4 : ppt >= 4 ? 2 : 1) : 1);
          for (const n of everyPiece(map)) {
            const w = Math.min(CHUNK, map.cols - (n % piecesAcross(map)) * CHUNK);
            const h = Math.min(CHUNK, map.rows - Math.floor(n / piecesAcross(map)) * CHUNK);
            const out = new Uint32Array(w * h * scale * scale);
            const any = writeTint(out, map, n, tint, scale);
            expect(same(any ? out : null, before(map, n, c, p, ppt))).toBe(true);
          }
        }
    }
  });

  it('repainted only where they changed are what fresh ones are, whatever is told in between', () => {
    for (let round = 0; round < 3; round++) {
      const map = ground(150, 130);
      const all = everyPiece(map);
      const { pieces, alive } = book(map);
      let c: Colours | null = null;
      let p: Marks | null = null;
      let ppt = 6;
      let view = all;
      let now = 0;
      for (let step = 0; step < 40; step++) {
        const what = dice(10);
        if (what === 0) c = p = null;
        else if (what === 1 || !c) c = colours();
        else if (what < 5) {
          c = [...c];
          for (let k = 0; k <= dice(3); k++) c[1 + dice(REGIONS)] = dice(4) === 0 ? null : colour();
        } else if (what === 5) p = p ? null : patterns();
        else if (what === 6 && p) (p = [...p])[1 + dice(REGIONS)] = dice(8);
        else if (what === 7) ppt = [2, 6, 20][dice(3)]!;
        else if (what === 8) view = all.filter(() => dice(3) > 0);
        pieces.tell(c && packTint(c, p));
        // Often something else is told before the next picture is drawn, or while pieces are left.
        if (dice(3) === 0) continue;
        while (pieces.work(view, ppt, (now += dice(40))));
        for (const n of view) {
          const want = c && before(map, n, c, p, ppt);
          if (!same(pieces.at(n), want)) throw new Error(`piece ${n}, step ${step}`);
        }
      }
      // What is no longer shown was let go of, and nothing else.
      pieces.tell(null);
      pieces.work(view, ppt, now);
      expect(alive.size).toBe(0);
      expect(pieces.size).toBe(0);
    }
  });

  it('the same colours again do nothing; a town that changes hands repaints its own pieces', () => {
    const map = ground();
    const all = everyPiece(map);
    const { pieces, painted } = book(map);
    const c = colours();
    const p = patterns();
    expect(pieces.tell(null)).toBe(false);
    expect(pieces.tell(packTint(c, p))).toBe(true);
    pieces.work(all, 6, 0);
    expect([...painted].sort((a, b) => a - b)).toEqual(all);
    painted.length = 0;
    expect(pieces.tell(packTint([...c], [...p]))).toBe(false);
    pieces.work(all, 6, 20);
    expect(painted).toEqual([]);
    const region = 7;
    const holds = piecesOfRegions(map)[region]!;
    expect(holds.length).toBeGreaterThan(0);
    expect(holds.length).toBeLessThan(all.length);
    for (const next of [
      packTint(c.with(region, '#123456'), p),
      packTint(c.with(region, '#123456'), p.with(region, p[region] === 3 ? 4 : 3)),
      packTint(c.with(region, null), p.with(region, p[region] === 3 ? 4 : 3)),
    ]) {
      expect(pieces.tell(next)).toBe(true);
      pieces.work(all, 6, 40);
      expect([...painted].sort((a, b) => a - b)).toEqual(holds);
      painted.length = 0;
    }
  });

  it('each region is found in every piece it touches, and in no other', () => {
    const map = ground();
    const found = piecesOfRegions(map);
    const want: Set<number>[] = [];
    for (let i = 0; i < map.region.length; i++) {
      const row = Math.floor(i / map.cols);
      const col = i % map.cols;
      (want[map.region[i]!] ??= new Set()).add(
        pieceOf(map, Math.floor(col / CHUNK), Math.floor(row / CHUNK)),
      );
    }
    for (let r = 0; r <= REGIONS; r++)
      expect(found[r] ?? []).toEqual([...(want[r] ?? [])].sort((a, b) => a - b));
  });

  it('tells colours apart by fill, pattern and marks, also when one list is longer', () => {
    const a = packTint(['#ffffff', '#102030', null, '#405060'], [null, 1, 2, null]);
    const with4 = (c: Colours, p: Marks): Tint => packTint(c, p);
    expect(changedRegions(a, with4(['#ffffff', '#102030', null, '#405060'], [null, 1, 2, null]))).toEqual([]); // prettier-ignore
    // (A pattern on a region without a colour is not drawn.)
    expect(changedRegions(a, with4(['#ffffff', '#102030', null, '#405060'], [null, 1, 3, null]))).toEqual([]); // prettier-ignore
    expect(changedRegions(a, with4(['#ffffff', '#102031', null, '#405060'], [null, 1, 2, 5]))).toEqual([1, 3]); // prettier-ignore
    expect(changedRegions(a, with4(['#ffffff', '#102030'], [null, 1]))).toEqual([3]);
  });

  it('patterns that lie only where nothing is coloured still ask for the finer pieces', () => {
    const plain = packTint(['#ffffff', null]);
    const finer = packTint(['#ffffff', null], [null, 3]);
    expect(changedRegions(plain, finer)).toEqual([]);
    const { pieces } = book(ground());
    pieces.tell(plain);
    expect(pieces.tell(finer)).toBe(true);
    expect(pieces.tell(finer)).toBe(false);
  });

  it('much at once is spread over at most four pictures, the nearest first', () => {
    const map = ground(1440, 512, 1);
    const all = everyPiece(map);
    const near = [...all].sort((a, b) => Math.abs(a - 90) - Math.abs(b - 90));
    const { pieces, painted } = book(map);
    pieces.tell(packTint(colours()));
    const each: number[] = [];
    for (let picture = 0, left = true; left; picture++) {
      const had = painted.length;
      left = pieces.work(near, 2, picture * 16);
      each.push(painted.length - had);
    }
    expect(all).toHaveLength(184);
    expect(each).toEqual([46, 46, 46, 46]);
    expect(painted).toEqual(near);
    // A few are painted at once, as before.
    pieces.tell(packTint(colours()));
    expect(pieces.work(near.slice(0, 16), 2, 1000)).toBe(false);
  });

  it('a slow computer waits no longer than two pictures', () => {
    const map = ground(1440, 512, 1);
    const all = everyPiece(map);
    const { pieces, painted } = book(map);
    pieces.tell(packTint(colours()));
    expect(pieces.work(all, 2, 0)).toBe(true);
    expect(painted).toHaveLength(46);
    expect(pieces.work(all, 2, 250)).toBe(false);
    expect(painted).toHaveLength(184);
    // The patience begins anew with the next colours.
    pieces.tell(packTint(colours()));
    expect(pieces.work(all, 2, 300)).toBe(true);
    expect(painted).toHaveLength(184 + 46);
  });

  it('keeps pieces out of view while they hold, but not without end', () => {
    const map = ground(1440, 512, 1);
    const all = everyPiece(map);
    const { pieces, painted, alive } = book(map);
    const c = colours();
    const run = (view: number[], ppt: number) => {
      while (pieces.work(view, ppt, 0));
    };
    pieces.tell(packTint(c));
    run(all, 6);
    painted.length = 0;
    // Moving about with plain colours paints nothing twice.
    run([5], 6);
    run([100, 101], 6);
    run(all, 6);
    expect(painted).toEqual([]);
    // With the finest patterns only so many are kept; the piece in view is never let go.
    pieces.tell(packTint(c, patterns()));
    for (const n of all) {
      run([n], 20);
      expect(pieces.size).toBeLessThanOrEqual(65);
      expect(alive.size).toBeLessThanOrEqual(65);
      expect(same(pieces.at(n), null) || alive.has(pieces.at(n)!)).toBe(true);
    }
    // Coloured anew, a piece that is out of view is not kept in its old colours.
    pieces.tell(packTint(colours(), patterns()));
    run([3], 20);
    expect(pieces.size).toBe(1);
  });
});
