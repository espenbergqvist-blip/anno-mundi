import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import type { MapInput } from '@anno/render';
import { buildHeights } from './heights.ts';
import { forestFor, thinOut } from './forests.ts';
import {
  AT_WALL,
  COVER_GLSL,
  coverAt,
  drainAt,
  foothold,
  landCover,
  riverEdge,
  roundNoise,
  SHEETS,
  TOWN_REACH,
  townNear,
  TREES_FULL,
  TREES_GONE,
  treesShown,
  vnoise,
  woodShare,
} from './landCover.ts';
import {
  coverOf,
  FARM,
  farmOf,
  GROUND,
  groundOf,
  linear,
  snowLine,
  srgb,
  tillOf,
  treeLine,
  WOOD,
  woodOf,
  type Place,
} from './landPalette.ts';
import { VARIANT_NAMES } from './treeImpostors.ts';

const CODES =
  'Af Am Aw BWh BWk BSh BSk Csa Csb Csc Cwa Cwb Cwc Cfa Cfb Cfc Dsa Dsb Dsc Dsd Dwa Dwb Dwc Dwd Dfa Dfb Dfc Dfd ET EF none'.split(
    ' ',
  );
const LANDS =
  'plains grassland steppe desert forest jungle tundra ice hills mountains high_mountains marsh'.split(
    ' ',
  );
const place = (p: Partial<Place>): Place => ({
  code: 'Cfb',
  terrain: 'plains',
  lat: 48,
  lon: 2,
  metres: 200,
  ...p,
});

describe('the colours of the land', () => {
  it('knows every climate and terrain, on every side of the world', () => {
    for (const code of CODES)
      for (const terrain of LANDS)
        for (const [lat, lon] of [
          [48, 8],
          [-35, -60],
          [20, 78],
          [5, 20],
          [64, 120],
        ] as const)
          for (const metres of [0, 1500, 4500]) {
            const p = place({ code, terrain, lat, lon, metres });
            const cover = coverOf(p);
            expect(cover).toBeGreaterThanOrEqual(0);
            expect(cover).toBeLessThanOrEqual(1);
            const sum = (m: [string, number][]) => m.reduce((s, [, k]) => s + k, 0);
            const ground = groundOf(p);
            for (const [key, k] of ground) {
              expect(GROUND[key]).toBeDefined();
              expect(k).toBeGreaterThanOrEqual(0);
            }
            if (code !== 'none') expect(sum(ground)).toBeCloseTo(1, 5);
            const wood = woodOf(p);
            for (const [key] of wood) expect(WOOD[key]).toBeDefined();
            expect(sum(wood)).toBeGreaterThan(0.5);
          }
  });

  it('has no straight line between Atlantic and central Europe', () => {
    const share = (lon: number) => groundOf(place({ lon })).find(([k]) => k === 'CEF')![1];
    expect(share(0)).toBe(0);
    expect(share(11)).toBe(1);
    for (let lon = 0; lon < 11; lon += 0.25)
      expect(share(lon + 0.25) - share(lon)).toBeLessThan(0.06);
  });

  it('lays the fields out in the way of each country', () => {
    const at = (code: string, lat: number, lon: number, terrain = 'plains') =>
      farmOf(place({ code, lat, lon, terrain }));
    expect(at('Cfb', 49, 2)).toBe(FARM.strips);
    expect(at('Cfa', 45, 10)).toBe(FARM.plots);
    expect(at('Csa', 37, -5)).toBe(FARM.plots);
    expect(at('BWh', 29, 31)).toBe(FARM.canals);
    expect(at('Cfa', 30, 120)).toBe(FARM.paddies);
    expect(at('Dwa', 37, 115)).toBe(FARM.plots);
    expect(at('Af', -7, 110)).toBe(FARM.paddies);
    // None on the ice, in the tundra, on the steppe of the herders.
    for (const [code, lat, lon, land] of [
      ['EF', 75, -40, 'ice'],
      ['ET', 70, 60, 'tundra'],
      ['BSk', 48, 70, 'steppe'],
      ['none', 48, 2, 'plains'],
    ] as const)
      expect(at(code, lat, lon, land)).toBe(FARM.none);
  });

  it('feels a town to the end of its fields', () => {
    expect(townNear(-0.5)).toBe(1);
    expect(townNear(0)).toBeCloseTo(AT_WALL, 6);
    expect(townNear(TOWN_REACH)).toBe(0);
    expect(townNear(9)).toBe(0);
  });

  it('lets closed forest come down to the river, and keeps a meadow elsewhere', () => {
    expect(riverEdge(0.3)).toBeCloseTo(0.9, 6);
    expect(riverEdge(1)).toBeCloseTo(0.97, 6);
  });

  it('lets the trees end lower towards the poles', () => {
    expect(treeLine(47)).toBeGreaterThan(1700);
    expect(treeLine(47)).toBeLessThan(2200);
    for (let lat = 30; lat < 75; lat++)
      expect(treeLine(lat + 1)).toBeLessThanOrEqual(treeLine(lat));
    expect(treeLine(-50)).toBeLessThan(treeLine(50));
  });

  it('keeps snow above the trees, and higher near the equator', () => {
    for (let lat = 0; lat <= 64; lat += 2) expect(snowLine(lat)).toBeGreaterThan(treeLine(lat));
    expect(snowLine(46.5)).toBeGreaterThan(2300);
    expect(snowLine(46.5)).toBeLessThan(3000);
    expect(snowLine(-13)).toBeGreaterThan(4800);
  });

  it('turns colours into light and back', () => {
    for (const hex of ['000000', '6b8047', 'ffffff'])
      expect(
        linear(hex)
          .map((v) => srgb(v).toString(16).padStart(2, '0'))
          .join(''),
      ).toBe(hex);
  });
});

