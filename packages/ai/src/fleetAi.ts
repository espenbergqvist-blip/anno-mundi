/**
 * Fleet AI (Phase 6b): realms at war keep a small fleet. Each turn every fleet attacks a clearly
 * weaker enemy fleet beside it, hunts one within reach (Phase 17a), or sails towards the nearest
 * enemy harbour to blockade it.
 * Work is capped in deterministic units (one route search per fleet, from the shared budget).
 */
import {
  chebyshev,
  findSeaPath,
  harbourTile,
  isHostile,
  stableIds,
  type Command,
  type FleetState,
  type GameState,
  type World,
  unitsInTraining,
} from '@anno/sim';
import type { Budget } from './budget.ts';
import type { MilitarySettings } from './militaryAi.ts';
import { inCulture } from '@anno/sim';

/** Fighting strength of a fleet: crew × (attack + defence) over its ships. */
export function fleetStrength(world: World, f: FleetState): number {
  return f.ships.reduce((n, s) => {
    const u = world.units[s.unit];
    return n + (u ? s.men * (u.attack + u.defence + u.missile) : 0);
  }, 0);
}

export function decideFleets(
  world: World,
  state: GameState,
  faction: string,
  settings: MilitarySettings,
  budget: Budget,
): Command[] {
  if (!world.map) return [];
  const out: Command[] = [];
  const atWarWith = state.wars
    .filter((w) => w.split('|').includes(faction))
    .map((w) => w.split('|').find((x) => x !== faction)!);
  const mine = stableIds(state.fleets).filter((id) => state.fleets[id]!.owner === faction);
  for (const id of mine) {
    const f = state.fleets[id]!;
    if (f.carrying || f.movement <= 0) continue;
    // 1. Attack a clearly weaker enemy fleet alongside.
    const prey = stableIds(state.fleets).find((o) => {
      const e = state.fleets[o]!;
      return (
        isHostile(state, faction, e.owner) &&
        chebyshev(world, f.tile, e.tile) <= 1 &&
        fleetStrength(world, f) * 100 >= fleetStrength(world, e) * settings.fleetAttackRatioPct
      );
    });
    if (prey) {
      out.push({ type: 'AttackFleet', factionId: faction, fleetId: id, targetFleetId: prey });
      continue;
    }
    if (!atWarWith.length || !budget.spend()) continue;
    // 1b. Phase 17a (M12): hunt the nearest clearly weaker enemy fleet within reach, sailing up
    // beside it (the attack follows when alongside).
    let quarry: FleetState | null = null;
    let near = settings.fleetHuntTiles + 1;
    for (const o of stableIds(state.fleets)) {
      const e = state.fleets[o]!;
      if (!isHostile(state, faction, e.owner)) continue;
      const d = chebyshev(world, f.tile, e.tile);
      if (d >= near || d <= 1) continue;
      if (fleetStrength(world, f) * 100 < fleetStrength(world, e) * settings.fleetAttackRatioPct)
        continue;
      near = d;
      quarry = e;
    }
    if (quarry) {
      const chase = findSeaPath(
        world,
        state,
        faction,
        f.tile,
        quarry.tile,
        Math.trunc(settings.pathNodes / 4),
      );
      if (chase && chase.tiles.length >= 2) {
        out.push({
          type: 'MoveFleet',
          factionId: faction,
          fleetId: id,
          path: chase.tiles.slice(0, -1),
        });
        continue;
      }
    }
    // 2. Blockade the nearest enemy harbour (by distance from the fleet).
    let goal: number | null = null;
    let best = Number.MAX_SAFE_INTEGER;
    for (const sid of stableIds(state.settlements)) {
      const st = state.settlements[sid]!;
      if (!atWarWith.includes(st.owner)) continue;
      const h = harbourTile(world, sid);
      if (h === null) continue;
      const d = chebyshev(world, f.tile, h);
      if (d < best) {
        best = d;
        goal = h;
      }
    }
    if (goal === null || best <= 2) continue;
    const route = findSeaPath(
      world,
      state,
      faction,
      f.tile,
      goal,
      Math.trunc(settings.pathNodes / 4),
    );
    if (route?.tiles.length)
      out.push({ type: 'MoveFleet', factionId: faction, fleetId: id, path: route.tiles });
  }
  return out;
}

/**
 * Ship building: a realm at war with a harbour keeps up to `perRealm` ships, built one at a time
 * in its first harbour (by id) with no recruitment queued; transports first, then warships.
 */
export function shipToBuild(
  world: World,
  state: GameState,
  faction: string,
  perRealm: number,
  money: number,
  year: number,
): { settlementId: string; unit: string } | null {
  if (!state.wars.some((w) => w.split('|').includes(faction))) return null;
  const ships = stableIds(state.fleets)
    .filter((id) => state.fleets[id]!.owner === faction)
    .reduce((n, id) => n + state.fleets[id]!.ships.length, 0);
  if (ships >= perRealm) return null;
  const culture = world.factions[faction]?.culture;
  const port = stableIds(state.settlements).find((sid) => {
    const st = state.settlements[sid]!;
    return (
      st.owner === faction &&
      (st.buildings['ports'] ?? 0) >= 1 &&
      unitsInTraining(st) === 0 &&
      harbourTile(world, sid) !== null
    );
  });
  if (!port) return null;
  const level = state.settlements[port]!.buildings['ports'] ?? 0;
  const options = stableIds(world.units)
    .map((u) => world.units[u]!)
    .filter(
      (u) =>
        inCulture(world, culture ?? '', u.culture) &&
        u.tags.includes('naval') &&
        u.recruitFrom[1] <= level &&
        (u.fromYear === undefined || u.fromYear <= year) &&
        u.cost <= money,
    );
  const transport = options.find((u) => (u.capacity ?? 0) >= 4);
  const pick =
    ships % 2 === 0 && transport ? transport : options.sort((a, b) => b.attack - a.attack)[0];
  return pick ? { settlementId: port, unit: pick.id } : null;
}
