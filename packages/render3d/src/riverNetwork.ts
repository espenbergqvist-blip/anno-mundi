/**
 * The rivers as networks (Phase 18a, G3). The map marks rivers on tile edges; here the edges are
 * followed upstream from the sea, so each river knows which way it flows and how much water has
 * joined it. Main streams run unbroken from spring to mouth, tributaries join them, and each line
 * is rounded, loops in flat country and keeps clear of the towns' walls. Display only: crossing a
 * river in the game still depends on the tile edges alone.
 */
import { atOnce, type MapInput } from '@anno/render';
import { AMP_MAX, COAST_PER, type Landform } from './landform.ts';
import { riverColour } from './riverColour.ts';

export interface River {
  /** Points from spring to mouth: x, z (x unwrapped along the line). */
  pts: [number, number][];
  /** Half the river's width at each point, in tiles. */
  half: number[];
  /** Distance along the river at each point, in tiles. */
  along: number[];
  /** Colour of the water at each point: red, green, blue (linear light), one after the other. */
  hue: number[];
  /** Tile edges of river whose water has gathered where it ends. */
  water: number;
  /** It ends in the sea, a lake or beyond the map (not in another river). */
  mouth: boolean;
  /** One of the brooks that gather into a river at its source: drawn only, no river of the map. */
  brook?: true;
}

const WATER = new Set(['deep_ocean', 'shallow_sea', 'coastal_water', 'lake']);
/** Rivers pass this far from the middle of a town (a great city's walls stand further out). */
export const TOWN_CLEAR = 1.12;
export const CITY_CLEAR = 1.3;
/** Points drawn per tile edge. */
const FINE = 8;
/** Rivers drawn, or valleys pressed into the ground, in one step. */
export const RIVERS_AT_ONCE = 16;
/** Loops never leave the rounded line by more than this (the line itself follows the tile edges). */
export const LOOP_MAX = 0.17;

/** Half-width of a river that has gathered `n` tile edges of water: brooks are threads. */
export function riverHalf(n: number): number {
  return Math.min(0.13, 0.0055 + 0.0054 * Math.pow(n, 0.68));
}

const between = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Slow noise along a river, 0–1, different for every river. */
const slow = (x: number): number =>
  0.5 + 0.28 * Math.sin(x * 1.7) + 0.22 * Math.sin(x * 0.73 + 1.3) * Math.sin(x * 2.9);

/** Moves a point that lies inside a town's walls to just outside them. */
function clearTowns(
  x: number,
  z: number,
  cols: number,
  near: Map<number, { x: number; z: number; r: number }[]>,
): [number, number] {
  const c = Math.floor(((x % cols) + cols) % cols);
  for (const t of near.get(Math.floor(z) * cols + c) ?? []) {
    let dx = x - t.x;
    dx -= Math.round(dx / cols) * cols;
    const dz = z - t.z;
    const d = Math.hypot(dx, dz) || 0.001;
    if (d < t.r) return [x + (dx / d) * (t.r - d), z + (dz / d) * (t.r - d)];
  }
  return [x, z];
}

export function buildRivers(map: MapInput): River[] {
  return atOnce(riverSteps(map));
}

/**
 * Where three great rivers run side by side through the gorges of Yunnan, the tiles let two of them
 * share a few edges. Followed as one net, the Mekong ran uphill into the Salween and their water came
 * out in a bundle. These edges are not followed (pairs of corners), and the missing ones are in
 * LAST_MILES. Display only: on the tiles nothing changes.
 */
const NOT_JOINED: readonly (readonly [number, number, number, number])[] = [
  [99, 27.5, 99, 27.25],
  [99, 27.25, 99.25, 27.25],
  [99.25, 26.75, 99, 26.75],
  [99, 26.5, 99.25, 26.5],
  [98.25, 28.5, 98.25, 28.25],
  [98, 28.5, 98.25, 28.5],
];

/**
 * Great rivers whose stretches on the tiles stop a little short of the sea. Without the gap
 * closed all their water ran off another way, over the links between river basins: the Amazon into
 * the Orinoco, the Congo through Cameroon, and their own last stretch was drawn as a brook.
 */
