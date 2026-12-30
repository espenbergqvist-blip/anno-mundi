import { z } from 'zod';
import { canSailDeep, type World } from '../economy/world.ts';
import { inContact } from '../diplomacy/reach.ts';
import { fleetCapacity, harbourTile } from './fleets.ts';
import { deepLaneOpen } from './oceans.ts';
import type { GarrisonUnit } from '../economy/state.ts';
import type { GameState, SettlementState } from '../state.ts';
import { keysWith, sortedIds } from '../util/sortedIds.ts';
import type { CommandBatch } from '../commands.ts';
import { withEntry } from '../indexes.ts';
import { startWar } from './war.ts';
import {
  IMPASSABLE,
  moveStepCost,
  currentSnow,
  hostileZocLazy,
  isHostile,
  occupancyOf,
  PATH_MAX,
  stepCost,
  settlementsOn,
} from './movement.ts';
import type { ArmyState, ArmyUnit } from './state.ts';
import { mayEnter } from '../diplomacy/relations.ts';

const Id = z.string().min(1);

export const FormArmySchema = z
  .object({
    type: z.literal('FormArmy'),
    factionId: Id,
    settlementId: Id,
    units: z.array(z.number().int().min(0)).min(1),
    /**
     * Owner request (30 December 2026): the troops march out at once along this way, as an army of
     * their own (past one that stands in the town). Without it they form up in the town.
     */
    path: z.array(z.number().int().min(0)).min(1).max(PATH_MAX).optional(),
    /** With `path`: it ends in an own town, whose garrison they join (as for `MoveArmy`). */
    garrison: z.boolean().optional(),
    /**
     * What stood at those places when the order was given. If the garrison has changed since (a turn
     * was worked out meanwhile), others are not sent off in their stead: the order is refused.
     */
    seen: z.array(z.object({ unit: Id, men: z.number().int().min(0) }).strict()).optional(),
  })
  .strict();
export const MoveArmySchema = z
  .object({
    type: z.literal('MoveArmy'),
    factionId: Id,
    armyId: Id,
    path: z.array(z.number().int().min(0)).min(1).max(PATH_MAX),
    /** Owner request (Phase 17c-3): the path ends in an own town; join its garrison on arrival. */
    garrison: z.boolean().optional(),
  })
  .strict();
export const GarrisonArmySchema = z
  .object({ type: z.literal('GarrisonArmy'), factionId: Id, armyId: Id })
  .strict();
export const DisbandUnitSchema = z
  .object({
    type: z.literal('DisbandUnit'),
    factionId: Id,
    armyId: Id,
    index: z.number().int().min(0),
  })
  .strict();
export const DeclareWarSchema = z
  .object({ type: z.literal('DeclareWar'), factionId: Id, target: Id })
  .strict();
/** Simplified sea transport (Phase 3): sail from an own port to another port along a sea lane. */
export const SailArmySchema = z
  .object({ type: z.literal('SailArmy'), factionId: Id, armyId: Id, toSettlement: Id })
  .strict();

export const ARMY_COMMAND_SCHEMAS = [
  FormArmySchema,
  MoveArmySchema,
  GarrisonArmySchema,
  DisbandUnitSchema,
  DeclareWarSchema,
  SailArmySchema,
] as const;
export type ArmyCommand =
  | z.infer<typeof FormArmySchema>
  | z.infer<typeof MoveArmySchema>
  | z.infer<typeof GarrisonArmySchema>
  | z.infer<typeof DisbandUnitSchema>
  | z.infer<typeof DeclareWarSchema>
  | z.infer<typeof SailArmySchema>;

export function warKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/** Movement allowance of a set of units: the slowest unit's speed (brief §5.8). */
export function movementOf(world: World, units: readonly { unit: string }[]): number {
  const [inf = 1200, cav = 1800, siege = 800] = world.army.movementPoints;
  let mp = Infinity;
  for (const u of units) {
    const tags = world.units[u.unit]?.tags ?? [];
    const speed = tags.includes('siege')
      ? siege
      : tags.includes('cavalry') || tags.includes('camel')
        ? cav
        : inf;
    mp = Math.min(mp, speed);
  }
  return Number.isFinite(mp) ? mp : inf;
}

/** Movement of troops of a garrison: no more than they have left if they marched there this turn. */
export function garrisonMovement(world: World, units: readonly GarrisonUnit[]): number {
  return units.reduce((mp, u) => Math.min(mp, u.movement ?? mp), movementOf(world, units));
}