describe('open land', () => {
  const at = (o: Partial<Place>): Place => ({
    code: 'Cfa',
    terrain: 'plains',
    metres: 50,
    lat: 34,
    lon: 115,
    ...o,
  });
  it('is ploughed in the old farming plains, and eases out of them', () => {
    expect(tillOf(at({}))).toBeGreaterThan(0.5);
    expect(tillOf(at({ terrain: 'mountains' }))).toBe(0);
    expect(tillOf(at({ code: 'BWh', lat: 24, lon: 5 }))).toBeLessThan(0.1);
    // (No line across the plain: step by step along a meridian and a parallel.)
    for (let i = 0; i < 80; i++) {
      const [a, b] = [i, i + 1].map((k) => tillOf(at({ lat: 24 + k * 0.25 })));
      expect(Math.abs(a! - b!)).toBeLessThan(0.2);
      const [c, d] = [i, i + 1].map((k) => tillOf(at({ lon: 104 + k * 0.25 })));
      expect(Math.abs(c! - d!)).toBeLessThan(0.2);
    }
  });
  it('has dry river beds: thin, and never everywhere', () => {
    let beds = 0;
    let wrong = 0; // (Counted and checked once: 120,000 separate checks took five seconds.)
    for (let i = 0; i < 200; i++)
      for (let j = 0; j < 200; j++) {
        const [x, z] = [700 + i * 0.13, 190 + j * 0.13];
        const d = drainAt(x, z);
        if (!(d >= 0 && d <= 1 && roundNoise(x, z) >= 0)) wrong++;
        if (d > 0.3) beds++;
      }
    expect(wrong).toBe(0);
    expect(beds / 40000).toBeGreaterThan(0.003);
    expect(beds / 40000).toBeLessThan(0.12);
  });
  it('bears a copse here and there where there is some wood, and none where there is none', () => {
    let [copse, bare] = [0, 0];
    for (let i = 0; i < 80; i++)
      for (let j = 0; j < 80; j++) {
        const [x, z] = [i * 0.31, j * 0.29];
        expect(woodShare(x, z, 0, 0)).toBe(0);
        if (woodShare(x, z, 0.12, 0) > 0.3) copse++;
        else bare++;
      }
    expect(copse).toBeGreaterThan(40);
    expect(bare).toBeGreaterThan(copse * 3);
  });
});

