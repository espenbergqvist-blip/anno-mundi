import { describe, expect, it } from 'vitest';
import {
  bandOf,
  lettersOf,
  placeNames,
  realmNames,
  realmPieces,
  shownAt,
  type FitCache,
  type PlacedName,
  type PlaceLabel,
} from './mapNames.ts';
import { atOnce } from './pause.ts';
import { forgets } from './same.ts';

const COLS = 120;
const ROWS = 60;
/** Every letter 0.7 em wide, a space 0.3. */
const advance = (ch: string) => (ch === ' ' ? 0.3 : 0.7);

/** A map from rectangles: region number, column, row, width, height (columns wrap). */
function mapOf(...rects: [number, number, number, number, number][]) {
  const region = new Uint16Array(COLS * ROWS);
  for (const [r, c0, r0, w, h] of rects)
    for (let y = r0; y < r0 + h; y++)
      for (let x = c0; x < c0 + w; x++) region[y * COLS + ((x + COLS) % COLS)] = r;
  return { cols: COLS, rows: ROWS, region };
}
const NAMES = {
  a: { full: 'Kingdom of Alba', short: 'Alba' },
  b: { full: 'Bagan' },
};
const lay = (
  map: ReturnType<typeof mapOf>,
  realmOf: (string | null)[],
  sight: Uint8Array | null = null,
  cache?: FitCache,
) => atOnce(realmNames(map, { realmOf, names: NAMES }, sight, advance, cache));
const regionAt = (map: ReturnType<typeof mapOf>, x: number, y: number) =>
  map.region[Math.floor(y) * COLS + ((Math.floor(x) + COLS) % COLS)];

describe('names of realms (owner request, 31 December 2026)', () => {
  it('writes the name on the realm’s own land, from left to right', () => {
    const map = mapOf([1, 10, 10, 50, 14], [2, 60, 10, 30, 14]);
    const names = lay(map, [null, 'a', 'b']);
    expect(names.map((n) => n.id)).toEqual(['a', 'b']);
    for (const n of names) {
      const own = n.id === 'a' ? 1 : 2;
      for (const g of n.glyphs) expect(regionAt(map, g.x, g.y)).toBe(own);
      for (let i = 1; i < n.glyphs.length; i++)
        expect(n.glyphs[i]!.x).toBeGreaterThan(n.glyphs[i - 1]!.x);
      // The letters fit between the upper and the lower frontier.
      expect(n.size * 0.7).toBeLessThan(14);
    }
    expect(names[0]!.text).toBe('Kingdom of Alba');
  });

  it('uses the short name where the full one would be tiny, and none on a speck of land', () => {
    expect(lay(mapOf([1, 10, 10, 6, 6]), [null, 'a'])[0]?.text).toBe('Alba');
    expect(lay(mapOf([1, 10, 10, 1, 1]), [null, 'a'])).toEqual([]);
  });

  it('follows the direction of the land', () => {
    const map = mapOf(
      ...Array.from({ length: 30 }, (_, i): [number, number, number, number, number] => [
        1,
        10 + i,
        10 + i,
        9,
        9,
      ]),
    );
    const [n] = lay(map, [null, 'a']);
    expect(n!.glyphs[7]!.angle).toBeGreaterThan(0.3);
  });

  it('names a second large piece of land, but no exclave', () => {
    const big: [number, number, number, number, number] = [1, 5, 5, 30, 15];
    expect(lay(mapOf(big, [1, 60, 5, 25, 12]), [null, 'a'])).toHaveLength(2);
    expect(lay(mapOf(big, [1, 60, 5, 5, 5]), [null, 'a'])).toHaveLength(1);
  });

  it('keeps a realm together over a strait and over the edge of the map', () => {
    const strait = mapOf([1, 10, 10, 10, 10], [1, 22, 10, 10, 10]);
    expect(atOnce(realmPieces(strait, [null, 'a'], null)).get('a')).toHaveLength(1);
    const edge = mapOf([1, -10, 10, 20, 10]);
    const [n, ...more] = lay(edge, [null, 'a']);
    expect(more).toEqual([]);
    for (let i = 1; i < n!.glyphs.length; i++)
      expect(Math.abs(n!.glyphs[i]!.x - n!.glyphs[i - 1]!.x)).toBeLessThan(5);
  });

  it('never writes on ground that was never known, nor names who is not heard of', () => {
    const map = mapOf([1, 10, 10, 50, 14], [2, 60, 10, 30, 14]);
    const sight = new Uint8Array(COLS * ROWS);
    for (let i = 0; i < sight.length; i++) if (i % COLS >= 35) sight[i] = 2;
    const names = lay(map, [null, 'a', 'b'], sight);
    expect(names.map((n) => n.id)).toEqual(['a']);
    for (const g of names[0]!.glyphs) expect(g.x).toBeLessThan(35);
    expect(lay(map, [null, null, 'b']).map((n) => n.id)).toEqual(['b']);
  });

  it('works only on the realms whose land has changed', () => {
    const cache: FitCache = new Map();
    const before = lay(
      mapOf([1, 10, 10, 50, 14], [2, 60, 10, 30, 14]),
      [null, 'a', 'b'],
      null,
      cache,
    );
    const after = lay(
      mapOf([1, 10, 10, 50, 14], [2, 60, 10, 20, 14]),
      [null, 'a', 'b'],
      null,
      cache,
    );
    expect(after[0]).toBe(before[0]);
    expect(after[1]).not.toBe(before[1]);
    expect(cache.size).toBe(2);
  });

  it('fits no name twice when the work is begun anew before it is done', () => {
    const cache: FitCache = new Map();
    const map = mapOf([1, 10, 10, 50, 14], [2, 60, 10, 30, 14]);
    const realms = { realmOf: [null, 'a', 'b'], names: NAMES };
    // (Broken off at the second realm's name.)
    const broken = (ch: string) => {
      if (ch === 'B') throw new Error('broken off');
      return advance(ch);
    };
    expect(() => atOnce(realmNames(map, realms, null, broken, cache))).toThrow('broken off');
    const [kept] = cache.values();
    expect(kept?.id).toBe('a');
    expect(lay(map, realms.realmOf, null, cache)[0]).toBe(kept);
  });
});

