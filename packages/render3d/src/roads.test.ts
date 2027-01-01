/**
 * Speed pass 5: one improved road no longer draws all the roads of the world again. Whatever comes
 * in whatever order (new levels, new roads, moved rivers, in the middle of a redraw), the shape and
 * what the graphics chip has of it must be those of a full redraw.
 */
import type * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapInput, RoadView } from '@anno/render';
import { FINE_SIDE, packFine } from './fineRelief.ts';
import { buildHeights, groundAt, setRivers } from './heights.ts';
import { RoadNetwork } from './roads.ts';

// (Whole networks are compared number by number, which takes a while on a busy computer.)
vi.setConfig({ testTimeout: 60_000 });

// The clock goes on by one at every look, so that a budget buys the same steps on any computer:
// STEP is one way to find or two roads to draw.
const STEP = 2;
beforeEach(() => {
  let looks = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => looks++);
});
afterEach(() => vi.restoreAllMocks());
const NOTHING_YET = { ways: false, drawn: false };

const COLS = 96;
const ROWS = 48;
const PLAINS = 4;
const HILLS = 5;

/** Always the same row of numbers from 0 to 1. */
function row(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}

function landMap(): MapInput {
  const r = row(7);
  const terrain = new Uint8Array(COLS * ROWS).fill(PLAINS);
  for (let i = 0; i < terrain.length; i++) if (r() < 0.2) terrain[i] = HILLS;
  // A strait down the middle, so that some pairs have no road.
  for (let y = 0; y < ROWS; y++) for (let x = 46; x < 49; x++) terrain[y * COLS + x] = 0;
  return {
    cols: COLS,
    rows: ROWS,
    terrain,
    flags: new Uint8Array(COLS * ROWS),
    distLand: new Uint8Array(COLS * ROWS),
    terrainKeys: ['deep_ocean', 'shallow_sea', 'coastal_water', 'lake', 'plains', 'hills'],
    openOceanTens: 20,
    flagBits: { riverEast: 1, riverSouth: 2, coastal: 4 },
    snowTier: new Uint8Array(COLS * ROWS),
    noSnow: 255,
    equatorRow: ROWS - 1,
    region: new Uint16Array(COLS * ROWS),
    sites: [],
  };
}

/** Towns on a rough grid, each joined to the next to the east (also over the edge) and south. */
function pairs(): RoadView[] {
  const r = row(3);
  const at = (i: number, j: number) => ({
    col: Math.floor(i * 12 + r() * 6),
    row: Math.floor(4 + j * 12 + r() * 6),
  });
  const towns = Array.from({ length: 8 }, (_, i) => [0, 1, 2, 3].map((j) => at(i, j)));
  const out: RoadView[] = [];
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 4; j++) {
      const from = towns[i]![j]!;
      const e = (i + 1) % 8;
      out.push({ a: `t${i}${j}`, b: `t${e}${j}`, from, to: towns[e]![j]!, level: 0 });
      if (j < 3)
        out.push({ a: `t${i}${j}`, b: `t${i}${j + 1}`, from, to: towns[i]![j + 1]!, level: 0 });
    }
  return out;
}

const NAMES = ['position', 'side', 'color'] as const;
type Lists = Record<(typeof NAMES)[number] | 'index', number[]>;

const shapeOf = (net: RoadNetwork): THREE.BufferGeometry =>
  (net.group.children[0] as THREE.Mesh).geometry;
const list = (g: THREE.BufferGeometry, name: string) =>
  (name === 'index' ? g.getIndex()! : g.getAttribute(name)) as THREE.BufferAttribute;
const listsOf = (g: THREE.BufferGeometry): Lists =>
  Object.fromEntries([...NAMES, 'index'].map((n) => [n, [...list(g, n).array]])) as Lists;

/** What the graphics chip has: whole lists at first, then only the parts it is sent. */
class Chip {
  private shape: THREE.BufferGeometry | null = null;
  private readonly has = new Map<string, { version: number; data: number[] }>();
  /** How many numbers the last picture sent. */
  sent = 0;
  picture(net: RoadNetwork): Lists {
    const g = shapeOf(net);
    if (g !== this.shape) this.has.clear();
    this.shape = g;
    this.sent = 0;
    for (const name of [...NAMES, 'index']) {
      const a = list(g, name);
      const old = this.has.get(name);
      if (!old) {
        // (As three.js: a new buffer takes the whole list, and the list of parts is left as it is.)
        this.has.set(name, { version: a.version, data: [...a.array] });
        this.sent += a.array.length;
      } else if (old.version < a.version) {
        const parts = a.updateRanges.length
          ? a.updateRanges
          : [{ start: 0, count: a.array.length }];
        for (const p of parts)
          for (let i = p.start; i < p.start + p.count; i++, this.sent++) old.data[i] = a.array[i]!;
        a.clearUpdateRanges();
        old.version = a.version;
      }
    }
    return Object.fromEntries([...this.has].map(([n, x]) => [n, x.data])) as Lists;
  }
}

