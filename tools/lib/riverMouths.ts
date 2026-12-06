/**
 * Rivers that reach the water (owner request, 6 December 2026). The source river lines end at the
 * real coast, but the map's coast is drawn in quarter-degree squares, so many rivers stopped one
 * or a few squares short of the sea; and where two lines of one river, or a tributary and its
 * river, met, snapping to tile corners could leave them a corner or two apart. This works on river
 * systems (river edges joined at tile corners):
 * 1. a system none of whose ends touches the sea is joined to another system if one of its ends
 *    is at most `joinSteps` edges from it (a broken-off stretch or tributary);
 * 2. a system still not touching the sea is carried from its end nearest the sea along tile edges
 *    to the first corner that touches the sea, at most `maxSteps` edges away, never through
 *    mountains (an Andean source is not joined to the Pacific); a system that already ends in a
 *    lake (a river that drains into one, as the Volga into the Caspian) is carried to the sea only
 *    if the sea is at most `lakeSeaSteps` edges away;
 * 3. otherwise a system is joined to the nearest lake in reach; systems farther than that from any
 *    water are left as they are (rivers that dry out in a desert or a marsh) and reported.
 *
 * Corners: (ci, cj) is the corner at the top-left of tile (ci, cj); 0 ≤ ci < cols (wrapping),
 * 0 ≤ cj ≤ rows. River edges, as the bake writes them: the edge from corner (ci, cj) to
 * (ci + 1, cj) is riverSouth on tile (ci, cj − 1); the edge from (ci, cj) to (ci, cj + 1) is
 * riverEast on tile (ci − 1, cj).
 */
import { FLAG } from '@anno/sim';

export interface MouthFix {
  /** The corner the system's end was carried from, and the number of edges added. */
  from: [number, number];
  steps: number;
  to: 'sea' | 'lake';
}

export interface MouthReport {
  systems: number;
  /** Broken-off stretches joined to the system they almost touched. */
  joined: number;
  /** Systems left whole because one of their ends must stay (`skip`). */
  left: number;
  reachedSea: number;
  endInLake: number;
  fixed: MouthFix[];
  /** Systems with no water within reach (left as they are): one end corner each, and their size. */
  inland: { at: [number, number]; edges: number }[];
}

/**
 * @param kind per tile: 0 land, 1 sea, 2 lake, 3 mountains (no new river edge between two of these).
 * @param skip ends whose whole system is left as it is (the Yellow River's cut, whose lower course
 *   comes by year; the Jordan, whose Dead Sea is not water on the map).
 */
