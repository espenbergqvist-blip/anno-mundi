/**
 * A* over the tile grid (8 neighbours, east–west wrap) with integer costs and
 * an admissible heuristic. Every node expansion spends one work unit, so the
 * AI's search is capped deterministically (brief §5.8, §5.15).
 */
import type { World } from '../economy/world.ts';
import type { GameState } from '../state.ts';
import { mayEnter } from '../diplomacy/relations.ts';
import { verifyingCaches } from '../util/verify.ts';
import { armiesByTile } from '../indexes.ts';
import {
  Flood,
  POCKET_MAX_TILES,
  noteReached,
  provedClosed,
  rememberPocket,
  wasReached,
  type Ground,
} from './pockets.ts';
import {
  IMPASSABLE,
  bestRoadPct,
  bridgeOpen,
  bridgeTiles,
  currentSnow,
  enterCost,
  isHostile,
  moveStepCost,
  riverCost,
  settlementTiles,
  stepCost,
  stepCoster,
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

/**
 * Working memory for the search (speed pass, December 2026): flat number arrays indexed by tile,
 * kept between searches, instead of a Map and a Set filled and thrown away each time. A tile's
 * entry counts only when its stamp carries the current search's number, so nothing is cleared
 * between searches. The search itself (order of expansion, ties, costs) is unchanged.
 */
interface Scratch {
  n: number;
  /** Cheapest known cost to each tile (valid when the stamp is this search's). */
  g: Float64Array;
  parent: Int32Array;
  /** `gen` = cost known (open), `gen + 1` = expanded (closed), `gen + 2` = something in the way. */
  stamp: Uint32Array;
  gen: number;
  /** Binary heap of (priority, tile), smallest first; ties by tile. */
  heapF: Float64Array;
  heapT: Int32Array;
  /** Tiles expanded by the current search, in order (for remembering a dead end). */
  closedList: Int32Array;
}
let scratch: Scratch | null = null;

/** Speed pass 4: a search this long first looks whether the goal lies in a small closed pocket … */
const FIRST_LOOK = 256;
const FIRST_LOOK_TILES = 1024;
/** … and one this long whether it lies in a large one (unless it was reached the last time). */
const SECOND_LOOK = 4096;

function scratchFor(n: number): Scratch {
  if (!scratch || scratch.n !== n)
    scratch = {
      n,
      g: new Float64Array(n),
      parent: new Int32Array(n),
      stamp: new Uint32Array(n),
      gen: 0,
      heapF: new Float64Array(1 << 15),
      heapT: new Int32Array(1 << 15),
      closedList: new Int32Array(1 << 15),
    };
  scratch.gen += 3;
  if (scratch.gen > 0xfffffff0) {
    scratch.stamp.fill(0);
    scratch.gen = 3;
  }
  // A very long search can leave a very large heap behind: start small again.
  if (scratch.heapT.length > 1 << 20) {
    scratch.heapF = new Float64Array(1 << 15);
    scratch.heapT = new Int32Array(1 << 15);
  }
  if (scratch.closedList.length > 1 << 20) scratch.closedList = new Int32Array(1 << 15);
  return scratch;
}

/**
 * Dead ends (speed pass 2). A search that finds no route has expanded every tile its army can
 * reach (`area`, the start excluded): no tile beside the area is a goal it can enter. A later
 * search for the same realm in the same state (same armies, towns and treaties) whose first steps
 * all lead into that area, and whose goal is not beside the area or the start, would expand the
 * same area and find nothing either: it returns null at once. In verify mode the full search runs
 * as well and must agree.
 */
interface DeadEnds {
  armies: GameState['armies'];
  settlements: GameState['settlements'];
  relations: GameState['relations'];
  wars: GameState['wars'];
  areas: Set<number>[];
}
const deadEnds = new WeakMap<GameState, Map<string, DeadEnds>>();

function deadEndsFor(state: GameState, key: string, create: boolean): DeadEnds | null {
  let byKey = deadEnds.get(state);
  let d = byKey?.get(key);
  // A state's records are never changed in place; if they were, forget what was learnt.
  if (
    d &&
    (d.armies !== state.armies ||
      d.settlements !== state.settlements ||
      d.relations !== state.relations ||
      d.wars !== state.wars)
  ) {
    byKey!.delete(key);
    d = undefined;
  }
  if (d || !create) return d ?? null;
  if (!byKey) deadEnds.set(state, (byKey = new Map()));
  d = {
    armies: state.armies,
    settlements: state.settlements,
    relations: state.relations,
    wars: state.wars,
    areas: [],
  };
  byKey.set(key, d);
  return d;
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
  // (Speed pass: where the armies stand is remembered per armies record; a realm's agents all
  // search on the same one.)
  const armyAt = armiesByTile(state.armies);
  const { at: settlementAt, has: hasSettlement } = settlementTiles(world, state);
  const cols = map.cols;
  const rows = map.rows;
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
  // Roads make army steps cheaper (owner request, 6 December 2026): the exact search's estimate
  // allows for the best road; the computer's weighted search (already approximate) does not.
  const minCost = Math.max(
    1,
    Math.trunc(
      (Math.min(...world.army.terrainCost) *
        (rivers && heuristicPct <= 100 ? bestRoadPct(world) : 100)) /
        100,
    ),
  );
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
  // Neutral realms' land is closed without military access (brief §5.10). Per region:
  // 0 = not looked at yet, 1 = open, 2 = closed.
  const landOpen = new Uint8Array(map.regionSettlement.length + 1);
  const closed_ = (t: number): boolean => {
    const idx = map.region[t] ?? 0;
    if (!idx) return false;
    let ok = idx < landOpen.length ? landOpen[idx]! : 0;
    if (ok === 0) {
      const sid = map.regionSettlement[idx];
      const owner = sid ? state.settlements[sid]?.owner : undefined;
      ok = !owner || mayEnter(state, faction, owner) ? 1 : 2;
      if (idx < landOpen.length) landOpen[idx] = ok;
    }
    return ok === 2;
  };
  const blocked = (t: number): boolean => {
    if (t === goal) return false;
    // Agents (rivers = false) slip through borders and past armies (Phase 7).
    if (!rivers) return false;
    if (closed_(t)) return true;
    if (armyAt.has(t)) return true;
    // (The byte table answers "no settlement here" without a lookup for nearly every tile.)
    if (hasSettlement !== null && hasSettlement[t] !== 1) return false;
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

  const step = stepCoster(world, state, snow, rivers);
  // Speed pass 4: a goal in a closed pocket (see pockets.ts). Only armies are ever shut out.
  const bridges = bridgeTiles(map);
  const walkable = (t: number): boolean =>
    enterCost(world, t) !== IMPASSABLE || (bridges.size > 0 && bridgeOpen(map, t, snow.year));
  const ground: Ground = {
    cols,
    rows,
    free: (t) => walkable(t) && !blocked(t),
    mayOpen: (t) => bridges.has(t) || enterCost(world, t) !== IMPASSABLE,
  };
  const pocketKey = `${faction}|${goal}`;
  if (rivers && provedClosed(world, pocketKey, start, ground)) {
    if (verifyingCaches() && searchFrom(true) !== null)
      throw new Error('route search: a remembered pocket hid a route');
    return null;
  }
  // Speed pass 2: a goal that a remembered dead end proves out of reach.
  const deadKey = `${faction}|${rivers ? 1 : 0}`;
  const known = deadEndsFor(state, deadKey, false);
  if (known) {
    const sc0 = start % cols;
    const sr0 = Math.floor(start / cols);
    /** Can the goal be entered from `from` (a tile of the area, or the start)? */
    const entersGoal = (from: number): boolean => {
      const fc = from % cols;
      const fr = Math.floor(from / cols);
      const dcRaw = gc - fc;
      const dc = dcRaw > 1 ? dcRaw - cols : dcRaw < -1 ? dcRaw + cols : dcRaw;
      return step(fc, fr, dc, gr - fr) !== IMPASSABLE;
    };
    for (const area of known.areas) {
      // Every first step from the start must lead into the area.
      let inside = true;
      for (let dr = -1; dr <= 1 && inside; dr++) {
        if (sr0 + dr < 0 || sr0 + dr >= rows) continue;
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const n = tileOf(map, sc0 + dc, sr0 + dr);
          if (n === goal || blocked(n) || step(sc0, sr0, dc, dr) === IMPASSABLE) {
            if (n === goal && step(sc0, sr0, dc, dr) !== IMPASSABLE) inside = false;
            continue;
          }
          if (!area.has(n)) {
            inside = false;
            break;
          }
        }
      }
      if (!inside || area.has(goal)) continue;
      // The goal must not be beside the area (or the start) where it can be entered.
      let beside = false;
      for (let dr = -1; dr <= 1 && !beside; dr++) {
        if (gr + dr < 0 || gr + dr >= rows) continue;
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const m = tileOf(map, gc + dc, gr + dr);
          if ((m === start || area.has(m)) && entersGoal(m)) {
            beside = true;
            break;
          }
        }
      }
      if (beside) continue;
      if (!verifyingCaches()) return null;
      const full = searchFrom(true);
      if (full !== null) throw new Error('route search: a remembered dead end hid a route');
      return null;
    }
  }
  return searchFrom(false);

  function searchFrom(checking: boolean): PathResult | null {
    const map = world.map!;
    const sc = scratchFor(cols * rows);
    const g = sc.g;
    const parent = sc.parent;
    const stamp = sc.stamp;
    const OPEN = sc.gen;
    const CLOSED = sc.gen + 1;
    // (Speed pass 4: a tile is asked once in a search whether something stands in the way, not once
    // from each of its neighbours.)
    const SHUT = sc.gen + 2;
    let heapF = sc.heapF;
    let heapT = sc.heapT;
    let size = 0;
    const push = (f: number, t: number): void => {
      if (size === heapT.length) {
        const nf = new Float64Array(size * 2);
        nf.set(heapF);
        const nt = new Int32Array(size * 2);
        nt.set(heapT);
        heapF = sc.heapF = nf;
        heapT = sc.heapT = nt;
      }
      let i = size++;
      while (i > 0) {
        const p = (i - 1) >> 1;
        const pf = heapF[p]!;
        if (pf < f || (pf === f && heapT[p]! <= t)) break;
        heapF[i] = pf;
        heapT[i] = heapT[p]!;
        i = p;
      }
      heapF[i] = f;
      heapT[i] = t;
    };
    /** Removes and returns the tile with the smallest (priority, tile). */
    const pop = (): number => {
      const top = heapT[0]!;
      size--;
      if (size > 0) {
        const f = heapF[size]!;
        const t = heapT[size]!;
        let i = 0;
        for (;;) {
          const l = 2 * i + 1;
          if (l >= size) break;
          const r = l + 1;
          let m = l;
          if (
            r < size &&
            (heapF[r]! < heapF[l]! || (heapF[r]! === heapF[l]! && heapT[r]! < heapT[l]!))
          )
            m = r;
          const mf = heapF[m]!;
          if (!(mf < f || (mf === f && heapT[m]! < t))) break;
          heapF[i] = mf;
          heapT[i] = heapT[m]!;
          i = m;
        }
        heapF[i] = f;
        heapT[i] = t;
      }
      return top;
    };
    g[start] = 0;
    stamp[start] = OPEN;
    push(Math.trunc((h(start) * heuristicPct) / 100), start);
    let expanded = 0;
    let closedList = sc.closedList;
    // Speed pass 4: a search that grows long asks whether the goal can be reached at all.
    let flood: Flood | null = null;
    let nextLook = rivers && !checking ? FIRST_LOOK : -1;
    /** Floods from the goal; true when that proves there is no route (and remembers why). */
    const shutOut = (cap: number): boolean => {
      flood ??= new Flood(ground, goal, start);
      if (flood.run(cap) !== 'closed') return false;
      rememberPocket(world, pocketKey, flood.pocket());
      if (verifyingCaches() && searchFrom(true) !== null)
        throw new Error('route search: a closed pocket hid a route');
      return true;
    };
    while (size > 0) {
      const t = pop();
      if (stamp[t] === CLOSED) continue;
      if (t === goal) break;
      stamp[t] = CLOSED;
      if (++expanded > maxExpansions) {
        if (rivers && !checking) shutOut(POCKET_MAX_TILES);
        return null;
      }
      if (expanded === nextLook) {
        const first = nextLook === FIRST_LOOK;
        nextLook = first && !wasReached(world, pocketKey) ? SECOND_LOOK : -1;
        if (shutOut(first ? FIRST_LOOK_TILES : POCKET_MAX_TILES)) return null;
      }
      if (expanded > closedList.length) {
        const grown = new Int32Array(closedList.length * 2);
        grown.set(closedList);
        closedList = sc.closedList = grown;
      }
      closedList[expanded - 1] = t;
      const c = t % cols;
      const r = Math.floor(t / cols);
      const gt = g[t]!;
      for (let dr = -1; dr <= 1; dr++) {
        if (r + dr < 0 || r + dr >= rows) continue;
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const n = tileOf(map, c + dc, r + dr);
          const seen = stamp[n]!;
          if (seen === CLOSED || seen === SHUT) continue;
          if (seen !== OPEN && blocked(n)) {
            stamp[n] = SHUT;
            continue;
          }
          const cost = step(c, r, dc, dr);
          if (cost === IMPASSABLE) continue;
          const ng = gt + cost;
          if (seen !== OPEN || ng < g[n]!) {
            g[n] = ng;
            stamp[n] = OPEN;
            parent[n] = t;
            push(ng + Math.trunc((h(n) * heuristicPct) / 100), n);
          }
        }
      }
    }
    // The goal was reached only if a route to it was recorded (it is never expanded itself).
    if (stamp[goal] !== OPEN) {
      // Every reachable tile was expanded: remember the area as a dead end (start excluded).
      if (!checking && rivers) {
        const area = new Set<number>();
        for (let i = 0; i < expanded; i++) if (closedList[i] !== start) area.add(closedList[i]!);
        deadEndsFor(state, deadKey, true)!.areas.push(area);
        // (Worth remembering beyond this state too, when it took long to find out.)
        if (expanded >= FIRST_LOOK) shutOut(POCKET_MAX_TILES);
      }
      return null;
    }
    if (expanded >= SECOND_LOOK && rivers && !checking) noteReached(world, pocketKey);
    const tiles: number[] = [];
    for (let t = goal; t !== start; t = parent[t]!) tiles.push(t);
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
        rivers
          ? moveStepCost(world, state, snow, c, r, dc, dr)
          : stepCost(world, snow, c, r, dc, dr),
      );
      riverSteps.push(rivers && riverCost(world, state, c, r, dc, dr) > 0);
      prev = t;
    }
    return { tiles, costs, rivers: riverSteps, expanded };
  }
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
  // Land bridges join their shores here whatever the year (a pre-check only: the search decides).
  const bridges = bridgeTiles(map);
  const blocked = (t: number) => enterCost(world, t) === IMPASSABLE && !bridges.has(t);
  const stack: number[] = [];
  let next = 0;
  for (let t0 = 0; t0 < n; t0++) {
    if (label[t0] !== 0 || blocked(t0)) continue;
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
          if (label[u] !== 0 || blocked(u)) continue;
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
