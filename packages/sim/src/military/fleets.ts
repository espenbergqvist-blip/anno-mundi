/**
 * Full fleets (owner decision, Phase 6b; brief §5.8): ships built in harbours form fleets that
 * sail on water tiles, carry one army, blockade enemy ports (cutting their sea trade) and fight
 * sea battles resolved like land battles. Open-ocean tiles need a deep-water culture.
 */
import { z } from 'zod';
import { resolveBattle, type BattleSideInput, type Stance } from '../battle/resolver.ts';
import type { World } from '../economy/world.ts';
import type { GameEvent } from '../events.ts';
import type { GameState } from '../state.ts';
import { sortedIds, stableIds } from '../util/sortedIds.ts';
import { deriveRng, rollBp, seedRng } from '../rng.ts';
import { dateOfTurn, halfYearsPerTurn } from '../calendar.ts';
import { TILES_PER_DEG, TOP_LAT } from '../data/mapFormat.ts';
import { alliesOf } from '../diplomacy/relations.ts';
import {
  bridgeOpen,
  currentSnow,
  isHostile,
  occupancy,
  settlementsOn,
  tileOf,
} from './movement.ts';
import { record } from './combat.ts';
import { landOpen } from './armyCommands.ts';
import { beyondShipsOf, crossingBasin, crossingFlag } from './oceans.ts';
import { DEFAULT_WEATHER_RULES, weatherLosses } from './weather.ts';
import type { ArmyState } from './state.ts';

export interface FleetShip {
  unit: string;
  /** Crew left (the unit's `men` when new). */
  men: number;
}

export interface FleetState {
  id: string;
  owner: string;
  /** A water tile. */
  tile: number;
  ships: FleetShip[];
  /** Movement left this turn (hundredths). */
  movement: number;
  /** The army aboard, if any (it is off the map while carried). */
  carrying: ArmyState | null;
  /** The rest of a multi-turn voyage. */
  plan?: number[];
}

const Id = z.string().min(1);
export const MoveFleetSchema = z
  .object({
    type: z.literal('MoveFleet'),
    factionId: Id,
    fleetId: Id,
    path: z.array(z.number().int().min(0)).min(1),
  })
  .strict();
export const AttackFleetSchema = z
  .object({
    type: z.literal('AttackFleet'),
    factionId: Id,
    fleetId: Id,
    targetFleetId: Id,
    /** Phase 17a (M12): the attacker's stance, chosen in the attack window (balanced if absent). */
    stance: z.enum(['aggressive', 'balanced', 'defensive', 'hold']).optional(),
  })
  .strict();
export const EmbarkArmySchema = z
  .object({ type: z.literal('EmbarkArmy'), factionId: Id, armyId: Id, fleetId: Id })
  .strict();
export const DisembarkArmySchema = z
  .object({
    type: z.literal('DisembarkArmy'),
    factionId: Id,
    fleetId: Id,
    tile: z.number().int().min(0),
  })
  .strict();
export const FLEET_COMMAND_SCHEMAS = [
  MoveFleetSchema,
  AttackFleetSchema,
  EmbarkArmySchema,
  DisembarkArmySchema,
] as const;
export type FleetCommand =
  | z.infer<typeof MoveFleetSchema>
  | z.infer<typeof AttackFleetSchema>
  | z.infer<typeof EmbarkArmySchema>
  | z.infer<typeof DisembarkArmySchema>;
const FLEET_TYPES: ReadonlySet<string> = new Set([
  'MoveFleet',
  'AttackFleet',
  'EmbarkArmy',
  'DisembarkArmy',
]);
export function isFleetCommand(cmd: { type: string }): cmd is FleetCommand {
  return FLEET_TYPES.has(cmd.type);
}

// ---------------------------------------------------------------------------------------------
// Water geometry

const isWaterKey = (k: string) =>
  k === 'deep_ocean' || k === 'shallow_sea' || k === 'coastal_water';

/** A sailable tile (sea, not lake). */
export function isSea(world: World, tile: number): boolean {
  const map = world.map!;
  return isWaterKey(map.terrainKeys[map.terrain[tile] ?? 0] ?? '');
}

