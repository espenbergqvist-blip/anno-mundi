/** Phase 18c: town plans, landmarks of the right time, and the people on the roads. */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Marker } from '@anno/render';
import regional from '../../../data/cultures/regional.json';
import religions from '../../../data/religions/religions.json';
import { settlementModel } from './settlementModel.ts';
import { townCovering } from './townSize.ts';
import type { HeightField } from './heights.ts';
import { LANDMARKS, landmarksOf, landmarkStage, landmarkYears } from './landmarks.ts';
import { PILGRIM_TOWNS } from './pilgrimTowns.ts';
import { HOUSE_CAP, TownPlan, type Family, type PlanInput } from './townPlan.ts';
import { townGrowth } from './towns.ts';
import { trackOf, Wayfarers } from './wayfarers.ts';

const W = 80;
const land = (height: (x: number, z: number) => number): HeightField => {
  const y = new Float32Array(W * W);
  for (let r = 0; r < W; r++) for (let c = 0; c < W; c++) y[r * W + c] = height(c / 2, r / 2);
  return { w: W, h: W, per: 2, y };
};
const flat = land(() => 0.1);

const root = join(import.meta.dirname, '../../../data/settlements');
const ids = new Set(
  (readdirSync(root, { recursive: true }) as string[])
    .filter((f) => f.endsWith('.json'))
    .flatMap((f) => JSON.parse(readFileSync(join(root, f), 'utf8')) as { id: string }[])
    .map((s) => s.id),
);

const marker = (id: string, look: Partial<NonNullable<Marker['look']>> = {}): Marker => ({
  id,
  col: 20,
  row: 20,
  label: 'Test',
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
    religion: 'catholic',
    buildings: {},
    ...look,
  },
});

/** Every number of a model is finite; returns its vertices and size. */
function measure(o: THREE.Object3D): { n: number; box: THREE.Box3 } {
  let n = 0;
  o.traverse((m) => {
    if (!(m instanceof THREE.Mesh)) return;
    for (const a of Object.values((m.geometry as THREE.BufferGeometry).attributes))
      for (const v of a.array as Float32Array)
        if (!Number.isFinite(v)) throw new Error('a broken number');
    n += (m.geometry as THREE.BufferGeometry).attributes.position!.count;
  });
  return { n, box: new THREE.Box3().setFromObject(o) };
}

/** A small repeatable stream of numbers. */
const stream = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const input = (family: Family, tier: number, seed: number, x: Partial<PlanInput> = {}) => ({
  family,
  R: 0.2 + tier * 0.03,
  tier,
  walled: true,
  r: stream(seed),
  dry: () => true,
  core: 0.05,
  ...x,
});

describe('town plans', () => {
  const families: Family[] = ['radial', 'street', 'grid', 'yards', 'camp'];
  it('keep every house inside the edge, on dry land and off the walls', () => {
    for (const family of families)
      for (let tier = 1; tier <= 6; tier++)
        for (const seed of [11, 222, 3333]) {
          const dry = (x: number) => x < 0.12;
          const plan = new TownPlan(input(family, tier, seed, { dry }));
          plan.settle(1, 1);
          expect(plan.plots.length, `${family} ${tier}`).toBeGreaterThan(2);
          expect(plan.plots.length).toBeLessThanOrEqual(HOUSE_CAP[tier - 1]! * 1.35 + 1);
          let over = 0;
          for (const p of plan.plots) {
            expect(p.x).toBeLessThan(0.12);
            const d = Math.hypot(p.x, p.z);
            const edge = plan.edge(Math.atan2(p.z, p.x));
            // In the wall itself: never. Beyond it: suburbs at the gates, never far.
            if (Math.abs(d - edge) < 0.004) over++;
            expect(d, `${family} ${tier}`).toBeLessThan(edge + 0.18);
          }
          expect(over, `${family} ${tier}`).toBe(0);
        }
  });

  it('differ from town to town but never change for the same town', () => {
    const lay = (seed: number) => {
      const p = new TownPlan(input('radial', 4, seed));
      p.settle(1, 1);
      return JSON.stringify([p.gates, p.plots]);
    };
    expect(lay(5)).toBe(lay(5));
    expect(lay(5)).not.toBe(lay(6));
  });

  it('open gates towards the roads', () => {
    const roads = [0.4, 2.6, 4.7];
    const plan = new TownPlan(input('radial', 5, 9, { roads }));
    for (const a of roads)
      expect(Math.min(...plan.gates.map((g) => Math.abs(Math.sin((g - a) / 2))))).toBeLessThan(
        0.06,
      );
  });
});

