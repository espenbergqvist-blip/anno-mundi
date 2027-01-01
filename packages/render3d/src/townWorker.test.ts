/**
 * Speed pass 5: a town worked out in the worker, from the few tiles sent along with its order, is
 * the town the page itself would make of the whole land, to the last byte.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type * as THREE from 'three';
import type { MapInput, Marker, SettlementLook } from '@anno/render';
import regional from '../../../data/cultures/regional.json';
import { groundColorAt } from './groundColour.ts';
import { FINE_SIDE, fineThere, packFine } from './fineRelief.ts';
import { buildHeights, heightAt, setRivers, type HeightField } from './heights.ts';
import { fineShoreSteps, riverAt, shoreAt } from './landform.ts';
import { KINDS, packShore, SEA_GRIDS, SHORE_BLOCK, SHORE_PER, SHORE_SIDE } from './shoreData.ts';
import { LANDMARKS } from './landmarks.ts';
import { cutLand, landBase, NarrowLand, PIECE_REACH, pieceBuffers } from './landPiece.ts';
import { MONUMENT_MODELS } from './monuments/index.ts';
import { settlementModel } from './settlementModel.ts';
import { shapeBuffers, townShape, type TownSetting, type TownShape } from './settlements.ts';
import { buildChunkGeometry, CHUNK, CLOSE } from './terrain.ts';
import { townDetail, townObject } from './townModel.ts';
// (Loaded outside a worker, it leaves its builder on the page: what a page without workers uses.)
import './townWorker.ts';

const COLS = 72;
const ROWS = 56;
const KEYS = ['deep_ocean', 'coastal_water', 'plains', 'desert', 'hills', 'high_mountains'];

/** A small round world with all that towns stand on: ragged shores, rivers, hills, high mountains. */
function world(): { map: MapInput; field: HeightField } {
  const wave = (x: number, z: number) =>
    Math.sin(((x * 2 * Math.PI) / COLS) * 3) * 0.6 + Math.sin(z * 0.31 + x * 0.09) * 0.7;
  const n = COLS * ROWS;
  const terrain = new Uint8Array(n);
  const flags = new Uint8Array(n);
  const relief = new Uint8Array(n * 4);
  const mountains = new Uint8Array(512 * 512);
  for (let i = 0; i < mountains.length; i++) mountains[i] = (Math.imul(i, 2654435761) >>> 24) % 200;
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const v = wave(c, r);
      const t = v < -0.75 ? 0 : v < -0.45 ? 1 : v < 0.2 ? 2 : v < 0.45 ? 3 : v < 0.85 ? 4 : 5;
      terrain[r * COLS + c] = t;
      // (Two rivers, one of them across the edge where the world meets itself.)
      if (t >= 2 && (r === 14 || (r === 37 && (c < 14 || c > 55)))) flags[r * COLS + c] = 2;
      for (let k = 0; k < 4; k++)
        relief[(r * 2 + (k >> 1)) * COLS * 2 + c * 2 + (k & 1)] =
          t < 2 ? 100 - t * 40 : 130 + t * 9 + ((r * 7 + c * 13 + k * 5) % 23);
    }
  const map = {
    cols: COLS,
    rows: ROWS,
    terrain,
    flags,
    relief,
    reliefPerTile: 2,
    mountains,
    distLand: new Uint8Array(n),
    terrainKeys: KEYS,
    openOceanTens: 10,
    flagBits: { riverEast: 1, riverSouth: 2, coastal: 4 },
    snowTier: new Uint8Array(n),
    noSnow: 255,
    equatorRow: 200,
    region: new Uint16Array(n),
    sites: [
      { col: 5, row: 14 },
      { col: 40, row: 30, great: true },
    ],
    // (Real ridges and valleys under two thirds of it, so that towns stand on, off and across them.)
    fine: packFine(COLS, ROWS, (bx, by) =>
      Int8Array.from({ length: FINE_SIDE ** 2 }, (_, i) =>
        (bx + by) % 3 ? Math.round(70 * Math.sin(i * 0.37 + bx) * Math.cos(by + i * 0.011)) : 0,
      ),
    ),
  } as MapInput;
  const field = buildHeights(map);
  // The finer shoreline, as the map lays it: the coarse one with small coves of its own.
  const blocks = new Map<number, Uint8Array>();
  const nx = COLS / SHORE_BLOCK;
  for (let b = 0; b < (nx * ROWS) / SHORE_BLOCK; b++) {
    const d = new Uint8Array(SHORE_SIDE * SHORE_SIDE);
    let near = false;
    for (let i = 0; i < d.length; i++) {
      const x = (b % nx) * SHORE_BLOCK + ((i % SHORE_SIDE) + 0.5) / SHORE_PER;
      const z = Math.floor(b / nx) * SHORE_BLOCK + (Math.floor(i / SHORE_SIDE) + 0.5) / SHORE_PER;
      const v = shoreAt(field.form!, x, z) + 0.15 * Math.sin(x * 9) * Math.sin(z * 11);
      if (Math.abs(v) < 0.8) near = true;
      d[i] = Math.min(255, Math.max(1, Math.round(128 + v * 127)));
    }
    if (near) blocks.set(b, d);
  }
  const grids = Array.from({ length: KINDS + SEA_GRIDS }, () =>
    new Uint8Array((nx * ROWS) / SHORE_BLOCK).fill(90),
  );
  expect(
    [...fineShoreSteps({ ...map, shore: packShore(COLS, ROWS, blocks, grids) }, field.form!)]
      .length,
  ).toBeGreaterThan(0);
  expect(blocks.size).toBeGreaterThan(50);
  // (Drawing the land works out its colours.)
  buildChunkGeometry(map, field, 0, 0, 16);
  return { map, field };
}

