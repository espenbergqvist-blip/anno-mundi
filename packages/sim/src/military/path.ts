/**
 * A* over the tile grid (8 neighbours, east–west wrap) with integer costs and
 * an admissible heuristic. Every node expansion spends one work unit, so the
 * AI's search is capped deterministically (brief §5.8, §5.15).
 */
import type { World } from '../economy/world.ts';
import type { GameState } from '../state.ts';
import { mayEnter } from '../diplomacy/relations.ts';
import {
  IMPASSABLE,
  currentSnow,
  enterCost,
  isHostile,
  occupancy,
  moveStepCost,
  riverCost,
  stepCost,
  tileOf,
} from './movement.ts';

export interface PathResult {
  /** Tiles from the first step to the goal (start excluded). */
  tiles: number[];
  /** Cost of each step, same length as tiles. */
  costs: number[];
  /** True where the step pays the river-crossing cost. */
  rivers: boolean[];
  expanded: number;
}

class Heap {
  private readonly a: [number, number][] = [];
  push(item: [number, number]): void {
    const a = this.a;
    a.push(item);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p]![0] < a[i]![0] || (a[p]![0] === a[i]![0] && a[p]![1] <= a[i]![1])) break;
      [a[p], a[i]] = [a[i]!, a[p]!];
      i = p;
    }
  }
  pop(): [number, number] | undefined {
    const a = this.a;
    if (!a.length) return undefined;
    const top = a[0]!;
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        const lt = (x: number, y: number) =>
          a[x]![0] < a[y]![0] || (a[x]![0] === a[y]![0] && a[x]![1] < a[y]![1]);
        if (l < a.length && lt(l, m)) m = l;
        if (r < a.length && lt(r, m)) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i]!, a[m]!];
        i = m;
      }
    }
    return top;
  }
  get size(): number {
    return this.a.length;
  }
}

/**
 * Finds the cheapest path for `faction` from `start` to `goal`. The goal may
 * hold an enemy army or settlement (an attack) or a friendly settlement; all
 * other armies and foreign settlements block. Returns null if unreachable or
 * if the node budget runs out.
 */
export function findPath(
  world: World,
  state: GameState,
  faction: string,
  start: number,
  goal: number,
  maxExpansions = 400000,
  /** Weight on the distance estimate in percent: 100 = exact shortest route; more = faster search. */
  heuristicPct = 100,
  /** False for agents: they travel light (no river cost) and slip through borders and past armies. */
  rivers = true,
): PathResult | null {
  const map = world.map;
  if (!map || start === goal) return null;
  const snow = currentSnow(state);
  const { armyAt, settlementAt } = occupancy(world, state);
  const cols = map.cols;
  const gc = goal % cols;
  const gr = Math.floor(goal / cols);
  // Distance estimate from the cheapest row width. The exact search takes the whole map; the
  // computer's weighted search takes the rows around start and goal (a margin of 40 rows), which is
  // far tighter and costs at most a slightly longer route.
  const sr = Math.floor(start / map.cols);
  const er = Math.floor(goal / map.cols);
  const widths =
    heuristicPct > 100
      ? map.rowWidthPct.slice(
          Math.max(0, Math.min(sr, er) - 40),
          Math.min(map.rows, Math.max(sr, er) + 41),
        )
      : map.rowWidthPct;
  const minWidth = Math.min(...widths);
  const minCost = Math.min(...world.army.terrainCost);
  const ew = Math.max(1, Math.trunc((minCost * minWidth) / 100));
  const diag = Math.max(1, Math.trunc((minCost * (100 + minWidth)) / 200));
  const h = (t: number) => {
    const c = t % cols;
    const r = Math.floor(t / cols);
    const dxRaw = Math.abs(c - gc);
    const dx = Math.min(dxRaw, cols - dxRaw);
    const dy = Math.abs(r - gr);
    const m = Math.min(dx, dy);
    return diag * m + (dy > dx ? minCost : ew) * Math.abs(dx - dy);
  };
  // Neutral realms' land is closed without military access (brief §5.10).
  const openLand = new Map<number, boolean>();
  const closed_ = (t: number): boolean => {
    const idx = map.region[t] ?? 0;
    if (!idx) return false;
    let ok = openLand.get(idx);
    if (ok === undefined) {
      const sid = map.regionSettlement[idx];
      const owner = sid ? state.settlements[sid]?.owner : undefined;
      ok = !owner || mayEnter(state, faction, owner);
      openLand.set(idx, ok);
    }
    return !ok;
  };
  const blocked = (t: number): boolean => {
    if (t === goal) return false;
    // Agents (rivers = false) slip through borders and past armies (Phase 7).
    if (!rivers) return false;
    if (closed_(t)) return true;
    if (armyAt.has(t)) return true;
    const sid = settlementAt.get(t);
    if (sid !== undefined && state.settlements[sid]!.owner !== faction) return true;
    return false;
  };
  const goalOk = (() => {
    if (!rivers) return true; // agents may go anywhere
    const a = armyAt.get(goal);
    if (a !== undefined) return true; // own army (merge) or attack target
    const sid = settlementAt.get(goal);
    if (sid !== undefined) {
      const owner = state.settlements[sid]!.owner;
      return owner === faction || isHostile(state, faction, owner);
    }
    return true;
  })();
  if (!goalOk) return null;

  const g = new Map<number, number>([[start, 0]]);
  const parent = new Map<number, number>();
  const heap = new Heap();
  heap.push([Math.trunc((h(start) * heuristicPct) / 100), start]);
  let expanded = 0;
  const closed = new Set<number>();
  while (heap.size) {
    const [, t] = heap.pop()!;
    if (closed.has(t)) continue;
    if (t === goal) break;
    closed.add(t);
    if (++expanded > maxExpansions) return null;
    const c = t % cols;
    const r = Math.floor(t / cols);
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        if (r + dr < 0 || r + dr >= map.rows) continue;
        const n = tileOf(map, c + dc, r + dr);
        if (closed.has(n) || blocked(n)) continue;
        const cost = rivers
          ? moveStepCost(world, state, snow, c, r, dc, dr)
          : stepCost(world, snow, c, r, dc, dr);
        if (cost === IMPASSABLE) continue;
        const ng = g.get(t)! + cost;
        if (ng < (g.get(n) ?? Infinity)) {
          g.set(n, ng);
          parent.set(n, t);
          heap.push([ng + Math.trunc((h(n) * heuristicPct) / 100), n]);
        }
      }
    }
  }
  if (!parent.has(goal)) return null;
  const tiles: number[] = [];
  for (let t = goal; t !== start; t = parent.get(t)!) tiles.push(t);
  tiles.reverse();
  // Movement cost of each step (river crossings included), and whether it crosses a river.
  const costs: number[] = [];
  const riverSteps: boolean[] = [];
  let prev = start;
  for (const t of tiles) {
    const c = prev % cols;
    const r = Math.floor(prev / cols);
    const dcRaw = (t % cols) - c;
    const dc = dcRaw > 1 ? -1 : dcRaw < -1 ? 1 : dcRaw;
    const dr = Math.floor(t / cols) - r;
    costs.push(
      rivers ? moveStepCost(world, state, snow, c, r, dc, dr) : stepCost(world, snow, c, r, dc, dr),
    );
    riverSteps.push(rivers && riverCost(world, state, c, r, dc, dr) > 0);
    prev = t;
  }
  return { tiles, costs, rivers: riverSteps, expanded };
}

