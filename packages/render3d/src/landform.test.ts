/** Phase 18a: the drawn land agrees with the tiles, which alone decide the game. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'fflate';
import { beforeAll, describe, expect, it } from 'vitest';
import { decodeMap, FLAG } from '@anno/sim';
import { buildRivers } from './riverNetwork.ts';
import {
  dryTowns,
  KINDS,
  packShore,
  SEA_GRIDS,
  SHORE_BLOCK,
  SHORE_CELL,
  SHORE_PAD,
  SHORE_SIDE,
  shoreKindAt,
  shoreLineAt,
  shoreSteps,
  type ShoreData,
} from './shoreData.ts';
import meta from '../../../data/map/tiles.meta.json';

const ROOT = join(import.meta.dirname, '../../..');
const WET = new Set(['deep_ocean', 'shallow_sea', 'coastal_water', 'lake']);

describe('the drawn shoreline', () => {
  const layers = decodeMap(gunzipSync(readFileSync(join(ROOT, 'data/map/tiles.bin.gz'))));
  const coast = gunzipSync(
    readFileSync(join(ROOT, 'packages/render3d/assets/terrain/coast.bin.gz')),
  );
  const COLS = 1440;
  const ROWS = 512;
  const wet = meta.terrain.map((k) => WET.has(k));

  it('covers the whole map at four samples per tile edge', () => {
    expect(coast.length).toBe(COLS * 4 * ROWS * 4);
  });

  it('draws the middle of every land tile as land and of every water tile as water', () => {
    const wrong: number[] = [];
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const water = wet[layers.terrain[r * COLS + c]!]!;
        for (const [dx, dy] of [
          [1, 1],
          [2, 1],
          [1, 2],
          [2, 2],
        ] as const) {
          const v = coast[(r * 4 + dy) * COLS * 4 + c * 4 + dx]!;
          if (water ? v >= 32 : v <= 32) {
            wrong.push(r * COLS + c);
            break;
          }
        }
      }
    expect(wrong).toEqual([]);
  });

  describe('in its finer form', () => {
    let shore: ShoreData;
    beforeAll(() => {
      const bytes = gunzipSync(
        readFileSync(join(ROOT, 'packages/render3d/assets/terrain/shore.bin.gz')),
      );
      const far = (x: number, z: number) =>
        coast[Math.floor(z * 4) * COLS * 4 + Math.floor(x * 4)]! > 32 ? 255 : 1;
      const steps = shoreSteps(bytes, far);
      for (let s = steps.next(); ; s = steps.next())
        if (s.done) {
          shore = s.value;
          break;
        }
    });
    const isWet = (c: number, r: number) => wet[layers.terrain[r * COLS + ((c + COLS) % COLS)]!]!;

    it('keeps the middle of every tile on its own side', () => {
      const wrong: string[] = [];
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++)
          for (const [x, z] of [
            [0.5, 0.5],
            [0.36, 0.36],
            [0.64, 0.64],
            [0.36, 0.64],
          ] as const) {
            const v = shoreLineAt(shore, c + x, r + z);
            if (v !== null && v < 0 !== isWet(c, r)) wrong.push(`${c} ${r} ${v.toFixed(2)}`);
          }
      expect(wrong).toEqual([]);
    });

    it('agrees with the coarse line wherever that is clear', () => {
      let apart = 0;
      let all = 0;
      for (let r = 0; r < ROWS; r += 3)
        for (let c = 0; c < COLS; c++) {
          const v = shoreLineAt(shore, c + 0.125, r + 0.125);
          if (v === null || Math.abs(v) < 0.3) continue;
          all++;
          if (v > 0 !== coast[r * 4 * COLS * 4 + c * 4]! > 32) apart++;
        }
      expect(all).toBeGreaterThan(5000);
      expect(apart).toBe(0);
    });

    it('leaves open water between two water tiles side by side', () => {
      const shut: string[] = [];
      for (let r = 1; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
          if (!isWet(c, r)) continue;
          if (isWet(c - 1, r) && (shoreLineAt(shore, c, r + 0.5) ?? -1) >= 0)
            shut.push(`${c} ${r} w`);
          if (isWet(c, r - 1) && (shoreLineAt(shore, c + 0.5, r) ?? -1) >= 0)
            shut.push(`${c} ${r} n`);
        }
      expect(shut).toEqual([]);
    });
  });
});

describe('the file of the finer shoreline', () => {
  const COLS = 12;
  const ROWS = 8;
  const B = (COLS / SHORE_BLOCK) * (ROWS / SHORE_BLOCK);
  const block = new Uint8Array(SHORE_SIDE * SHORE_SIDE).map((_, i) => 1 + ((i * 37) % 255));
  const grids = Array.from({ length: KINDS + SEA_GRIDS }, (_, g) =>
    new Uint8Array(B).map((_, i) => (g * 31 + i * 7) & 255),
  );
  const open = (sea = 1): ShoreData => {
    const steps = shoreSteps(packShore(COLS, ROWS, new Map([[8, block]]), grids), () => sea);
    for (let s = steps.next(); ; s = steps.next()) if (s.done) return s.value;
  };

  it('comes back as it was packed', () => {
    const s = open();
    expect([s.cols, s.rows]).toEqual([COLS, ROWS]);
    expect([...s.index].map((v, i) => (v ? i : -1)).filter((i) => i >= 0)).toEqual([8]);
    for (let y = 0; y < SHORE_SIDE; y += 5)
      for (let x = 0; x < SHORE_SIDE; x++)
        expect(s.data[(y + SHORE_PAD) * SHORE_CELL + x + SHORE_PAD]).toBe(
          block[y * SHORE_SIDE + x],
        );
    expect([...s.kinds]).toEqual(grids.slice(0, KINDS).flatMap((g) => [...g]));
    expect([...s.seas]).toEqual(grids.slice(KINDS).flatMap((g) => [...g]));
    expect(shoreLineAt(s, 1, 1)).toBeNull();
    expect(shoreKindAt(s, 0, 5, 3)).toBeCloseTo(grids[0]![8]! / 255, 5);
  });

  it('is refused when it is cut short', () => {
    const whole = packShore(COLS, ROWS, new Map([[8, block]]), grids);
    expect(() => [...shoreSteps(whole.subarray(0, whole.length - 1), () => 1)]).toThrow('short');
  });

  it('gives a town dry ground all round, without an edge where no shore was', () => {
    const s = open();
    dryTowns(s, [{ col: 7, row: 3 }], () => true);
    for (let a = 0; a < 6.28; a += 0.1) {
      const v = shoreLineAt(s, 7.5 + Math.cos(a) * 0.8, 3.5 + Math.sin(a) * 0.8);
      expect(v).toBeGreaterThan(0);
    }
    // (Where the new ground stops counting it is as far from the shore as the numbers go.)
    for (let x = 0; x < COLS; x += 0.25)
      for (let z = 0; z < ROWS; z += 0.25) {
        const v = shoreLineAt(s, x, z);
        const d = Math.hypot(x - 7.5, z - 3.5);
        if (v !== null && d > 2.05 && s.index[8] !== s.index[(z >> 1) * 6 + (x >> 1)])
          expect(v).toBeLessThan(-0.97);
      }
  });
});

describe('the rivers of the whole map', () => {
  it('carry the Amazon and the Congo to their own mouths, as the widest of their streams', () => {
    const layers = decodeMap(gunzipSync(readFileSync(join(ROOT, 'data/map/tiles.bin.gz'))));
    const rivers = buildRivers({
      cols: 1440,
      rows: 512,
      terrain: layers.terrain,
      flags: layers.flags,
      distLand: layers.distLand,
      terrainKeys: meta.terrain,
      openOceanTens: 50,
      flagBits: { riverEast: FLAG.riverEast, riverSouth: FLAG.riverSouth, coastal: FLAG.coastal },
      snowTier: new Uint8Array(0),
      noSnow: 255,
      equatorRow: 288,
      region: layers.region,
    });
    for (const [lon, lat] of [
      [-51.25, -1],
      [12.25, -6],
    ] as const) {
      const river = rivers.find((r) => {
        const [x, z] = r.pts.at(-1)!;
        return r.mouth && Math.hypot(x / 4 - 180 - lon, 72 - z / 4 - lat) < 0.3;
      })!;
      expect(river.water).toBeGreaterThan(300);
      expect(river.half.at(-1)!).toBeGreaterThan(0.2);
    }
  });
});
