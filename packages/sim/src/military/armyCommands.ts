import { z } from 'zod';
import type { World } from '../economy/world.ts';
import type { GameState } from '../state.ts';
import { compareIds, sortedIds } from '../util/sortedIds.ts';
import {
  IMPASSABLE,
  crossesRiver,
  currentSnow,
  hostileZoc,
  isHostile,
  occupancy,
  stepCost,
} from './movement.ts';
import type { ArmyState, ArmyUnit } from './state.ts';

const Id = z.string().min(1);

export const FormArmySchema = z
  .object({
    type: z.literal('FormArmy'),
    factionId: Id,
    settlementId: Id,
    units: z.array(z.number().int().min(0)).min(1),
  })
  .strict();
export const MoveArmySchema = z
  .object({
    type: z.literal('MoveArmy'),
    factionId: Id,
    armyId: Id,
    path: z.array(z.number().int().min(0)).min(1).max(2000),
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

export const ARMY_COMMAND_SCHEMAS = [
  FormArmySchema,
  MoveArmySchema,
  GarrisonArmySchema,
  DisbandUnitSchema,
  DeclareWarSchema,
] as const;
export type ArmyCommand =
  | z.infer<typeof FormArmySchema>
  | z.infer<typeof MoveArmySchema>
  | z.infer<typeof GarrisonArmySchema>
  | z.infer<typeof DisbandUnitSchema>
  | z.infer<typeof DeclareWarSchema>;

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

function areAdjacent(world: World, a: number, b: number): boolean {
  const cols = world.map!.cols;
  const dr = Math.abs(Math.floor(a / cols) - Math.floor(b / cols));
  const dcRaw = Math.abs((a % cols) - (b % cols));
  const dc = Math.min(dcRaw, cols - dcRaw);
  return a !== b && dr <= 1 && dc <= 1;
}

function settlementAtTile(world: World, tile: number): string | null {
  for (const id of sortedIds(world.settlementTile))
    if (world.settlementTile[id] === tile) return id;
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
    return state.wars.includes(warKey(cmd.factionId, cmd.target)) ? 'already at war' : null;
  }
  if (cmd.type === 'FormArmy') {
    const st = state.settlements[cmd.settlementId];
    if (!st) return 'unknown settlement';
    if (st.owner !== cmd.factionId) return `${cmd.factionId} does not hold ${cmd.settlementId}`;
    if (
      new Set(cmd.units).size !== cmd.units.length ||
      cmd.units.some((i) => i >= st.garrison.length)
    )
      return 'no such garrison units';
    const tile = world.settlementTile[cmd.settlementId];
    if (tile === undefined) return 'settlement is not on the map';
    const { armyAt } = occupancy(world, state);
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
    case 'MoveArmy': {
      if (army.movement <= 0) return 'no movement left this turn';
      let prev = army.tile;
      for (const t of cmd.path) {
        if (!areAdjacent(world, prev, t)) return 'the path is not continuous';
        prev = t;
      }
      return null;
    }
  }
}

export interface MoveOutcome {
  state: GameState;
  /** Why the army stopped. */
  stop: 'arrived' | 'movement' | 'zoc' | 'river' | 'blocked' | 'contact' | 'merged';
  /** Enemy army or settlement the army is now next to and was heading for. */
  contact: { armyId?: string; settlementId?: string } | null;
}

/** Walks an army along a path as far as movement, zones of control, rivers and other armies allow. */
export function moveArmy(
  world: World,
  state: GameState,
  armyId: string,
  path: readonly number[],
): MoveOutcome {
  const map = world.map!;
  const army = state.armies[armyId]!;
  const snow = currentSnow(state);
  const zoc = hostileZoc(world, state, army.owner);
  const { armyAt, settlementAt } = occupancy(world, state);
  let tile = army.tile;
  let movement = army.movement;
  let stop: MoveOutcome['stop'] = 'arrived';
  let contact: MoveOutcome['contact'] = null;
  let mergeInto: string | null = null;
  for (let i = 0; i < path.length; i++) {
    const next = path[i]!;
    const c = tile % map.cols;
    const r = Math.floor(tile / map.cols);
    const nr = Math.floor(next / map.cols);
    const dcRaw = (next % map.cols) - c;
    const dc = dcRaw > 1 ? -1 : dcRaw < -1 ? 1 : dcRaw;
    const dr = nr - r;
    const other = armyAt.get(next);
    if (other !== undefined) {
      const o = state.armies[other]!;
      if (
        o.owner === army.owner &&
        i === path.length - 1 &&
        o.units.length + army.units.length <= world.army.maxUnits
      ) {
        const cost = stepCost(world, snow, c, r, dc, dr);
        if (cost !== IMPASSABLE && cost <= movement) {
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
    const cost = stepCost(world, snow, c, r, dc, dr);
    if (cost === IMPASSABLE) {
      stop = 'blocked';
      break;
    }
    if (cost > movement) {
      stop = 'movement';
      break;
    }
    const river = crossesRiver(map, c, r, dc, dr);
    tile = next;
    movement -= cost;
    if (river) {
      movement = 0;
      stop = i === path.length - 1 ? 'arrived' : 'river';
      break;
    }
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
        movement = 0;
        stop = 'zoc';
        break;
      }
    }
  }
  if (mergeInto) {
    const target = state.armies[mergeInto]!;
    const armies = {
      ...state.armies,
      [mergeInto]: {
        ...target,
        units: [...target.units, ...army.units],
        movement: Math.min(target.movement, movement),
      },
    };
    delete armies[armyId];
    return { state: { ...state, armies }, stop, contact: null };
  }
  return {
    state: { ...state, armies: { ...state.armies, [armyId]: { ...army, tile, movement } } },
    stop,
    contact,
  };
}

export function applyArmyCommand(world: World, state: GameState, cmd: ArmyCommand): GameState {
  switch (cmd.type) {
    case 'DeclareWar':
      return {
        ...state,
        wars: [...state.wars, warKey(cmd.factionId, cmd.target)].sort(compareIds),
      };
    case 'FormArmy': {
      const st = state.settlements[cmd.settlementId]!;
      const tile = world.settlementTile[cmd.settlementId]!;
      const picked = new Set(cmd.units);
      const moving: ArmyUnit[] = st.garrison
        .filter((_, i) => picked.has(i))
        .map((g) => ({ unit: g.unit, men: g.men, exp: 0 }));
      const garrison = st.garrison.filter((_, i) => !picked.has(i));
      const { armyAt } = occupancy(world, state);
      const here = armyAt.get(tile);
      const settlements = { ...state.settlements, [cmd.settlementId]: { ...st, garrison } };
      if (here) {
        const a = state.armies[here]!;
        return {
          ...state,
          settlements,
          armies: { ...state.armies, [here]: { ...a, units: [...a.units, ...moving] } },
        };
      }
      const id = `army_${state.meta.nextArmyId}`;
      const command = world.army.captainCommand[0] ?? 1;
      const army: ArmyState = {
        id,
        owner: cmd.factionId,
        tile,
        units: moving,
        captain: { command },
        movement: movementOf(world, moving),
      };
      return {
        ...state,
        meta: { ...state.meta, nextArmyId: state.meta.nextArmyId + 1 },
        settlements,
        armies: { ...state.armies, [id]: army },
      };
    }
    case 'MoveArmy':
      return moveArmy(world, state, cmd.armyId, cmd.path).state;
    case 'GarrisonArmy': {
      const army = state.armies[cmd.armyId]!;
      const sid = settlementAtTile(world, army.tile)!;
      const st = state.settlements[sid]!;
      const armies = { ...state.armies };
      delete armies[cmd.armyId];
      return {
        ...state,
        armies,
        settlements: {
          ...state.settlements,
          [sid]: {
            ...st,
            garrison: [...st.garrison, ...army.units.map((u) => ({ unit: u.unit, men: u.men }))],
          },
        },
      };
    }
    case 'DisbandUnit': {
      const army = state.armies[cmd.armyId]!;
      const units = army.units.filter((_, i) => i !== cmd.index);
      const armies = { ...state.armies };
      if (units.length === 0) delete armies[cmd.armyId];
      else armies[cmd.armyId] = { ...army, units };
      return { ...state, armies };
    }
  }
}
