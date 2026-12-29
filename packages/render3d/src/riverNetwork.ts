/**
 * The rivers as networks (Phase 18a, G3). The map marks rivers on tile edges; here the edges are
 * followed upstream from the sea, so each river knows which way it flows and how much water has
 * joined it. Main streams run unbroken from spring to mouth, tributaries join them, and each line
 * is rounded, wanders a little and keeps clear of the towns' walls. Display only: crossing a
 * river in the game still depends on the tile edges alone.
 */
import { atOnce, type MapInput } from '@anno/render';
import { COAST_PER, type Landform } from './landform.ts';

export interface River {
  /** Points from spring to mouth: x, z (x unwrapped along the line). */
  pts: [number, number][];
  /** Half the river's width at each point, in tiles. */
  half: number[];
  /** Distance along the river at each point, in tiles. */
  along: number[];
  /** It ends in the sea, a lake or beyond the map (not in another river). */
  mouth: boolean;
}

const WATER = new Set(['deep_ocean', 'shallow_sea', 'coastal_water', 'lake']);
/** Rivers pass this far from the middle of a town (a great city's walls stand further out). */
export const TOWN_CLEAR = 1.12;
export const CITY_CLEAR = 1.3;
/** Points drawn per tile edge. */
const FINE = 4;
/** Rivers drawn, or valleys pressed into the ground, in one step. */
export const RIVERS_AT_ONCE = 24;

/** Half-width of a river that has gathered `n` tile edges of water. */
export function riverHalf(n: number): number {
  return Math.min(0.105, 0.012 + 0.0098 * Math.sqrt(n));
}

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
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const fl = map.flags[r * cols + c]!;
      if (fl & riverEast) link(key(c + 1, r), key(c + 1, r + 1));
      if (fl & riverSouth) link(key(c, r + 1), key(c + 1, r + 1));
    }
  if (!links.size) return [];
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
  const per = map.reliefPerTile ?? 2;
  const high = (k: number): number =>
    map.relief
      ? map.relief[Math.min(rows * per - 1, Math.floor(k / W) * per) * cols * per + (k % W) * per]!
      : 0;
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
        const loose = Math.min(1, i / 2) * 0.24;
        return [x + loose * Math.sin(x * 2.1 + z * 1.3), z + loose * Math.sin(z * 2.4 - x * 1.7)];
      });
      round(3);
      if (!l.mouth) {
        const [x, z] = drawn.get(l.ks.at(-1)!)!;
        p[n - 1] = [x + Math.round((p[n - 1]![0] - x) / cols) * cols, z];
      }
      if (l.arm && drawn.has(l.ks[0]!)) {
        const [x, z] = drawn.get(l.ks[0]!)!;
        p[0] = [x + Math.round((p[0]![0] - x) / cols) * cols, z];
      }
      l.ks.forEach((k, i) => {
        if (!drawn.has(k)) drawn.set(k, p[i]!);
      });
      // Fine points on a smooth curve through them (Catmull-Rom).
      const pts: [number, number][] = [];
      const half: number[] = [];
      const g = (i: number) => p[Math.min(n - 1, Math.max(0, i))]!;
      const wide = (i: number) => {
        const k = l.ks[Math.min(n - 1, i)]!;
        const own = i === n - 1 && !l.mouth ? water.get(l.ks[n - 2]!)! : water.get(k)!;
        const w = riverHalf(own) * (l.arm ? 1 : Math.min(1, 0.25 + i * 0.25));
        // The last stretch to the sea opens out.
        return l.mouth ? w * (1 + 0.7 * Math.max(0, 1 - (n - 1 - i) / 2)) : w;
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
          pts.push(clearTowns(cr(0), cr(1), cols, near));
          half.push(wide(i) * (1 - t) + wide(i + 1) * t);
        }
      const along = [0];
      for (let i = 1; i < pts.length; i++)
        along.push(
          along[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]),
        );
      out.push({ pts, half, along, mouth: l.mouth });
      if (out.length % RIVERS_AT_ONCE === 0) yield;
    }
    // (Every waiting tributary has a longer stream to join, so this always moves on.)
    if (wait.length === left.length) break;
    left = wait;
  }
  return out;
}

/** Presses the rivers' valleys into the landform's river grid (the nearest river counts). */
export function stampRivers(rivers: readonly River[], l: Landform): void {
  const W = l.cols * COAST_PER;
  const H = l.rows * COAST_PER;
  for (const r of rivers)
    for (let i = 0; i < r.pts.length; i++) {
      const [x, z] = r.pts[i]!;
      const bed = r.half[i]! + 0.1;
      const reach = 0.55 + r.half[i]! * 4;
      const n = Math.ceil(reach * COAST_PER);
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
          const about = 1 - (Math.sqrt(ex * ex + ez * ez) - bed) / reach;
          if (255 * Math.min(1, about) < now + 0.4) continue;
          const d = Math.hypot(ex, ez);
          const v = Math.round(255 * Math.min(1, 1 - (d - bed) / reach));
          if (v > now) l.river[k] = v;
        }
      }
    }
}
