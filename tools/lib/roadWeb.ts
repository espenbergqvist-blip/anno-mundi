/**
 * The roads of the world as one web (landscape round 4, January 2027; `npm run bake-roads`).
 *
 * Each pair of neighbouring towns used to get a road of its own, and where two went the same way
 * they ran side by side, a hand's breadth apart. Here all of them are laid on one net of places, six
 * to a tile: a road that is there already is cheap to walk on and dear to walk beside, so that roads
 * going the same way become one trunk and part again at a fork. All roads are then found a second
 * and a third time among the others, and the whole web is smoothed at once, so that a trunk is the
 * very same line for every road on it (roads.ts draws it once).
 */
import { fineThere } from '../../packages/render3d/src/fineRelief.ts';
import type { HeightField } from '../../packages/render3d/src/heights.ts';
import { landHeight, riverAt, shoreAt } from '../../packages/render3d/src/landform.ts';
import { vnoise } from '../../packages/render3d/src/landCover.ts';
import { thinned, type Way } from '../../packages/render3d/src/roadFile.ts';
import type { MapInput } from '@anno/render';

/** Places to a tile (even, so that the middle of a tile is one of them). */
const PER = 6;
/** How far beside a road (places) it is dear to walk, and how dear beside what open land costs. */
const BESIDE = 6;
const DEAR = 1.5;
/** What a road that is there already costs. */
const TRODDEN = 0.44;
/** So far round the two towns (tiles) a road looks for its way. */
const ROOM = 5;

/** The going over each kind of land; what is steep costs by its slope besides. */
const GOING: Record<string, number> = {
  plains: 1,
  grassland: 1,
  steppe: 1.05,
  desert: 1.25,
  tundra: 1.35,
  forest: 1.35,
  jungle: 1.6,
  marsh: 2.2,
  hills: 1.3,
  mountains: 1.7,
  ice: 3,
};

type Place = { col: number; row: number };
export interface Link {
  from: Place;
  to: Place;
}