/** A sea tile a fleet may sail this turn: not a land bridge that still stands (Phase 17a, M5). */
export function sailable(world: World, state: GameState, tile: number): boolean {
  return isSea(world, tile) && !bridgeOpen(world.map!, tile, currentSnow(state).year);
}

export { isOpenOcean } from './oceans.ts';

export function chebyshev(world: World, a: number, b: number): number {
  const cols = world.map!.cols;
  const dcRaw = Math.abs((a % cols) - (b % cols));
  const dc = Math.min(dcRaw, cols - dcRaw);
  return Math.max(dc, Math.abs(Math.floor(a / cols) - Math.floor(b / cols)));
}

const harbourCache = new WeakMap<object, Map<string, number | null>>();
/** The sea tile where a port's ships lie: the nearest sea tile within 3 tiles (ties: lowest index). */
export function harbourTile(world: World, settlementId: string): number | null {
  const byWorld = harbourCache.get(world.settlementTile) ?? new Map<string, number | null>();
  harbourCache.set(world.settlementTile, byWorld);
  if (byWorld.has(settlementId)) return byWorld.get(settlementId)!;
  const map = world.map;
  const t = world.settlementTile[settlementId];
  let best: number | null = null;
  if (map && t !== undefined && world.settlements[settlementId]?.isPort) {
    const c = t % map.cols;
    const r = Math.floor(t / map.cols);
    let bestD = 99;
    for (let dr = -3; dr <= 3; dr++)
      for (let dc = -3; dc <= 3; dc++) {
        if (r + dr < 0 || r + dr >= map.rows) continue;
        const n = tileOf(map, c + dc, r + dr);
        if (!isSea(world, n)) continue;
        const d = Math.max(Math.abs(dr), Math.abs(dc));
        if (d < bestD || (d === bestD && best !== null && n < best)) {
          bestD = d;
          best = n;
        }
      }
  }
  byWorld.set(settlementId, best);
  return best;
}

/** Cost of one sea step: 100 straight, 141 diagonal. */
/** Movement one step at sea costs: more on the slant. */
export function seaStep(world: World, a: number, b: number): number {
  const cols = world.map!.cols;
  return a % cols !== b % cols && Math.floor(a / cols) !== Math.floor(b / cols) ? 141 : 100;
}

export function fleetCapacity(world: World, f: FleetState): number {
  return f.ships.reduce((n, s) => n + (world.units[s.unit]?.capacity ?? 0), 0);
}

export function fleetMovementOf(world: World): number {
  return world.army.fleetMovement;
}

/** Fleets by tile (no two end a turn on the same one). */
function fleetAt(state: GameState): Map<number, string> {
  const m = new Map<number, string>();
  for (const id of sortedIds(state.fleets)) m.set(state.fleets[id]!.tile, id);
  return m;
}

/**
 * Which body of water each square belongs to (0 = land), worked out once per map: a lake or an
 * enclosed sea can't be reached from the ocean, and searching every square of the sea to find that
 * out took over a second. (Land bridges are ignored: they can only close a way, never open one.)
 */