describe('town models', () => {
  it('build in every culture and size, by the sea and on slopes', () => {
    const coast = land((x) => (x > 20.6 ? -0.2 : 0.1));
    const slope = land((x, z) => 0.2 + x * 0.02 + Math.sin(z) * 0.05);
    for (const c of regional as unknown as { id: string; group: string }[]) {
      let last = 0;
      for (const tier of [1, 3, 6]) {
        const m = marker('some_town', { culture: c.id, group: c.group, tier, port: tier === 3 });
        const { n, box } = measure(settlementModel(m, tier === 3 ? coast : slope, 20.5, 20.5));
        expect(n, `${c.id} ${tier}`).toBeGreaterThan(200);
        // Never so heavy that a screen full of towns slows a small computer.
        expect(n, `${c.id} ${tier}`).toBeLessThan(90000);
        expect(box.max.x - box.min.x, `${c.id} ${tier}`).toBeLessThan(4.5);
        if (tier === 6) expect(n, c.id).toBeGreaterThan(last * 0.8);
        last = n;
      }
    }
  }, 60_000);

  it('are lighter on Low graphics', () => {
    const at = (low: boolean) =>
      measure(settlementModel(marker('rome'), flat, 20.5, 20.5, { low })).n;
    expect(at(true)).toBeLessThan(at(false) * 0.87);
  });
});

describe('landmarks', () => {
  // (Every landmark of the world is built whole: seconds on a slow machine.)
  it('belong to real settlements and build without broken numbers', () => {
    for (const [id, list] of Object.entries(LANDMARKS)) {
      expect(ids.has(id), id).toBe(true);
      for (const l of list) {
        const o = new THREE.Group();
        for (const g of l.build()) o.add(new THREE.Mesh(g));
        const { n, box } = measure(o);
        expect(n, id).toBeGreaterThan(0);
        // (The models of wonders may be finer; monuments.test.ts holds them to their own measure.)
        if (!l.model) expect(n, id).toBeLessThan(30000);
        // Within the room it asked for (a little over is a flight of steps or an eave).
        const far = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z);
        expect(far, id).toBeLessThan(l.r * 1.7);
      }
    }
  }, 60_000);

  it('show only in their own time', () => {
    const count = (id: string, year: number, faith = 'catholic') =>
      landmarksOf(id, year, faith).length;
    // Nothing whose first year lies ahead is ever shown.
    for (const [id, list] of Object.entries(LANDMARKS))
      for (const l of list)
        if (l.from !== undefined && l.from > 1000)
          expect(landmarksOf(id, 1000, l.faiths?.[0] ?? 'catholic'), id).not.toContain(l);
    expect(count('yasodharapura', 1200)).toBeGreaterThan(count('yasodharapura', 1000));
    expect(landmarkStage('samarkand', 1000)).not.toBe(landmarkStage('samarkand', 1450));
    expect(landmarkStage('no_such_town', 1000)).toBe('');
    // Great buildings raised after the game begins replace plainer ones in their own year.
    for (const [id, year] of [
      ['venice', 1094],
      ['khajuraho', 1030],
      ['bhubaneswar', 1090],
      ['cluny', 1130],
      ['paris', 1182],
      ['florence', 1436],
    ] as const) {
      const heart = (y: number) =>
        landmarksOf(
          id,
          y,
          id === 'khajuraho' || id === 'bhubaneswar' ? 'hinduism' : 'latin_christianity',
        ).find((l) => l.at === 'centre');
      expect(heart(year - 1), id).toBeDefined();
      expect(heart(year), id).toBeDefined();
      expect(heart(year), id).not.toBe(heart(year - 1));
    }
  });

  it('tell for which years they stand as in a given one', () => {
    let changes = 0;
    for (const id of [...Object.keys(LANDMARKS), 'no_such_town']) {
      // (Nothing happens but round the years in which something comes or goes.)
      const turns = (LANDMARKS[id] ?? []).flatMap((l) => [l.from ?? 1000, (l.until ?? 1500) + 1]);
      const years = [
        ...new Set([999, 1000, 1250, 1500, ...turns.flatMap((y) => [y - 1, y, y + 1])]),
      ]
        .filter((y) => y >= 999 && y <= 1500)
        .sort((a, b) => a - b);
      for (let i = 0; i < years.length; i++) {
        const year = years[i]!;
        const [first, last] = landmarkYears(id, year);
        expect(first <= year && year <= last, `${id} ${year}`).toBe(true);
        // The same from the first year to the last, and others before and after.
        const same = (y: number) => landmarkStage(id, y) === landmarkStage(id, year);
        const next = year + 1;
        expect(next <= last, `${id} ${year}`).toBe(same(next));
        expect(year - 1 >= first, `${id} ${year}`).toBe(same(year - 1));
        if (!same(next)) changes++;
      }
    }
    expect(changes).toBeGreaterThan(50);
  });

  it('put at most one building at the heart of a town', () => {
    for (const id of Object.keys(LANDMARKS))
      for (const year of [1000, 1100, 1200, 1300, 1400, 1500])
        for (const faith of religions.map((r) => r.id))
          expect(
            landmarksOf(id, year, faith).filter((l) => l.at === 'centre').length,
          ).toBeLessThanOrEqual(1);
  });
});

