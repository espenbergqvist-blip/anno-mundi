/**
 * Phase 17b (owner request N13): no army stays in a realm it may not enter. Peace made while an
 * army stands in enemy land, access that ends, a town that changes hands under an army, or a
 * retreat or landing with nowhere else to go can leave an army on land it has no right to be on.
 * At the end of each turn such an army walks out to the nearest tile it may stand on.
 */
import type { World, WorldMap } from '../economy/world.ts';
import type { GameEvent } from '../events.ts';
import type { GameState } from '../state.ts';
import { sortedIds } from '../util/sortedIds.ts';
import { runSteps, type Steps } from '../util/steps.ts';
import { verifyingCaches } from '../util/verify.ts';
import { landOpen, landOwner } from './armyCommands.ts';
import {
  IMPASSABLE,
  bridgeOpen,
  bridgeTiles,
  currentSnow,
  enterCost,
  occupancy,
  tileOf,
} from './movement.ts';

/** How far (in steps over passable land) to look for a tile the army may stand on. */
export const EVICT_SEARCH_STEPS = 40;

/** Calls `visit` with each ring of passable land around a tile, nearest first, until it says stop. */
function ringsAround(
  map: WorldMap,
  from: number,
  passable: (tile: number) => boolean,
  visit: (ring: readonly number[]) => boolean,
): void {
  const seen = new Set<number>([from]);
  let ring = [from];
  for (let step = 0; step < EVICT_SEARCH_STEPS && ring.length; step++) {
    const next: number[] = [];
    for (const t of ring) {
      const c = t % map.cols;
      const r = Math.floor(t / map.cols);
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          if ((dr === 0 && dc === 0) || r + dr < 0 || r + dr >= map.rows) continue;
          const n = tileOf(map, c + dc, r + dr);
          if (seen.has(n)) continue;
          seen.add(n);
          if (passable(n)) next.push(n);
        }
    }
    if (visit(next)) return;
    ring = next;
  }
}

const reaches = new WeakMap<World, Map<number, readonly number[]>>();

/**
 * The land (one tile of each region) that can be reached at all from a tile within the search,
 * with every land bridge taken as standing. It depends on the map alone, so it is remembered
 * (speed pass 4): stranded bands stand still for centuries and used to search 40 rings each turn.
 */
function landInReach(world: World, from: number): readonly number[] {
  let byTile = reaches.get(world);
  if (!byTile) reaches.set(world, (byTile = new Map()));
  let list = byTile.get(from);
  if (!list) {
    const map = world.map!;
    const bridges = bridgeTiles(map);
    const one = new Map<number, number>();
    ringsAround(
      map,
      from,
      (t) => enterCost(world, t) !== IMPASSABLE || bridges.has(t),
      (ring) => {
        for (const t of ring) {
          const region = map.region[t] ?? 0;
          if (!one.has(region)) one.set(region, t);
        }
        return false;
      },
    );
    byTile.set(from, (list = [...one.values()]));
  }
  return list;
}

/** The nearest passable tile the army's owner may stand on (breadth-first, fixed order), or null. */
export function nearestOpenTile(
  world: World,
  state: GameState,
  faction: string,
  from: number,
  taken: ReadonlySet<number>,
  foreignTown: (t: number) => boolean,
): number | null {
  const map = world.map!;
  // Whether land is open depends on its region's owner alone: asked once per region.
  const openRegions = new Map<number, boolean>();
  const open = (t: number): boolean => {
    const region = map.region[t] ?? 0;
    let v = openRegions.get(region);
    if (v === undefined) openRegions.set(region, (v = landOpen(world, state, faction, t)));
    return v;
  };
  const hopeless = !landInReach(world, from).some(open);
  if (hopeless && !verifyingCaches()) return null;
  const snow = currentSnow(state);
  const bridges = bridgeTiles(map);
  let found = -1;
  ringsAround(
    map,
    from,
    (t) => enterCost(world, t) !== IMPASSABLE || (bridges.has(t) && bridgeOpen(map, t, snow.year)),
    (ring) => {
      // The lowest tile number of the nearest ring that has any.
      for (const n of ring)
        if ((found < 0 || n < found) && !taken.has(n) && open(n) && !foreignTown(n)) found = n;
      return found >= 0;
    },
  );
  if (found < 0) return null;
  if (hopeless) throw new Error('nearestOpenTile: open land where none was thought in reach');
  return found;
}

export function evictTrespassers(
  world: World,
  state: GameState,
): { state: GameState; events: GameEvent[] } {
  return runSteps(evictTrespassersSteps(world, state));
}

/** `evictTrespassers` in pieces (speed pass 4): a pause is possible after every army turned out. */
export function* evictTrespassersSteps(
  world: World,
  state: GameState,
): Steps<{ state: GameState; events: GameEvent[] }> {
  if (!world.map) return { state, events: [] };
  const events: GameEvent[] = [];
  let armies = state.armies;
  const { settlementAt } = occupancy(world, state);
  const taken = new Set(sortedIds(state.armies).map((id) => state.armies[id]!.tile));
  for (const id of sortedIds(state.armies)) {
    const a = armies[id]!;
    if (landOpen(world, state, a.owner, a.tile)) continue;
    const realm = landOwner(world, state, a.tile);
    const foreignTown = (t: number) => {
      const sid = settlementAt.get(t);
      return sid !== undefined && state.settlements[sid]!.owner !== a.owner;
    };
    const to = nearestOpenTile(world, state, a.owner, a.tile, taken, foreignTown);
    yield;
    if (to === null) continue;
    taken.delete(a.tile);
    taken.add(to);
    // The march it was on no longer makes sense from the new place.
    const moved = { ...a, tile: to };
    delete moved.plan;
    armies = { ...armies, [id]: moved };
    events.push({ type: 'ArmyEvicted', armyId: id, owner: a.owner, realm: realm ?? '', to });
  }
  return armies === state.armies ? { state, events } : { state: { ...state, armies }, events };
}