describe('names of places', () => {
  const map = { cols: COLS, rows: ROWS };
  const place = (o: Partial<PlaceLabel>): PlaceLabel => ({
    id: 'x',
    name: 'North Sea',
    kind: 'sea',
    rank: 2,
    line: [
      [20, 30],
      [50, 30],
    ],
    ...o,
  });
  const put = (places: PlaceLabel[], realms: PlacedName[] = [], sight: Uint8Array | null = null) =>
    placeNames(map, places, realms, sight, advance);

  it('writes along the line, waters in their own hand', () => {
    const [sea, land] = put([
      place({}),
      place({
        id: 'y',
        name: 'Alps',
        kind: 'mountains',
        line: [
          [70, 10],
          [80, 20],
        ],
      }),
    ]);
    expect(sea!.style).toBe('water');
    for (const g of sea!.glyphs) expect(g.y).toBeCloseTo(30);
    expect(land!.style).toBe('land');
    expect(land!.glyphs[0]!.angle).toBeCloseTo(Math.PI / 4);
  });

  it('shows the names of a higher rank from further out', () => {
    const at = (rank: number) => put([place({ rank })])[0]!.band[0];
    expect(at(1)).toBeLessThan(at(2));
    expect(at(2)).toBeLessThan(at(3));
    expect(at(3)).toBeLessThan(at(4));
  });

  it('says nothing of a sea that was never known', () => {
    const sight = new Uint8Array(COLS * ROWS).fill(2);
    expect(put([place({})], [], sight)).toEqual([]);
    expect(put([place({})], [], sight.fill(0))).toHaveLength(1);
  });

  it('never writes over the edge of the known world', () => {
    const sight = new Uint8Array(COLS * ROWS);
    for (let i = 0; i < sight.length; i++) if (i % COLS >= 46) sight[i] = 2;
    for (const n of put([place({})], [], sight))
      for (const g of n.glyphs) expect(g.x + n.size / 2).toBeLessThan(46);
    // (No room for it: left out.)
    for (let i = 0; i < sight.length; i++) if (i % COLS >= 30) sight[i] = 2;
    expect(put([place({})], [], sight)).toEqual([]);
  });

  it('does not push a range into the sea to make room', () => {
    const terrain = new Uint8Array(COLS * ROWS);
    for (let i = 0; i < terrain.length; i++) terrain[i] = Math.floor(i / COLS) >= 31 ? 0 : 1;
    const wet = { ...map, terrain, terrainKeys: ['deep_ocean', 'mountains'] };
    const [other, range] = placeNames(
      wet,
      [
        place({ id: 'a', name: 'Plain', kind: 'region' }),
        place({ id: 'b', name: 'Range', kind: 'mountains' }),
      ],
      [],
      null,
      advance,
    );
    expect(other!.id).toBe('a');
    for (const g of range!.glyphs) expect(g.y).toBeLessThan(31);
  });

  it('keeps two names of the same kind well apart, or shows them one after the other', () => {
    const [a, b] = put([
      place({ id: 'a', name: 'Italy', kind: 'region' }),
      place({ id: 'b', name: 'Apennines', kind: 'mountains' }),
    ]);
    const least = Math.min(
      ...a!.glyphs.flatMap((g) => b!.glyphs.map((o) => Math.hypot(o.x - g.x, o.y - g.y))),
    );
    if (b!.band[0] < a!.band[3] * 0.9) expect(least).toBeGreaterThan(a!.size * 1.9);
  });

  it('gives way to a realm’s name: aside, or until that has gone', () => {
    const realm = lay(mapOf([1, 10, 20, 50, 20]), [null, 'a'])[0]!;
    const [n] = put([place({ kind: 'region', name: 'Lowlands' })], [realm]);
    const near = n!.glyphs.some((g) =>
      realm.glyphs.some((o) => Math.hypot(o.x - g.x, o.y - g.y) < realm.size * 0.4),
    );
    if (near) expect(n!.band[0]).toBeGreaterThan(realm.band[2]);
    // One that is called like the realm waits in any case.
    const twin = put([place({ kind: 'region', name: 'Alba', rank: 4 })], [realm])[0]!;
    expect(twin.band[0]).toBeGreaterThan(realm.band[2]);
  });

  it('sets a river’s name beside the water as it is drawn, and again along a long river', () => {
    const names = put(
      [
        place({
          kind: 'river',
          name: 'Nile',
          line: [
            [10, 30],
            [90, 30],
          ],
        }),
      ],
      [],
      null,
    );
    expect(names.length).toBeGreaterThan(1);
    const bent = placeNames(
      map,
      [place({ kind: 'river', name: 'Nile' })],
      [],
      null,
      advance,
      (x) => [x, 32],
    );
    for (const g of bent[0]!.glyphs) {
      expect(Math.abs(g.y - 32)).toBeGreaterThan(0.3);
      expect(Math.abs(g.y - 32)).toBeLessThan(1.2);
    }
  });
});

describe('small helpers of the names', () => {
  it('a name comes, stays and goes with the zoom', () => {
    const b = bandOf(2, [100, 200]);
    expect(shownAt(b, 1)).toBe(0);
    expect(shownAt(b, 20)).toBe(1);
    expect(shownAt(b, 75)).toBeCloseTo(0.5);
    expect(shownAt(b, 120)).toBe(0);
  });
  it('a combining mark stays with its letter', () => {
    expect(lettersOf('Ifẹ̀')).toEqual(['I', 'f', 'ẹ̀']);
  });
  it('knows when another player looks at the map', () => {
    const a = Uint8Array.from([0, 1, 2]);
    expect(forgets(a, Uint8Array.from([1, 1, 1]))).toBe(false);
    expect(forgets(a, Uint8Array.from([2, 1, 1]))).toBe(true);
    expect(forgets(null, a)).toBe(true);
    expect(forgets(a, null)).toBe(false);
  });
});