/** Works until there is nothing left to do; what it brought. */
function finish(net: RoadNetwork, budget = 1000): { ways: boolean; drawn: number; steps: number } {
  const all = { ways: false, drawn: 0, steps: 0 };
  for (let news = net.work(budget); news; news = net.work(budget)) {
    all.ways ||= news.ways;
    all.drawn += news.drawn ? 1 : 0;
    all.steps++;
  }
  return all;
}

/** The roads as they would be if all were drawn now, in the order in which they were first told. */
function fresh(map: MapInput, field: ReturnType<typeof buildHeights>, roads: RoadView[]): Lists {
  const net = new RoadNetwork(map, field);
  net.setRoads(roads);
  finish(net);
  return listsOf(shapeOf(net));
}

/** (Compared by hand: a hundred thousand numbers are no use in a message.) */
function same(a: Lists, b: Lists, when: string): void {
  for (const n of [...NAMES, 'index'] as const) {
    expect(a[n].length, `${when}: ${n}`).toBe(b[n].length);
    expect(
      a[n].findIndex((x, i) => !Object.is(x, b[n][i])),
      `${when}: ${n}`,
    ).toBe(-1);
  }
}

describe('roads that change (speed pass 5)', () => {
  it('after every turn the shape, and what the graphics chip has, are those of a full redraw', () => {
    const map = landMap();
    const field = buildHeights(map);
    const net = new RoadNetwork(map, field);
    const chip = new Chip();
    let roads = pairs();
    net.setRoads(roads);
    expect(finish(net)).toMatchObject({ ways: true, drawn: 1 });
    const whole = chip.picture(net).side.length;
    const shape = shapeOf(net);
    const r = row(11);
    for (let turn = 1; turn <= 25; turn++) {
      // A few roads get better or worse, are seen or lost from sight; in one turn all of them are.
      const share = turn === 9 ? 1 : 0.08;
      roads = roads.map((x) => (r() < share ? { ...x, level: Math.floor(r() * 4) } : x));
      net.setRoads(roads);
      // Nothing is left to do, and the ways are as they were.
      expect(net.work(STEP)).toBeNull();
      expect(shapeOf(net)).toBe(shape);
      const now = fresh(map, field, roads);
      same(listsOf(shape), now, `turn ${turn}`);
      // From the 15th to the 19th turn the player looks from too far away to see roads.
      if (turn >= 15 && turn < 20) continue;
      same(chip.picture(net), now, `on the chip, turn ${turn}`);
      if (share < 1) expect(chip.sent).toBeLessThan(whole * (turn === 20 ? 1.2 : 0.6));
    }
  });

  it('sends the part of the one road that has changed, and nothing for a road that looks the same', () => {
    const map = landMap();
    const net = new RoadNetwork(map, buildHeights(map));
    const chip = new Chip();
    const roads = pairs();
    net.setRoads(roads);
    finish(net);
    chip.picture(net);
    net.setRoads(roads.map((x, i) => (i === 5 ? { ...x, level: 1 } : x)));
    const before = listsOf(shapeOf(net));
    const [side, color] = [list(shapeOf(net), 'side'), list(shapeOf(net), 'color')];
    expect(side.updateRanges).toHaveLength(1);
    expect(color.updateRanges).toEqual(side.updateRanges);
    const { start, count } = side.updateRanges[0]!;
    // Its corners all have the look of a road, and all the others that of a track.
    const looks = (from: number, to: number) => {
      const seen = new Set<string>();
      for (let o = from; o < to; o += 3)
        seen.add(
          [...before.color.slice(o, o + 3), before.side[o + 2]].map((x) => x!.toFixed(3)).join(),
        );
      return [...seen];
    };
    expect(looks(start, start + count)).toEqual(['0.340,0.250,0.155,1.050']);
    expect(looks(0, start)).toEqual(['0.300,0.215,0.130,0.750']);
    expect(looks(start + count, before.color.length)).toEqual(['0.300,0.215,0.130,0.750']);
    chip.picture(net);
    expect(chip.sent).toBe(2 * count);
    // Paved is paved, whatever its level; and the same news again is no news.
    net.setRoads(roads.map((x, i) => (i === 5 ? { ...x, level: 2 } : x)));
    chip.picture(net);
    net.setRoads(roads.map((x, i) => (i === 5 ? { ...x, level: 4 } : x)));
    net.setRoads(roads.map((x, i) => (i === 5 ? { ...x, level: 4 } : x)));
    chip.picture(net);
    expect(chip.sent).toBe(0);
  });

  it('new roads take the long way, but those that lie already are not measured again', () => {
    const map = landMap();
    const field = buildHeights(map);
    const net = new RoadNetwork(map, field);
    const chip = new Chip();
    const all = pairs();
    let told = all.slice(0, 20);
    net.setRoads(told);
    finish(net);
    chip.picture(net);
    for (const upto of [21, 30, all.length]) {
      told = all.slice(0, upto).map((x, i) => (i % 7 === upto % 7 ? { ...x, level: 2 } : x));
      net.setRoads(told);
      expect(finish(net)).toMatchObject({ ways: true, drawn: 1 });
      const now = fresh(map, field, told);
      same(listsOf(shapeOf(net)), now, `${upto} roads`);
      same(chip.picture(net), now, `${upto} roads on the chip`);
    }
    // Shown by a river that moves without a word: the old roads stay where they were laid.
    const before = listsOf(shapeOf(net));
    for (let c = 4; c < 44; c++) map.flags[22 * COLS + c] = 2;
    expect(setRivers(map, field)).toBe(true);
    const more: RoadView = {
      a: 't00',
      b: 't22',
      from: told[0]!.from,
      to: { col: 26, row: 30 },
      level: 1,
    };
    net.setRoads([...told, more]);
    finish(net);
    const after = listsOf(shapeOf(net));
    expect(after.position.length).toBeGreaterThan(before.position.length);
    expect(after.position.slice(0, before.position.length)).toEqual(before.position);
    // Told that the ground has moved, all are laid on it anew.
    net.relay();
    expect(finish(net)).toMatchObject({ ways: false, drawn: 1 });
    same(listsOf(shapeOf(net)), fresh(map, field, [...told, more]), 'the ground has moved');
    expect(listsOf(shapeOf(net)).position.slice(0, before.position.length)).not.toEqual(
      before.position,
    );
  });

  it('shows only the roads it is told of now: those of another game or player have no width', () => {
    const map = landMap();
    const field = buildHeights(map);
    const net = new RoadNetwork(map, field);
    const chip = new Chip();
    /** Place and colour of all corners that have some width. */
    const seen = (l: Lists): number[] => {
      const out: number[] = [];
      for (let o = 0; o < l.side.length; o += 3)
        if (l.side[o + 2]! > 0) out.push(...l.position.slice(o, o + 3), ...l.color.slice(o, o + 3));
      return out;
    };
    const alike = (a: number[], b: number[]) => {
      expect(a.length).toBe(b.length);
      expect(a.findIndex((x, i) => !Object.is(x, b[i]))).toBe(-1);
    };
    // The world behind the title knows every road, and some are paved there.
    const title = pairs().map((x, i) => ({ ...x, level: i % 4 }));
    net.setRoads(title);
    finish(net);
    chip.picture(net);
    // The realm that is played then knows two thirds of them, as tracks and roads.
    const mine = title.filter((_, i) => i % 3 > 0).map((x, i) => ({ ...x, level: i % 2 }));
    net.setRoads(mine);
    expect(net.work(STEP)).toBeNull(); // (nothing is drawn again for it)
    const only = fresh(map, field, mine);
    expect(seen(only)).toHaveLength(only.position.length * 2);
    alike(seen(chip.picture(net)), seen(only));
    // Nor do they come back when all is drawn anew, or when a road is still to be found.
    net.relay();
    finish(net);
    alike(seen(chip.picture(net)), seen(only));
    // Their ways are kept, and the player who knows them sees them again.
    expect(net.pathBetween(title[0]!.a, title[0]!.b)).not.toBeNull();
    net.setRoads(title);
    expect(net.work(STEP)).toBeNull();
    alike(seen(chip.picture(net)), seen(fresh(map, field, title)));
  });

  it('a river that moves lays the roads anew, also in the middle of another redraw', () => {
    const map = landMap();
    const field = buildHeights(map);
    const net = new RoadNetwork(map, field);
    const chip = new Chip();
    const r = row(29);
    const all = pairs();
    let told = all.slice(0, 25);
    net.setRoads(told);
    finish(net);
    chip.picture(net);
    for (let turn = 0; turn < 6; turn++) {
      // A few steps of a redraw, then new levels, a new road and a new river.
      net.relay();
      for (let i = 0; i < 3 + turn; i++) expect(net.work(STEP)).toEqual(NOTHING_YET);
      told = told.map((x) => (r() < 0.3 ? { ...x, level: Math.floor(r() * 3) } : x));
      net.setRoads(told);
      for (let i = 0; i < 2; i++) expect(net.work(STEP)).toEqual(NOTHING_YET);
      told = [...told, { ...all[25 + turn]!, level: turn % 3 }];
      net.setRoads(told);
      for (let c = 4; c < 44; c++) map.flags[(10 + turn * 5) * COLS + c] = 2;
      expect(setRivers(map, field)).toBe(true);
      net.relay();
      for (let i = 0; i < 4; i++) expect(net.work(STEP)?.drawn).toBe(false);
      told = told.map((x) => (r() < 0.3 ? { ...x, level: Math.floor(r() * 3) } : x));
      net.setRoads(told);
      expect(finish(net, STEP).drawn).toBe(1);
      const now = fresh(map, field, told);
      same(listsOf(shapeOf(net)), now, `river ${turn}`);
      same(chip.picture(net), now, `river ${turn} on the chip`);
    }
  });

  it('says when a way has been found, and only then; new copies lie either side of the date line', () => {
    const map = landMap();
    const net = new RoadNetwork(map, buildHeights(map));
    expect(net.work(STEP)).toBeNull();
    net.place(COLS * 0.9);
    const roads = pairs();
    net.setRoads(roads);
    const steps: boolean[] = [];
    let news = net.work(STEP);
    for (; news && !news.drawn; news = net.work(STEP)) steps.push(news.ways);
    expect(news).toEqual({ ways: false, drawn: true });
    // First the ways (some pairs have the strait between them), then the drawing, which is no news.
    const found = steps.filter(Boolean).length;
    expect(found).toBeGreaterThan(40);
    expect(found).toBeLessThan(roads.length);
    expect(steps.slice(roads.length)).toEqual(steps.slice(roads.length).fill(false));
    expect(steps.length).toBeGreaterThan(roads.length + 15);
    expect(net.group.children.map((o) => o.position.x)).toEqual([0, COLS]);
    expect(net.work(STEP)).toBeNull();
    // Two ports without a road between them: found over the sea.
    const [a, b] = [
      { col: 45, row: 6 },
      { col: 49, row: 40 },
    ];
    expect(net.seaPath('p', 'q', a, b)).toBeNull();
    expect(net.work(STEP)).toEqual({ ways: true, drawn: false });
    expect(net.seaPath('p', 'q', a, b)!.length).toBeGreaterThan(10);
    // One that cannot be reached is asked for once, and brings no news.
    expect(net.seaPath('p', 'z', a, { col: 20, row: 20 })).toBeNull();
    expect(net.work(STEP)).toEqual({ ways: false, drawn: false });
    expect(net.work(STEP)).toBeNull();
  });
});

