/**
 * Rivers that change course (Phase 17c-1, J1: the Yellow River). Each course is a line of
 * [longitude, latitude] points in `data/map/river_courses.json`, traced onto tile edges the same way
 * the map bake traces Natural Earth rivers. The course in force is the latest one whose `fromYear`
 * has come; the baked map leaves the moving stretch out, so the rules and both maps add it by year.
 */
import { MAP_COLS, MAP_ROWS, TILE_DEG, TOP_LAT } from '../data/mapFormat.ts';
import type { WorldMap } from '../economy/world.ts';

/** One course of a moving river, as tile edges: `tile * 4 + flag` (flag 1 east edge, 2 south edge). */
export interface RiverCourseEdges {
  id: string;
  fromYear: number;
  /** Sorted, unique. */
  edges: readonly number[];
}

export interface MovingRiver {
  id: string;
  /** Sorted by `fromYear`; the first applies from the start of the game. */
  courses: readonly RiverCourseEdges[];
}

const EAST = 1;
const SOUTH = 2;

/**
 * The tile edges a line of [lon, lat] points runs along: points snap to tile corners and each step
 * walks along the edges between them (the same walk as `tools/bake-map.ts`).
 */
export function traceRiverEdges(
  points: readonly (readonly [number, number])[],
  cols = MAP_COLS,
  rows = MAP_ROWS,
): number[] {
  const wrap = (c: number) => ((c % cols) + cols) % cols;
  const out = new Set<number>();
  let prev: [number, number] | null = null;
  for (const [lon, lat] of points) {
    const cur: [number, number] = [
      Math.round((lon + 180) / TILE_DEG),
      Math.round((TOP_LAT - lat) / TILE_DEG),
    ];
    if (cur[1] < 1 || cur[1] > rows - 1) {
      prev = null;
      continue;
    }
    if (prev) {
      let [ci, cj] = prev;
      while (ci !== cur[0] || cj !== cur[1]) {
        const di = cur[0] - ci;
        const dj = cur[1] - cj;
        if (Math.abs(di) >= Math.abs(dj)) {
          const ni = ci + Math.sign(di);
          out.add(((cj - 1) * cols + wrap(Math.min(ci, ni))) * 4 + SOUTH);
          ci = ni;
        } else {
          const nj = cj + Math.sign(dj);
          out.add((Math.min(cj, nj) * cols + wrap(ci - 1)) * 4 + EAST);
          cj = nj;
        }
      }
    }
    prev = cur;
  }
  return [...out].sort((a, b) => a - b);
}

/** data/map/river_courses.json records → moving rivers as tile edges. */
export function movingRivers(
  rivers: readonly {
    id: string;
    courses: readonly {
      id: string;
      fromYear: number;
      points: readonly (readonly [number, number])[];
    }[];
  }[],
  cols = MAP_COLS,
  rows = MAP_ROWS,
  /** Water tiles: an edge with water on both sides is not a river (as in the map bake). */
  isWater: (tile: number) => boolean = () => false,
): MovingRiver[] {
  const onLand = (e: number) => {
    const t = e >> 2;
    const other =
      (e & 3) === EAST ? Math.floor(t / cols) * cols + (((t % cols) + 1) % cols) : t + cols;
    return !isWater(t) || (other < cols * rows && !isWater(other));
  };
  return rivers.map((r) => ({
    id: r.id,
    courses: [...r.courses]
      .sort((a, b) => a.fromYear - b.fromYear)
      .map((c) => ({
        id: c.id,
        fromYear: c.fromYear,
        edges: traceRiverEdges(c.points, cols, rows).filter(onLand),
      })),
  }));
}

/** The course of a moving river in `year` (the first course before its date). */
export function courseIn(river: MovingRiver, year: number | undefined): RiverCourseEdges {
  let pick = river.courses[0]!;
  if (year === undefined) return pick;
  for (const c of river.courses) if (c.fromYear <= year) pick = c;
  return pick;
}

/** A key naming the course of every moving river in `year`. */
export function courseKey(map: WorldMap, year: number | undefined): string {
  return (map.movingRivers ?? []).map((r) => courseIn(r, year).id).join('|');
}

/** Writes the river flags of every moving river's course in `year` into `flags` (a copy of the baked flags). */
export function applyCourses(
  flags: Uint8Array,
  rivers: readonly MovingRiver[],
  year: number | undefined,
  eastFlag: number,
  southFlag: number,
): void {
  // Clear every edge any course of these rivers uses, then set the live ones.
  for (const r of rivers)
    for (const c of r.courses)
      for (const e of c.edges) {
        const t = e >> 2;
        const bit = (e & 3) === EAST ? eastFlag : southFlag;
        if (t >= 0 && t < flags.length) flags[t] = flags[t]! & ~bit;
      }
  for (const r of rivers)
    for (const e of courseIn(r, year).edges) {
      const t = e >> 2;
      if (t >= 0 && t < flags.length)
        flags[t] = flags[t]! | ((e & 3) === EAST ? eastFlag : southFlag);
    }
}

const live = new WeakMap<
  WorldMap,
  { byYear: Map<number, WorldMap>; byKey: Map<string, WorldMap> }
>();

/**
 * The map as it stands in `year`: the baked map with each moving river's course of that year.
 * The same object for the same courses (cached), so callers can compare by identity.
 */
export function riverMapIn(map: WorldMap, year: number | undefined): WorldMap {
  const rivers = map.movingRivers;
  if (!rivers?.length) return map;
  let cache = live.get(map);
  if (!cache) {
    cache = { byYear: new Map(), byKey: new Map() };
    live.set(map, cache);
  }
  // Route searches ask at every step: look up by year first, without building the key.
  const y = year ?? -1;
  const hit = cache.byYear.get(y);
  if (hit) return hit;
  const key = courseKey(map, year);
  let out = cache.byKey.get(key);
  if (!out) {
    const flags = new Uint8Array(map.flags);
    applyCourses(flags, rivers, year, map.riverEastFlag, map.riverSouthFlag);
    out = { ...map, flags };
    cache.byKey.set(key, out);
  }
  cache.byYear.set(y, out);
  return out;
}

/** Tiles beside the edges of `edges` (both banks), sorted. */
export function bankTiles(edges: readonly number[], cols: number, tiles: number): number[] {
  const out = new Set<number>();
  for (const e of edges) {
    const t = e >> 2;
    out.add(t);
    if ((e & 3) === EAST) out.add(Math.floor(t / cols) * cols + (((t % cols) + 1) % cols));
    else if (t + cols < tiles) out.add(t + cols);
  }
  return [...out].filter((t) => t >= 0 && t < tiles).sort((a, b) => a - b);
}