const waters = new WeakMap<object, Uint16Array>();
export function watersOf(world: World): Uint16Array {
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
 * Working memory for the search at sea (speed pass 4, as the search on land has had since the first
 * pass): number arrays indexed by tile, kept between searches. `stamp`: `gen` = cost known,
 * `gen + 1` = expanded, `gen + 2` = no water for this fleet (asked once a search).
 */
let seaMemory: { g: Int32Array; parent: Int32Array; stamp: Uint32Array; gen: number } | null = null;
function seaScratch(n: number): NonNullable<typeof seaMemory> {
  if (!seaMemory || seaMemory.g.length !== n)
    seaMemory = {
      g: new Int32Array(n),
      parent: new Int32Array(n),
      stamp: new Uint32Array(n),
      gen: 0,
    };
  seaMemory.gen += 3;
  if (seaMemory.gen > 0xfffffff0) {
    seaMemory.stamp.fill(0);
    seaMemory.gen = 3;
  }
  return seaMemory;
}

/**
 * Cheapest sea route for a fleet (A*, deterministic). Other fleets are sailed past (owner request,
 * 27 December 2026: one ship used to close a strait). Waters beyond the realm's ships (open ocean
 * without deep-water skill, closed ocean basins: Phase 17c-2) are avoided unless `beyond` is set,
 * which the player's route preview uses to show (and warn of) the only way there. Returns tiles from
 * the first step to the goal, or null.
 */
export function findSeaPath(
  world: World,
  state: GameState,
  faction: string,
  start: number,
  goal: number,
  maxExpansions = 60000,
  beyond = false,
): { tiles: number[]; costs: number[] } | null {
  const map = world.map;
  if (!map || start === goal || !isSea(world, goal)) return null;
  const year = currentSnow(state).year;
  if (bridgeOpen(map, goal, year)) return null;
  // (Speed pass 4: another body of water is never reached; every square used to be tried first.)
  const water = watersOf(world);
  if (water[start] && water[start] !== water[goal]) return null;
  const closedTo = beyondShipsOf(world, state, faction);
  const cols = map.cols;
  const gc = goal % cols;
  const gr = Math.floor(goal / cols);
  const h = (t: number) => {
    const dcRaw = Math.abs((t % cols) - gc);
    const dx = Math.min(dcRaw, cols - dcRaw);
    const dy = Math.abs(Math.floor(t / cols) - gr);
    return 100 * Math.max(dx, dy) + 41 * Math.min(dx, dy);
  };
  const { g, parent, stamp, gen } = seaScratch(cols * map.rows);
  const DONE = gen + 1;
  const SHUT = gen + 2;
  g[start] = 0;
  stamp[start] = gen;
  // Speed pass 2: the open list is a binary heap ordered by (priority, tile), so each step takes
  // the same entry the scan of the whole list used to take (the smallest priority, then the
  // smallest tile), without scanning thousands of entries on a long voyage.
  const heapF: number[] = [];
  const heapT: number[] = [];
  const push = (f: number, t: number): void => {
    let i = heapF.length;
    heapF.push(f);
    heapT.push(t);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapF[p]! < f || (heapF[p]! === f && heapT[p]! <= t)) break;
      heapF[i] = heapF[p]!;
      heapT[i] = heapT[p]!;
      i = p;
    }
    heapF[i] = f;
    heapT[i] = t;
  };
  const pop = (): number => {
    const top = heapT[0]!;
    const f = heapF.pop()!;
    const t = heapT.pop()!;
    const size = heapF.length;
    if (size > 0) {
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
        if (!(heapF[m]! < f || (heapF[m]! === f && heapT[m]! < t))) break;
        heapF[i] = heapF[m]!;
        heapT[i] = heapT[m]!;
        i = m;
      }
      heapF[i] = f;
      heapT[i] = t;
    }
    return top;
  };
  push(h(start), start);
  let expanded = 0;
  while (heapF.length) {
    const t = pop();
    if (stamp[t] === DONE) continue;
    if (t === goal) break;
    stamp[t] = DONE;
    if (++expanded > maxExpansions) return null;
    const c = t % cols;
    const r = Math.floor(t / cols);
    const cost = g[t]!;
    for (let dr = -1; dr <= 1; dr++) {
      if (r + dr < 0 || r + dr >= map.rows) continue;
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const n = tileOf(map, c + dc, r + dr);
        const mark = stamp[n]!;
        if (mark === DONE || mark === SHUT) continue;
        if (mark !== gen && (!water[n] || bridgeOpen(map, n, year) || (!beyond && closedTo(n)))) {
          stamp[n] = SHUT;
          continue;
        }
        const ng = cost + (dr !== 0 && dc !== 0 ? 141 : 100);
        if (mark !== gen || ng < g[n]!) {
          g[n] = ng;
          parent[n] = t;
          stamp[n] = gen;
          push(ng + h(n), n);
        }
      }
    }
  }
  if (stamp[goal] !== gen) return null;
  const tiles: number[] = [];
  for (let t = goal; t !== start; t = parent[t]!) tiles.push(t);
  tiles.reverse();
  const costs = tiles.map((t, i) => seaStep(world, i === 0 ? start : tiles[i - 1]!, t));
  return { tiles, costs };
}

// ---------------------------------------------------------------------------------------------
// Commands