/** An army's soldiers as troops of a garrison: they keep what is left of this turn's movement. */
function intoGarrison(world: World, army: ArmyState, left: number): GarrisonUnit[] {
  const marched = left < movementOf(world, army.units);
  return army.units.map((u) => ({
    unit: u.unit,
    men: u.men,
    ...(marched ? { movement: left } : {}),
  }));
}

function areAdjacent(world: World, a: number, b: number): boolean {
  const cols = world.map!.cols;
  const dr = Math.abs(Math.floor(a / cols) - Math.floor(b / cols));
  const dcRaw = Math.abs((a % cols) - (b % cols));
  const dc = Math.min(dcRaw, cols - dcRaw);
  return a !== b && dr <= 1 && dc <= 1;
}

function settlementAtTile(world: World, tile: number): string | null {
  return settlementsOn(world, tile)[0] ?? null;
}

/** What is wrong with a way that is to be marched from `from` (and with joining a garrison there). */
function wayProblem(
  world: World,
  state: GameState,
  cmd: { factionId: string; path: readonly number[]; garrison?: boolean | undefined },
  from: number,
): string | null {
  let prev = from;
  for (const t of cmd.path) {
    if (!areAdjacent(world, prev, t)) return 'the path is not continuous';
    prev = t;
  }
  if (cmd.garrison) {
    const sid = settlementAtTile(world, prev);
    if (!sid || state.settlements[sid]?.owner !== cmd.factionId)
      return 'only an own town can take the army into its garrison';
  }
  return null;
}

export function validateArmyCommand(
  world: World,
  state: GameState,
  cmd: ArmyCommand,
): string | null {
  if (!world.map) return 'no map loaded';
  if (cmd.type === 'DeclareWar') {
    if (!state.factions[cmd.factionId] || !state.factions[cmd.target]) return 'unknown faction';
    if (cmd.factionId === cmd.target) return 'cannot declare war on yourself';
    if (!inContact(world, state, cmd.factionId, cmd.target))
      return 'you have no contact with that realm';
    return state.wars.includes(warKey(cmd.factionId, cmd.target)) ? 'already at war' : null;
  }
  if (cmd.type === 'FormArmy') {
    const st = state.settlements[cmd.settlementId];
    if (!st) return 'unknown settlement';
    if (st.owner !== cmd.factionId) return `${cmd.factionId} does not hold ${cmd.settlementId}`;
    if (
      cmd.seen &&
      (cmd.seen.length !== cmd.units.length ||
        cmd.seen.some((was, k) => {
          const g = st.garrison[cmd.units[k]!];
          return g?.unit !== was.unit || g.men !== was.men;
        }))
    )
      return 'the garrison has changed meanwhile: highlight the troops again';
    if (
      new Set(cmd.units).size !== cmd.units.length ||
      cmd.units.some((i) => i >= st.garrison.length)
    )
      return 'no such garrison units';
    const tile = world.settlementTile[cmd.settlementId];
    if (tile === undefined) return 'settlement is not on the map';
    if (cmd.path) {
      if (cmd.units.length > world.army.maxUnits)
        return `an army holds at most ${world.army.maxUnits} units`;
      const wrong = wayProblem(world, state, { ...cmd, path: cmd.path }, tile);
      if (wrong) return wrong;
      const out = marchOut(world, state, cmd, cmd.path);
      return typeof out === 'string' ? out : null;
    }
    if (cmd.garrison) return 'the troops need a way to that garrison';
    const { armyAt } = occupancyOf(world, state);
    const here = armyAt.get(tile);
    const already = here ? state.armies[here]!.units.length : 0;
    if (here && state.armies[here]!.owner !== cmd.factionId)
      return 'an army of another faction stands here';
    if (already + cmd.units.length > world.army.maxUnits)
      return `an army holds at most ${world.army.maxUnits} units`;
    return null;
  }
  const army = state.armies[cmd.armyId];
  if (!army) return 'unknown army';
  if (army.owner !== cmd.factionId) return 'not your army';
  switch (cmd.type) {
    case 'GarrisonArmy': {
      const sid = settlementAtTile(world, army.tile);
      return sid && state.settlements[sid]!.owner === cmd.factionId
        ? null
        : 'the army is not in one of your settlements';
    }
    case 'DisbandUnit':
      return cmd.index < army.units.length ? null : 'no such unit';
    case 'SailArmy': {
      const from = settlementAtTile(world, army.tile);
      if (!from || state.settlements[from]!.owner !== cmd.factionId)
        return 'the army must be in one of your ports';
      if (!world.settlements[from]?.isPort) return 'that settlement has no port';
      if ((state.settlements[from]!.buildings['ports'] ?? 0) < 1)
        return 'build a harbour here first: armies sail from a port';
      if (!carrierFor(world, state, cmd.factionId, from, army.units.length))
        return 'no fleet in this harbour can carry the army: build ships first';
      if (army.movement < movementOf(world, army.units))
        return 'sailing takes the whole turn: the army has already moved';
      const lane = (world.seaLanes[from] ?? []).find((l) => l.to === cmd.toSettlement);
      if (!lane) return 'no sea lane to that port';
      if (lane.deep && !canSailDeep(world, cmd.factionId, state))
        return 'that route crosses open ocean: your people lack deep-water skill';
      // Phase 17c-2 (J4): the open Atlantic and Pacific need their own key.
      if (lane.deep && !deepLaneOpen(world, state, cmd.factionId, from, cmd.toSettlement))
        return 'these waters are beyond your ships';
      if (lane.tiles > world.sailTilesPerTurn) return 'too far to sail in one turn';
      const dest = state.settlements[cmd.toSettlement];
      if (!dest) return 'unknown destination';
      if (dest.owner !== cmd.factionId && !isHostile(state, cmd.factionId, dest.owner))
        return 'you cannot land at a neutral port';
      return landingTile(world, state, cmd.factionId, cmd.toSettlement) === null
        ? 'no free place to land'
        : null;
    }
    case 'MoveArmy': {
      // With no movement left, the route simply becomes the army's order for the coming turns.
      return wayProblem(world, state, cmd, army.tile);
    }
  }
}

