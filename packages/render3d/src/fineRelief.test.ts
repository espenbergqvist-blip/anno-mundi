/** The finer relief: what is packed comes back, and its blocks meet without an edge. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { atOnce } from '@anno/render';
import {
  cutFine,
  decodeFineMetres,
  encodeFine,
  FINE_LIFT,
  FINE_PER,
  FINE_SIDE,
  fineAt,
  fineAtlasSteps,
  fineLift,
  fineSteps,
  floorAt,
  layFine,
  levelTowns,
  narrowFine,
  packFine,
  townLevel,
  type FineRelief,
} from './fineRelief.ts';

const COLS = 48;
const ROWS = 24;
/** A rugged country: waves that meet themselves round the world, and wild single samples. */
const code = (x: number, z: number): number => {
  const a = (2 * Math.PI * x) / (COLS * FINE_PER);
  const wild = (x * 7919 + z * 104729) % 97 === 0 ? (x % 2 ? 127 : -127) : 0;
  return wild || Math.round(60 * Math.sin(a * 9 + z * 0.11) * Math.cos(z * 0.23 - a * 4));
};
const block =
  (empty: (bx: number, by: number) => boolean = () => false) =>
  (bx: number, by: number): Int8Array =>
    Int8Array.from({ length: FINE_SIDE ** 2 }, (_, i) =>
      empty(bx, by)
        ? 0
        : code(bx * FINE_SIDE + (i % FINE_SIDE), by * FINE_SIDE + Math.floor(i / FINE_SIDE)),
    );
const land = (empty?: (bx: number, by: number) => boolean): FineRelief =>
  atOnce(fineSteps(packFine(COLS, ROWS, block(empty))));
/** The middle of a sample. */
const mid = (i: number) => (i + 0.5) / FINE_PER;
const world = (q: number) => decodeFineMetres(q) / 3000;

describe('the finer relief', () => {
  it('keeps heights within a few metres low down and a few dozen high up', () => {
    for (const m of [0, 3, -3, 40, -40, 300, -900, 2400]) {
      const back = decodeFineMetres(encodeFine(m));
      expect(Math.abs(back - m)).toBeLessThan(2 + Math.abs(m) * 0.03);
    }
    expect(decodeFineMetres(encodeFine(-9999))).toBe(-3000);
  });

  it('gives back every sample that was packed, and nought for blocks left out', () => {
    const f = land((bx, by) => (bx + by) % 3 === 0);
    for (let z = 0; z < ROWS * FINE_PER; z += 3)
      for (let x = 0; x < COLS * FINE_PER; x++) {
        const gone = (Math.floor(x / FINE_SIDE) + Math.floor(z / FINE_SIDE)) % 3 === 0;
        expect(fineAt(f, mid(x), mid(z))).toBeCloseTo(gone ? 0 : world(code(x, z)), 6);
      }
  });

  it('refuses a file of another form or cut short', () => {
    const raw = packFine(COLS, ROWS, block());
    expect(() => atOnce(fineSteps(raw.subarray(0, raw.length - 5)))).toThrow(/cut short/);
    const other = raw.slice();
    other[3] = 4;
    expect(() => atOnce(fineSteps(other))).toThrow(/form/);
  });

  it('meets itself at the date line', () => {
    const f = land();
    for (const x of [-0.3, 0, 0.01, 0.2])
      for (const g of [fineAt, floorAt]) expect(g(f, x, 9.3)).toBeCloseTo(g(f, x + COLS, 9.3), 5);
  });

  it('makes the ground level under a town, at the height of its valley', () => {
    const f = land();
    const was = fineAt(f, 30.5, 12.5);
    const want = floorAt(f, 10.5, 8.5);
    expect(want).toBeLessThan(0);
    levelTowns(f, [{ col: 10, row: 8 }]);
    for (let a = 0; a < 12; a++)
      expect(fineAt(f, 10.5 + 0.8 * Math.cos(a), 8.5 + 0.8 * Math.sin(a))).toBeCloseTo(want, 2);
    expect(fineAt(f, 30.5, 12.5)).toBe(was);
  });

  it('draws no round plate about a town', () => {
    const site = { col: 10, row: 8 };
    const ring = Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * 2 * Math.PI;
      expect(townLevel(site, Math.cos(a) * 0.9, Math.sin(a) * 0.9)).toBe(1);
      expect(townLevel(site, Math.cos(a) * 2.5, Math.sin(a) * 2.5)).toBe(0);
      return townLevel(site, Math.cos(a) * 1.3, Math.sin(a) * 1.3);
    });
    expect(Math.max(...ring) - Math.min(...ring)).toBeGreaterThan(0.25);
  });

  it('leaves a town its height where no block lies on one side of it', () => {
    const f = land((bx) => bx === 3);
    levelTowns(f, [{ col: 11, row: 8 }]);
    expect(fineAt(f, 11.2, 8.5)).toBe(0);
    expect(fineAt(f, 12.2, 8.5)).toBe(0);
  });

  it('lays a river on the floor of its valley', () => {
    const f = land();
    expect(fineLift(f, 20.2, 9.1, 0.4, 1, 1)).toBeLessThan(0);
    expect(fineLift(f, 20.2, 9.1, 0, 0, 0)).toBeCloseTo(fineAt(f, 20.2, 9.1) * FINE_LIFT, 6);
  });

  it('gives the towns’ builder the very same heights', () => {
    const f = land((bx, by) => bx === 2 && by === 2);
    const narrow = narrowFine(16, ROWS);
    for (const [left, top] of [
      [-7, 0],
      [5, 3],
      [39, 8],
    ] as const) {
      layFine(narrow, cutFine(f, left, top, 16));
      for (let z = 1.1; z < 15; z += 0.77)
        for (let x = 1.1; x < 15; x += 0.77) {
          expect(fineAt(narrow, left + x, top + z)).toBeCloseTo(fineAt(f, left + x, top + z), 5);
          expect(floorAt(narrow, left + x, top + z)).toBeCloseTo(floorAt(f, left + x, top + z), 5);
        }
    }
  });
});