export function validateFleetCommand(
  world: World,
  state: GameState,
  cmd: FleetCommand,
): string | null {
  if (!world.map) return 'no map loaded';
  const f = state.fleets[cmd.fleetId];
  if (!f) return 'unknown fleet';
  if (f.owner !== cmd.factionId) return 'not your fleet';
  switch (cmd.type) {
    case 'MoveFleet': {
      let prev = f.tile;
      for (const t of cmd.path) {
        if (chebyshev(world, prev, t) !== 1) return 'the route is not continuous';
        if (!isSea(world, t)) return 'fleets sail only on the sea';
        if (!sailable(world, state, t)) return 'a land bridge blocks the way: sail round it';
        // Phase 17c-2 (J4): waters beyond the realm's ships are not refused; the fleet is lost there.
        prev = t;
      }
      return null;
    }
    case 'AttackFleet': {
      const target = state.fleets[cmd.targetFleetId];
      if (!target) return 'unknown target fleet';
      if (!isHostile(state, f.owner, target.owner)) return 'you are not at war with them';
      if (chebyshev(world, f.tile, target.tile) > 1) return 'the enemy fleet is too far';
      if (f.movement <= 0) return 'the fleet has no movement left';
      return null;
    }
    case 'EmbarkArmy': {
      const a = state.armies[cmd.armyId];
      if (!a || a.owner !== cmd.factionId) return 'not your army';
      if (f.carrying) return 'the fleet already carries an army';
      if (fleetCapacity(world, f) < a.units.length)
        return `the fleet can carry ${fleetCapacity(world, f)} units; the army has ${a.units.length}`;
      const inPort = settlementsOn(world, a.tile).some((sid) => harbourTile(world, sid) === f.tile);
      if (!inPort && chebyshev(world, a.tile, f.tile) > 1)
        return 'the army must be beside the fleet or in its port';
      if (a.movement <= 0) return 'the army has no movement left';
      return null;
    }
    case 'DisembarkArmy': {
      if (!f.carrying) return 'the fleet carries no army';
      if (chebyshev(world, f.tile, cmd.tile) > 1) return 'land beside the fleet';
      if (isSea(world, cmd.tile)) return 'that is water';
      const { armyAt, settlementAt } = occupancy(world, state);
      if (armyAt.has(cmd.tile)) return 'that place is occupied';
      const sid = settlementAt.get(cmd.tile);
      if (sid !== undefined && state.settlements[sid]!.owner !== cmd.factionId)
        return 'attack the settlement after landing beside it';
      // Phase 17b (N13): no landing in a realm the army may not enter.
      if (!landOpen(world, state, cmd.factionId, cmd.tile))
        return 'you may not land there: you have no military access to that realm';
      return null;
    }
  }
}