describe('how thickly trees stand', () => {
  const mean = (wood: number, dry: number) => {
    let s = 0;
    for (let i = 0; i < 60; i++)
      for (let j = 0; j < 60; j++) s += woodShare(i * 0.83 + 0.1, j * 0.77 + 0.3, wood, dry);
    return s / 3600;
  };
  it('follows the map from open land to closed forest', () => {
    for (const dry of [0, 0.5]) {
      let last = -1;
      for (const wood of [0, 0.1, 0.3, 0.5, 0.7, 0.9, 1]) {
        const m = mean(wood, dry);
        expect(m).toBeGreaterThanOrEqual(last);
        expect(Math.abs(m - wood)).toBeLessThan(0.2);
        last = m;
      }
    }
    expect(mean(0, 0)).toBe(0);
    expect(mean(1, 0)).toBeGreaterThan(0.98);
  });
  it('fades with the distance, never in steps', () => {
    expect(treesShown(TREES_FULL)).toBe(1);
    expect(treesShown(TREES_GONE)).toBe(0);
    for (let d = TREES_FULL; d < TREES_GONE; d++)
      expect(treesShown(d) - treesShown(d + 1)).toBeLessThan(0.05);
  });
  it('ends at the real tree line and on cliffs, without an edge', () => {
    expect(foothold(-400, 0.5)).toBe(1);
    expect(foothold(200, 0.5)).toBe(0);
    expect(foothold(-400, 2.4)).toBe(0);
    let last = 1;
    for (let h = -400; h <= 200; h += 5) {
      const now = foothold(h, 0.5);
      expect(now).toBeLessThanOrEqual(last);
      expect(last - now).toBeLessThan(0.05);
      last = now;
    }
  });

  it('has the same noise everywhere, without jumps', () => {
    for (let x = -3; x < 3; x += 0.1) {
      expect(vnoise(x, 1.3)).toBeGreaterThanOrEqual(0);
      expect(vnoise(x, 1.3)).toBeLessThanOrEqual(1);
      expect(Math.abs(vnoise(x, 1.3) - vnoise(x + 0.01, 1.3))).toBeLessThan(0.02);
    }
    expect(vnoise(256.4, 3.2)).toBeCloseTo(vnoise(0.4, 3.2), 6);
  });
  it('writes whole numbers to the shader as fractions', () => {
    expect(COVER_GLSL).not.toMatch(/p \* \d+\b(?!\.)/);
  });
});

const COLS = 48;
const ROWS = 32;
const map: MapInput = {
  cols: COLS,
  rows: ROWS,
  // Sea on the left, open plains, then forest.
  terrain: Uint8Array.from({ length: COLS * ROWS }, (_, i) =>
    i % COLS < 6 ? 0 : i % COLS < 24 ? 1 : 2,
  ),
  terrainKeys: ['shallow_sea', 'plains', 'forest'],
  climate: new Uint8Array(COLS * ROWS).fill(1),
  climateKeys: ['none', 'Cfb'],
  flags: new Uint8Array(COLS * ROWS),
  flagBits: { riverEast: 1, riverSouth: 2, coastal: 4 },
  equatorRow: 200,
  sites: [{ col: 36, row: 16 }],
} as unknown as MapInput;

