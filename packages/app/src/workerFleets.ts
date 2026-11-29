/**
 * Fleet views and orders for the main thread (Phase 6b): map markers, the fleet panel, route
 * preview, and what a right-click means for a selected fleet.
 */
import {
  canSailDeep,
  diffusionChance,
  eraOf,
  chebyshev,
  findSeaPath,
  fleetCapacity,
  harbourTile,
  isHostile,
  isSea,
  sortedIds,
  visibleTiles,
  type Command,
  type GameState,
  type World,
} from '@anno/sim';
import { factionById, settlementById, unitById } from './staticData.ts';

const nameOfFaction = (f: string) => factionById.get(f)?.name ?? f;

export function fleetMarkers(world: World, s: GameState, me: string | null, cols: number) {
  const vis = me ? visibleTiles(world, s, me) : null;
  return sortedIds(s.fleets)
    .filter((id) => !vis || s.fleets[id]!.owner === me || vis[s.fleets[id]!.tile] === 1)
    .map((id) => {
      const f = s.fleets[id]!;
      return {
        id,
        owner: f.owner,
        col: f.tile % cols,
        row: Math.floor(f.tile / cols),
        color: factionById.get(f.owner)?.color ?? '#9a9a9a',
        units: f.ships.length,
        spent: f.movement <= 0,
        fleet: true,
        royal: false,
      };
    });
}

export function fleetDetail(
  world: World,
  s: GameState,
  id: string,
  me: string | null,
  cols: number,
) {
  const f = s.fleets[id];
  if (!f) return null;
  const mine = f.owner === me;
  const port = sortedIds(world.settlementTile).find((sid) => harbourTile(world, sid) === f.tile);
  return {
    id,
    owner: f.owner,
    ownerName: nameOfFaction(f.owner),
    isMine: mine,
    col: f.tile % cols,
    row: Math.floor(f.tile / cols),
    movement: Math.trunc(f.movement / 100),
    fullMovement: Math.trunc(world.army.fleetMovement / 100),
    capacity: fleetCapacity(world, f),
    deepWater: canSailDeep(world, f.owner),
    inPort: port ? (settlementById.get(port)?.name ?? port) : null,
    ships: f.ships.map((sh) => ({
      unit: sh.unit,
      name: unitById.get(sh.unit)?.name ?? sh.unit,
      men: sh.men,
      fullMen: unitById.get(sh.unit)?.men ?? sh.men,
      capacity: unitById.get(sh.unit)?.capacity ?? 0,
      tags: [...(unitById.get(sh.unit)?.tags ?? [])],
    })),
    carrying: f.carrying
      ? {
          id: f.carrying.id,
          units: f.carrying.units.length,
          men: f.carrying.units.reduce((n, u) => n + u.men, 0),
        }
      : null,
    plan: f.plan?.length ? f.plan.map((t) => ({ col: t % cols, row: Math.floor(t / cols) })) : null,
  };
}

/** What a right-click at (col, row) means for the selected fleet, with a route for previews. */
export function fleetOrder(
  world: World,
  s: GameState,
  fleetId: string,
  col: number,
  row: number,
  cols: number,
):
  | { kind: 'move'; command: Command; tiles: { col: number; row: number }[]; reachable: number }
  | { kind: 'attack' | 'land'; command: Command }
  | { kind: 'none'; reason: string } {
  const f = s.fleets[fleetId];
  if (!f) return { kind: 'none', reason: 'no fleet' };
  const tile = row * cols + col;
  const enemy = sortedIds(s.fleets).find((id) => s.fleets[id]!.tile === tile && id !== fleetId);
  if (enemy) {
    const e = s.fleets[enemy]!;
    if (!isHostile(s, f.owner, e.owner)) return { kind: 'none', reason: 'notAtWar' };
    if (chebyshev(world, f.tile, tile) <= 1)
      return {
        kind: 'attack',
        command: { type: 'AttackFleet', factionId: f.owner, fleetId, targetFleetId: enemy },
      };
  }
  if (!isSea(world, tile)) {
    if (f.carrying && chebyshev(world, f.tile, tile) <= 1)
      return {
        kind: 'land',
        command: { type: 'DisembarkArmy', factionId: f.owner, fleetId, tile },
      };
    return { kind: 'none', reason: f.carrying ? 'landBeside' : 'notSea' };
  }
  const route = findSeaPath(world, s, f.owner, f.tile, tile);
  if (!route) return { kind: 'none', reason: 'noRoute' };
  let left = f.movement;
  let reachable = 0;
  for (const c of route.costs) {
    if (c > left) break;
    left -= c;
    reachable++;
  }
  return {
    kind: 'move',
    command: { type: 'MoveFleet', factionId: f.owner, fleetId, path: route.tiles },
    tiles: route.tiles.map((t) => ({ col: t % cols, row: Math.floor(t / cols) })),
    reachable,
  };
}

/** Fleets an army could board now: own, in its port's harbour or alongside, with room. */
export function embarkOptions(world: World, s: GameState, armyId: string) {
  const a = s.armies[armyId];
  if (!a) return [];
  return sortedIds(s.fleets)
    .filter((id) => {
      const f = s.fleets[id]!;
      if (f.owner !== a.owner || f.carrying || fleetCapacity(world, f) < a.units.length)
        return false;
      const inPort = sortedIds(world.settlementTile).some(
        (sid) => world.settlementTile[sid] === a.tile && harbourTile(world, sid) === f.tile,
      );
      return inPort || chebyshev(world, a.tile, f.tile) <= 1;
    })
    .map((id) => ({
      id,
      ships: s.fleets[id]!.ships.length,
      capacity: fleetCapacity(world, s.fleets[id]!),
    }));
}

/** The Technology window (Phase 7): era, what the realm knows, and what it may pick up next. */
export function techView(world: World, s: GameState, me: string | null, year: number) {
  if (!me) return null;
  const held = new Set(s.factions[me]?.techs ?? []);
  const rows = sortedIds(world.technologies).map((id) => {
    const t = world.technologies[id]!;
    const chance = held.has(id) ? null : diffusionChance(world, s, me, id);
    const holders = sortedIds(s.factions).filter((f) =>
      (s.factions[f]!.techs ?? []).includes(id),
    ).length;
    return {
      id,
      name: t.name,
      era: t.era,
      description: t.description,
      held: held.has(id),
      known: holders > 0,
      chancePct: chance ? Math.round(chance.bp / 100) : 0,
      partners: chance?.partners ?? 0,
      border: chance?.border ?? false,
      war: chance?.war ?? false,
      inventedHere: t.origins.some((o) => o.culture === world.factions[me]?.culture),
      inventionYear: t.origins.find((o) => o.culture === world.factions[me]?.culture)?.year ?? null,
    };
  });
  return { era: eraOf(world, s, me, year), year, rows };
}
