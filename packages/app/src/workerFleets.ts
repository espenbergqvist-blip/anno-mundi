/**
 * Fleet views and orders for the main thread (Phase 6b): map markers, the fleet panel, route
 * preview, and what a right-click means for a selected fleet.
 */
import {
  basinOpenTo,
  beyondShipsOf,
  canSailDeep,
  diffusionChance,
  eraOf,
  chebyshev,
  findPath,
  groupOf,
  findSeaPath,
  fleetCapacity,
  harbourTile,
  inCulture,
  isHostile,
  isSea,
  landOpen,
  seaStep,
  settlementsOn,
  sortedIds,
  validateFleetCommand,
  type Command,
  type FleetState,
  type GameState,
  type World,
} from '@anno/sim';
import { seenBy } from './workerVis.ts';
import { factionById, settlementById, unitById } from './staticData.ts';
import { factionColor } from './colors.ts';
import { turnsAlong } from './turnsAlong.ts';

const nameOfFaction = (f: string) => factionById.get(f)?.name ?? f;

export function fleetMarkers(world: World, s: GameState, me: string | null, cols: number) {
  const vis = me ? seenBy(world, s, me) : null;
  return sortedIds(s.fleets)
    .filter((id) => !vis || s.fleets[id]!.owner === me || vis[s.fleets[id]!.tile] === 1)
    .map((id) => {
      const f = s.fleets[id]!;
      return {
        id,
        owner: f.owner,
        col: f.tile % cols,
        row: Math.floor(f.tile / cols),
        color: factionColor(f.owner),
        units: f.ships.length,
        spent: f.movement <= 0,
        fleet: true,
        group: groupOf(world, world.factions[f.owner]?.culture ?? ''),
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
    deepWater: canSailDeep(world, f.owner, s),
    closedOceans: (world.map?.oceans?.basins ?? [])
      .filter((b) => !basinOpenTo(world, s, f.owner, b))
      .map((b) => b.id),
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
    // (Foreign fleets keep their destination to themselves.)
    plan: mine && f.plan?.length ? voyage(world, f.tile, f.plan, 0, cols) : null,
  };
}

/** A route's squares, with the turn in which the fleet reaches each. */
function voyage(world: World, from: number, path: readonly number[], left: number, cols: number) {
  const costs = path.map((t, i) => seaStep(world, i === 0 ? from : path[i - 1]!, t));
  return {
    tiles: path.map((t) => ({ col: t % cols, row: Math.floor(t / cols) })),
    stepTurns: turnsAlong(costs, left, world.army.fleetMovement),
  };
}

/**
 * Which body of water each square belongs to (0 = land), worked out once per map: a lake or an
 * enclosed sea can't be reached from the ocean, and searching every square of the sea to find that
 * out took over a second. (Land bridges are ignored: they can only close a way, never open one.)
 */
const waters = new WeakMap<object, Uint16Array>();
function watersOf(world: World): Uint16Array {
  const map = world.map!;
  const known = waters.get(map);
  if (known) return known;
  const { cols, rows } = map;
  const out = new Uint16Array(cols * rows);
  const queue = new Int32Array(cols * rows);
  let body = 0;
  for (let start = 0; start < out.length; start++) {
    if (out[start] || !isSea(world, start)) continue;
    out[start] = ++body;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    while (head < tail) {
      const t = queue[head++]!;
      const col = t % cols;
      const row = Math.floor(t / cols);
      for (let dr = -1; dr <= 1; dr++) {
        if (row + dr < 0 || row + dr >= rows) continue;
        for (let dc = -1; dc <= 1; dc++) {
          const n = (row + dr) * cols + ((col + dc + cols) % cols);
          if (out[n] || !isSea(world, n)) continue;
          out[n] = body;
          queue[tail++] = n;
        }
      }
    }
  }
  waters.set(map, out);
  return out;
}

/**
 * The water a fleet sails to for a square on land: a port's harbour, or else the water beside the
 * square nearest to the fleet. Null when there is none it could reach.
 */
function waterBeside(world: World, s: GameState, f: FleetState, tile: number): number | null {
  const body = watersOf(world);
  const taken = new Set(Object.values(s.fleets).map((x) => x.tile));
  const free = (t: number) => body[t] === body[f.tile] && (t === f.tile || !taken.has(t));
  const port = settlementsOn(world, tile)
    .map((sid) => harbourTile(world, sid))
    .find((t) => t !== null);
  if (port !== undefined && port !== null && free(port)) return port;
  return (
    around(world, tile)
      .filter(free)
      .sort((a, b) => chebyshev(world, f.tile, a) - chebyshev(world, f.tile, b) || a - b)[0] ?? null
  );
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
  | {
      kind: 'move';
      command: Command;
      tiles: { col: number; row: number }[];
      /** The turn in which each square is reached (1 = this turn), as for armies. */
      stepTurns: number[];
      /** Sails onto one of the realm's own fleets and joins it. */
      merge?: boolean;
      /** Phase 17a (M12): sails up to this enemy fleet, to attack it on arrival. */
      attack?: string;
      /**
       * Phase 17c-2 (J4): the only way there crosses waters beyond the realm's ships, from this step;
       * the fleet would be lost there.
       */
      dangerFrom?: number;
      /** Sails up beside this land square (a town), to land the army there on arrival. */
      landAt?: number;
    }
  | {
      kind: 'attack';
      command: Command;
      target: string;
      targetOwnerName: string;
      tiles: { col: number; row: number }[];
    }
  | { kind: 'land'; command: Command; tiles: { col: number; row: number }[] }
  | { kind: 'none'; reason: string } {
  const f = s.fleets[fleetId];
  if (!f) return { kind: 'none', reason: 'no fleet' };
  const tile = row * cols + col;
  const at = (t: number) => ({ col: t % cols, row: Math.floor(t / cols) });
  const sail = (path: readonly number[]) => voyage(world, f.tile, path, f.movement, cols);
  // The whole sea may be searched: a voyage across an ocean is no less a route than one along a
  // coast (the computer's own searches stay capped).
  const all = world.map!.cols * world.map!.rows;
  const reaches = (t: number) => watersOf(world)[t] === watersOf(world)[f.tile];
  const seaPath = (t: number, beyond = false) =>
    reaches(t) ? findSeaPath(world, s, f.owner, f.tile, t, all, beyond) : null;
  const enemy = sortedIds(s.fleets).find((id) => s.fleets[id]!.tile === tile && id !== fleetId);
  // Owner request: right-click one of your own fleets to sail there and join it.
  const ownTarget = enemy && s.fleets[enemy]!.owner === f.owner ? s.fleets[enemy]! : null;
  if (ownTarget && ownTarget.carrying && f.carrying)
    return { kind: 'none', reason: 'bothCarrying' };
  if (enemy && !ownTarget) {
    const e = s.fleets[enemy]!;
    if (!isHostile(s, f.owner, e.owner)) return { kind: 'none', reason: 'notAtWar' };
    const command: Command = {
      type: 'AttackFleet',
      factionId: f.owner,
      fleetId,
      targetFleetId: enemy,
    };
    const targetOwnerName = world.factions[e.owner]?.name ?? e.owner;
    if (chebyshev(world, f.tile, tile) <= 1)
      return { kind: 'attack', command, target: enemy, targetOwnerName, tiles: [at(tile)] };
    // Phase 17a (M12): further off, sail up beside it first (the route stops one tile short).
    const route = seaPath(tile);
    if (!route || route.tiles.length < 2) return { kind: 'none', reason: 'noRoute' };
    const tiles = route.tiles.slice(0, -1);
    return {
      kind: 'move',
      command: { type: 'MoveFleet', factionId: f.owner, fleetId, path: tiles },
      ...sail(tiles),
      attack: enemy,
    };
  }
  if (!isSea(world, tile)) {
    if (!f.carrying) {
      // Owner report (26 December 2026): a port or a stretch of coast means the water beside it.
      const beside = waterBeside(world, s, f, tile);
      if (beside === null) return { kind: 'none', reason: 'notSea' };
      if (beside === f.tile) return { kind: 'none', reason: 'here' };
      return fleetOrder(world, s, fleetId, beside % cols, Math.floor(beside / cols), cols);
    }
    // Owner request (6 December 2026): on an island no bigger than a town, its marker hides the one
    // square an army can land on. A right-click on a town (or on land not beside the fleet) lands the
    // army on a free square beside it, or sails up to one first.
    const spots = landingSpots(world, s, f.owner, fleetId, tile);
    const here = spots.find((t) => chebyshev(world, f.tile, t) <= 1);
    if (here !== undefined)
      return {
        kind: 'land',
        command: { type: 'DisembarkArmy', factionId: f.owner, fleetId, tile: here },
        tiles: [at(here)],
      };
    let best: { tiles: number[]; costs: number[] } | null = null;
    for (const spot of spots)
      for (const sea of around(world, spot).filter((t) => isSea(world, t))) {
        if (best && chebyshev(world, f.tile, sea) > best.tiles.length) continue;
        const r = seaPath(sea);
        if (r && (!best || r.tiles.length < best.tiles.length)) best = r;
      }
    if (!best) return { kind: 'none', reason: 'landBeside' };
    return {
      kind: 'move',
      command: { type: 'MoveFleet', factionId: f.owner, fleetId, path: best.tiles },
      ...sail(best.tiles),
      landAt: tile,
    };
  }
  // Phase 17c-2 (J4): if the only way is through waters beyond the realm's ships, show it, in red.
  const beyondShips = beyondShipsOf(world, s, f.owner);
  const safe = beyondShips(tile) ? null : seaPath(tile);
  const route = safe ?? seaPath(tile, true);
  if (!route) return { kind: 'none', reason: tile === f.tile ? 'here' : 'noRoute' };
  const dangerFrom = safe ? -1 : route.tiles.findIndex(beyondShips);
  return {
    kind: 'move',
    command: { type: 'MoveFleet', factionId: f.owner, fleetId, path: route.tiles },
    ...sail(route.tiles),
    ...(ownTarget ? { merge: true } : {}),
    ...(dangerFrom >= 0 ? { dangerFrom } : {}),
  };
}

/** The squares around a tile (wrapping east–west; none off the top or bottom of the map). */
function around(world: World, tile: number): number[] {
  const cols = world.map!.cols;
  const rows = world.map!.rows;
  const col = tile % cols;
  const row = Math.floor(tile / cols);
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if ((!dr && !dc) || row + dr < 0 || row + dr >= rows) continue;
      out.push((row + dr) * cols + ((((col + dc) % cols) + cols) % cols));
    }
  return out;
}

/**
 * Where the fleet's army could land for a right-click on a land square: the square itself if the
 * army may land there, otherwise the free land squares around it (a town's square never takes a
 * landing). Sorted by square, so the choice is the same every time.
 */
function landingSpots(
  world: World,
  s: GameState,
  owner: string,
  fleetId: string,
  tile: number,
): number[] {
  const towns = new Set(Object.values(world.settlementTile));
  const armies = new Set(Object.values(s.armies).map((a) => a.tile));
  const ok = (t: number) => {
    if (isSea(world, t) || towns.has(t) || armies.has(t)) return false;
    if (!landOpen(world, s, owner, t)) return false;
    // The validator also checks the fleet is beside the square; test it as if it were.
    const err = validateFleetCommand(world, s, {
      type: 'DisembarkArmy',
      factionId: owner,
      fleetId,
      tile: t,
    });
    return err === null || err === 'land beside the fleet';
  };
  if (ok(tile)) return [tile];
  return around(world, tile)
    .filter(ok)
    .sort((a, b) => a - b);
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

/**
 * Right-click on one's own fleet with an army selected (owner request, Phase 8): board it now if
 * the army is beside it or in its port; otherwise march to the nearest shore tile beside the fleet
 * (or its port), then board if movement is left.
 */
export function boardPlan(
  world: World,
  s: GameState,
  armyId: string,
  goal: number,
  me: string | null,
  cols: number,
):
  | {
      kind: 'board';
      fleetId: string;
      movePath: number[];
      shore: { col: number; row: number } | null;
    }
  | { kind: 'blocked'; reason: 'full' | 'small' | 'noRoute' }
  | null {
  const a = s.armies[armyId];
  if (!a || !me || a.owner !== me || !world.map) return null;
  const fleetId = sortedIds(s.fleets).find(
    (id) => s.fleets[id]!.tile === goal && s.fleets[id]!.owner === me,
  );
  if (!fleetId) return null;
  const f = s.fleets[fleetId]!;
  if (f.carrying) return { kind: 'blocked', reason: 'full' };
  if (fleetCapacity(world, f) < a.units.length) return { kind: 'blocked', reason: 'small' };
  if (embarkOptions(world, s, armyId).some((o) => o.id === fleetId))
    return { kind: 'board', fleetId, movePath: [], shore: null };
  // Shore tiles beside the fleet, and the port whose harbour it lies in.
  const rows = world.map.rows;
  const goals: number[] = [];
  const c0 = f.tile % cols;
  const r0 = Math.floor(f.tile / cols);
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      const row = r0 + dr;
      if (row < 0 || row >= rows || (dr === 0 && dc === 0)) continue;
      const tile = row * cols + ((((c0 + dc) % cols) + cols) % cols);
      if (!isSea(world, tile)) goals.push(tile);
    }
  for (const sid of sortedIds(world.settlementTile))
    if (s.settlements[sid]?.owner === me && harbourTile(world, sid) === f.tile)
      goals.push(world.settlementTile[sid]!);
  let best: { cost: number; tiles: number[] } | null = null;
  for (const g of goals) {
    if (g === a.tile) return { kind: 'board', fleetId, movePath: [], shore: null };
    const occupied = sortedIds(s.armies).some((x) => x !== armyId && s.armies[x]!.tile === g);
    if (occupied) continue;
    const p = findPath(world, s, me, a.tile, g);
    if (!p) continue;
    const cost = p.costs.reduce((x, y) => x + y, 0);
    if (!best || cost < best.cost) best = { cost, tiles: p.tiles };
  }
  if (!best) return { kind: 'blocked', reason: 'noRoute' };
  const end = best.tiles.at(-1)!;
  return {
    kind: 'board',
    fleetId,
    movePath: best.tiles,
    shore: { col: end % cols, row: Math.floor(end / cols) },
  };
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
      inventedHere: t.origins.some((o) =>
        inCulture(world, world.factions[me]?.culture ?? '', o.culture),
      ),
      inventionYear:
        t.origins.find((o) => inCulture(world, world.factions[me]?.culture ?? '', o.culture))
          ?.year ?? null,
    };
  });
  return { era: eraOf(world, s, me, year), year, rows };
}