describe('the woods on the map', () => {
  // (The trees' sheets are not needed here, and there is no page to load them in.)
  const loading = vi
    .spyOn(THREE.TextureLoader.prototype, 'load')
    .mockImplementation(() => new THREE.Texture());
  afterAll(() => loading.mockRestore());

  const f = buildHeights(map);
  const cover = landCover(map, f);
  const trees = (few = false) => {
    const g = new THREE.Group();
    for (let cx = 0; cx < COLS / 16; cx++)
      for (let cy = 0; cy < ROWS / 16; cy++) g.add(forestFor(map, f, cx, cy, 16, false, few));
    return g;
  };
  const all = (g: THREE.Group) => {
    const list: THREE.Mesh<THREE.InstancedBufferGeometry>[] = [];
    g.traverse((o) => {
      if (o instanceof THREE.Mesh) list.push(o as (typeof list)[number]);
    });
    return list;
  };
  const places = (g: THREE.Group) =>
    all(g).flatMap((m) => {
      const a = m.geometry.getAttribute('aPlace');
      return Array.from({ length: a.count }, (_, i) => [a.getX(i), a.getZ(i)] as const);
    });

  // (Planted once for all the tests that only look at it: it is most of their time.)
  let wood: (readonly [number, number])[];
  beforeAll(() => {
    wood = places(trees());
  });

  it('makes one map for the ground and the trees', () => {
    expect(cover.cover.length).toBe(f.w * f.h * 4);
    expect(cover.clime.length).toBe(COLS * ROWS * SHEETS * 4);
    expect(coverAt(cover, 2, 16, 0)).toBe(0);
    expect(coverAt(cover, 14, 16, 0)).toBeLessThan(0.45);
    expect(coverAt(cover, 30, 6, 0)).toBeGreaterThan(0.8);
    // Cleared round the town, and nothing inside it.
    expect(coverAt(cover, 36.5, 16.5, 0)).toBeLessThan(0.02);
  });

  it('marks the town and its fields for the ground', () => {
    // (Below the middle of the scale: a town is near. The sheet of fields is the sixth.)
    expect(coverAt(cover, 36.5, 16.5, 2)).toBeLessThan(0.1);
    expect(coverAt(cover, 2, 2, 2)).toBeGreaterThan(0.49);
    const i = 5 * COLS * ROWS + 16 * COLS + 36;
    expect(Object.values(FARM).map((v) => v * 60)).toContain(cover.clime[i * 4 + 3]);
  });

  it('carries the colours out to sea, as far as the shader reads aside', () => {
    const wet = (c: number, r: number) =>
      /sea|ocean|water/.test(map.terrainKeys[map.terrain[r * COLS + c]!]!);
    let coasts = 0;
    for (let r = 4; r < ROWS - 4; r++)
      for (let c = 4; c < COLS - 4; c++) {
        if (!wet(c, r)) continue;
        const near = [-3, -2, -1, 1, 2, 3].some((d) => !wet(c + d, r));
        if (!near) continue;
        coasts++;
        expect(cover.clime[(r * COLS + c) * 4 + 1]).toBeGreaterThan(20);
      }
    expect(coasts).toBeGreaterThan(0);
  });

  it('puts trees exactly where the ground shows wood', () => {
    const at = wood;
    expect(at.length).toBeGreaterThan(3000);
    const wrong = at.filter(
      ([x, z]) =>
        !(woodShare(x, z, coverAt(cover, x, z, 0), coverAt(cover, x, z, 1)) > 0) ||
        !(Math.hypot(x - 36.5, z - 16.5) > 0.7),
    );
    expect(wrong).toEqual([]);
  });

  it('sets no trees in rows', () => {
    // Within a closed wood each tree keeps to its own cell, but no line holds more than its share.
    const inWood = wood.filter(([x, z]) => x > 27 && x < 31 && z > 2 && z < 10);
    for (const axis of [0, 1]) {
      const bins = new Array<number>(20).fill(0);
      for (const p of inWood) bins[Math.floor((p[axis]! % 1) * 20)]!++;
      expect(Math.max(...bins)).toBeLessThan((inWood.length / 20) * 1.6);
    }
  });

  it('plants the same wood every time, and fewer trees on Low', () => {
    expect(places(trees())).toEqual(wood);
    const [full, low] = [wood.length, places(trees(true)).length];
    expect(low).toBeLessThan(full * 0.5);
    expect(low).toBeGreaterThan(full * 0.3);
  });

  it('thins out tree by tree, and the rest stay where they are', () => {
    const g = trees();
    for (const o of g.children) {
      for (const m of all(o as THREE.Group)) {
        const look = m.geometry.getAttribute('aLook');
        let wrong = 0;
        for (let i = 1; i < look.count; i++) if (!(look.getW(i) >= look.getW(i - 1))) wrong++;
        for (let i = 0; i < look.count; i++)
          if (VARIANT_NAMES[Math.round(look.getZ(i) * 255)] === undefined) wrong++;
        expect(wrong).toBe(0);
      }
      let last = Infinity;
      for (let d = TREES_FULL; d <= TREES_GONE; d += 2) {
        thinOut(o, treesShown(d));
        const n = all(o as THREE.Group).reduce((s, m) => s + m.geometry.instanceCount, 0);
        expect(n).toBeLessThanOrEqual(last);
        last = n;
      }
      expect(last).toBe(0);
    }
  });
});