const LAST_MILES: readonly (readonly [lon: number, lat: number])[][] = [
  [
    [-52.75, -1.5],
    [-52.5, -1.5],
    [-52.25, -1.5],
    [-52.25, -1.75],
  ],
  [
    [13.25, -6],
    [13, -6],
    [12.75, -6],
    [12.5, -6],
    [12.25, -6],
  ],
  // The upper Yangtze to its gorges, and the Mekong past the Salween (see NOT_JOINED).
  [
    [99.25, 28.25],
    [99.5, 28.25],
    [99.5, 28],
  ],
  [
    [99, 27.5],
    [99.25, 27.25],
  ],
  [
    [99.25, 26.75],
    [99.25, 26.5],
  ],
  // The Sacramento into its bay.
  [
    [-121.5, 38],
    [-121.75, 38],
    [-122, 38],
    [-122.25, 38],
    [-122.5, 38],
    [-122.75, 38],
  ],
  // The Salween's own last miles.
  [
    [97.75, 16.75],
    [97.5, 16.75],
    [97.25, 16.75],
  ],
];

/** The same in steps, between which the page can paint and answer clicks (speed pass 5). */
export function* riverSteps(map: MapInput): Generator<void, River[]> {
  const { cols, rows } = map;
  const W = cols;
  const key = (c: number, r: number) => r * W + ((c + W) % W);
  const links = new Map<number, number[]>();
  const link = (a: number, b: number) => {
    (links.get(a) ?? links.set(a, []).get(a)!).push(b);
    (links.get(b) ?? links.set(b, []).get(b)!).push(a);
  };
  const { riverEast, riverSouth } = map.flagBits;
  // (Where a stretch runs along a shore, between a tile of water and one of land, there is the sea
  // or the lake already: drawn as well, it was a second, ruler-straight shore.)
  const water_ = map.terrainKeys.map((k) => WATER.has(k));
  const dry = (c: number, r: number): boolean =>
    r >= rows || !water_[map.terrain[r * cols + ((c + cols) % cols)]!];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const fl = map.flags[r * cols + c]!;
      if (!(fl & (riverEast | riverSouth)) || !dry(c, r)) continue;
      if (fl & riverEast && dry(c + 1, r)) link(key(c + 1, r), key(c + 1, r + 1));
      if (fl & riverSouth && dry(c, r + 1)) link(key(c, r + 1), key(c + 1, r + 1));
    }
  if (!links.size) return [];
  // (Only to draw: the game's own tiles and crossings stay as they are.)
  if (cols === 1440) {
    const corner = (lon: number, lat: number) =>
      key(Math.round((lon + 180) * 4), Math.round((72 - lat) * 4));
    for (const [a, b, c, d] of NOT_JOINED) {
      const [p, q] = [corner(a, b), corner(c, d)];
      for (const [x, y] of [
        [p, q],
        [q, p],
      ] as const) {
        const left = (links.get(x) ?? []).filter((n) => n !== y);
        if (left.length) links.set(x, left);
        else links.delete(x);
      }
    }
    for (const way of LAST_MILES) {
      const ks = way.map(([lon, lat]) => corner(lon, lat));
      if (!links.has(ks[0]!)) continue;
      for (let i = 1; i < ks.length; i++)
        if (!links.get(ks[i - 1]!)!.includes(ks[i]!)) link(ks[i - 1]!, ks[i]!);
    }
  }
  yield;
  const wet = map.terrainKeys.map((k) => WATER.has(k));
  const isWet = (k: number): boolean => {
    const c = k % W;
    const r = Math.floor(k / W);
    for (const [dc, dr] of [
      [0, 0],
      [-1, 0],
      [0, -1],
      [-1, -1],
    ] as const) {
      const rr = r + dr;
      if (rr < 0 || rr >= rows) continue;
      if (wet[map.terrain[rr * cols + ((c + dc + cols) % cols)]!]) return true;
    }
    return false;
  };
  const lake = map.terrainKeys.indexOf('lake');
  const byLake = (k: number): boolean =>
    [0, 1].some((j) =>
      [0, 1].some((i) => {
        const r = Math.floor(k / W) - j;
        return r >= 0 && r < rows && map.terrain[r * cols + (((k % W) - i + cols) % cols)] === lake;
      }),
    );
  const per = map.reliefPerTile ?? 2;
  const high = (k: number): number =>
    map.relief
      ? map.relief[Math.min(rows * per - 1, Math.floor(k / W) * per) * cols * per + (k % W) * per]!
      : 0;
  /** How flat the country round a corner of tiles is (0 mountains, 1 plain). */
  const flatAt = (k: number): number => {
    if (!map.relief) return 1;
    const x = (k % W) * per;
    const z = Math.floor(k / W) * per;
    let [lo, hi] = [255, 0];
    for (let dz = -2 * per; dz < 2 * per; dz++)
      for (let dx = -2 * per; dx < 2 * per; dx++) {
        const zz = Math.min(rows * per - 1, Math.max(0, z + dz));
        const b = map.relief[zz * cols * per + ((x + dx + cols * per) % (cols * per))]!;
        lo = Math.min(lo, Math.max(128, b));
        hi = Math.max(hi, b);
      }
    const metres = (b: number) => ((b - 128) / 127) ** 2 * 8900;
    return 1 - between(90, 420, metres(hi) - metres(lo));
  };
  // Follow the water upstream from every mouth; rivers that reach no sea end at their lowest point.
  const nodes = [...links.keys()].sort((a, b) => a - b);
  const down = new Map<number, number>();
  const order: number[] = [];
  const spread = (from: number[]) => {
    let head = order.length;
    order.push(...from);
    for (; head < order.length; head++) {
      const at = order[head]!;
      for (const n of links.get(at)!.sort((a, b) => a - b)) {
        if (down.has(n)) continue;
        down.set(n, at);
        order.push(n);
      }
    }
  };
  const mouths = nodes.filter(isWet);
  for (const m of mouths) down.set(m, -1);
  spread(mouths);
  for (const start of nodes) {
    if (down.has(start)) continue;
    const seen = new Set([start]);
    const part = [start];
    for (let i = 0; i < part.length; i++)
      for (const n of links.get(part[i]!)!)
        if (!seen.has(n)) {
          seen.add(n);
          part.push(n);
        }
    const low = part.reduce((a, b) =>
      high(b) < high(a) || (high(b) === high(a) && b < a) ? b : a,
    );
    down.set(low, -1);
    spread([low]);
  }
  yield;
  const water = new Map<number, number>();
  const main = new Map<number, number>();
  for (let i = order.length - 1; i >= 0; i--) {
    const n = order[i]!;
    const w = (water.get(n) ?? 0) + 1;
    water.set(n, w);
    const d = down.get(n)!;
    if (d < 0) continue;
    water.set(d, (water.get(d) ?? 0) + w);
    const best = main.get(d);
    if (best === undefined || w > water.get(best)!) main.set(d, n);
  }
  // Towns near which a river has to bend, by tile.
  const near = new Map<number, { x: number; z: number; r: number }[]>();
  for (const s of map.sites ?? []) {
    const t = { x: s.col + 0.5, z: s.row + 0.5, r: s.great ? CITY_CLEAR : TOWN_CLEAR };
    for (let dr = -3; dr <= 3; dr++)
      for (let dc = -3; dc <= 3; dc++) {
        const k = (s.row + dr) * cols + ((s.col + dc + cols) % cols);
        (near.get(k) ?? near.set(k, []).get(k)!).push(t);
      }
  }
  // Main streams first, so tributaries can end on their drawn line.
  const drawn = new Map<number, [number, number]>();
  /** Where on which stream that is, so that a tributary can turn downstream as it joins. */
  const on = new Map<number, { pts: [number, number][]; i: number }>();
  const springs = order.filter((n) => !main.has(n));
  const lines = springs
    .map((s) => {
      const ks = [s];
      // A branch that parts from another river (a delta's arms, a loop) starts on that river.
      const from = links
        .get(s)!
        .filter((n) => n !== down.get(s) && down.get(n) !== s)
        .sort((a, b) => water.get(b)! - water.get(a)! || a - b)[0];
      if (from !== undefined && (main.has(from) || from < s)) ks.unshift(from);
      for (;;) {
        const at = ks[ks.length - 1]!;
        const d = down.get(at)!;
        if (d < 0) return { ks, mouth: true, arm: from !== undefined };
        ks.push(d);
        if (main.get(d) !== at) return { ks, mouth: false, arm: from !== undefined };
      }
    })
    .filter((l) => l.ks.length > 1)
    .sort(
      (a, b) => water.get(b.ks.at(-1)!)! - water.get(a.ks.at(-1)!)! || b.ks.length - a.ks.length,
    );
  yield;
  const out: River[] = [];
  const sprung = new Set<River>();
  // Several passes: a tributary waits until the stream it joins has been drawn.
  let left = lines;
  while (left.length) {
    const wait: typeof lines = [];
    for (const l of left) {
      if (!l.mouth && !drawn.has(l.ks.at(-1)!)) {
        wait.push(l);
        continue;
      }
      let last = 0;
      let p = l.ks.map((k, i): [number, number] => {
        let x = k % W;
        if (i) x += Math.round((last - x) / cols) * cols;
        last = x;
        return [x, Math.floor(k / W)];
      });
      const n = p.length;
      // Rounded like a stretched band: each point moves towards its neighbours, so the tile steps
      // become slopes, and never into a town, so the river bends round the walls.
      const round = (passes: number) => {
        for (let pass = 0; pass < passes; pass++)
          p = p.map((q, i) =>
            i === 0 || i === n - 1
              ? q
              : clearTowns(
                  (p[i - 1]![0] + q[0] * 2 + p[i + 1]![0]) / 4,
                  (p[i - 1]![1] + q[1] * 2 + p[i + 1]![1]) / 4,
                  cols,
                  near,
                ),
          );
      };
      round(4);
      // A gentle wandering of its own.
      p = p.map(([x, z], i): [number, number] => {
        // (Not where it meets the sea: the coast opens exactly there.)
        const loose = Math.min(1, i / 2, l.mouth ? (n - 1 - i) / 2 : 1) * 0.24;
        return [x + loose * Math.sin(x * 2.1 + z * 1.3), z + loose * Math.sin(z * 2.4 - x * 1.7)];
      });
      round(3);
      // A tributary ends a little way down the stream it joins, turning into its direction.
      let after: [number, number] | null = null;
      if (!l.mouth) {
        const [x, z] = drawn.get(l.ks.at(-1)!)!;
        const shift = Math.round((p[n - 1]![0] - x) / cols) * cols;
        p[n - 1] = [x + shift, z];
        const at = on.get(l.ks.at(-1)!);
        const end = at?.pts[Math.min(at.pts.length - 1, at.i + 2)];
        const past = at?.pts[Math.min(at.pts.length - 1, at.i + 5)];
        if (end && past) {
          p[n - 1] = [end[0] + shift, end[1]];
          after = [past[0] + shift, past[1]];
        }
      }
      if (l.arm && drawn.has(l.ks[0]!)) {
        const [x, z] = drawn.get(l.ks[0]!)!;
        p[0] = [x + Math.round((p[0]![0] - x) / cols) * cols, z];
      }
      // Fine points on a smooth curve through them (Catmull-Rom).
      const raw: [number, number][] = [];
      const thin: number[] = [];
      const flats = l.ks.map(flatAt);
      const flat: number[] = [];
      const g = (i: number) => (i >= n && after ? after : p[Math.min(n - 1, Math.max(0, i))]!);
      const wide = (i: number) => {
        const k = l.ks[Math.min(n - 1, i)]!;
        const own = i === n - 1 && !l.mouth ? water.get(l.ks[n - 2]!)! : water.get(k)!;
        return riverHalf(own) * (l.arm ? 1 : Math.min(1, 0.3 + i * 0.3));
      };
      for (let i = 0; i < n - 1; i++)
        for (let s = 0; s < (i === n - 2 ? FINE + 1 : FINE); s++) {
          const t = s / FINE;
          const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
          const cr = (q: number) =>
            0.5 *
            (2 * b[q]! +
              (c[q]! - a[q]!) * t +
              (2 * a[q]! - 5 * b[q]! + 4 * c[q]! - d[q]!) * t * t +
              (3 * b[q]! - a[q]! - 3 * c[q]! + d[q]!) * t * t * t);
          raw.push([cr(0), cr(1)]);
          thin.push(wide(i) * (1 - t) + wide(i + 1) * t);
          flat.push(flats[i]! * (1 - t) + flats[i + 1]! * t);
        }
      // In flat country it swings from side to side: loops about twelve widths long, of a height
      // that suits them, with quiet stretches between, fewer and lower in the hills. Near its two ends it runs as it must.
      const own = l.ks[0]! * 0.37;
      const pts: [number, number][] = [];
      const half: number[] = [];
      const tail = raw.length - 1;
      let turn = own;
      let run = 0;
      let total = 0;
      for (let i = 1; i <= tail; i++)
        total += Math.hypot(raw[i]![0] - raw[i - 1]![0], raw[i]![1] - raw[i - 1]![1]);
      const lost = l.mouth && !isWet(l.ks[n - 1]!);
      const inLake = l.mouth && byLake(l.ks[n - 1]!);
      for (let i = 0; i <= tail; i++) {
        const [x, z] = raw[i]!;
        const [ax, az] = raw[Math.max(0, i - 1)]!;
        const [bx, bz] = raw[Math.min(tail, i + 1)]!;
        const step = i ? Math.hypot(x - ax, z - az) : 0;
        run += step;
        const w = thin[i]!;
        const wave = Math.max(1.1, 24 * w) * (0.5 + 1.5 * slow(run * 0.7 + own));
        turn += (step * 2 * Math.PI) / wave;
        const ends = between(0, 1, run) * between(0, l.mouth ? 0.9 : 0.5, total - run);
        const size =
          Math.min(LOOP_MAX, 0.05 + 3.2 * w) *
          (0.34 + 0.66 * flat[i]!) *
          (0.5 + 0.6 * between(0.3, 0.75, slow(run * 0.38 + own * 2))) *
          ends;
        const len = Math.hypot(bx - ax, bz - az) || 1;
        const [tx, tz] = [(bx - ax) / len, (bz - az) / len];
        const off = size * Math.sin(turn);
        // (Pushed on downstream where it comes back: real loops are bulbs, not waves.)
        const on_ = -0.45 * size * Math.sin(turn * 2);
        pts.push(clearTowns(x - tz * off + tx * on_, z + tx * off + tz * on_, cols, near));
        // The last stretch to the sea opens out into an estuary.
        // (One that reaches no water dwindles away in the sand, as the Tarim and the Helmand do.)
        const sea = lost
          ? 0.12 + 0.88 * between(0.2, 4, total - run)
          : l.mouth
            ? 1 + (inLake ? 0.4 : 1.5) * Math.min(1, w / 0.05) * (1 - between(0, 0.8, total - run))
            : 1;
        half.push(w * sea);
      }
      l.ks.forEach((k, i) => {
        if (drawn.has(k)) return;
        const at = Math.min(tail, i * FINE);
        drawn.set(k, pts[at]!);
        on.set(k, { pts, i: at });
      });
      const along = [0];
      for (let i = 1; i < pts.length; i++)
        along.push(
          along[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]),
        );
      const river: River = {
        pts,
        half,
        along,
        hue: pts.flatMap(([x, z], i) => riverColour(map, x, z, half[i]!, flat[i]!)),
        water: water.get(l.ks[l.mouth ? n - 1 : n - 2]!)!,
        mouth: l.mouth,
      };
      out.push(river);
      // (An arm of another river, or the outflow of a lake, has no source.)
      if (l.arm || isWet(l.ks[0]!)) sprung.add(river);
      if (out.length % RIVERS_AT_ONCE === 0) yield;
    }
    // (Every waiting tributary has a longer stream to join, so this always moves on.)
    if (wait.length === left.length) break;
    left = wait;
  }
  yield;
  const brooks: River[] = [];
  // (No springs in the desert, and none at the head of a mere stump of a river.)
  const arid = new Set(['desert', 'steppe'].map((k) => map.terrainKeys.indexOf(k)));
  for (const r of out) {
    if (sprung.has(r) || r.along.at(-1)! < 3) continue;
    const [x, z] = r.pts[0]!;
    const c = Math.floor(((x % cols) + cols) % cols);
    if (arid.has(map.terrain[Math.min(rows - 1, Math.floor(z)) * cols + c]!)) continue;
    brooks.push(...headwaters(r, map, near));
  }
  return [...out, ...brooks];
}