/**
 * Movement left to an army stopped by an enemy's zone of control: enough to attack (attacks need
 * movement above zero) but less than any step costs. Not a balance number: a marker of the rule.
 */
export const ZOC_ATTACK_MOVEMENT = 1;

export interface MoveOutcome {
  state: GameState;
  /** Why the army stopped. */
  stop: 'arrived' | 'movement' | 'zoc' | 'blocked' | 'contact' | 'merged' | 'garrisoned';
  /** Enemy army or settlement the army is now next to and was heading for. */
  contact: { armyId?: string; settlementId?: string } | null;
}

/** Walks an army along a path as far as movement, zones of control, rivers and other armies allow. */
/** Owner of the region a tile belongs to (null for unclaimed land or water). */
export function landOwner(world: World, state: GameState, tile: number): string | null {
  const map = world.map!;
  const idx = map.region[tile] ?? 0;
  const sid = idx ? map.regionSettlement[idx] : null;
  return sid ? (state.settlements[sid]?.owner ?? null) : null;
}

/** May `faction` march onto this tile? Own, hostile, unclaimed or allowed land only. */
export function landOpen(world: World, state: GameState, faction: string, tile: number): boolean {
  const owner = landOwner(world, state, tile);
  return owner === null || mayEnter(state, faction, owner);
}

