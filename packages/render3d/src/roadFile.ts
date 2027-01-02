/**
 * The ways of the roads, worked out once (landscape work, January 2027). Through mountains a good way
 * takes long to find: for all roads of the world about ten seconds in the page, so `npm run
 * bake-roads` finds them beforehand and packs them into assets/terrain/roads.bin.gz. Display only.
 *
 * A way is known by the tiles of its two towns, not by their names. Whatever is not in the file (a
 * new pair, or all of them when it is missing) is worked out in the page as before (roads.ts).
 */
export type Way = [number, number][];
type Place = { col: number; row: number };

/** Steps of the packed points to a tile. */
const FINE = 64;
const MAGIC = [0x52, 0x44, 0x31]; // "RD1"

/** The name of a pair of places, whichever way round. */
const nameOf = (a: Place, b: Place): string => {
  const [p, q] = [a.row * 4096 + a.col, b.row * 4096 + b.col];
  return p < q ? `${p} ${q}` : `${q} ${p}`;
};

/** Leaves out the points that lie on the line between their neighbours, nearly (Douglas–Peucker). */
export function thinned(way: Way, off: number): Way {
  const keep = new Uint8Array(way.length);
  keep[0] = keep[way.length - 1] = 1;
  const todo: [number, number][] = [[0, way.length - 1]];
  while (todo.length) {
    const [i, j] = todo.pop()!;
    const [ax, az] = way[i]!;
    const [bx, bz] = way[j]!;
    const len = Math.hypot(bx - ax, bz - az) || 1e-9;
    let worst = off;
    let at = -1;
    for (let k = i + 1; k < j; k++) {
      const [x, z] = way[k]!;
      const d = Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / len;
      if (d > worst) {
        worst = d;
        at = k;
      }
    }
    if (at < 0) continue;
    keep[at] = 1;
    todo.push([i, at], [at, j]);
  }
  return way.filter((_, i) => keep[i]);
}

/** Packs the ways; null: these two have no road between them. */
export function packRoads(
  list: readonly { from: Place; to: Place; way: Way | null }[],
): Uint8Array {
  const out: number[] = [...MAGIC, list.length >> 8, list.length & 255];
  const two = (v: number) => out.push((v >> 8) & 255, v & 255);
  for (const { from, to, way } of list) {
    for (const v of [from.col, from.row, to.col, to.row]) two(v);
    // (From the middle of the first town on, in steps that fit into a byte each.)
    let x = Math.round((from.col + 0.5) * FINE);
    let z = Math.round((from.row + 0.5) * FINE);
    const steps: number[] = [];
    for (const [px, pz] of (way ?? []).slice(1)) {
      const [gx, gz] = [Math.round(px * FINE), Math.round(pz * FINE)];
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(gx - x), Math.abs(gz - z)) / 127));
      const [sx, sz] = [x, z];
      for (let k = 1; k <= n; k++) {
        const nx = Math.round(sx + ((gx - sx) * k) / n);
        const nz = Math.round(sz + ((gz - sz) * k) / n);
        steps.push((nx - x) & 255, (nz - z) & 255);
        [x, z] = [nx, nz];
      }
    }
    two(steps.length / 2);
    for (const s of steps) out.push(s);
  }
  return Uint8Array.from(out);
}

export class RoadFile {
  private readonly ways = new Map<string, { from: Place; way: Way | null }>();

  /** An unreadable file counts as none. */
  constructor(bytes: Uint8Array | undefined) {
    if (!bytes || MAGIC.some((m, i) => bytes[i] !== m)) return;
    let at = 5;
    const two = () => bytes[at++]! * 256 + bytes[at++]!;
    const byte = () => (bytes[at++]! << 24) >> 24;
    for (let k = bytes[3]! * 256 + bytes[4]!; k > 0; k--) {
      if (at + 10 > bytes.length) break;
      const from = { col: two(), row: two() };
      const to = { col: two(), row: two() };
      const n = two();
      if (at + n * 2 > bytes.length) break;
      let x = (from.col + 0.5) * FINE;
      let z = (from.row + 0.5) * FINE;
      const way: Way = [[x / FINE, z / FINE]];
      for (let i = 0; i < n; i++) {
        x += byte();
        z += byte();
        way.push([x / FINE, z / FINE]);
      }
      this.ways.set(nameOf(from, to), { from, way: n ? way : null });
    }
  }

  /**
   * The way from one place to the other: null when it is known that there is none, undefined when
   * nothing is known. It starts at `from` and runs on without a jump at the date line.
   */
  way(from: Place, to: Place, cols: number): Way | null | undefined {
    const hit = this.ways.get(nameOf(from, to));
    if (!hit?.way) return hit?.way;
    if (hit.from.col === from.col && hit.from.row === from.row) return hit.way;
    const back = [...hit.way].reverse();
    const shift = Math.round((back[0]![0] - from.col - 0.5) / cols) * cols;
    return shift ? back.map(([x, z]): [number, number] => [x - shift, z]) : back;
  }
}