/**
 * A river does not begin at a point: two or three brooks come down to its first corner, forked like
 * twigs, each from nothing.
 */
function headwaters(
  river: River,
  map: MapInput,
  near: Map<number, { x: number; z: number; r: number }[]>,
): River[] {
  const [x0, z0] = river.pts[0]!;
  const ahead = river.pts[Math.min(river.pts.length - 1, 10)]!;
  const back = Math.atan2(z0 - ahead[1], x0 - ahead[0]);
  const own = Math.abs(Math.sin(x0 * 12.9 + z0 * 78.2)) * 6.28;
  const wet = (x: number, z: number): boolean => {
    const c = Math.floor(((x % map.cols) + map.cols) % map.cols);
    const r = Math.min(map.rows - 1, Math.max(0, Math.floor(z)));
    return WATER.has(map.terrainKeys[map.terrain[r * map.cols + c]!]!);
  };
  const out: River[] = [];
  const twigs: [at: number, turn: number, long: number][] = [
    [0, 0.25 + 0.3 * Math.sin(own), 1.5],
    [0, -0.75 - 0.25 * Math.cos(own), 0.95],
    [6, 1.0, 0.8],
  ];
  for (const [k, [at, turn, long]] of twigs.entries()) {
    const [sx, sz] = river.pts[Math.min(at, river.pts.length - 1)]!;
    const wide = river.half[Math.min(at, river.half.length - 1)]! * 0.85;
    const n = Math.round(long * 12);
    // From the river upwards, then turned round, for the water runs down.
    const up: [number, number][] = [[sx, sz]];
    let a = back + turn * 1.3;
    for (let i = 1; i <= n; i++) {
      a += 0.16 * Math.sin(i * 0.9 + own + k * 2) - turn * 0.035;
      const [x, z] = up[i - 1]!;
      const next = clearTowns(x + Math.cos(a) / 12, z + Math.sin(a) / 12, map.cols, near);
      if (wet(next[0], next[1])) break;
      up.push(next);
    }
    if (up.length < 6) continue;
    const pts = up.reverse();
    const end = pts.length - 1;
    const half = pts.map((_, i) => wide * Math.min(1, 0.06 + (1.1 * i) / end));
    out.push({
      pts,
      half,
      along: pts.map((_, i) => i / 12),
      hue: pts.flatMap(([x, z], i) => riverColour(map, x, z, half[i]!, 0.3)),
      water: 0,
      mouth: false,
      brook: true,
    });
  }
  return out;
}