export function extendRiverMouths(
  flags: Uint8Array,
  kind: Uint8Array,
  cols: number,
  rows: number,
  steps: { joinSteps: number; maxSteps: number; lakeSeaSteps: number },
  skip: (ci: number, cj: number) => boolean,
): MouthReport {
  const { joinSteps, maxSteps, lakeSeaSteps } = steps;
  const C = cols * (rows + 1);
  const wrap = (c: number) => ((c % cols) + cols) % cols;
  const tile = (ci: number, cj: number) => (cj < 0 || cj >= rows ? -1 : cj * cols + wrap(ci));
  const corner = (ci: number, cj: number) => cj * cols + wrap(ci);
  const landAt = (t: number) => t >= 0 && (kind[t] === 0 || kind[t] === 3);
  const mountain = (t: number) => t < 0 || kind[t] === 3;
  // The (up to four) edges at a corner: [neighbour ci, cj, tile holding the flag, flag, other tile].
  const edges = (ci: number, cj: number): [number, number, number, number, number][] => {
    const out: [number, number, number, number, number][] = [];
    if (cj >= 1 && cj <= rows - 1) {
      out.push([ci + 1, cj, tile(ci, cj - 1), FLAG.riverSouth, tile(ci, cj)]);
      out.push([ci - 1, cj, tile(ci - 1, cj - 1), FLAG.riverSouth, tile(ci - 1, cj)]);
    }
    if (cj <= rows - 1) out.push([ci, cj + 1, tile(ci - 1, cj), FLAG.riverEast, tile(ci, cj)]);
    if (cj >= 1) out.push([ci, cj - 1, tile(ci - 1, cj - 1), FLAG.riverEast, tile(ci, cj - 1)]);
    return out.filter((e) => e[2] >= 0);
  };
  const isRiver = (e: [number, number, number, number, number]) => (flags[e[2]]! & e[3]) !== 0;
  const touches = (ci: number, cj: number, want: number) => {
    for (const [dc, dr] of [
      [-1, -1],
      [0, -1],
      [-1, 0],
      [0, 0],
    ] as const) {
      const t = tile(ci + dc, cj + dr);
      if (t >= 0 && kind[t] === want) return true;
    }
    return false;
  };

  // River systems: corners joined by river edges.
  const comp = new Int32Array(C);
  let systems: { ends: [number, number][]; edges: number }[] = [];
  const label = () => {
    comp.fill(-1);
    systems = [];
    for (let cj = 0; cj <= rows; cj++)
      for (let ci = 0; ci < cols; ci++) {
        if (comp[corner(ci, cj)] !== -1) continue;
        if (!edges(ci, cj).some(isRiver)) continue;
        const id = systems.length;
        const sys = { ends: [] as [number, number][], edges: 0 };
        systems.push(sys);
        const stack: [number, number][] = [[ci, cj]];
        comp[corner(ci, cj)] = id;
        while (stack.length) {
          const [x, y] = stack.pop()!;
          const river = edges(x, y).filter(isRiver);
          sys.edges += river.length;
          if (river.length === 1) sys.ends.push([wrap(x), y]);
          for (const [nx, ny] of river) {
            const k = corner(nx, ny);
            if (comp[k] === -1) {
              comp[k] = id;
              stack.push([wrap(nx), ny]);
            }
          }
        }
        sys.edges /= 2;
      }
  };
  label();

  // Shortest way from one end to a corner touching the wanted water, along edges with land beside.
  const seen = new Int32Array(C).fill(-1);
  let gen = 0;
  const prev = new Int32Array(C);
  const search = (
    start: [number, number],
    found: (ci: number, cj: number) => boolean,
    limit: number,
  ): { path: [number, number][]; steps: number } | null => {
    gen++;
    const q: [number, number, number][] = [[start[0], start[1], 0]];
    seen[corner(start[0], start[1])] = gen;
    prev[corner(start[0], start[1])] = -1;
    for (let h = 0; h < q.length; h++) {
      const [x, y, d] = q[h]!;
      if (found(x, y)) {
        const path: [number, number][] = [];
        let k = corner(x, y);
        while (k !== -1) {
          path.push([k % cols, Math.floor(k / cols)]);
          k = prev[k]!;
        }
        return { path: path.reverse(), steps: d };
      }
      if (d >= limit) continue;
      for (const e of edges(x, y)) {
        if (!landAt(e[2]) && !landAt(e[4])) continue;
        if (mountain(e[2]) && mountain(e[4])) continue;
        const k = corner(e[0], e[1]);
        if (seen[k] === gen) continue;
        seen[k] = gen;
        prev[k] = corner(x, y);
        q.push([wrap(e[0]), e[1], d + 1]);
      }
    }
    return null;
  };
  /** Draws the path's edges; returns how many were new (a path along the river itself adds none). */
  const draw = (path: [number, number][]) => {
    let added = 0;
    for (let i = 1; i < path.length; i++) {
      const [ax, ay] = path[i - 1]!;
      const [bx, by] = path[i]!;
      const e = edges(ax, ay).find((x) => wrap(x[0]) === bx && x[1] === by)!;
      if (!(flags[e[2]]! & e[3])) added++;
      flags[e[2]]! |= e[3];
    }
    return added;
  };

  const atSea = (sys: { ends: [number, number][] }) => sys.ends.some(([x, y]) => touches(x, y, 1));
  const best = (
    ends: [number, number][],
    found: (ci: number, cj: number) => boolean,
    limit: number,
  ) => {
    let pick: { path: [number, number][]; steps: number } | null = null;
    for (const e of ends) {
      const r = search(e, found, limit);
      if (r && (!pick || r.steps < pick.steps)) pick = r;
    }
    return pick;
  };

  // 1. Broken-off stretches and tributaries: join them to the system they almost touch.
  let joined = 0;
  for (let id = 0; id < systems.length; id++) {
    const sys = systems[id]!;
    if (atSea(sys) || sys.ends.some(([x, y]) => skip(x, y))) continue;
    const ends = sys.ends;
    const near = best(
      ends,
      (x, y) => {
        const c = comp[corner(x, y)]!;
        return c !== -1 && c !== id;
      },
      joinSteps,
    );
    if (near) {
      draw(near.path);
      joined++;
    }
  }
  if (joined) label();

  const report: MouthReport = {
    systems: systems.length,
    joined,
    left: 0,
    reachedSea: 0,
    endInLake: 0,
    fixed: [],
    inland: [],
  };
  for (const sys of systems) {
    // A system with an end that must stay as it is is left whole.
    if (sys.ends.some(([x, y]) => skip(x, y))) {
      report.left++;
      continue;
    }
    const ends = sys.ends;
    if (atSea(sys)) {
      report.reachedSea++;
      continue;
    }
    const inLake = sys.ends.some(([x, y]) => touches(x, y, 2));
    const sea = best(ends, (x, y) => touches(x, y, 1), inLake ? lakeSeaSteps : maxSteps);
    if (sea) {
      // A river that touches the coast partway along its course already reaches the sea.
      if (!draw(sea.path)) {
        report.reachedSea++;
        continue;
      }
      report.fixed.push({ from: sea.path[0]!, steps: sea.steps, to: 'sea' });
      continue;
    }
    if (inLake) {
      report.endInLake++;
      continue;
    }
    const lake = best(ends, (x, y) => touches(x, y, 2), maxSteps);
    if (lake) {
      draw(lake.path);
      report.fixed.push({ from: lake.path[0]!, steps: lake.steps, to: 'lake' });
      continue;
    }
    report.inland.push({ at: sys.ends[0] ?? [0, 0], edges: sys.edges });
  }
  return report;
}