const componentCache = new WeakMap<object, Int32Array>();

/**
 * Connected land masses: a label per tile (0 = water or impassable). Two tiles
 * with different labels can never be joined by a land route, so callers can
 * skip a hopeless search. Computed once per map and cached.
 */
export function landComponents(world: World): Int32Array {
  const map = world.map!;
  const hit = componentCache.get(map);
  if (hit) return hit;
  const n = map.cols * map.rows;
  const label = new Int32Array(n);
  const stack: number[] = [];
  let next = 0;
  for (let t0 = 0; t0 < n; t0++) {
    if (label[t0] !== 0 || enterCost(world, t0) === IMPASSABLE) continue;
    next++;
    label[t0] = next;
    stack.push(t0);
    while (stack.length) {
      const t = stack.pop()!;
      const c = t % map.cols;
      const r = Math.floor(t / map.cols);
      for (let dr = -1; dr <= 1; dr++) {
        if (r + dr < 0 || r + dr >= map.rows) continue;
        for (let dc = -1; dc <= 1; dc++) {
          const u = tileOf(map, c + dc, r + dr);
          if (label[u] !== 0 || enterCost(world, u) === IMPASSABLE) continue;
          label[u] = next;
          stack.push(u);
        }
      }
    }
  }
  componentCache.set(map, label);
  return label;
}

/** False when no land route can exist between the two tiles. */
export function sameLandMass(world: World, a: number, b: number): boolean {
  const l = landComponents(world);
  return l[a] !== 0 && l[a] === l[b];
}

/**
 * Cheap pre-check on the region graph (about 100 regions instead of 700,000
 * tiles): can `faction` reach the target's region through regions it may
 * enter (own, hostile, Independent, or with access)? Returns true when it
 * cannot tell (unclaimed land), so the real search still decides.
 */
export function regionRouteOpen(
  world: World,
  state: GameState,
  faction: string,
  from: number,
  to: number,
): boolean {
  const map = world.map!;
  const startSid = map.regionSettlement[map.region[from] ?? 0];
  const goalSid = map.regionSettlement[map.region[to] ?? 0];
  if (!startSid || !goalSid) return true;
  if (startSid === goalSid) return true;
  const open = (sid: string) => {
    const owner = state.settlements[sid]?.owner;
    return !owner || mayEnter(state, faction, owner);
  };
  const seen = new Set<string>([startSid]);
  const queue = [startSid];
  while (queue.length) {
    const sid = queue.shift()!;
    for (const n of world.neighbours[sid] ?? []) {
      if (seen.has(n)) continue;
      if (n === goalSid) return true;
      if (!open(n)) continue;
      seen.add(n);
      queue.push(n);
    }
  }
  return false;
}