/** Presses the rivers' valleys into the landform's river grid (the nearest river counts). */
export function stampRivers(rivers: readonly River[], l: Landform): void {
  const W = l.cols * COAST_PER;
  const H = l.rows * COAST_PER;
  for (const r of rivers) {
    // (Every other point is near enough: the valley is far wider than the steps between them.)
    const end = r.pts.length - 1;
    for (let i = 0; i <= end; i += i === end - 1 ? 1 : 2) {
      const [x, z] = r.pts[i]!;
      // (In high mountains the floor is wider than the water needs, so that the corners of the
      // ground's mesh fall into it and no rock stands across the river.)
      const ax = ((Math.floor(x * l.per) % (l.cols * l.per)) + l.cols * l.per) % (l.cols * l.per);
      const az = Math.min(l.rows * l.per - 1, Math.max(0, Math.floor(z * l.per)));
      const high = Math.min(1, (l.amp[az * l.cols * l.per + ax]! / 255) * AMP_MAX * 1.4);
      // (And a brook's meadow is narrower than a great river's: otherwise it shows from afar as a
      // green band with a thread of water in it.)
      const bed = r.half[i]! + 0.045 + 0.055 * Math.min(1, r.half[i]! / 0.05) + 0.09 * high;
      const reach = 0.42 + 0.13 * high + r.half[i]! * 5.5;
      // The green land beside it is now broad and now narrow, on either bank in its own way (in dry
      // country that is the whole belt of fields), and it ends soon: a long tail was a dark rim there.
      const [ax_, az_] = r.pts[Math.max(0, i - 2)]!;
      const [bx_, bz_] = r.pts[Math.min(end, i + 2)]!;
      const own = r.pts[0]![0] * 0.7 + r.pts[0]![1];
      const wide = [-1, 1].map((side) => {
        const a = r.along[i]!;
        const v =
          0.3 +
          1.45 * between(0.2, 0.8, slow(a * 0.41 + own + side * 2.3)) +
          0.5 * (slow(a * 1.9 + own * 3 + side * 5.1) - 0.5);
        return 1 + (v - 1) * (1 - high) * Math.min(1, r.half[i]! / 0.03);
      });
      const n = Math.ceil(reach * Math.max(1, ...wide) * COAST_PER);
      // (Where a stream begins in flat country its green banks begin with it, little by little.)
      const fresh = Math.min(1, 0.35 + 0.65 * Math.min(1, i / 20) + high);
      const cx = Math.floor(x * COAST_PER);
      const cz = Math.floor(z * COAST_PER);
      for (let dz = -n; dz <= n; dz++) {
        const zz = cz + dz;
        if (zz < 0 || zz >= H) continue;
        const ez = (zz + 0.5) / COAST_PER - z;
        for (let dx = -n; dx <= n; dx++) {
          const ex = (cx + dx + 0.5) / COAST_PER - x;
          const at = cx + dx;
          const k = zz * W + (at >= 0 && at < W ? at : ((at % W) + W) % W);
          const now = l.river[k]!;
          // (Speed pass 4: the points of a river lie close together, so most of the ground round
          // each is already as near as it gets. The exact distance is only for the rest.)
          const beside = (bx_ - ax_) * ez - (bz_ - az_) * ex > 0 ? wide[1]! : wide[0]!;
          const d = Math.sqrt(ex * ex + ez * ez);
          const off = (d - bed) / reach;
          // (Close to the water as ever: there the valley and its trees are measured by it.)
          const t = off < 0.14 ? off : 0.14 + (off - 0.14) / beside;
          const about = high < 1 && t > 0.66 ? 1 - t - (t - 0.66) * 1.4 * (1 - high) : 1 - t;
          if (255 * Math.min(1, about) < now + 0.4) continue;
          const v = Math.round(255 * fresh * Math.min(1, about));
          if (v > now) l.river[k] = v;
        }
      }
    }
  }
}