describe('people on the roads', () => {
  const road = (n = 40) => Array.from({ length: n }, (_, i) => [i * 0.25, 10] as const);
  it('walk the last stretch to the gate only', () => {
    const t = trackOf({ pts: road(), kind: 'pilgrims', count: 2, gate: 0.6, seed: 0.2 })!;
    expect(t.to).toBeCloseTo(9.75 - 0.6);
    expect(t.to - t.from).toBeLessThanOrEqual(5.0001);
    // Towns too close together: no room to walk.
    expect(trackOf({ pts: road(4), kind: 'pilgrims', count: 2, gate: 0.6, seed: 0.2 })).toBeNull();
  });

  it('are shown near the camera, fewer on Low, none when hidden', () => {
    const w = new Wayfarers(flat, 40);
    w.setWays([{ pts: road(), kind: 'pilgrims', count: 4, gate: 0.6, seed: 0.2 }]);
    w.update(10, 7, 10, 12, true, false);
    const all = w.shown;
    w.update(10, 7, 10, 12, true, true);
    expect(all).toBeGreaterThan(w.shown);
    expect(w.shown).toBeGreaterThan(0);
    w.update(10, 7, 10, 12, false, false);
    expect(w.shown).toBe(0);
    w.dispose();
  });

  it('go only to towns that exist', () => {
    for (const id of Object.keys(PILGRIM_TOWNS)) expect(ids.has(id), id).toBe(true);
  });
});

describe('the houses of a town (owner report, 28 December 2026)', () => {
  const big = { col: 10, row: 10, look: { tier: 6 } };
  const small = { col: 12, row: 10, look: { tier: 1 } };

  it('a big city covers the edge of the squares beside it, a small town does not', () => {
    // 1 square from the middle of the city: on the square to its left, among its houses.
    expect(townCovering([big, small], 9.5, 10.5, 1000)).toEqual({ col: 10, row: 10 });
    expect(townCovering([big, small], 9.3, 10.5, 1000)).toBeNull();
    expect(townCovering([big, small], 12.5, 11.1, 1000)).toBeNull();
  });

  it('takes the nearest town, also across the seam of the map', () => {
    expect(townCovering([{ ...big, col: 11 }, small], 12.2, 10.5, 1000)).toEqual({
      col: 12,
      row: 10,
    });
    expect(townCovering([{ ...big, col: 0 }], 999.8, 10.5, 1000)).toEqual({ col: 0, row: 10 });
  });
});

describe('the size of a town on the screen', () => {
  it('lets small towns grow as the camera draws away, and leaves great ones as they are', () => {
    for (const tier of [1, 2, 3, 4, 5, 6]) {
      expect(townGrowth(tier, 8)).toBe(1);
      for (let d = 20; d < 72; d++)
        expect(townGrowth(tier, d + 1) - townGrowth(tier, d)).toBeGreaterThanOrEqual(0);
    }
    expect(townGrowth(1, 65)).toBe(1.5);
    expect(townGrowth(6, 65)).toBe(1);
  });
  it('never pops: no more than a few hundredths from one step of the wheel to the next', () => {
    for (let d = 20; d < 72; d++)
      expect(townGrowth(1, d + 1) - townGrowth(1, d)).toBeLessThan(0.03);
  });
});