export function roadWeb(
  map: MapInput,
  f: HeightField,
  links: readonly Link[],
  say: (s: string) => void = () => undefined,
): (Way | null)[] {
  const form = f.form!;
  const fine = form.fine!;
  const W = map.cols * PER;
  const H = map.rows * PER;
  const going = map.terrainKeys.map((k) => GOING[k] ?? 0);
  const towns = new Set(links.flatMap((l) => [l.from, l.to]).map((t) => t.row * map.cols + t.col));
  const wrap = (x: number) => ((x % W) + W) % W;

  const high = new Float32Array(W * H).fill(NaN);
  const toll = new Float32Array(W * H);
  /** Height and cost of a place, worked out when first asked for. 0: nobody can go there. */
  const look = (i: number): void => {
    const x = (i % W) / PER;
    const z = Math.floor(i / W) / PER;
    const tile = Math.min(map.rows - 1, Math.floor(z)) * map.cols + (Math.floor(x) % map.cols);
    const y = Math.max(0, landHeight(form, x, z));
    high[i] = y;
    const land = towns.has(tile) ? 1 : going[map.terrain[tile]!]!;
    const wet = shoreAt(form, x, z) < 0.06;
    toll[i] = !land
      ? 0
      : wet
        ? 40
        : land *
            (0.6 +
              0.7 * vnoise(x * 0.9 + 5, z * 0.9 + 90) +
              0.7 * vnoise(x * 0.23 + 40, z * 0.23 + 7)) +
          // (Over a river by the shortest way, never along its bed.)
          3.2 * Math.max(0, Math.min(1, (riverAt(form, x, z) - 0.8) / 0.14)) +
          9 * Math.max(0, y - 0.35);
  };
  /** How many roads go over a place, and how near the next one is (places; for all but itself). */
  const used = new Uint16Array(W * H);
  const beside = new Uint16Array(W * H);
  const disc: [number, number][] = [];
  for (let dz = -BESIDE; dz <= BESIDE; dz++)
    for (let dx = -BESIDE; dx <= BESIDE; dx++)
      if (dx * dx + dz * dz <= BESIDE * BESIDE) disc.push([dx, dz]);
  const count = (way: readonly number[], by: 1 | -1): void => {
    for (const i of way) {
      used[i] = used[i]! + by;
      if (by > 0 ? used[i] !== 1 : used[i] !== 0) continue;
      const [x, z] = [i % W, Math.floor(i / W)];
      for (const [dx, dz] of disc) {
        const zz = z + dz;
        if (zz < 0 || zz >= H) continue;
        const k = zz * W + wrap(x + dx);
        beside[k] = beside[k]! + by;
      }
    }
  };

  const find = (l: Link): number[] | null => {
    const sx = l.from.col * PER + PER / 2;
    const sz = l.from.row * PER + PER / 2;
    let gx = l.to.col * PER + PER / 2;
    if (gx - sx > W / 2) gx -= W;
    if (sx - gx > W / 2) gx += W;
    const gz = l.to.row * PER + PER / 2;
    for (const room of [ROOM, ROOM * 3]) {
      const x0 = Math.min(sx, gx) - room * PER;
      const z0 = Math.max(0, Math.min(sz, gz) - room * PER);
      const w = Math.max(sx, gx) + room * PER - x0 + 1;
      const h = Math.min(H - 1, Math.max(sz, gz) + room * PER) - z0 + 1;
      const cost = new Float32Array(w * h).fill(Infinity);
      const from = new Int32Array(w * h).fill(-1);
      const done = new Uint8Array(w * h);
      const heap = new Heap();
      const start = (sz - z0) * w + sx - x0;
      const goal = (gz - z0) * w + gx - x0;
      cost[start] = 0;
      heap.put(0, start);
      const here = (i: number) => (Math.floor(i / w) + z0) * W + wrap((i % w) + x0);
      const price = (k: number): number => {
        if (Number.isNaN(high[k]!)) look(k);
        const t = toll[k]!;
        return used[k] ? t * TRODDEN : beside[k] ? t * DEAR : t;
      };
      while (heap.size) {
        const i = heap.take();
        if (done[i]) continue;
        done[i] = 1;
        if (i === goal) break;
        const a = here(i);
        const pa = price(a);
        const [cx, cz] = [i % w, Math.floor(i / w)];
        for (let dz = -1; dz <= 1; dz++)
          for (let dx = -1; dx <= 1; dx++) {
            const [nx, nz] = [cx + dx, cz + dz];
            if ((!dx && !dz) || nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
            const n = nz * w + nx;
            if (done[n]) continue;
            const b = here(n);
            const pb = price(b);
            if (!pb) continue;
            const len = (dx && dz ? Math.SQRT2 : 1) / PER;
            const climb = (high[b]! - high[a]!) / len;
            // (Two worn places side by side are not yet a road between them, but nearly.)
            const c = cost[i]! + len * ((pa + pb) / 2 + 11 * climb * climb);
            if (c >= cost[n]!) continue;
            cost[n] = c;
            from[n] = i;
            heap.put(c + (Math.hypot(nx - (gx - x0), nz - (gz - z0)) / PER) * 0.26, n);
          }
      }
      if (!done[goal]) continue;
      const out: number[] = [];
      for (let i = goal; i !== -1; i = from[i]!) out.push(here(i));
      return out.reverse();
    }
    return null;
  };

  const ways: (number[] | null)[] = links.map(() => null);
  for (let round = 0; round < 4; round++) {
    let changed = 0;
    links.forEach((l, k) => {
      const old = ways[k];
      if (old) count(old, -1);
      const way = find(l);
      if (way) count(way, 1);
      if (way?.join() !== old?.join()) changed++;
      ways[k] = way;
    });
    say(
      `round ${round + 1}: ${changed} roads lie anew, ${used.reduce((n, u) => n + +(u > 0), 0)} places`,
    );
  }

  // ---- the web: places and the steps between them ----
  const next = new Map<number, Set<number>>();
  const tie = (a: number, b: number) => (next.get(a) ?? next.set(a, new Set()).get(a)!).add(b);
  for (const way of ways)
    way?.forEach((b, i) => {
      if (!i) return;
      tie(way[i - 1]!, b);
      tie(b, way[i - 1]!);
    });
  const ends = new Set(
    links.flatMap((l) => [l.from, l.to]).map((t) => (t.row * PER + 3) * W + t.col * PER + 3),
  );
  // Smoothed all at once: every place moves towards its neighbours, a fork towards the middle of
  // its arms. In the mountains only a little, or the roads would leave their valleys.
  let at = new Map<number, [number, number]>();
  const slack = new Map<number, number>();
  for (const i of next.keys()) {
    const [x, z] = [(i % W) / PER, Math.floor(i / W) / PER];
    at.set(i, [x, z]);
    const y = high[i]!;
    let steep = 0;
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      steep = Math.max(
        steep,
        Math.abs(landHeight(form, x + Math.cos(a) * 0.3, z + Math.sin(a) * 0.3) - y),
      );
    }
    slack.set(i, ends.has(i) ? 0 : steep < 0.03 ? 60 : steep < 0.07 ? 24 : 7);
  }
  const near = (x: number, to: number) => x + Math.round((to - x) / map.cols) * map.cols;
  for (let pass = 0; pass < 60; pass++) {
    const now = new Map<number, [number, number]>();
    for (const [i, p] of at) {
      if (slack.get(i)! <= pass) {
        now.set(i, p);
        continue;
      }
      let [x, z] = [0, 0];
      const arms = next.get(i)!;
      for (const k of arms) {
        const q = at.get(k)!;
        x += near(q[0], p[0]);
        z += q[1];
      }
      const to: [number, number] = [(p[0] + x / arms.size) / 2, (p[1] + z / arms.size) / 2];
      const tile =
        Math.floor(to[1]) * map.cols + (((Math.floor(to[0]) % map.cols) + map.cols) % map.cols);
      const bad =
        shoreAt(form, to[0], to[1]) < 0.08 || !(going[map.terrain[tile]!] || towns.has(tile));
      now.set(i, bad ? p : to);
    }
    at = now;
  }
  // A field of small bends that is the same for all: no road runs ruler-straight over the plain.
  const bent = (i: number): [number, number] => {
    const [x, z] = at.get(i)!;
    if (ends.has(i) || fineThere(fine, x, z)) return [x, z];
    let calm = 1;
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        const [c, r] = [Math.floor(x) + dc, Math.floor(z) + dr];
        if (towns.has(r * map.cols + (((c % map.cols) + map.cols) % map.cols)))
          calm = Math.min(calm, Math.hypot(x - c - 0.5, z - r - 0.5) / 1.1);
      }
    // (Whole waves round the world, so that it closes at the date line.)
    const turn = (2 * Math.PI) / map.cols;
    const k = 0.14 * Math.max(0, calm);
    const to: [number, number] = [
      x + k * (Math.sin(z * 1.9 + x * turn * 190) + 1.5 * Math.sin(z * 0.8 - x * turn * 110)),
      z + k * (Math.sin(x * turn * 430 - z * 0.6) + 1.5 * Math.sin(x * turn * 190 + z * 0.3)),
    ];
    return shoreAt(form, to[0], to[1]) < 0.1 ? [x, z] : to;
  };
  const laid = new Map([...next.keys()].map((i) => [i, bent(i)] as const));
  // Each stretch between two forks is thinned once, for all the roads on it.
  const knot = (i: number) => ends.has(i) || next.get(i)!.size !== 2;
  const kept = new Map<string, Set<number>>();
  return ways.map((way, n) => {
    if (!way) return null;
    const out: Way = [];
    let lastX = links[n]!.from.col + 0.5;
    const add = (i: number) => {
      const [x, z] = laid.get(i)!;
      lastX = near(x, lastX);
      out.push([lastX, z]);
    };
    add(way[0]!);
    for (let a = 0; a < way.length - 1;) {
      let b = a + 1;
      while (!knot(way[b]!)) b++;
      const part = way.slice(a, b + 1);
      // (The same whichever way round it is walked.)
      const turned = part[0]! > part.at(-1)!;
      const list = turned ? [...part].reverse() : part;
      const key = `${list[0]} ${list[1]} ${list.at(-1)} ${list.length}`;
      let keep = kept.get(key);
      if (!keep) {
        let x = laid.get(list[0]!)![0];
        const line = list.map((i): [number, number] => [
          (x = near(laid.get(i)![0], x)),
          laid.get(i)![1],
        ]);
        const some = new Set(thinned(line, 0.01));
        kept.set(key, (keep = new Set(list.filter((_, j) => some.has(line[j]!)))));
      }
      for (const i of part.slice(1)) if (keep.has(i)) add(i);
      a = b;
    }
    return out;
  });
}

/** Places by what the way over them costs at least. */
class Heap {
  private readonly cost: number[] = [];
  private readonly place: number[] = [];
  get size(): number {
    return this.cost.length;
  }
  put(cost: number, place: number): void {
    const { cost: C, place: P } = this;
    let i = C.length;
    C.push(cost);
    P.push(place);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (C[p]! <= cost) break;
      C[i] = C[p]!;
      P[i] = P[p]!;
      i = p;
    }
    C[i] = cost;
    P[i] = place;
  }
  take(): number {
    const { cost: C, place: P } = this;
    const top = P[0]!;
    const c = C.pop()!;
    const p = P.pop()!;
    const n = C.length;
    if (!n) return top;
    let i = 0;
    for (;;) {
      let k = 2 * i + 1;
      if (k >= n) break;
      if (k + 1 < n && C[k + 1]! < C[k]!) k++;
      if (C[k]! >= c) break;
      C[i] = C[k]!;
      P[i] = P[k]!;
      i = k;
    }
    C[i] = c;
    P[i] = p;
    return top;
  }
}