let map: MapInput;
let field: HeightField;
beforeAll(() => {
  ({ map, field } = world());
});

const marker = (id: string, col: number, row: number, look: Partial<SettlementLook>): Marker => ({
  id,
  col,
  row,
  label: id,
  color: '#aa3344',
  major: true,
  look: {
    group: 'latin_west',
    culture: 'frankish',
    tier: 4,
    castle: false,
    walls: 2,
    port: false,
    capital: false,
    greatCity: false,
    religion: 'latin_christianity',
    ...look,
  },
});

/** Has a town built as the worker does, everything sent to and fro as between page and worker. */
function byWorker(f: HeightField, m: Marker, setting: TownSetting): TownShape {
  const { id, col, row, color, major, look } = m;
  const order = {
    mark: { id, col, row, color, major, look },
    x: col + 0.5,
    z: row + 0.5,
    setting,
    land: cutLand(f, col, row),
  };
  const sent = structuredClone(order, { transfer: pieceBuffers(order.land) });
  const shape = globalThis.annoTownBuilder!.build(sent);
  return structuredClone(shape, { transfer: shapeBuffers(shape) });
}

const bytes = (a: ArrayBufferView) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
function expectSame(got: TownShape, want: TownShape, why: string): void {
  const names = Object.keys(want) as (keyof TownShape)[];
  expect(Object.keys(got).sort(), why).toEqual([...names].sort());
  for (const k of names) {
    const [a, b] = [got[k], want[k]];
    if (!ArrayBuffer.isView(b)) expect(a, `${why}: ${k}`).toEqual(b);
    else if (!bytes(a as Float32Array).equals(bytes(b))) throw new Error(`${why}: ${k} differs`);
  }
}