export function applyFleetCommand(
  world: World,
  state: GameState,
  cmd: FleetCommand,
): { state: GameState; events: GameEvent[] } {
  const f = state.fleets[cmd.fleetId]!;
  const fleets = { ...state.fleets };
  switch (cmd.type) {
    case 'MoveFleet': {
      // Owner request (27 December 2026): fleets sail past one another, whoever they belong to. Only
      // where a fleet ends its turn must be free: it stops at the last free square within reach and
      // keeps the rest of its voyage.
      const others = fleetAt(state);
      const closedTo = beyondShipsOf(world, state, f.owner);
      const crossings = new Set<string>();
      let tile = f.tile;
      let movement = f.movement;
      /** Squares of the route up to where it stops, and up to where it could have come. */
      let taken = 0;
      let reached = 0;
      let at = f.tile;
      let left = f.movement;
      const passed: number[] = [];
      for (const t of cmd.path) {
        const cost = seaStep(world, at, t);
        if (cost > left) break;
        left -= cost;
        at = t;
        reached++;
        passed.push(t);
        const o = others.get(t);
        if (o !== undefined && o !== f.id) {
          // Owner request: sailing onto one of the realm's own fleets at the end of the route
          // joins it: all ships, the army aboard (only one fleet may carry one), the lower
          // movement left.
          const other = state.fleets[o]!;
          if (
            other.owner === f.owner &&
            reached === cmd.path.length &&
            !(other.carrying && f.carrying)
          ) {
            fleets[o] = {
              ...other,
              ships: [...other.ships, ...f.ships],
              carrying: other.carrying ?? f.carrying,
              movement: Math.min(other.movement, left),
            };
            delete fleets[f.id];
            return {
              state: { ...state, fleets },
              events: [{ type: 'FleetsMerged', fleetId: o, mergedId: f.id, owner: f.owner }],
            };
          }
          continue;
        }
        movement = left;
        tile = t;
        taken = reached;
        // Phase 17c-2 (J4): waters beyond the realm's ships swallow the fleet and all aboard.
        if (closedTo(t)) {
          delete fleets[f.id];
          const crew = f.ships.reduce((n, sh) => n + sh.men, 0);
          const troops = (f.carrying?.units ?? []).reduce((n, u) => n + u.men, 0);
          return {
            state: { ...state, fleets },
            events: [
              {
                type: 'FleetStorm',
                fleetId: f.id,
                owner: f.owner,
                tile: t,
                sunk: f.ships.length,
                ships: f.ships.length,
                crewLost: crew,
                troopsLost: troops,
                lostAll: true,
                beyond: true,
              },
            ],
          };
        }
        // A legal voyage into the far open water of a basin is a real crossing (Atlantic contact).
        for (const p of passed.splice(0)) {
          const crossed = crossingBasin(world, p);
          if (crossed) crossings.add(crossingFlag(crossed.id, f.owner));
        }
      }
      const moved: FleetState = { ...f, tile, movement };
      // A voyage whose last square is taken by a fleet it cannot join is over beside it.
      if (reached < cmd.path.length) moved.plan = cmd.path.slice(taken);
      else delete moved.plan;
      fleets[f.id] = moved;
      const flags = state.history.flags;
      const fresh = [...crossings].filter((x) => !flags.includes(x));
      if (!fresh.length) return { state: { ...state, fleets }, events: [] };
      return {
        state: {
          ...state,
          fleets,
          history: { ...state.history, flags: [...flags, ...fresh].sort() },
        },
        events: [],
      };
    }
    case 'EmbarkArmy': {
      const armies = { ...state.armies };
      const a = armies[cmd.armyId]!;
      delete armies[cmd.armyId];
      const aboard: ArmyState = { ...a, movement: 0 };
      delete aboard.plan;
      fleets[f.id] = { ...f, carrying: aboard };
      return {
        state: { ...state, armies, fleets },
        events: [{ type: 'ArmyEmbarked', armyId: a.id, fleetId: f.id, owner: f.owner }],
      };
    }
    case 'DisembarkArmy': {
      const a = f.carrying!;
      fleets[f.id] = { ...f, carrying: null };
      return {
        state: {
          ...state,
          fleets,
          armies: { ...state.armies, [a.id]: { ...a, tile: cmd.tile, movement: 0, landed: true } },
        },
        events: [{ type: 'ArmyLanded', armyId: a.id, fleetId: f.id, owner: f.owner }],
      };
    }
    case 'AttackFleet':
      return seaBattle(world, state, f.id, cmd.targetFleetId, cmd.stance ?? 'balanced');
  }
}

/**
 * Who fights whom in a sea battle (Phase 17a: shared with the attack window's odds): the ships as
 * units, on open water. Null if either fleet is gone.
 */
export function seaBattleSides(
  world: World,
  state: GameState,
  attackerId: string,
  defenderId: string,
  stance: Stance = 'balanced',
): {
  attacker: BattleSideInput;
  defender: BattleSideInput;
  field: { terrain: 'plains'; riverCrossing: false; wallPct: 100 };
} | null {
  const a = state.fleets[attackerId];
  const d = state.fleets[defenderId];
  if (!a || !d) return null;
  const side = (fl: FleetState, st: Stance): BattleSideInput => ({
    owner: fl.owner,
    units: fl.ships.flatMap((s) => {
      const unit = world.units[s.unit];
      return unit ? [{ unit, men: s.men, exp: 0 }] : [];
    }),
    command: 2,
    stance: st,
    homeSoil: false,
  });
  return {
    attacker: side(a, stance),
    defender: side(d, 'balanced'),
    field: { terrain: 'plains', riverCrossing: false, wallPct: 100 },
  };
}