/**
 * Country that great rivers water on both sides, between their arms as well: the fan of the Nile and
 * its like in dry lands (corners: longitude, latitude; model knowledge, estimated). Display only.
 */
const FANS: readonly (readonly (readonly [lon: number, lat: number])[])[] = [
  // The Nile's delta, from Cairo to the sea; the Faiyum.
  [
    [31.15, 29.95],
    [30.55, 30.45],
    [30.1, 30.95],
    [30.1, 31.4],
    [30.9, 31.7],
    [31.9, 31.6],
    [32.35, 31.2],
    [32.05, 30.75],
    [31.55, 30.3],
  ],
  [
    [30.45, 29.5],
    [30.75, 29.55],
    [30.95, 29.35],
    [30.7, 29.15],
    [30.4, 29.25],
  ],
  // The Niger's inner delta.
  [
    [-4.3, 14.0],
    [-5.0, 14.3],
    [-5.1, 14.9],
    [-4.4, 15.6],
    [-3.7, 16.3],
    [-3.5, 16.0],
    [-3.9, 15.2],
    [-3.9, 14.5],
  ],
  // The marshes of the lower Tigris and Euphrates.
  [
    [45.9, 31.4],
    [46.5, 31.9],
    [47.5, 31.6],
    [48.3, 30.6],
    [47.9, 30.2],
    [47.1, 30.8],
    [46.3, 31.0],
  ],
  // The Indus below Hyderabad.
  [
    [68.3, 25.3],
    [67.9, 24.9],
    [67.3, 24.5],
    [67.5, 23.9],
    [68.4, 23.9],
    [68.7, 24.6],
  ],
];

