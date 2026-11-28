import { describe, expect, it } from 'vitest';
import { MAP_COLS, TILE_DEG, TILES_PER_DEG, TOP_LAT } from '@anno/sim';
import {
  KdTree,
  chordToKm,
  rasterise,
  rowWidthTable,
  tileCounts,
  tileOf,
  unitVector,
} from './geo.ts';

const square = (w: number, s: number, e: number, n: number) => ({
  properties: {},
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [w, s],
        [e, s],
        [e, n],
        [w, n],
        [w, s],
      ],
    ],
  },
});

describe('rasterise', () => {
  it('fills exactly the tiles a polygon covers', () => {
    const counts = tileCounts(rasterise([square(0, 0, 1, 1)]));
    const { col, row } = tileOf(0.1, 0.1);
    expect(counts[row * MAP_COLS + col]).toBe(100);
    expect(counts[row * MAP_COLS + col + TILES_PER_DEG]).toBe(0);
    expect(counts.reduce((a, b) => a + b, 0)).toBe(100 * TILES_PER_DEG * TILES_PER_DEG);
  });

  it('honours holes by even–odd parity', () => {
    const donut = {
      properties: {},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [2, 0],
            [2, 2],
            [0, 2],
            [0, 0],
          ],
          [
            [0.5, 0.5],
            [1.5, 0.5],
            [1.5, 1.5],
            [0.5, 1.5],
            [0.5, 0.5],
          ],
        ],
      },
    };
    const perDeg2 = 100 * TILES_PER_DEG * TILES_PER_DEG;
    expect(tileCounts(rasterise([donut])).reduce((a, b) => a + b, 0)).toBe(4 * perDeg2 - perDeg2);
  });

  it('measures a quarter-tile island as 25% coverage', () => {
    const half = TILE_DEG / 2;
    const counts = tileCounts(rasterise([square(10, 10, 10 + half, 10 + half)]));
    const { col, row } = tileOf(10 + half / 2, 10 + half / 2);
    expect(counts[row * MAP_COLS + col]).toBe(25);
  });
});

describe('distance and widths', () => {
  it('k-d tree agrees with brute force', () => {
    const pts: [number, number, number][] = [];
    for (let lat = -50; lat <= 70; lat += 7)
      for (let lon = -180; lon < 180; lon += 13) pts.push(unitVector(lat, lon));
    const tree = new KdTree(pts);
    for (const [lat, lon] of [
      [0, 0],
      [45, 179.9],
      [-30, -179.9],
      [65, 100],
    ] as const) {
      const q = unitVector(lat, lon);
      const brute = Math.min(...pts.map((p) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])));
      expect(tree.nearestChord(q)).toBeCloseTo(brute, 12);
    }
  });

  it('one degree of latitude is about 111 km', () => {
    const a = unitVector(0, 0);
    const b = unitVector(1, 0);
    expect(chordToKm(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]))).toBeCloseTo(111.2, 0);
  });

  it('row widths match brief §4: 100% equator, 87% at 30°, 71% at 45°, 50% at 60°, floor 25', () => {
    const t = rowWidthTable(25);
    // the row containing a latitude just above each test value
    const rowAt = (lat: number) => Math.floor((TOP_LAT - lat) / TILE_DEG);
    expect(t[rowAt(0.05)]).toBe(100);
    expect(t[rowAt(29.95)]).toBe(87);
    expect(t[rowAt(44.95)]).toBe(71);
    expect(t[rowAt(59.95)]).toBe(50);
    expect(Math.min(...t)).toBeGreaterThanOrEqual(25);
  });
});