/** A sea battle: ships fight as units; losses sink ships; a destroyed fleet loses its army. */
export function seaBattle(
  world: World,
  state: GameState,
  attackerId: string,
  defenderId: string,
  stance: Stance = 'balanced',
): { state: GameState; events: GameEvent[] } {
  const a = state.fleets[attackerId]!;
  const d = state.fleets[defenderId]!;
  const inp = seaBattleSides(world, state, attackerId, defenderId, stance)!;
  const r = resolveBattle(world.battle, inp.attacker, inp.defender, inp.field, state.rng);
  const after = (fl: FleetState, losses: number[]): FleetState | null => {
    const ships = fl.ships
      .map((s, i) => ({ ...s, men: s.men - (losses[i] ?? 0) }))
      // A ship that lost most of its crew is sunk or taken.
      .filter((s) => s.men * 4 > (world.units[s.unit]?.men ?? 1));
    return ships.length ? { ...fl, ships } : null;
  };
  const na = after(a, r.attackerLosses);
  const nd = after(d, r.defenderLosses);
  const fleets = { ...state.fleets };
  const events: GameEvent[] = [];
  for (const [id, fl, old] of [
    [attackerId, na, a],
    [defenderId, nd, d],
  ] as const) {
    if (fl) fleets[id] = id === attackerId ? { ...fl, movement: 0 } : fl;
    else {
      delete fleets[id];
      events.push({
        type: 'FleetDestroyed',
        fleetId: id,
        owner: old.owner,
        armyLost: old.carrying?.id ?? null,
      });
    }
  }
  events.unshift({
    type: 'SeaBattle',
    attacker: a.owner,
    defender: d.owner,
    winner: r.winner === 'attacker' ? a.owner : d.owner,
  });
  // Phase 17a (M12): a full battle record, so the report and the battle page open as on land.
  const loserGone = r.winner === 'attacker' ? !nd : !na;
  const crews = (fl: FleetState) => fl.ships.map((s) => ({ unit: s.unit, men: s.men, exp: 0 }));
  events.unshift(
    record(
      'sea',
      d.tile,
      a.owner,
      d.owner,
      null,
      null,
      null,
      crews(a).filter((u) => world.units[u.unit]),
      crews(d).filter((u) => world.units[u.unit]),
      r,
      loserGone ? 'sunk' : 'withdrew',
    ),
  );
  return { state: { ...state, fleets, rng: r.rng }, events };
}

// ---------------------------------------------------------------------------------------------
// Turn upkeep

/** The first free sea square beside a square (in reading order), or null. */
function freeWaterBeside(world: World, state: GameState, tile: number): number | null {
  const map = world.map!;
  const others = fleetAt(state);
  const c = tile % map.cols;
  const r = Math.floor(tile / map.cols);
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (r + dr < 0 || r + dr >= map.rows) continue;
      const n = tileOf(map, c + dc, r + dr);
      if (!others.has(n) && sailable(world, state, n)) return n;
    }
  return null;
}

/** A newly built ship joins the realm's fleet lying in that harbour, or forms a new fleet there. */
export function launchShip(
  world: World,
  state: GameState,
  settlementId: string,
  unitId: string,
): GameState {
  const unit = world.units[unitId];
  const owner = state.settlements[settlementId]?.owner;
  const tile = harbourTile(world, settlementId);
  if (!unit || !owner || tile === null) return state;
  const here = sortedIds(state.fleets).find(
    (id) => state.fleets[id]!.tile === tile && state.fleets[id]!.owner === owner,
  );
  if (here) {
    const f = state.fleets[here]!;
    return {
      ...state,
      fleets: {
        ...state.fleets,
        [here]: { ...f, ships: [...f.ships, { unit: unitId, men: unit.men }] },
      },
    };
  }
  // With another realm's fleet in the harbour, the new ship lies beside it (it used to be lost).
  const others = fleetAt(state);
  const berth = others.has(tile) ? freeWaterBeside(world, state, tile) : tile;
  if (berth === null) return state;
  const id = `fleet_${state.meta.nextFleetId}`;
  return {
    ...state,
    meta: { ...state.meta, nextFleetId: state.meta.nextFleetId + 1 },
    fleets: {
      ...state.fleets,
      [id]: {
        id,
        owner,
        tile: berth,
        ships: [{ unit: unitId, men: unit.men }],
        movement: 0,
        carrying: null,
      },
    },
  };
}

/**
 * End of turn: fleets regain movement and follow standing voyages; ports with a hostile fleet
 * within 2 tiles of their harbour are blockaded until the next turn (no sea trade).
 */