/** Every kind of town the test looks at. */
function* towns(): Generator<[Marker, TownSetting]> {
  let i = 0;
  // (Over the whole world, its edges among them.)
  const at = () => [(i * 7 + (i % 3) * 23) % COLS, (i * 11 + (i % 5)) % ROWS] as const;
  const setting = (): TownSetting => ({
    year: 1000 + ((i * 37) % 500),
    low: i % 4 === 3,
    far: i % 5 < 2,
    ...(i % 3 ? { roads: [i % 6, (i % 6) - 3.1] } : {}),
  });
  for (const c of regional as unknown as { id: string; group: string }[])
    for (const k of [0, 1]) {
      i++;
      const [col, row] = at();
      const religion = [
        'latin_christianity',
        'sunni_islam',
        'hinduism',
        'buddhism',
        'eastern_orthodox',
        'judaism',
        'chinese_religion',
      ][i % 7]!;
      yield [
        marker(`town_${i}`, col, row, {
          culture: c.id,
          group: c.group,
          religion,
          tier: 1 + (i % 6),
          walls: i % 6,
          castle: i % 5 === 0,
          capital: i % 9 === 0,
          port: i % 2 === 0,
          prosperity: i % 4,
          constructing: i % 7 === 0,
          ...(i % 6 === 0 ? { sackedYearsAgo: i % 9 } : {}),
          ...(k
            ? {
                buildings: {
                  farms: i % 5,
                  markets: i % 4,
                  roads: i % 4,
                  ports: i % 5,
                  health: i % 4,
                  learning: i % 2,
                  mines: i % 2,
                  barracks: i % 4,
                  stables: i % 3,
                  archery: i % 3,
                  siege_works: i % 3,
                  worship_main: i % 4,
                  core_government: i % 5,
                },
              }
            : {}),
        } as Partial<SettlementLook>),
        setting(),
      ];
    }
  const states = [
    { stage: 1 },
    { stage: 2 },
    { stage: 3 },
    { stage: 3, damaged: true },
    { stage: 1, old: true },
    { stage: 1, old: true, busy: true },
  ] as const;
  for (const id of Object.keys(MONUMENT_MODELS).filter((_, k) => k % 4 === 0)) {
    i++;
    const [col, row] = at();
    const monument = { id, ...states[i % states.length]! };
    yield [marker(`town_${i}`, col, row, { tier: 1 + (i % 6), monument }), setting()];
  }
  for (const id of Object.keys(LANDMARKS).filter((_, k) => k % 5 === 0 || k < 3)) {
    i++;
    const [col, row] = at();
    yield [marker(id, col, row, { tier: 3 + (i % 4), walls: i % 6, port: i % 2 === 0 }), setting()];
  }
  yield [marker('constantinople', 40, 30, { tier: 6, walls: 5, port: true }), { year: 1000 }];
  yield [{ ...marker('plain', 71, 20, {}), look: undefined }, {}];
}

describe('a town from the worker', () => {
  it('is the one the page would make, to the last byte', () => {
    globalThis.annoTownBuilder!.prepare(structuredClone(landBase(field)));
    let n = 0;
    for (const [m, setting] of towns()) {
      const whole = townShape(m, field, m.col + 0.5, m.row + 0.5, setting);
      expectSame(byWorker(field, m, setting), whole, `${m.id} at ${m.col}, ${m.row}`);
      n++;
    }
    expect(n).toBeGreaterThan(130);
  }, 120_000);

  it('becomes the same model', () => {
    const m = marker('rome', 40, 30, {
      port: true,
      tier: 5,
      monument: { id: Object.keys(MONUMENT_MODELS)[0]!, stage: 3 },
    });
    const a = settlementModel(m, field, 40.5, 30.5);
    globalThis.annoTownBuilder!.prepare(landBase(field));
    const b = townObject(byWorker(field, m, {}));
    const [p, q] = [a.children[0] as THREE.Mesh, b.children[0] as THREE.Mesh];
    expect([a.children.length, b.children.length]).toEqual([1, 1]);
    // (One material for all towns, whoever builds them.)
    expect(q.material).toBe(p.material);
    expect(q.userData).toEqual(p.userData);
    expect(q.userData['wonder']).toBeDefined();
    const look = (o: THREE.Mesh) => {
      const g = o.geometry as THREE.BufferGeometry;
      return {
        names: Object.keys(g.attributes),
        sizes: Object.values(g.attributes).map((v) => [v.itemSize, v.count, v.normalized]),
        index: g.index,
        ball: g.boundingSphere,
        drawn: g.drawRange,
        scale: o.scale.toArray(),
        shadows: [o.castShadow, o.receiveShadow],
      };
    };
    expect(look(q)).toEqual(look(p));
    for (const near of [false, true]) {
      townDetail(a, near);
      townDetail(b, near);
      expect(look(q)).toEqual(look(p));
      expect(q.geometry.drawRange.count).toBe(near ? Infinity : q.userData['coarse']);
    }
  });

  it('stands as before in worlds without a shaped land, or whose land was never drawn', () => {
    const [w, h] = [80, 80];
    const y = new Float32Array(w * h).map((_, i) => 0.1 + Math.sin(i * 0.7) * 0.06);
    const bare = buildHeights(map);
    for (const f of [{ w, h, per: 2, y }, bare]) {
      globalThis.annoTownBuilder!.prepare(landBase(f));
      for (const [col, row] of [
        [20, 20],
        [0, 39],
        [39, 0],
      ] as const) {
        const m = marker('t', col, row, { port: true, tier: 6 });
        expectSame(
          byWorker(f, m, {}),
          townShape(m, f, col + 0.5, row + 0.5, {}),
          `${f.w}: ${col}, ${row}`,
        );
      }
    }
  });

  it('never asks for land beyond what is sent along, and would say so', () => {
    const m = marker('t', 40, 30, { tier: 6 });
    expect(() => townShape(m, field, 40.5, 30.5, { reach: 1 })).toThrow(/too far away/);
  });
});