export function moveArmy(
  world: World,
  state: GameState,
  armyId: string,
  path: readonly number[],
  /**
   * The army as its new order leaves it, when that is not in the state yet. (Speed pass 5: writing
   * it there first cost every march a second copy of all the armies.)
   */
  army: ArmyState = state.armies[armyId]!,
): MoveOutcome {
  const map = world.map!;
  const snow = currentSnow(state);
  const zoc = hostileZocLazy(world, state, army.owner, true);
  const { armyAt, settlementAt } = occupancyOf(world, state);
  let tile = army.tile;
  let movement = army.movement;
  const full = movementOf(world, army.units);
  let stop: MoveOutcome['stop'] = 'arrived';
  let contact: MoveOutcome['contact'] = null;
  let mergeInto: string | null = null;
  // Owner request (Phase 17c-3): ordered into an own town, the army joins its garrison on arrival.
  const joinAt =
    army.garrisonAt && state.settlements[army.garrisonAt]?.owner === army.owner
      ? army.garrisonAt
      : null;
  const joinTile = joinAt ? world.settlementTile[joinAt] : undefined;
  let joined = false;
  // Index of the first step not yet taken (what is left becomes the army's standing order).
  let taken = 0;
  // An army with its full movement may always take one step, however hard (a slow river crossing
  // never strands it); also into an army or a garrison (owner request, 30 December 2026: siege
  // engines used to wait beside them for good).
  const mayStep = (cost: number) => cost !== IMPASSABLE && (cost <= movement || movement >= full);
  for (let i = 0; i < path.length; i++) {
    const next = path[i]!;
    const c = tile % map.cols;
    const r = Math.floor(tile / map.cols);
    const nr = Math.floor(next / map.cols);
    const dcRaw = (next % map.cols) - c;
    const dc = dcRaw > 1 ? -1 : dcRaw < -1 ? 1 : dcRaw;
    const dr = nr - r;
    // (An army is never in its own way, and never takes two squares at once.)
    if (!areAdjacent(world, tile, next)) {
      stop = 'blocked';
      break;
    }
    const at = armyAt.get(next);
    const other = at === armyId ? undefined : at;
    if (other !== undefined && next === joinTile && i === path.length - 1) {
      // Another own army stands in the town: walk in past it, into the garrison.
      const cost = moveStepCost(world, state, snow, c, r, dc, dr);
      if (state.armies[other]!.owner === army.owner && mayStep(cost)) {
        joined = true;
        movement = Math.max(0, movement - cost);
      } else stop = state.armies[other]!.owner === army.owner ? 'movement' : 'blocked';
      if (joined) taken = i + 1;
      break;
    }
    if (other !== undefined) {
      const o = state.armies[other]!;
      if (
        o.owner === army.owner &&
        i === path.length - 1 &&
        o.units.length + army.units.length <= world.army.maxUnits
      ) {
        const cost = moveStepCost(world, state, snow, c, r, dc, dr);
        if (mayStep(cost)) {
          if (cost > movement) movement = 0;
          mergeInto = other;
          stop = 'merged';
        } else stop = 'movement';
        break;
      }
      stop = isHostile(state, army.owner, o.owner) ? 'contact' : 'blocked';
      if (stop === 'contact') contact = { armyId: other };
      break;
    }
    const sid = settlementAt.get(next);
    if (sid !== undefined && state.settlements[sid]!.owner !== army.owner) {
      stop = isHostile(state, army.owner, state.settlements[sid]!.owner) ? 'contact' : 'blocked';
      if (stop === 'contact') contact = { settlementId: sid };
      break;
    }
    const cost = moveStepCost(world, state, snow, c, r, dc, dr);
    if (cost === IMPASSABLE) {
      stop = 'blocked';
      break;
    }
    // A neutral realm's land is closed without military access (brief §5.10).
    if (!landOpen(world, state, army.owner, next)) {
      stop = 'blocked';
      break;
    }
    // A step dearer than the remaining movement waits for next turn.
    if (!mayStep(cost)) {
      stop = 'movement';
      break;
    }
    tile = next;
    movement = Math.max(0, movement - cost);
    taken = i + 1;
    if (zoc.has(next) && i < path.length - 1) {
      // Entering an enemy zone ends movement, unless the next step attacks that enemy (brief §5.8).
      const after = path[i + 1]!;
      const attackNext =
        i + 1 === path.length - 1 &&
        ((armyAt.has(after) &&
          isHostile(state, army.owner, state.armies[armyAt.get(after)!]!.owner)) ||
          (settlementAt.has(after) &&
            isHostile(state, army.owner, state.settlements[settlementAt.get(after)!]!.owner)));
      if (!attackNext) {
        // Owner request: an army stopped by an enemy's zone may still attack this turn (the
        // smallest movement keeps that right; any further step costs more, so it cannot march on).
        movement = movement > 0 ? ZOC_ATTACK_MOVEMENT : 0;
        stop = 'zoc';
        break;
      }
    }
  }
  if (joinAt && (joined || (tile === joinTile && taken === path.length))) {
    const st = state.settlements[joinAt]!;
    const armies = { ...state.armies };
    delete armies[armyId];
    return {
      state: {
        ...state,
        armies,
        settlements: withEntry(state.settlements, joinAt, {
          ...st,
          garrison: [...st.garrison, ...intoGarrison(world, army, movement)],
        }),
      },
      stop: 'garrisoned',
      contact: null,
    };
  }
  if (mergeInto) {
    const target = state.armies[mergeInto]!;
    const armies = {
      ...state.armies,
      [mergeInto]: {
        ...target,
        units: [...target.units, ...army.units],
        movement: Math.min(target.movement, movement),
        // A merged army keeps a general if either had one.
        general: target.general ?? army.general,
      },
    };
    delete armies[armyId];
    return { state: { ...state, armies }, stop, contact: null };
  }
  // Out of movement with road left: the army keeps the rest as its order
  // and carries on at the start of the next turn (owner request). Anything else ends the order.
  const rest = path.slice(taken);
  const keep = stop === 'movement' && rest.length > 0;
  const moved: ArmyState = { ...army, tile, movement };
  if (keep) moved.plan = rest;
  else delete moved.plan;
  return {
    state: {
      ...state,
      armies: state.armies[armyId]
        ? withEntry(state.armies, armyId, moved)
        : // (Troops marching out of a garrison are on the map only from here on.)
          keysWith({ ...state.armies, [armyId]: moved }, state.armies, [armyId]),
    },
    stop,
    contact,
  };
}