export function fleetUpkeep(
  world: World,
  state: GameState,
): { state: GameState; events: GameEvent[] } {
  if (!world.map) return { state, events: [] };
  const full = fleetMovementOf(world);
  const fleets: GameState['fleets'] = {};
  for (const id of sortedIds(state.fleets)) {
    const f = state.fleets[id]!;
    if (!state.factions[f.owner]) continue; // the realm is gone: its ships scatter
    fleets[id] = { ...f, movement: full };
  }
  let s: GameState = { ...state, fleets };
  // Standing voyages continue (a voyage that ends on one of the realm's fleets joins it).
  const events: GameEvent[] = [];
  for (const id of sortedIds(s.fleets)) {
    const f = s.fleets[id];
    if (!f?.plan?.length) continue; // gone: it joined another fleet this turn
    const r = applyFleetCommand(world, s, {
      type: 'MoveFleet',
      factionId: f.owner,
      fleetId: id,
      path: f.plan,
    });
    s = r.state;
    events.push(...r.events);
  }
  const settlements = { ...s.settlements };
  // (Speed pass 4: the fleets listed once, and the distance asked before the war.)
  const afloat = sortedIds(s.fleets).map((id) => s.fleets[id]!);
  for (const sid of stableIds(settlements)) {
    const st = settlements[sid]!;
    const h = harbourTile(world, sid);
    const blockaded =
      h !== null &&
      afloat.some((f) => chebyshev(world, f.tile, h) <= 2 && isHostile(s, st.owner, f.owner));
    if (blockaded !== Boolean(st.blockaded)) {
      settlements[sid] = { ...st, blockaded };
      if (blockaded) events.push({ type: 'PortBlockaded', settlementId: sid, owner: st.owner });
    }
  }
  return { state: { ...s, settlements }, events };
}

/**
 * Phase 17b (owner request N6): storms at sea. Each fleet away from a friendly harbour may be
 * caught by a storm: rare in coastal water, more likely on the open ocean, and several times
 * more likely in the storm seasons (`sea.stormSeasons`). Ships sink, crews and troops aboard are
 * lost. The rolls come from the game's seed and the turn, not from the turn's random stream.
 */