describe('the finer relief as a texture', () => {
  const f = land();
  const made = atOnce(fineAtlasSteps(f));
  const levels = [
    { data: made.full, width: made.width, height: made.height },
    { data: made.half, width: made.width / 2, height: made.height / 2 },
  ];
  const nx = COLS / 4;
  const head = 2;
  /** A texel of a level: block, and place in it counted from its border. */
  const at = (level: number, bx: number, by: number, x: number, z: number): number[] => {
    const { data, width } = levels[level]!;
    const slot = f.index[by * nx + bx]! - 1;
    const side = 34 >> level;
    const o =
      (((head >> level) + Math.floor(slot / 120) * side + z) * width + (slot % 120) * side + x) * 4;
    return [...data.subarray(o, o + 4)];
  };

  it('says where each block lies', () => {
    const { data } = levels[0]!;
    f.index.forEach((s, i) => expect(data[i * 4]! + data[i * 4 + 1]! * 256).toBe(s));
  });

  it('has each block’s edge the same in its neighbour, at both sizes, round the world too', () => {
    for (let by = 0; by < ROWS / 4 - 1; by++)
      for (let bx = 0; bx < nx; bx++)
        for (let i = 1; i < 33; i++) {
          const east = (bx + 1) % nx;
          expect(at(0, bx, by, 33, i)).toEqual(at(0, east, by, 1, i));
          expect(at(0, bx, by, i, 33)).toEqual(at(0, bx, by + 1, i, 1));
          const k = i >> 1;
          expect(at(1, bx, by, 16, k)).toEqual(at(1, east, by, 0, k));
          expect(at(1, bx, by, k, 16)).toEqual(at(1, bx, by + 1, k, 0));
        }
  });

  it('leans the way the ground does', () => {
    const [x, z] = [70, 50];
    const e = at(0, 2, 1, (x % 32) + 1, (z % 32) + 1);
    const slope = ((world(code(x + 1, z)) - world(code(x - 1, z))) * FINE_PER) / 2;
    const s = (e[0]! - 128) / 127;
    expect(s / (1 - Math.abs(s))).toBeCloseTo(slope, 1);
    expect((e[3]! - 128) / 127).toBeCloseTo(world(code(x, z)), 1);
  });
});

describe('the finer relief of the world', () => {
  const file = readFileSync(join(import.meta.dirname, '../assets/terrain/fine.bin.gz'));
  const f = atOnce(fineSteps(gunzipSync(file)));
  const at = (lat: number, lon: number) => fineAt(f, (lon + 180) * 4, (72 - lat) * 4);

  it('covers the map and stays small', () => {
    expect([f.cols, f.rows]).toEqual([1440, 512]);
    expect(file.length).toBeLessThan(6 * 1024 * 1024);
  });

  it('has the great valleys low and the ridges beside them high', () => {
    // The Rhône at Sion and the Bernese Alps; the Inn at Landeck and the Ötztal Alps; the Kali
    // Gandaki gorge and Dhaulagiri; the Sognefjord and Galdhøpiggen.
    // (The lowest and the highest within a tenth of a degree: the ridges are drawn a little aside of
    // where they truly stand, and worn down to slopes that rock can have.)
    const near = (lat: number, lon: number, most: (...v: number[]) => number) =>
      most(
        ...Array.from({ length: 81 }, (_, i) =>
          at(lat + ((i % 9) - 4) * 0.025, lon + (Math.floor(i / 9) - 4) * 0.025),
        ),
      );
    for (const [valley, top, by] of [
      [[46.22, 7.33], [46.54, 8.1], 0.5],
      [[47.14, 10.57], [46.88, 10.87], 0.35],
      [[28.6, 83.64], [28.7, 83.49], 0.7],
      [[61.1, 6.5], [61.64, 8.31], 0.2],
    ] as const)
      expect(near(valley[0], valley[1], Math.min)).toBeLessThan(
        near(top[0], top[1], Math.max) - by,
      );
  });

  it('is next to nothing on the plains and out at sea', () => {
    for (const [lat, lon] of [
      [52.5, 17],
      [-4, -62],
      [45.1, 10],
      [30, -40],
    ] as const)
      expect(Math.abs(at(lat, lon))).toBeLessThan(0.002);
  });
});
