/**
 * Phase 17b (owner request N13): no army stays in a realm it may not enter. Peace made while an
 * army stands in enemy land, access that ends, a town that changes hands under an army, or a
 * retreat or landing with nowhere else to go can leave an army on land it has no right to be on.
 * At the end of each turn such an army walks out to the nearest tile it may stand on.
 */
import type { World } from '../economy/world.ts';
import type { GameEvent } from '../events.ts';
import type { GameState } from '../state.ts';
import { sortedIds } from '../util/sortedIds.ts';
import { landOpen, landOwner } from './armyCommands.ts';
import { IMPASSABLE, currentSnow, occupancy, stepCost, tileOf } from './movement.ts';

/** How far (in steps over passable land) to look for a tile the army may stand on. */
export const EVICT_SEARCH_STEPS = 40;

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
  const snow = currentSnow(state);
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
          if (stepCost(world, snow, c, r, dc, dr) === IMPASSABLE) continue;
          next.push(n);
        }
    }
    next.sort((a, b) => a - b);
    const ok = next.find(
      (n) => !taken.has(n) && !foreignTown(n) && landOpen(world, state, faction, n),
    );
    if (ok !== undefined) return ok;
    ring = next;
  }
  return null;
}

export function evictTrespassers(
  world: World,
  state: GameState,
): { state: GameState; events: GameEvent[] } {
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