export function seaStorms(
  world: World,
  state: GameState,
): { state: GameState; events: GameEvent[] } {
  const rules = world.army;
  const chance = rules.stormChanceBp;
  if (!world.map || !chance?.length) return { state, events: [] };
  const map = world.map;
  const pacing = state.meta.pacing;
  const season = dateOfTurn(state.meta.turn, pacing, state.meta.startYear).season;
  const seasons = rules.stormSeasons ?? [];
  const sinkBp = rules.stormSinkBp ?? 0;
  const lossBp = rules.stormLossBp ?? 0;
  // Harbours of each realm and its allies are safe.
  const harbours = new Map<number, string[]>();
  for (const sid of stableIds(state.settlements)) {
    const h = harbourTile(world, sid);
    if (h === null) continue;
    const list = harbours.get(h) ?? [];
    list.push(state.settlements[sid]!.owner);
    harbours.set(h, list);
  }
  let rng = deriveRng(seedRng(state.meta.seed), (state.meta.turn * 2654435761 + 0x57041) >>> 0);
  let fleets = state.fleets;
  const events: GameEvent[] = [];
  for (const id of sortedIds(state.fleets)) {
    const f = state.fleets[id]!;
    const owners = harbours.get(f.tile);
    if (owners?.some((o) => o === f.owner || alliesOf(state, f.owner).includes(o))) continue;
    const open = map.terrainKeys[map.terrain[f.tile]!] === 'deep_ocean';
    let bp = chance[open ? 1 : 0] ?? 0;
    // One-year turns face two half-years of weather.
    // (A year and a half: three.)
    bp *= halfYearsPerTurn(pacing);
    const lat = Math.floor(
      (TOP_LAT * TILES_PER_DEG - Math.floor(f.tile / map.cols)) / TILES_PER_DEG,
    );
    const lon = Math.floor((f.tile % map.cols) / TILES_PER_DEG) - 180;
    for (let i = 0; i + 5 < seasons.length; i += 6) {
      const inArea =
        lat >= seasons[i]! &&
        lat <= seasons[i + 1]! &&
        lon >= seasons[i + 2]! &&
        lon <= seasons[i + 3]!;
      const inSeason = season === null || (season === 'summer' ? 0 : 1) === seasons[i + 4];
      if (inArea && inSeason) {
        bp = Math.trunc((bp * seasons[i + 5]!) / 100);
        break;
      }
    }
    let hit: boolean;
    [hit, rng] = rollBp(rng, Math.min(10000, bp));
    if (!hit) continue;
    const ships: FleetShip[] = [];
    let sunk = 0;
    let crewLost = 0;
    for (const ship of f.ships) {
      let sinks: boolean;
      [sinks, rng] = rollBp(rng, sinkBp);
      if (sinks) {
        sunk++;
        crewLost += ship.men;
        continue;
      }
      const lost = Math.trunc((ship.men * lossBp) / 10000);
      crewLost += lost;
      if (ship.men - lost > 0) ships.push({ ...ship, men: ship.men - lost });
    }
    // Troops aboard lose the usual share, and the share of the fleet that went down.
    let carrying = f.carrying;
    let troopsLost = 0;
    if (carrying) {
      const shareBp = Math.min(
        10000,
        lossBp + Math.trunc((sunk * 10000) / Math.max(1, f.ships.length)),
      );
      const units = carrying.units
        .map((u) => {
          const k = Math.trunc((u.men * shareBp) / 10000);
          troopsLost += k;
          return { ...u, men: u.men - k };
        })
        .filter((u) => u.men > 0);
      carrying = units.length && ships.length ? { ...carrying, units } : null;
      if (!carrying) troopsLost = f.carrying!.units.reduce((t, u) => t + u.men, 0);
    }
    const next = { ...fleets };
    if (ships.length === 0) delete next[id];
    else next[id] = { ...f, ships, carrying };
    fleets = next;
    events.push({
      type: 'FleetStorm',
      fleetId: id,
      owner: f.owner,
      tile: f.tile,
      sunk,
      ships: f.ships.length,
      crewLost,
      troopsLost,
      lostAll: ships.length === 0,
    });
  }
  return fleets === state.fleets ? { state, events } : { state: { ...state, fleets }, events };
}

/**
 * Phase 17c-2 (J4): troops aboard ships in cold northern or southern waters (the Norse and Bering
 * routes) suffer the winter like troops in the snow (N7): those from warm lands lose men, until
 * they are used to it. Crews are left alone.
 */
export function seaCold(world: World, state: GameState): { state: GameState; events: GameEvent[] } {
  const rules = world.army.weather ?? DEFAULT_WEATHER_RULES;
  const lat0 = rules.coldSeaLat;
  const map = world.map;
  if (!map || lat0 === undefined) return { state, events: [] };
  const aboard: Record<string, ArmyState> = {};
  const fleetOf = new Map<string, string>();
  for (const id of sortedIds(state.fleets)) {
    const c = state.fleets[id]!.carrying;
    if (!c) continue;
    aboard[c.id] = { ...c, tile: state.fleets[id]!.tile };
    fleetOf.set(c.id, id);
  }
  if (!fleetOf.size) return { state, events: [] };
  const season = dateOfTurn(state.meta.turn, state.meta.pacing, state.meta.startYear).season;
  const northRow = (TOP_LAT - lat0) * TILES_PER_DEG;
  const southRow = (TOP_LAT + lat0) * TILES_PER_DEG;
  const events = weatherLosses(world, rules, state.meta, aboard, (a) => {
    const row = Math.floor(a.tile / map.cols);
    // Seasons are named for the north; the south has winter in the northern summer.
    const cold =
      (row <= northRow && season !== 'summer') || (row >= southRow && season !== 'winter');
    return { onSnow: cold, winterTurn: season !== 'summer', desert: false, inOwnTown: false };
  });
  if (!events.length) return { state, events };
  const fleets = { ...state.fleets };
  for (const [aid, fid] of fleetOf) {
    const f = fleets[fid]!;
    const a = aboard[aid];
    fleets[fid] = { ...f, carrying: a ? { ...a, tile: f.carrying!.tile } : null };
  }
  return { state: { ...state, fleets }, events };
}

export const EMPTY_FLEETS: Record<string, FleetState> = {};