/** Troops of a garrison as an army of their own (not on the map yet), and the town without them. */
function takeFromGarrison(
  world: World,
  state: GameState,
  cmd: { factionId: string; settlementId: string; units: readonly number[] },
): { army: ArmyState; left: SettlementState } {
  const st = state.settlements[cmd.settlementId]!;
  const picked = new Set(cmd.units);
  const troops = st.garrison.filter((_, i) => picked.has(i));
  const units: ArmyUnit[] = troops.map((g) => ({ unit: g.unit, men: g.men, exp: 0 }));
  return {
    army: {
      id: `army_${state.meta.nextArmyId}`,
      owner: cmd.factionId,
      tile: world.settlementTile[cmd.settlementId]!,
      units,
      captain: { command: world.army.captainCommand[0] ?? 1 },
      general: null,
      landed: false,
      movement: garrisonMovement(world, troops),
    },
    left: { ...st, garrison: st.garrison.filter((_, i) => !picked.has(i)) },
  };
}

/** Why troops could not take even the first step out of their town. */
function whyTheyStay(
  world: World,
  state: GameState,
  faction: string,
  step: number,
  stop: MoveOutcome['stop'],
): string {
  if (stop === 'contact') return 'an enemy is in the way';
  if (stop === 'movement') return 'these troops have marched this turn: they can go on next turn';
  const other = occupancyOf(world, state).armyAt.get(step);
  if (other !== undefined)
    return state.armies[other]!.owner === faction
      ? `the army there has no room for them: an army holds at most ${world.army.maxUnits} units`
      : 'an army of another faction stands there';
  if (!landOpen(world, state, faction, step)) return 'the land there is closed to your troops';
  return 'the troops cannot leave the town that way';
}

/**
 * Owner request (30 December 2026): troops of a garrison march out along `path` at once. They never
 * stand on the town's square, so an army that is there does not matter. If they cannot take even
 * the first step they stay in the garrison, and the reason is handed back. (Troops that have only
 * marched too far this turn stand ready in the town, if no army is there, and go on next turn.)
 */
function marchOut(
  world: World,
  state: GameState,
  cmd: Extract<ArmyCommand, { type: 'FormArmy' }>,
  path: readonly number[],
  batch?: CommandBatch,
): GameState | string {
  const { army, left } = takeFromGarrison(world, state, cmd);
  const target = cmd.garrison ? settlementAtTile(world, path[path.length - 1]!) : null;
  const { state: out, stop } = moveArmy(
    world,
    {
      ...state,
      meta: { ...state.meta, nextArmyId: state.meta.nextArmyId + 1 },
      settlements: withEntry(state.settlements, cmd.settlementId, left, batch),
    },
    army.id,
    path,
    target ? { ...army, garrisonAt: target } : army,
  );
  const waits = stop === 'movement' && !occupancyOf(world, state).armyAt.has(army.tile);
  return out.armies[army.id]?.tile === army.tile && !waits
    ? whyTheyStay(world, state, cmd.factionId, path[0]!, stop)
    : out;
}

/** Where a sailing army comes ashore: inside an own port, or on a free land tile next to an enemy one. */
export function landingTile(
  world: World,
  state: GameState,
  faction: string,
  port: string,
): number | null {
  const tile = world.settlementTile[port];
  if (tile === undefined) return null;
  const { armyAt } = occupancyOf(world, state);
  if (state.settlements[port]!.owner === faction) return armyAt.has(tile) ? null : tile;
  const map = world.map!;
  const c = tile % map.cols;
  const r = Math.floor(tile / map.cols);
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if ((dr === 0 && dc === 0) || r + dr < 0 || r + dr >= map.rows) continue;
      const t = (r + dr) * map.cols + ((((c + dc) % map.cols) + map.cols) % map.cols);
      if (armyAt.has(t) || settlementAtTile(world, t)) continue;
      if (stepCost(world, { north: -1, south: -1 }, c, r, dc, dr) === IMPASSABLE) continue;
      // Phase 17b (N13): not in a realm the army may not enter.
      if (!landOpen(world, state, faction, t)) continue;
      return t;
    }
  }
  return null;
}