/** Presses those green lands into the river grid, after the rivers (see `stampRivers`). */
export function stampFans(l: Landform): void {
  if (l.cols !== 1440) return;
  const W = l.cols * COAST_PER;
  for (const fan of FANS) {
    const p = fan.map(([lon, lat]) => [(lon + 180) * 4, (72 - lat) * 4] as const);
    const [xs, zs] = [p.map((q) => q[0]), p.map((q) => q[1])];
    for (
      let j = Math.floor(Math.min(...zs) * COAST_PER) - 4;
      j < Math.max(...zs) * COAST_PER + 4;
      j++
    )
      for (
        let i = Math.floor(Math.min(...xs) * COAST_PER) - 4;
        i < Math.max(...xs) * COAST_PER + 4;
        i++
      ) {
        const [x, z] = [(i + 0.5) / COAST_PER, (j + 0.5) / COAST_PER];
        let inside = false;
        let d = Infinity;
        for (let k = 0; k < p.length; k++) {
          const [ax, az] = p[k]!;
          const [bx, bz] = p[(k + 1) % p.length]!;
          if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
          const [ex, ez] = [bx - ax, bz - az];
          const t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)));
          d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t));
        }
        // (Its border runs in and out, and melts over half a tile.)
        const ragged = 0.35 * Math.sin(x * 2.3 + z * 0.9) * Math.sin(z * 1.9 - x * 0.7);
        const v = Math.round(255 * 0.56 * between(-0.3, 0.45, (inside ? d : -d) + ragged));
        const at = j * W + i;
        if (v > l.river[at]!) l.river[at] = v;
      }
  }
}
