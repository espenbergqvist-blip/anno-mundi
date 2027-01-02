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
const MAGIC = [0x52, 0x44, 0x32]; // "RD2"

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

/** A bridge: where a road crosses a river, which way the road runs there, and the river's half width. */
export interface Bridge {
  /** The stretch of road it belongs to. */
  on: number;
  x: number;
  z: number;
  angle: number;
  half: number;
}

/**
 * Packs the ways; null: these two have no road between them. Where several ways run over the very same
 * points they share one stretch of road, which is kept once (and drawn once, roads.ts). `bridges`
 * asks for the bridges of a stretch.
 */
export function packRoads(
  list: readonly { from: Place; to: Place; way: Way | null }[],
  cols = 1440,
  bridges: (stretch: Way) => Omit<Bridge, 'on'>[] = () => [],
): Uint8Array {
  const out: number[] = [...MAGIC];
  const two = (v: number) => out.push((v >> 8) & 255, v & 255);
  const all = cols * FINE;
  const wrap = (x: number) => ((x % all) + all) % all;
  // Every point in whole steps, and who walks from which to which.
  const ways = list.map(({ from, way }) =>
    (way ?? []).map(([x, z], i): [number, number] =>
      i
        ? [Math.round(x * FINE), Math.round(z * FINE)]
        : [Math.round((from.col + 0.5) * FINE), Math.round((from.row + 0.5) * FINE)],
    ),
  );
  for (const w of ways)
    for (let i = w.length - 1; i > 0; i--)
      if (w[i]![0] === w[i - 1]![0] && w[i]![1] === w[i - 1]![1]) w.splice(i, 1);
  const no = ([x, z]: [number, number]) => z * all + wrap(x);
  const step = (a: [number, number], b: [number, number]) => {
    const [p, q] = [no(a), no(b)];
    return p < q ? `${p} ${q}` : `${q} ${p}`;
  };
  const walkers = new Map<string, number[]>();
  ways.forEach((w, n) => {
    for (let i = 1; i < w.length; i++) {
      const k = step(w[i - 1]!, w[i]!);
      const at = walkers.get(k) ?? walkers.set(k, []).get(k)!;
      if (at.at(-1) !== n) at.push(n);
    }
  });
  // A stretch ends where somebody joins or leaves.
  const stretches: [number, number][][] = [];
  const known = new Map<string, number>();
  const parts = ways.map((w) => {
    const refs: number[] = [];
    for (let a = 0; a < w.length - 1;) {
      const who = walkers.get(step(w[a]!, w[a + 1]!))!.join();
      let b = a + 1;
      while (b < w.length - 1 && walkers.get(step(w[b]!, w[b + 1]!))!.join() === who) b++;
      const line = w.slice(a, b + 1);
      const first = `${no(line[0]!)} ${no(line[1]!)} ${line.length}`;
      const last = `${no(line.at(-1)!)} ${no(line.at(-2)!)} ${line.length}`;
      if (known.has(first)) refs.push(known.get(first)! * 2);
      else if (known.has(last)) refs.push(known.get(last)! * 2 + 1);
      else {
        known.set(first, stretches.length);
        refs.push(stretches.length * 2);
        stretches.push(line);
      }
      a = b;
    }
    return refs;
  });
  two(stretches.length);
  const over: number[][] = [];
  stretches.forEach((line, on) => {
    let [x, z] = [wrap(line[0]![0]), line[0]![1]];
    const off = x - line[0]![0];
    out.push(x >> 16);
    two(x & 65535);
    two(z);
    const steps: number[] = [];
    for (const [px, pz] of line.slice(1)) {
      const [gx, gz] = [px + off, pz];
      // (In steps that fit into a byte each.)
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
    const way = line.map(([px, pz]): [number, number] => [(px + off) / FINE, pz / FINE]);
    for (const b of bridges(way)) {
      const bx = wrap(Math.round(b.x * FINE));
      const turn = Math.round((b.angle / (2 * Math.PI)) * 256) & 255;
      over.push([on, bx, Math.round(b.z * FINE), turn, Math.min(255, Math.round(b.half * 1000))]);
    }
  });
  two(list.length);
  list.forEach(({ from, to }, i) => {
    for (const v of [from.col, from.row, to.col, to.row]) two(v);
    two(parts[i]!.length);
    for (const r of parts[i]!) two(r);
  });
  two(over.length);
  for (const [on, x, z, turn, half] of over) {
    two(on!);
    out.push(x! >> 16);
    two(x! & 65535);
    two(z!);
    out.push(turn!, half!);
  }
  return Uint8Array.from(out);
}

/** A stretch of road as a way goes over it: which one, and whether from its end to its start. */
export interface Part {
  on: number;
  back: boolean;
}

export class RoadFile {
  private readonly lines: Way[] = [];
  private readonly ways = new Map<string, { from: Place; parts: Part[] }>();
  readonly bridges: Bridge[] = [];

  /** An unreadable file counts as none. */
  constructor(bytes: Uint8Array | undefined) {
    if (!bytes || MAGIC.some((m, i) => bytes[i] !== m)) return;
    let at = 3;
    const two = () => bytes[at++]! * 256 + bytes[at++]!;
    const byte = () => (bytes[at++]! << 24) >> 24;
    for (let k = two(); k > 0; k--) {
      let x = bytes[at++]! * 65536 + two();
      let z = two();
      const n = two();
      if (!(at + n * 2 <= bytes.length)) return;
      const line: Way = [[x / FINE, z / FINE]];
      for (let i = 0; i < n; i++) {
        x += byte();
        z += byte();
        line.push([x / FINE, z / FINE]);
      }
      this.lines.push(line);
    }
    for (let k = two(); k > 0; k--) {
      const from = { col: two(), row: two() };
      const to = { col: two(), row: two() };
      const n = two();
      if (!(at + n * 2 <= bytes.length)) return;
      const parts = Array.from({ length: n }, () => {
        const r = two();
        return { on: r >> 1, back: (r & 1) === 1 };
      });
      if (parts.some((p) => !this.lines[p.on])) return;
      this.ways.set(nameOf(from, to), { from, parts });
    }
    for (let k = two(); k > 0 && at + 9 <= bytes.length; k--) {
      const on = two();
      const x = (bytes[at++]! * 65536 + two()) / FINE;
      const z = two() / FINE;
      const angle = (bytes[at++]! / 256) * 2 * Math.PI;
      this.bridges.push({ on, x, z, angle, half: bytes[at++]! / 1000 });
    }
  }

  /** The points of a stretch of road. */
  line(on: number): Way {
    return this.lines[on]!;
  }

  /**
   * The stretches of road from one place to the other: null when it is known that there is no road,
   * undefined when nothing is known.
   */
  parts(from: Place, to: Place): Part[] | null | undefined {
    const hit = this.ways.get(nameOf(from, to));
    if (!hit) return undefined;
    if (!hit.parts.length) return null;
    if (hit.from.col === from.col && hit.from.row === from.row) return hit.parts;
    return hit.parts.map(({ on, back }) => ({ on, back: !back })).reverse();
  }

  /**
   * The way from one place to the other: null when it is known that there is none, undefined when
   * nothing is known. It starts at `from` and runs on without a jump at the date line.
   */
  way(from: Place, to: Place, cols: number): Way | null | undefined {
    const parts = this.parts(from, to);
    return parts && strung(parts, (on) => this.line(on), from, cols);
  }
}

/** The stretches one after the other, from `from` on without a jump at the date line. */
export function strung(
  parts: readonly Part[],
  line: (on: number) => Way,
  from: Place,
  cols: number,
): Way {
  const out: Way = [];
  let last = from.col + 0.5;
  for (const { on, back } of parts) {
    const pts = back ? [...line(on)].reverse() : line(on);
    const shift = Math.round((last - pts[0]![0]) / cols) * cols;
    for (let i = out.length ? 1 : 0; i < pts.length; i++)
      out.push(shift ? [pts[i]![0] + shift, pts[i]![1]] : pts[i]!);
    last = out.at(-1)![0];
  }
  return out;
}