describe('roads in the mountains', () => {
  /** A wall of mountains across the way, with one pass a little to the side of the straight line. */
  const PASS = 25.5;
  const walled = (fine: boolean) => {
    const map = landMap();
    map.terrain.fill(PLAINS);
    map.terrainKeys = [...map.terrainKeys, 'mountains'];
    for (let y = 0; y < ROWS; y++)
      for (let x = 22; x < 28; x++) map.terrain[y * COLS + x] = map.terrainKeys.length - 1;
    if (fine)
      map.fine = packFine(COLS, ROWS, (bx, by) =>
        Int8Array.from({ length: FINE_SIDE ** 2 }, (_, i) => {
          const x = (bx * FINE_SIDE + (i % FINE_SIDE) + 0.5) / 8;
          const z = (by * FINE_SIDE + Math.floor(i / FINE_SIDE) + 0.5) / 8;
          const wall = Math.max(0, 1 - Math.abs(x - 25) / 2);
          return Math.round(120 * wall * Math.min(1, Math.abs(z - PASS) / 0.8) - 60 * wall);
        }),
      );
    const f = buildHeights(map);
    const net = new RoadNetwork(map, f);
    net.setRoads([
      { a: 'w', b: 'e', from: { col: 18, row: 24 }, to: { col: 32, row: 24 }, level: 0 },
    ]);
    for (let i = 0; i < 500; i++) net.work(50);
    return { f, way: net.pathBetween('w', 'e')! };
  };
  const crossing = (way: [number, number][]) =>
    way.reduce((a, b) => (Math.abs(b[0] - 25) < Math.abs(a[0] - 25) ? b : a));

  it('takes the pass, not the summit', () => {
    const { f, way } = walled(true);
    const [x, z] = crossing(way);
    expect(Math.abs(z - PASS)).toBeLessThan(0.5);
    expect(groundAt(f, x, z)).toBeLessThan(groundAt(f, 25, 24.5) - 0.1);
    // It starts and ends in the towns, without gaps, and is the same every time.
    expect(way[0]).toEqual([18.5, 24.5]);
    expect(way.at(-1)).toEqual([32.5, 24.5]);
    for (let i = 1; i < way.length; i++)
      expect(Math.hypot(way[i]![0] - way[i - 1]![0], way[i]![1] - way[i - 1]![1])).toBeLessThan(
        0.3,
      );
    expect(walled(true).way).toEqual(way);
  });

  it('goes as before where the finer relief is missing', () => {
    const [, z] = crossing(walled(false).way);
    expect(Math.abs(z - 24.5)).toBeLessThan(0.7);
  });
});