describe('the land round a town', () => {
  it('has the same heights, rivers and colours as the whole land, also where the world meets itself', () => {
    const land = new NarrowLand(landBase(field));
    for (const [col, row] of [
      [0, 37],
      [71, 37],
      [3, 0],
      [40, 55],
      [5, 14],
      [30, 14],
      [69, 28],
    ] as const) {
      const f = land.lay(cutLand(field, col, row));
      let river = 0;
      for (let i = 0; i < 1500; i++) {
        const x = col + 0.5 + Math.sin(i * 12.9898) * PIECE_REACH;
        const z = row + 0.5 + Math.sin(i * 78.233) * PIECE_REACH;
        expect(heightAt(f, x, z)).toBe(heightAt(field, x, z));
        expect(riverAt(f.form!, x, z)).toBe(riverAt(field.form!, x, z));
        expect(groundColorAt(f, x, z)).toEqual(groundColorAt(field, x, z));
        river = Math.max(river, riverAt(f.form!, x, z));
      }
      if (row === 37 || row === 14) expect(river).toBeGreaterThan(0.5);
    }
  });

  it('holds up what stands on it: in the mountains every place lies on a drawn triangle', () => {
    const g = buildChunkGeometry(map, field, 1, 0, CLOSE);
    const p = g.getAttribute('position');
    const idx = g.getIndex()!;
    const faces = (CHUNK * 8 + 1) ** 2 * 2;
    let seen = 0;
    for (let t = 0; t < faces; t += 37) {
      const [a, b, c] = [0, 1, 2].map((k) => idx.getX(t * 3 + k)) as [number, number, number];
      const mix = (at: (i: number) => number) => at(a) * 0.5 + at(b) * 0.3 + at(c) * 0.2;
      const x = mix((i) => p.getX(i));
      const z = mix((i) => p.getZ(i));
      if (!fineThere(field.form!.fine!, x, z)) continue;
      seen++;
      expect(heightAt(field, x, z)).toBeCloseTo(
        mix((i) => p.getY(i)),
        3,
      );
    }
    expect(seen).toBeGreaterThan(500);
  });

  it('is cut anew for every town: a river that moves is there at once', () => {
    const moved = { ...map, flags: new Uint8Array(map.flags.length) };
    const f = buildHeights(map);
    const m = marker('riverside', 30, 14, { tier: 5 });
    globalThis.annoTownBuilder!.prepare(landBase(f));
    const before = byWorker(f, m, {});
    expect(setRivers(moved, f)).toBe(true);
    const after = byWorker(f, m, {});
    expect(bytes(after.position).equals(bytes(before.position))).toBe(false);
    expectSame(after, townShape(m, f, 30.5, 14.5, {}), 'after the river has gone');
  });
});