export function applyArmyCommand(
  world: World,
  state: GameState,
  cmd: ArmyCommand,
  /**
   * The caller's batch (see CommandBatch): soldiers leaving or joining a garrison are written into
   * its own copy of the towns. The armies are always copied.
   */
  batch?: CommandBatch,
): GameState {
  switch (cmd.type) {
    case 'SailArmy': {
      const army = state.armies[cmd.armyId]!;
      const tile = landingTile(world, state, cmd.factionId, cmd.toSettlement)!;
      // The carrying fleet sails along and lies in the destination harbour (Phase 6b).
      const from = settlementAtTile(world, army.tile)!;
      const fleetId = carrierFor(world, state, cmd.factionId, from, army.units.length)!;
      const dest = harbourTile(world, cmd.toSettlement);
      const fleet = state.fleets[fleetId]!;
      const fleetFree =
        dest !== null &&
        !sortedIds(state.fleets).some((id) => id !== fleetId && state.fleets[id]!.tile === dest);
      return {
        ...state,
        armies: withEntry(state.armies, army.id, {
          ...army,
          tile,
          movement: 0,
          landed: true,
          plan: undefined,
        }),
        fleets: {
          ...state.fleets,
          [fleetId]: { ...fleet, tile: fleetFree ? dest : fleet.tile, movement: 0 },
        },
      };
    }
    case 'DeclareWar':
      return startWar(state, cmd.factionId, cmd.target);
    case 'FormArmy': {
      if (cmd.path) {
        const out = marchOut(world, state, cmd, cmd.path, batch);
        // (Validated already: the troops can leave.)
        return typeof out === 'string' ? state : out;
      }
      const { army, left } = takeFromGarrison(world, state, cmd);
      const { armyAt } = occupancyOf(world, state);
      const here = armyAt.get(army.tile);
      const settlements = withEntry(state.settlements, cmd.settlementId, left, batch);
      if (here) {
        const a = state.armies[here]!;
        return {
          ...state,
          settlements,
          armies: withEntry(state.armies, here, {
            ...a,
            units: [...a.units, ...army.units],
            // The army now moves at the pace of its slowest unit.
            movement: Math.min(
              a.movement,
              army.movement,
              movementOf(world, [...a.units, ...army.units]),
            ),
          }),
        };
      }
      return {
        ...state,
        meta: { ...state.meta, nextArmyId: state.meta.nextArmyId + 1 },
        settlements,
        armies: keysWith({ ...state.armies, [army.id]: army }, state.armies, [army.id]),
      };
    }
    case 'MoveArmy': {
      // Owner request (Phase 17c-3): a new order replaces the old one, garrison wish included.
      const { garrisonAt: _old, ...army } = state.armies[cmd.armyId]!;
      void _old;
      const target = cmd.garrison ? settlementAtTile(world, cmd.path[cmd.path.length - 1]!) : null;
      const ordered = target ? { ...army, garrisonAt: target } : army;
      return moveArmy(world, state, cmd.armyId, cmd.path, ordered).state;
    }
    case 'GarrisonArmy': {
      const army = state.armies[cmd.armyId]!;
      const sid = settlementAtTile(world, army.tile)!;
      const st = state.settlements[sid]!;
      const armies = { ...state.armies };
      delete armies[cmd.armyId];
      const joined = {
        ...st,
        garrison: [...st.garrison, ...intoGarrison(world, army, army.movement)],
      };
      return {
        ...state,
        armies,
        settlements: withEntry(state.settlements, sid, joined, batch),
      };
    }
    case 'DisbandUnit': {
      const army = state.armies[cmd.armyId]!;
      const units = army.units.filter((_, i) => i !== cmd.index);
      if (units.length)
        return { ...state, armies: withEntry(state.armies, cmd.armyId, { ...army, units }) };
      const armies = { ...state.armies };
      delete armies[cmd.armyId];
      return { ...state, armies };
    }
  }
}

/** An own fleet lying in this port's harbour that can carry `units` army units, if any. */
export function carrierFor(
  world: World,
  state: GameState,
  faction: string,
  port: string,
  units: number,
): string | null {
  const h = harbourTile(world, port);
  if (h === null) return null;
  return (
    sortedIds(state.fleets).find((id) => {
      const f = state.fleets[id]!;
      return f.owner === faction && f.tile === h && !f.carrying && fleetCapacity(world, f) >= units;
    }) ?? null
  );
}
