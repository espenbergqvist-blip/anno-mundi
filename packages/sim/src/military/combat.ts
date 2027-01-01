/**
 * Battles, sieges and capture on the map (brief §5.8 retreat, §5.9 sieges,
 * §6 resolver). Every function is pure and draws randomness from state.rng.
 */
import { refreshMonuments, takenMonument, type MonumentEvent } from '../monuments/monuments.ts';
import { z } from 'zod';
import { dateOfTurn, type Pacing, turnsForYears } from '../calendar.ts';
import type { Balance } from '../data/schemas.ts';
import type { World } from '../economy/world.ts';
import { effect } from '../economy/formulas.ts';
import type { GameState, SettlementState } from '../state.ts';
import { leadershipOf } from '../characters/posts.ts';
import { activeSanctionedWarAgainst } from '../religion/holyWar.ts';
import { compareIds, replacedOne, sameKeysAs, sortedIds, stableIds } from '../util/sortedIds.ts';
import { armiesByTile, withEntry } from '../indexes.ts';
import type { CommandBatch } from '../commands.ts';
import { alliesOf } from '../diplomacy/relations.ts';
import {
  resolveBattle,
  type BattleEvent,
  type BattleSideInput,
  type Battlefield,
  type Stance,
} from '../battle/resolver.ts';
import {
  crossesRiver,
  hostileZocLazy,
  isHostile,
  occupancy,
  stepCost,
  tileOf,
  IMPASSABLE,
  currentSnow,
  settlementsOn,
} from './movement.ts';
import { nearestOpenTile } from './trespass.ts';
import { riverMapIn } from './riverCourses.ts';
import type { ArmyState, ArmyUnit } from './state.ts';
import { landOpen, movementOf } from './armyCommands.ts';

/**
 * Owner request (Phase 12b): movement an attacker keeps after a battle it won. A battle costs
 * `army.battleCostPct` of the army's full movement; the rest lets it march on or attack again.
 */
export function movementAfterVictory(world: World, army: ArmyState): number {
  const cost = Math.trunc((movementOf(world, army.units) * world.army.battleCostPct) / 100);
  return Math.max(0, army.movement - cost);
}

const Id = z.string().min(1);
const StanceSchema = z.enum(['aggressive', 'balanced', 'defensive', 'hold']);
export const AttackArmySchema = z
  .object({
    type: z.literal('AttackArmy'),
    factionId: Id,
    armyId: Id,
    targetArmyId: Id,
    stance: StanceSchema,
  })
  .strict();
export const AttackSettlementSchema = z
  .object({
    type: z.literal('AttackSettlement'),
    factionId: Id,
    armyId: Id,
    settlementId: Id,
    stance: StanceSchema,
    /** For a walled settlement: false starts (or keeps) a siege, true assaults now. */
    assault: z.boolean(),
    /** Owner request (23 December 2026): 'massacre' sacks the town and kills most of its people. */
    onCapture: z.enum(['occupy', 'sack', 'massacre']),
  })
  .strict();
export const SallySchema = z
  .object({ type: z.literal('Sally'), factionId: Id, settlementId: Id, stance: StanceSchema })
  .strict();
export const COMBAT_COMMAND_SCHEMAS = [
  AttackArmySchema,
  AttackSettlementSchema,
  SallySchema,
] as const;
export type CombatCommand =
  | z.infer<typeof AttackArmySchema>
  | z.infer<typeof AttackSettlementSchema>
  | z.infer<typeof SallySchema>;

export interface SiegeRules {
  wallPct: readonly number[];
  wallFloorPct: number;
  equipmentPctPerPoint: number;
  equipmentPerTurn: readonly number[];
  supplyYears: number;
  starvationBp: number;
  /** Phase 17b (N4): farming bonus (basis points) worth a year of food stores. */
  storeFarmBpPerYear: number;
  /** Phase 17b (N4): percent of a year of stores a big town uses up sooner, by tier. */
  storesLessPctByTier: readonly number[];
  /** Phase 17b (N4): extra turns of stores each army inside eats per turn. */
  insideArmyUse: number;
  /** Phase 17b (N4): defenders' morale lost per hungry turn. */
  hungerMorale: number;
  /** Phase 17b (N4): hungry turns after which a town surrenders. */
  surrenderAfterTurns: number;
  /** Phase 17b (N5): siege works needed to storm a defended town, by wall level. */
  equipmentNeeded: readonly number[];
  /** Phase 17b (N5): siege works each siege unit at the walls counts as. */
  equipmentPerSiegeUnit: number;
  occupyOrderBp: number;
  sackOrderBp: number;
  conquestYears: number;
  sackCoinPerPopMilli: number;
  sackPopulationBp: number;
  sackMemoryYears: number;
  /** Owner request (23 December 2026): the massacre option. */
  massacrePopulationBp: number;
  massacreOrderBp: number;
  massacreMemoryYears: number;
  /** Owner request (26 December 2026): the survivors are petrified: more order, and no revolt. */
  petrifiedOrderBp: number;
  petrifiedYears: number;
  experiencePerWin: number;
  /** Armies that may join each side of a field battle from next to it (owner request, December 2026). */
  reinforceMaxArmies: number;
}

export function siegeRulesFrom(balance: Balance): SiegeRules {
  const v = (k: string) => {
    const e = balance[k];
    if (!e) throw new Error(`balance.json is missing "${k}"`);
    return e.value;
  };
  return {
    wallPct: v('siege.wallPct') as number[],
    wallFloorPct: v('siege.wallFloorPct') as number,
    equipmentPctPerPoint: v('siege.equipmentPctPerPoint') as number,
    equipmentPerTurn: v('siege.equipmentPerTurn') as number[],
    supplyYears: v('siege.supplyYears') as number,
    starvationBp: v('siege.starvationBp') as number,
    storeFarmBpPerYear: v('siege.storeFarmBpPerYear') as number,
    storesLessPctByTier: v('siege.storesLessPctByTier') as number[],
    insideArmyUse: v('siege.insideArmyUse') as number,
    hungerMorale: v('siege.hungerMorale') as number,
    surrenderAfterTurns: v('siege.surrenderAfterTurns') as number,
    equipmentNeeded: v('siege.equipmentNeeded') as number[],
    equipmentPerSiegeUnit: v('siege.equipmentPerSiegeUnit') as number,
    occupyOrderBp: v('capture.occupyOrderBp') as number,
    sackOrderBp: v('capture.sackOrderBp') as number,
    conquestYears: v('capture.conquestYears') as number,
    sackCoinPerPopMilli: v('capture.sackCoinPerPopMilli') as number,
    sackPopulationBp: v('capture.sackPopulationBp') as number,
    sackMemoryYears: v('capture.sackMemoryYears') as number,
    massacrePopulationBp: v('capture.massacrePopulationBp') as number,
    massacreOrderBp: v('capture.massacreOrderBp') as number,
    massacreMemoryYears: v('capture.massacreMemoryYears') as number,
    petrifiedOrderBp: v('capture.petrifiedOrderBp') as number,
    petrifiedYears: v('capture.petrifiedYears') as number,
    experiencePerWin: v('battle.experiencePerWin') as number,
    reinforceMaxArmies: v('battle.reinforceMaxArmies') as number,
  };
}

/** One fought battle, kept as an event for the turn summary and the battle report. */
export interface BattleRecord {
  type: 'Battle';
  tile: number;
  attacker: string;
  defender: string;
  attackerArmy: string | null;
  defenderArmy: string | null;
  settlement: string | null;
  /** 'sea': fleet against fleet (Phase 17a, M12). */
  kind: 'field' | 'assault' | 'sally' | 'relief' | 'sea';
  winner: 'attacker' | 'defender';
  decisive: boolean;
  rounds: number;
  attackerUnits: { unit: string; men: number; lost: number }[];
  defenderUnits: { unit: string; men: number; lost: number }[];
  strength: { attacker: number; defender: number }[];
  events: BattleEvent[];
  /** What happened afterwards. */
  outcome:
    | 'retreat'
    | 'destroyed'
    | 'captured-settlement'
    | 'held'
    | 'siege-begun'
    /** At sea (Phase 17a): the losing fleet was sunk, or it drew off. */
    | 'sunk'
    | 'withdrew';
  /** Every other army that fought beside each side's main one, from next to the battle. */
  joined?: { armyId: string; owner: string; side: 'attacker' | 'defender' }[];
}

export type CombatEvent =
  | Extract<MonumentEvent, { type: 'MonumentTaken' }>
  | BattleRecord
  | { type: 'SiegeBegun'; settlementId: string; by: string; owner: string }
  | { type: 'SiegeJoined'; settlementId: string; by: string; armyId: string }
  | { type: 'SiegeLifted'; settlementId: string; by: string }
  | { type: 'Starvation'; settlementId: string; owner: string; lost: number; hunger: number }
  /** Phase 17b (N4): a starving town opened its gates to the besieger. */
  | { type: 'Surrendered'; settlementId: string; from: string; to: string }
  | {
      type: 'SettlementCaptured';
      settlementId: string;
      from: string;
      to: string;
      sacked: boolean;
      /** Owner request (23 December 2026): most of the people were killed (also `sacked`). */
      massacred?: true;
      coin: number;
    };

function areAdjacent(world: World, a: number, b: number): boolean {
  const cols = world.map!.cols;
  const dr = Math.abs(Math.floor(a / cols) - Math.floor(b / cols));
  const dcRaw = Math.abs((a % cols) - (b % cols));
  return a !== b && dr <= 1 && Math.min(dcRaw, cols - dcRaw) <= 1;
}

function regionOwnerAt(world: World, state: GameState, tile: number): string | undefined {
  const idx = world.map!.region[tile] ?? 0;
  const sid = idx ? world.map!.regionSettlement[idx] : null;
  return sid ? state.settlements[sid]?.owner : undefined;
}

function sideOf(
  world: World,
  state: GameState,
  owner: string,
  units: readonly ArmyUnit[],
  lead: { command: number; morale: number; leaderPct?: number },
  stance: Stance,
  tile: number,
): BattleSideInput {
  return {
    owner,
    units: units
      .filter((u) => world.units[u.unit])
      .map((u) => ({ unit: world.units[u.unit]!, men: u.men, exp: u.exp })),
    command: lead.command,
    moraleBonus: lead.morale + holyMorale(world, state, owner, regionOwnerAt(world, state, tile)),
    leaderPct: lead.leaderPct ?? 0,
    stance,
    homeSoil: regionOwnerAt(world, state, tile) === owner,
  };
}

/** Joiners of a Sanctioned War fight its target's owner with extra morale (brief §5.11). */
function holyMorale(
  world: World,
  state: GameState,
  owner: string,
  against: string | undefined,
): number {
  if (!against || against === owner) return 0;
  return activeSanctionedWarAgainst(state, owner, against) ? world.religion.joinMorale : 0;
}

/** Phase 17b (N4): a starving town's defenders fight with less heart. */
function hungry<T extends { morale: number }>(siege: SiegeRules, st: SettlementState, lead: T): T {
  const hunger = st.siege?.hunger ?? 0;
  return hunger ? { ...lead, morale: lead.morale - hunger * siege.hungerMorale } : lead;
}

/** A garrison fighting on its own is led by the settlement's governor, if it has one. */
function garrisonLead(
  world: World,
  state: GameState,
  st: SettlementState,
): { command: number; morale: number; leaderPct: number } {
  if (!st.governor) return { command: 1, morale: 0, leaderPct: 0 };
  return leadershipOf(world, state, {
    id: '',
    owner: st.owner,
    tile: 0,
    units: [],
    captain: { command: 1 },
    general: st.governor,
    landed: false,
    movement: 0,
  });
}

/** The defender's stance chosen by rule (brief §6): defensive when outnumbered, otherwise balanced. */
export function aiStance(attackerMen: number, defenderMen: number): Stance {
  return defenderMen * 10 < attackerMen * 8 ? 'defensive' : 'balanced';
}

/** Wall multiplier of a settlement after siege equipment (brief §5.9). */
export function wallPctOf(world: World, siege: SiegeRules, st: SettlementState): number {
  const level = Math.max(0, Math.min(siege.wallPct.length - 1, effect(world, st, 'wallLevel')));
  const base = siege.wallPct[level] ?? 100;
  if (base <= 100) return 100;
  const reduced = base - (st.siege?.equipment ?? 0) * siege.equipmentPctPerPoint;
  return Math.max(siege.wallFloorPct, reduced);
}

function battlefield(
  world: World,
  state: GameState,
  from: number,
  to: number,
  wallPct: number,
  wallLevel = 0,
): Battlefield {
  const map = world.map!;
  const cols = map.cols;
  const fc = from % cols;
  const fr = Math.floor(from / cols);
  const dcRaw = (to % cols) - fc;
  const dc = dcRaw > 1 ? -1 : dcRaw < -1 ? 1 : dcRaw;
  const dr = Math.floor(to / cols) - fr;
  return {
    terrain: map.terrainKeys[map.terrain[to]!] ?? 'plains',
    // Phase 17c-1 (J1): the rivers as they run this year.
    riverCrossing: crossesRiver(
      riverMapIn(map, dateOfTurn(state.meta.turn, state.meta.pacing, state.meta.startYear).year),
      fc,
      fr,
      dc,
      dr,
    ),
    wallPct,
    ...(wallLevel > 0 && wallPct > 100 ? { wallLevel } : {}),
  };
}

function garrisonAfter(
  garrison: SettlementState['garrison'],
  losses: readonly number[],
): SettlementState['garrison'] {
  return garrison
    .map((g, i) => ({ ...g, men: Math.max(0, g.men - (losses[i] ?? 0)) }))
    .filter((g) => g.men > 0);
}

function applyLosses(
  units: readonly ArmyUnit[],
  losses: readonly number[],
  expGain: number,
): ArmyUnit[] {
  return units
    .map((u, i) => ({
      unit: u.unit,
      men: Math.max(0, u.men - (losses[i] ?? 0)),
      exp: Math.min(9, u.exp + expGain),
      ...(u.guardOf ? { guardOf: u.guardOf } : {}),
    }))
    .filter((u) => u.men > 0);
}

/** Moves a beaten army to the free neighbouring tile farthest from the winner; null when surrounded. */
/** Phase 17b (N9): the army's defeats still weighing on it this turn (and the one just taken). */
function recentDefeats(world: World, state: GameState, army: ArmyState): number[] {
  const since = state.meta.turn - world.battle.wearinessTurns;
  return (army.defeats ?? []).filter((t) => t > since);
}

/** An army's leadership in battle, less the morale its recent defeats have cost it (N9). */
function fightLead(
  world: World,
  state: GameState,
  army: ArmyState,
): { command: number; morale: number; leaderPct: number } {
  const lead = leadershipOf(world, state, army);
  const weary = recentDefeats(world, state, army).length * world.battle.wearinessMorale;
  return { ...lead, leaderPct: lead.leaderPct ?? 0, morale: lead.morale - weary };
}

/**
 * Phase 17b (owner request N9): a beaten army's survivors after the defeat. An army beaten
 * `battle.defeatsToBreak` times in one turn breaks (its men killed, scattered or taken captive,
 * never executed) unless it has more than `battle.hugeArmyMen`; otherwise stragglers scatter for
 * each earlier recent defeat. Returns null when the army is gone.
 */
export function afterDefeat(
  world: World,
  state: GameState,
  army: ArmyState,
  left: readonly ArmyUnit[],
): { units: ArmyUnit[]; defeats: number[] } | null {
  const b = world.battle;
  const turn = state.meta.turn;
  const earlier = recentDefeats(world, state, army);
  const defeats = [...earlier, turn];
  const today = defeats.filter((t) => t === turn).length;
  const men = left.reduce((n, u) => n + u.men, 0);
  if (today >= b.defeatsToBreak && men <= b.hugeArmyMen) return null;
  const pct = Math.min(b.scatterMaxPct, earlier.length * b.scatterPctPerDefeat);
  const units = left
    .map((u) => ({ ...u, men: u.men - Math.trunc((u.men * pct) / 100) }))
    .filter((u) => u.men > 0);
  return units.length ? { units, defeats } : null;
}

function retreatTile(world: World, state: GameState, army: ArmyState, from: number): number | null {
  const map = world.map!;
  const zoc = hostileZocLazy(world, state, army.owner);
  const { armyAt, settlementAt } = occupancy(world, state);
  const snow = currentSnow(state);
  const c = army.tile % map.cols;
  const r = Math.floor(army.tile / map.cols);
  const fc = from % map.cols;
  const fr = Math.floor(from / map.cols);
  let best: { tile: number; d: number; open: boolean } | null = null;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if ((dr === 0 && dc === 0) || r + dr < 0 || r + dr >= map.rows) continue;
      const t = tileOf(map, c + dc, r + dr);
      if (armyAt.has(t) || zoc.has(t)) continue;
      const sid = settlementAt.get(t);
      if (sid !== undefined && state.settlements[sid]!.owner !== army.owner) continue;
      if (stepCost(world, snow, c, r, dc, dr) === IMPASSABLE) continue;
      const tcRaw = Math.abs((t % map.cols) - fc);
      const d = Math.max(
        Math.min(tcRaw, map.cols - tcRaw),
        Math.abs(Math.floor(t / map.cols) - fr),
      );
      // Phase 17b (N13): land the army may enter first; trespass only when there is no other way
      // (the turn's end then walks it out).
      const open = landOpen(world, state, army.owner, t);
      if (
        !best ||
        (open && !best.open) ||
        (open === best.open && (d > best.d || (d === best.d && t < best.tile)))
      )
        best = { tile: t, d, open };
    }
  }
  return best?.tile ?? null;
}

/**
 * Owner request (Phase 17a, M6): an army that began or joined a siege this turn may change its mind
 * and storm the walls the same turn, as long as it has not stormed since.
 */
export function mayStormAfterBesieging(
  state: GameState,
  armyId: string,
  cmd: CombatCommand,
): boolean {
  if (cmd.type !== 'AttackSettlement' || !cmd.assault) return false;
  const fresh = state.settlements[cmd.settlementId]?.siege?.fresh;
  return !!fresh && fresh.turn === state.meta.turn && fresh.armies.includes(armyId);
}

function withoutFresh(
  siegeState: NonNullable<SettlementState['siege']>,
): NonNullable<SettlementState['siege']> {
  const rest = { ...siegeState };
  delete rest.fresh;
  return rest;
}

/** The armies that began or joined a siege this turn, with one more. */
function freshWith(
  siegeState: NonNullable<SettlementState['siege']>,
  turn: number,
  armyId: string,
): { turn: number; armies: string[] } {
  const now = siegeState.fresh?.turn === turn ? siegeState.fresh.armies : [];
  return { turn, armies: now.includes(armyId) ? now : [...now, armyId] };
}

function settlementTileOf(world: World, id: string): number | undefined {
  return world.settlementTile[id];
}

export function validateCombatCommand(
  world: World,
  state: GameState,
  cmd: CombatCommand,
): string | null {
  if (!world.map) return 'no map loaded';
  if (cmd.type === 'Sally') {
    const st = state.settlements[cmd.settlementId];
    if (!st) return 'unknown settlement';
    if (st.owner !== cmd.factionId) return 'not your settlement';
    if (!st.siege) return 'the settlement is not besieged';
    if (!besiegerOf(world, state, cmd.settlementId)) return 'the besiegers are gone';
    return canSally(world, state, cmd.settlementId) ? null : 'no garrison to sally with';
  }
  const army = state.armies[cmd.armyId];
  if (!army) return 'unknown army';
  if (army.owner !== cmd.factionId) return 'not your army';
  if (army.movement <= 0 && !mayStormAfterBesieging(state, army.id, cmd))
    return 'no movement left this turn';
  if (cmd.type === 'AttackArmy') {
    const target = state.armies[cmd.targetArmyId];
    if (!target) return 'unknown target army';
    if (!isHostile(state, army.owner, target.owner)) return 'you are not at war with that faction';
    return areAdjacent(world, army.tile, target.tile)
      ? null
      : 'the target is not next to your army';
  }
  const st = state.settlements[cmd.settlementId];
  const tile = settlementTileOf(world, cmd.settlementId);
  if (!st || tile === undefined) return 'unknown settlement';
  if (st.dormant) return 'no one lives there yet';
  if (!isHostile(state, army.owner, st.owner)) return 'you are not at war with that faction';
  if (!areAdjacent(world, army.tile, tile)) return 'the settlement is not next to your army';
  // Owner request (Phase 7): an army of the besieging side may join a siege under way.
  if (
    st.siege &&
    st.siege.armyId !== cmd.armyId &&
    st.siege.by !== army.owner &&
    !alliesOf(state, army.owner).includes(st.siege.by)
  )
    return 'another realm is already besieging it';
  if (cmd.assault) {
    const need = stormNeeds(world, state, army.id, cmd.settlementId);
    if (need && need.turns > 0)
      return `the walls need ${need.needed} siege works and you have ${need.have}: besiege for ${need.turns} more turn${need.turns === 1 ? '' : 's'}, or bring siege engines`;
  }
  return null;
}

/** Whether a besieged town has anyone to sally with: its garrison, or an army inside. */
export function canSally(world: World, state: GameState, settlementId: string): boolean {
  const main = besiegerOf(world, state, settlementId);
  if (!main) return false;
  return (
    state.settlements[settlementId]!.garrison.length > 0 ||
    townBattleArmies(world, state, settlementId, main.id).inside > 0
  );
}

/**
 * The army a sally meets first: the siege's leader, or when it has marched off, fallen or made
 * peace since the last turn's end (which then settles the siege), the first of the siege's other
 * armies still at the walls. Undefined when none is left to sally against.
 */
export function besiegerOf(
  world: World,
  state: GameState,
  settlementId: string,
): ArmyState | undefined {
  const st = state.settlements[settlementId];
  const tile = world.settlementTile[settlementId];
  if (!st?.siege || tile === undefined) return undefined;
  for (const id of siegeIds(st)) {
    const a = state.armies[id];
    if (
      a &&
      a.units.length > 0 &&
      areAdjacent(world, a.tile, tile) &&
      isHostile(state, a.owner, st.owner)
    )
      return a;
  }
  return undefined;
}

interface Applied {
  state: GameState;
  events: CombatEvent[];
}

export type CaptureMode = 'occupy' | 'sack' | 'massacre';

/**
 * Captures a settlement: new owner, army moves in, Occupy or Sack effects (brief §5.9). Owner
 * request (23 December 2026): a massacre sacks the town and kills most of its people.
 */
function capture(
  world: World,
  siege: SiegeRules,
  state: GameState,
  settlementId: string,
  armyId: string,
  mode: CaptureMode,
): Applied {
  const sack = mode !== 'occupy';
  const massacre = mode === 'massacre';
  const army = state.armies[armyId]!;
  const st = state.settlements[settlementId]!;
  const tile = world.settlementTile[settlementId]!;
  const from = st.owner;
  const pacing = state.meta.pacing;
  const date = dateOfTurn(state.meta.turn, pacing, state.meta.startYear);
  const coin = sack ? Math.trunc((st.population * siege.sackCoinPerPopMilli) / 1000) : 0;
  const lostBp = massacre ? siege.massacrePopulationBp : sack ? siege.sackPopulationBp : 0;
  const population = st.population - Math.trunc((st.population * lostBp) / 10000);
  const settled: SettlementState = {
    ...st,
    owner: army.owner,
    independentName: null,
    population: Math.max(1, population),
    buildQueue: [],
    recruitQueue: [],
    garrison: [],
    taxRate: 1,
    siege: null,
    ...(st.monument ? { monument: takenMonument(st, sack) } : {}),
    conquest: {
      turnsLeft: turnsForYears(siege.conquestYears, pacing),
      totalTurns: turnsForYears(siege.conquestYears, pacing),
      orderBp: massacre ? siege.massacreOrderBp : sack ? siege.sackOrderBp : siege.occupyOrderBp,
    },
    ...(massacre
      ? {
          petrified: {
            turnsLeft: turnsForYears(siege.petrifiedYears, pacing),
            orderBp: siege.petrifiedOrderBp,
          },
        }
      : {}),
  };
  const fs = state.factions[army.owner]!;
  const factions = sameKeysAs(
    { ...state.factions, [army.owner]: { ...fs, treasury: fs.treasury + coin } },
    state.factions,
  );
  const culture = world.settlements[settlementId]?.culture ?? '';
  const sackMemory = sack
    ? [
        ...state.sackMemory,
        {
          culture,
          by: army.owner,
          untilYear: date.year + (massacre ? siege.massacreMemoryYears : siege.sackMemoryYears),
        },
      ]
    : state.sackMemory;
  if (settled.monument === undefined) delete settled.monument;
  const monument = settled.monument ? world.monumentAt[settlementId] : undefined;
  return {
    // Phase 19: monuments serve whoever holds their town, at once.
    state: refreshMonuments(world, {
      ...state,
      factions,
      sackMemory,
      // (Speed pass 5: the copy says which town changed, so the lists of every other realm's towns
      // stay the ones they were, and with them what those realms' monuments give.)
      settlements: replacedOne(
        { ...state.settlements, [settlementId]: settled },
        state.settlements,
        settlementId,
      ),
      armies: { ...state.armies, [armyId]: { ...army, tile } },
    }),
    events: [
      {
        type: 'SettlementCaptured',
        settlementId,
        from,
        to: army.owner,
        sacked: sack,
        ...(massacre ? { massacred: true as const } : {}),
        coin,
      },
      ...(monument
        ? [
            {
              type: 'MonumentTaken' as const,
              monument: monument.id,
              settlementId,
              from,
              to: army.owner,
              damaged: sack,
            },
          ]
        : []),
    ],
  };
}

export function record(
  kind: BattleRecord['kind'],
  tile: number,
  attacker: string,
  defender: string,
  attackerArmy: string | null,
  defenderArmy: string | null,
  settlement: string | null,
  aUnits: readonly ArmyUnit[],
  dUnits: readonly ArmyUnit[],
  r: ReturnType<typeof resolveBattle>,
  outcome: BattleRecord['outcome'],
): BattleRecord {
  return {
    type: 'Battle',
    tile,
    attacker,
    defender,
    attackerArmy,
    defenderArmy,
    settlement,
    kind,
    winner: r.winner,
    decisive: r.decisive,
    rounds: r.rounds,
    attackerUnits: aUnits.map((u, i) => ({
      unit: u.unit,
      men: u.men,
      lost: r.attackerLosses[i] ?? 0,
    })),
    defenderUnits: dUnits.map((u, i) => ({
      unit: u.unit,
      men: u.men,
      lost: r.defenderLosses[i] ?? 0,
    })),
    strength: r.strength,
    events: r.events,
    outcome,
  };
}

/**
 * The armies of a siege camp as `commanderId` would find it: the commander, then the siege's
 * leader and joined armies still beside the walls and of the commander's side. They build the
 * siege works; who fights is `townBattleArmies`.
 */
function siegeCamp(
  world: World,
  state: GameState,
  settlementId: string,
  commanderId: string,
): ArmyState[] {
  const st = state.settlements[settlementId];
  const tile = world.settlementTile[settlementId];
  const commander = state.armies[commanderId];
  if (!st || tile === undefined || !commander) return commander ? [commander] : [];
  const others = siegeIds(st)
    .filter((id) => id !== commanderId)
    .map((id) => state.armies[id])
    .filter(
      (a): a is ArmyState =>
        !!a &&
        areAdjacent(world, a.tile, tile) &&
        isHostile(state, a.owner, st.owner) &&
        (a.owner === commander.owner || alliesOf(state, commander.owner).includes(a.owner)),
    );
  return [commander, ...others];
}

/** The armies formally in a town's siege, its leader first. */
function siegeIds(st: SettlementState): string[] {
  return st.siege ? [st.siege.armyId, ...(st.siege.joined ?? [])] : [];
}

/** The two sides of a battle for a town (see `townBattleArmies`). */
export interface TownBattle {
  /** The side outside that wants the town: its main army first, then the others by id. */
  besiegers: ArmyState[];
  /** The town's side: the armies inside the walls first, then those beside the town by id. */
  defenders: ArmyState[];
  /** How many of the defenders (the first ones) stand inside the town. */
  inside: number;
  /**
   * The army that leads the town's side: the one inside; with nobody inside and no garrison, the
   * first one beside the town; null when the garrison fights under its governor.
   */
  lead: ArmyState | null;
}

/**
 * Owner request (January 2027): when a town is attacked or its defenders sally, every army within
 * one tile of it fights, without a limit on their number. On the besiegers' side: armies of the
 * main army's realm and of its allies, if at war with the town's owner. On the town's side: armies
 * of the owner and of its allies, if at war with the main besieger's realm. An army that fits
 * both sides or neither stays out. The garrison always fights and is not listed here.
 */
export function townBattleArmies(
  world: World,
  state: GameState,
  settlementId: string,
  besiegerId: string,
): TownBattle {
  const st = state.settlements[settlementId];
  const tile = world.settlementTile[settlementId];
  const main = state.armies[besiegerId];
  if (!st || tile === undefined || !main)
    return { besiegers: main ? [main] : [], defenders: [], inside: 0, lead: null };
  const map = world.map!;
  const c = tile % map.cols;
  const r = Math.floor(tile / map.cols);
  const byTile = armiesByTile(state.armies);
  const near = new Set<string>();
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (r + dr < 0 || r + dr >= map.rows) continue;
      for (const id of byTile.get(tileOf(map, c + dc, r + dr)) ?? []) near.add(id);
    }
  near.delete(main.id);
  const mainAllies = alliesOf(state, main.owner);
  const townAllies = alliesOf(state, st.owner);
  const besiegers = [main];
  const within: ArmyState[] = [];
  const beside: ArmyState[] = [];
  for (const id of [...near].sort(compareIds)) {
    const a = state.armies[id]!;
    if (a.units.length === 0) continue;
    const forMain =
      (a.owner === main.owner || mainAllies.includes(a.owner)) &&
      isHostile(state, a.owner, st.owner);
    const forTown =
      (a.owner === st.owner || townAllies.includes(a.owner)) &&
      isHostile(state, a.owner, main.owner);
    if (forMain === forTown) continue;
    if (forMain) besiegers.push(a);
    else (a.tile === tile ? within : beside).push(a);
  }
  const defenders = [...within, ...beside];
  return {
    besiegers,
    defenders,
    inside: within.length,
    lead: within[0] ?? (st.garrison.length === 0 ? (beside[0] ?? null) : null),
  };
}

const menOf = (units: readonly { men: number }[]) => units.reduce((t, u) => t + u.men, 0);

/** A town's garrison as units of a battle. */
function garrisonUnits(st: SettlementState): ArmyUnit[] {
  return st.garrison.map((g) => ({ unit: g.unit, men: g.men, exp: 0 }));
}

/**
 * What the walls are worth when `by` storms the town. They help only those behind them: with
 * armies of the town's side fighting outside, the bonus counts for the share of the men who stand
 * inside. 100 (no bonus) when a spy has opened the gates or nobody holds the walls.
 */
export function stormWallPct(
  world: World,
  siege: SiegeRules,
  state: GameState,
  st: SettlementState,
  by: string,
  sides: TownBattle,
): number {
  if (gatesOpenTo(state, st, by)) return 100;
  const full = wallPctOf(world, siege, st);
  const held =
    menOf(st.garrison) +
    sides.defenders.slice(0, sides.inside).reduce((t, a) => t + menOf(a.units), 0);
  const outside = sides.defenders.slice(sides.inside).reduce((t, a) => t + menOf(a.units), 0);
  if (full <= 100 || outside === 0) return full;
  return 100 + Math.trunc(((full - 100) * held) / (held + outside));
}

/** A successful infiltration opens the gates to the spy's realm: no wall bonus. */
function gatesOpenTo(state: GameState, st: SettlementState, by: string): boolean {
  return st.infiltrated?.by === by && st.infiltrated.untilTurn >= state.meta.turn;
}

/** What storming a defended, walled town takes (Phase 17b, N5); null when nothing is needed. */
export interface StormNeeds {
  wallLevel: number;
  /** Siege works the wall level needs. */
  needed: number;
  /** Works built in the siege camp plus those the siege units at the walls count for. */
  have: number;
  /** Works the camp builds each turn. */
  perTurn: number;
  /** Turns of siege before the walls can be stormed (0 when ready now). */
  turns: number;
}

/** Siege works the camp of these armies builds each turn (brief §5.9: by army size and siege units). */
export function siegeWorksPerTurn(
  world: World,
  siege: SiegeRules,
  force: readonly ArmyState[],
): number {
  const units = force.flatMap((a) => a.units);
  const big = units.length >= 8 || units.some((u) => world.units[u.unit]?.tags.includes('siege'));
  return siege.equipmentPerTurn[big ? 1 : 0] ?? 1;
}

/**
 * Phase 17b (owner request N5): walls can't be stormed without siege works: ladders for a
 * palisade, rams for timber, towers for stone, engines for the greatest walls. The camp builds
 * them during the siege; siege units brought to the walls count too. An open gate (a spy's
 * infiltration) or an empty town needs none.
 */
export function stormNeeds(
  world: World,
  state: GameState,
  armyId: string,
  settlementId: string,
): StormNeeds | null {
  const siege = world.siege;
  const st = state.settlements[settlementId];
  const tile = world.settlementTile[settlementId];
  const army = state.armies[armyId];
  if (!st || tile === undefined || !army) return null;
  const wallLevel = Math.max(0, Math.min(siege.wallPct.length - 1, effect(world, st, 'wallLevel')));
  const needed = siege.equipmentNeeded[Math.min(wallLevel, siege.equipmentNeeded.length - 1)] ?? 0;
  if (needed <= 0) return null;
  if (gatesOpenTo(state, st, army.owner)) return null;
  // Only those behind the walls hold them: armies beside the town are fought in the open.
  const sides = townBattleArmies(world, state, settlementId, armyId);
  if (st.garrison.length === 0 && sides.inside === 0) return null;
  // Siege engines and artillery (tag `siege`) and war elephants, which batter gates (owner
  // request, Phase 17b-2), let an army storm sooner; infantry and horse alone must besiege first.
  // Those of every army that would storm count; only the siege camp builds works.
  const engines = sides.besiegers
    .flatMap((a) => a.units)
    .filter((u) => {
      const tags = world.units[u.unit]?.tags ?? [];
      return tags.includes('siege') || tags.includes('elephant');
    }).length;
  const have = (st.siege?.equipment ?? 0) + engines * siege.equipmentPerSiegeUnit;
  const camp = siegeCamp(world, state, settlementId, armyId);
  const perTurn = siegeWorksPerTurn(world, siege, camp);
  const turns = have >= needed ? 0 : Math.ceil((needed - have) / Math.max(1, perTurn));
  return { wallLevel, needed, have, perTurn, turns };
}

/**
 * Owner request (December 2026): who fights a field battle. Besides the attacking army and its
 * target, every army standing next to either of them joins: on the attacker's side the
 * attacker's own armies and its allies' armies that are at war with the defender; on the
 * defender's side the defender's own armies and its allies' armies at war with the attacker.
 * At most `max` join each side, nearest to the battle first (ties by id). Each list starts with
 * the main army.
 */
export function fieldBattleArmies(
  world: World,
  state: GameState,
  attackerId: string,
  defenderId: string,
  max: number,
): { attackers: ArmyState[]; defenders: ArmyState[] } {
  const a = state.armies[attackerId];
  const d = state.armies[defenderId];
  if (!a || !d) return { attackers: a ? [a] : [], defenders: d ? [d] : [] };
  const map = world.map!;
  const cols = map.cols;
  const byTile = armiesByTile(state.armies);
  const near: { id: string; dist: number }[] = [];
  const seen = new Set([a.id, d.id]);
  for (const centre of [a.tile, d.tile]) {
    const c = centre % cols;
    const r = Math.floor(centre / cols);
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        if (r + dr < 0 || r + dr >= map.rows) continue;
        for (const id of byTile.get(tileOf(map, c + dc, r + dr)) ?? []) {
          if (seen.has(id)) continue;
          seen.add(id);
          const t = state.armies[id]!.tile;
          // Distance to the nearer of the two armies, then to the target (ties broken by id).
          const dist =
            Math.min(cheb(cols, t, a.tile), cheb(cols, t, d.tile)) * 10 + cheb(cols, t, d.tile);
          near.push({ id, dist });
        }
      }
  }
  near.sort((x, y) => x.dist - y.dist || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  const aAllies = alliesOf(state, a.owner);
  const dAllies = alliesOf(state, d.owner);
  const attackers = [a];
  const defenders = [d];
  for (const { id } of near) {
    const o = state.armies[id]!;
    if (o.units.length === 0) continue;
    const forA =
      (o.owner === a.owner || aAllies.includes(o.owner)) && isHostile(state, o.owner, d.owner);
    const forD =
      (o.owner === d.owner || dAllies.includes(o.owner)) && isHostile(state, o.owner, a.owner);
    if (forA && !forD && attackers.length <= max) attackers.push(o);
    else if (forD && !forA && defenders.length <= max) defenders.push(o);
  }
  return { attackers, defenders };
}

function cheb(cols: number, a: number, b: number): number {
  const dcRaw = Math.abs((a % cols) - (b % cols));
  return Math.max(
    Math.min(dcRaw, cols - dcRaw),
    Math.abs(Math.floor(a / cols) - Math.floor(b / cols)),
  );
}

/** Splits a side's losses (in unit order) back onto the armies that made it up. */
function splitLosses(armies: readonly ArmyState[], losses: readonly number[]): number[][] {
  let off = 0;
  return armies.map((x) => {
    const part = losses.slice(off, off + x.units.length);
    off += x.units.length;
    return part;
  });
}

/** A winning army keeps its place, less its losses (`s.armies` is a working copy). */
function standFast(
  s: GameState,
  x: ArmyState,
  losses: readonly number[],
  expGain: number,
  change: Partial<ArmyState> = {},
): void {
  const left = applyLosses(x.units, losses, expGain);
  if (!left.length) delete s.armies[x.id];
  else s.armies[x.id] = { ...x, units: left, ...change };
}

/**
 * A beaten army falls back, away from `from`, or is gone when it breaks or has nowhere to go
 * (`s.armies` is a working copy). With `behindWalls` it goes back into the town it came out of.
 * True when it survives.
 */
function fallBack(
  world: World,
  s: GameState,
  x: ArmyState,
  losses: readonly number[],
  from: number,
  behindWalls = false,
): boolean {
  const beaten = afterDefeat(world, s, x, applyLosses(x.units, losses, 0));
  const spot = !beaten
    ? null
    : behindWalls
      ? x.tile
      : retreatTile(world, s, { ...x, units: beaten.units }, from);
  if (!beaten || spot === null) {
    delete s.armies[x.id];
    return false;
  }
  s.armies[x.id] = {
    ...x,
    units: beaten.units,
    defeats: beaten.defeats,
    tile: spot,
    movement: 0,
    plan: undefined,
  };
  return true;
}

/** Lifts every siege led by a beaten army (but not that of `except`, settled by its own battle). */
function liftSieges(s: GameState, losers: readonly ArmyState[], except?: string): GameState {
  const ids = new Set(losers.map((x) => x.id));
  let out = s;
  for (const sid of stableIds(s.settlements)) {
    const st = s.settlements[sid]!;
    if (sid !== except && st.siege && ids.has(st.siege.armyId))
      out = { ...out, settlements: withEntry(out.settlements, sid, { ...st, siege: null }) };
  }
  return out;
}

/** A siege carried on by these of its armies, in order (the first leads); null with none left. */
function siegeOf(
  s: GameState,
  st: SettlementState,
  ids: readonly string[],
): SettlementState['siege'] {
  const cur = st.siege;
  const [lead, ...rest] = ids;
  if (!cur || lead === undefined) return null;
  if (lead === cur.armyId && rest.length === (cur.joined ?? []).length) return cur;
  return { ...cur, armyId: lead, by: s.armies[lead]!.owner, joined: rest };
}

/** The armies besides each side's main one, for the record. */
function joinedOf(
  attackers: readonly ArmyState[],
  attackerMain: string | null,
  defenders: readonly ArmyState[],
  defenderMain: string | null,
): Pick<BattleRecord, 'joined'> {
  const list = (armies: readonly ArmyState[], main: string | null, side: 'attacker' | 'defender') =>
    armies.filter((x) => x.id !== main).map((x) => ({ armyId: x.id, owner: x.owner, side }));
  const joined = [
    ...list(attackers, attackerMain, 'attacker'),
    ...list(defenders, defenderMain, 'defender'),
  ];
  return joined.length ? { joined } : {};
}

/** Both sides of a battle as the resolver takes them, and the army that leads each. */
export interface BattleInputs {
  attacker: BattleSideInput;
  defender: BattleSideInput;
  field: Battlefield;
  /** Null when a garrison leads its side. */
  attackerArmy: string | null;
  defenderArmy: string | null;
}

/** Who fights whom, and where, if this (valid) combat command leads to a battle; null when it does not. */
export function battleInputs(
  world: World,
  siege: SiegeRules,
  state: GameState,
  cmd: CombatCommand,
): BattleInputs | null {
  if (cmd.type === 'AttackArmy') {
    const a = state.armies[cmd.armyId];
    const d = state.armies[cmd.targetArmyId];
    if (!a || !d) return null;
    const relieved = stableIds(state.settlements).find(
      (sid) =>
        state.settlements[sid]!.siege?.armyId === d.id && state.settlements[sid]!.owner === a.owner,
    );
    const garrison = relieved
      ? state.settlements[relieved]!.garrison.map((g) => ({ unit: g.unit, men: g.men, exp: 0 }))
      : [];
    // Armies next to the battle join it (owner request, December 2026).
    const sides = fieldBattleArmies(world, state, a.id, d.id, siege.reinforceMaxArmies);
    const aUnits = [...sides.attackers.flatMap((x) => x.units), ...garrison];
    const dUnits = sides.defenders.flatMap((x) => x.units);
    const aMen = aUnits.reduce((t, u) => t + u.men, 0);
    const dMen = dUnits.reduce((t, u) => t + u.men, 0);
    return {
      attacker: sideOf(
        world,
        state,
        a.owner,
        aUnits,
        fightLead(world, state, a),
        cmd.stance,
        d.tile,
      ),
      defender: sideOf(
        world,
        state,
        d.owner,
        dUnits,
        fightLead(world, state, d),
        aiStance(aMen, dMen),
        d.tile,
      ),
      field: battlefield(world, state, a.tile, d.tile, 100),
      attackerArmy: a.id,
      defenderArmy: d.id,
    };
  }
  if (cmd.type === 'Sally') {
    const st = state.settlements[cmd.settlementId];
    const besieger = besiegerOf(world, state, cmd.settlementId);
    const tile = world.settlementTile[cmd.settlementId];
    if (!st || !besieger || tile === undefined) return null;
    const sides = townBattleArmies(world, state, cmd.settlementId, besieger.id);
    return {
      attacker: sideOf(
        world,
        state,
        st.owner,
        [...garrisonUnits(st), ...sides.defenders.flatMap((x) => x.units)],
        townLead(world, siege, state, st, sides),
        cmd.stance,
        besieger.tile,
      ),
      defender: sideOf(
        world,
        state,
        besieger.owner,
        sides.besiegers.flatMap((x) => x.units),
        fightLead(world, state, besieger),
        aiStance(0, 1),
        besieger.tile,
      ),
      field: battlefield(world, state, tile, besieger.tile, 100),
      attackerArmy: sides.lead?.id ?? null,
      defenderArmy: besieger.id,
    };
  }
  const army = state.armies[cmd.armyId];
  const st = state.settlements[cmd.settlementId];
  const tile = world.settlementTile[cmd.settlementId];
  if (!army || !st || tile === undefined) return null;
  const open = gatesOpenTo(state, st, army.owner);
  if (!open && !cmd.assault && wallPctOf(world, siege, st) > 100) return null;
  const sides = townBattleArmies(world, state, cmd.settlementId, army.id);
  const dUnits = [...garrisonUnits(st), ...sides.defenders.flatMap((x) => x.units)];
  if (dUnits.length === 0) return null;
  const aUnits = sides.besiegers.flatMap((a) => a.units);
  return {
    attacker: sideOf(
      world,
      state,
      army.owner,
      aUnits,
      fightLead(world, state, army),
      cmd.stance,
      tile,
    ),
    defender: sideOf(
      world,
      state,
      st.owner,
      dUnits,
      townLead(world, siege, state, st, sides),
      aiStance(menOf(aUnits), menOf(dUnits)),
      tile,
    ),
    field: battlefield(
      world,
      state,
      army.tile,
      tile,
      stormWallPct(world, siege, state, st, army.owner, sides),
      open ? 0 : effect(world, st, 'wallLevel'),
    ),
    attackerArmy: army.id,
    defenderArmy: sides.lead?.id ?? null,
  };
}

/** Who leads the town's side: the army inside, or the garrison's governor; hunger weighs on it. */
function townLead(
  world: World,
  siege: SiegeRules,
  state: GameState,
  st: SettlementState,
  sides: TownBattle,
): { command: number; morale: number; leaderPct: number } {
  return hungry(
    siege,
    st,
    sides.lead ? fightLead(world, state, sides.lead) : garrisonLead(world, state, st),
  );
}

export function applyCombatCommand(
  world: World,
  siege: SiegeRules,
  state: GameState,
  cmd: CombatCommand,
  /**
   * The caller's batch (see CommandBatch). Speed pass 5: the one town a siege, a sally or a failed
   * storm leaves changed is written into the batch's own copy of the towns: the last thing done to
   * it, when nothing here looks at the towns as they were any more. The armies are always copied.
   */
  batch?: CommandBatch,
): Applied {
  const rules = world.battle;
  if (cmd.type === 'AttackArmy') {
    const a = state.armies[cmd.armyId]!;
    const d = state.armies[cmd.targetArmyId]!;
    // Relief: if the target besieges one of the attacker's settlements, its garrison joins the attack.
    const relieved = stableIds(state.settlements).find(
      (sid) =>
        state.settlements[sid]!.siege?.armyId === d.id && state.settlements[sid]!.owner === a.owner,
    );
    const garrison = relieved
      ? state.settlements[relieved]!.garrison.map((g) => ({ unit: g.unit, men: g.men, exp: 0 }))
      : [];
    // Armies next to the battle fight too (owner request, December 2026).
    const { attackers, defenders } = fieldBattleArmies(
      world,
      state,
      a.id,
      d.id,
      siege.reinforceMaxArmies,
    );
    const armyUnits = attackers.flatMap((x) => x.units);
    const aUnits = [...armyUnits, ...garrison];
    const dUnits = defenders.flatMap((x) => x.units);
    const inp = battleInputs(world, siege, state, cmd)!;
    const r = resolveBattle(rules, inp.attacker, inp.defender, inp.field, state.rng);
    const aWon = r.winner === 'attacker';
    const aLoss = splitLosses(attackers, r.attackerLosses.slice(0, armyUnits.length));
    const dLoss = splitLosses(defenders, r.defenderLosses);
    let s: GameState = { ...state, rng: r.rng, armies: { ...state.armies } };
    if (relieved) {
      const gLosses = r.attackerLosses.slice(armyUnits.length);
      const st = s.settlements[relieved]!;
      s = {
        ...s,
        settlements: withEntry(s.settlements, relieved, {
          ...st,
          garrison: garrisonAfter(st.garrison, gLosses),
        }),
      };
    }
    // The winners stay where they are (the attacking army has spent its move); the beaten armies
    // fall back away from the main winning army, or are destroyed when they have nowhere to go.
    const winners = aWon ? attackers : defenders;
    const losers = aWon ? defenders : attackers;
    const winLoss = aWon ? aLoss : dLoss;
    const loseLoss = aWon ? dLoss : aLoss;
    const winnerTile = aWon ? a.tile : d.tile;
    winners.forEach((x, i) =>
      standFast(
        s,
        x,
        winLoss[i]!,
        siege.experiencePerWin,
        // The attacker keeps the rest of its movement after a win (owner request, Phase 12b).
        x.id === a.id ? { movement: aWon ? movementAfterVictory(world, a) : 0 } : {},
      ),
    );
    let outcome: BattleRecord['outcome'] = 'retreat';
    // Each beaten army falls back in turn (by its place in the battle), so later ones see the
    // tiles taken by earlier ones.
    losers.forEach((x, i) => {
      if (!fallBack(world, s, x, loseLoss[i]!, winnerTile) && i === 0) outcome = 'destroyed';
    });
    s = liftSieges(s, losers);
    const rec = record(
      relieved ? 'relief' : 'field',
      d.tile,
      a.owner,
      d.owner,
      a.id,
      d.id,
      relieved ?? null,
      aUnits,
      dUnits,
      r,
      outcome,
    );
    return { state: s, events: [{ ...rec, ...joinedOf(attackers, a.id, defenders, d.id) }] };
  }

  if (cmd.type === 'Sally') {
    const st = state.settlements[cmd.settlementId]!;
    const besieger = besiegerOf(world, state, cmd.settlementId)!;
    const tile = world.settlementTile[cmd.settlementId]!;
    const gUnits = garrisonUnits(st);
    const { besiegers, defenders, inside } = townBattleArmies(
      world,
      state,
      cmd.settlementId,
      besieger.id,
    );
    const inp = battleInputs(world, siege, state, cmd)!;
    const r = resolveBattle(rules, inp.attacker, inp.defender, inp.field, state.rng);
    const gWon = r.winner === 'attacker';
    const tLoss = splitLosses(defenders, r.attackerLosses.slice(gUnits.length));
    const bLoss = splitLosses(besiegers, r.defenderLosses);
    let s: GameState = { ...state, rng: r.rng, armies: { ...state.armies } };
    let outcome: BattleRecord['outcome'] = 'held';
    let carryOn = siegeIds(st);
    if (gWon) {
      defenders.forEach((x, i) => standFast(s, x, tLoss[i]!, siege.experiencePerWin));
      outcome = 'retreat';
      besiegers.forEach((x, i) => {
        if (!fallBack(world, s, x, bLoss[i]!, tile) && i === 0) outcome = 'destroyed';
      });
      // The siege is broken, unless an army of it that was no part of this battle still stands.
      const beaten = new Set(besiegers.map((x) => x.id));
      carryOn = carryOn.filter((id) => {
        const a = s.armies[id];
        return (
          !!a &&
          !beaten.has(id) &&
          areAdjacent(world, a.tile, tile) &&
          isHostile(s, a.owner, st.owner)
        );
      });
    } else {
      besiegers.forEach((x, i) => standFast(s, x, bLoss[i]!, siege.experiencePerWin));
      // An army that came out of the town goes back in with the garrison; the others fall back.
      defenders.forEach((x, i) => fallBack(world, s, x, tLoss[i]!, besieger.tile, i < inside));
      carryOn = carryOn.filter((id) => s.armies[id]);
    }
    s = liftSieges(s, gWon ? besiegers : defenders, cmd.settlementId);
    const after = {
      ...st,
      garrison: garrisonAfter(st.garrison, r.attackerLosses),
      siege: siegeOf(s, st, carryOn),
    };
    s = { ...s, settlements: withEntry(s.settlements, cmd.settlementId, after, batch) };
    return {
      state: s,
      events: [
        {
          ...record(
            'sally',
            besieger.tile,
            st.owner,
            besieger.owner,
            inp.attackerArmy,
            besieger.id,
            cmd.settlementId,
            [...gUnits, ...defenders.flatMap((x) => x.units)],
            besiegers.flatMap((x) => x.units),
            r,
            outcome,
          ),
          ...joinedOf(defenders, inp.attackerArmy, besiegers, besieger.id),
        },
      ],
    };
  }

  // AttackSettlement
  const army = state.armies[cmd.armyId]!;
  const st = state.settlements[cmd.settlementId]!;
  const tile = world.settlementTile[cmd.settlementId]!;
  const walled = !gatesOpenTo(state, st, army.owner) && wallPctOf(world, siege, st) > 100;
  if (walled && !cmd.assault) {
    if (st.siege) {
      // Join the siege under way (owner request, Phase 7).
      const joined =
        st.siege.armyId === army.id || (st.siege.joined ?? []).includes(army.id)
          ? (st.siege.joined ?? [])
          : [...(st.siege.joined ?? []), army.id];
      const besieged: SettlementState = {
        ...st,
        siege: { ...st.siege, joined, fresh: freshWith(st.siege, state.meta.turn, army.id) },
      };
      return {
        state: {
          ...state,
          settlements: withEntry(state.settlements, cmd.settlementId, besieged, batch),
          armies: withEntry(state.armies, army.id, { ...army, movement: 0 }),
        },
        events:
          joined.length > (st.siege.joined ?? []).length
            ? [
                {
                  type: 'SiegeJoined',
                  settlementId: cmd.settlementId,
                  by: army.owner,
                  armyId: army.id,
                },
              ]
            : [],
      };
    }
    const supplies = siegeStores(world, siege, st, state.meta.pacing);
    const settled: SettlementState = {
      ...st,
      siege: {
        armyId: army.id,
        by: army.owner,
        suppliesLeft: supplies,
        equipment: 0,
        fresh: { turn: state.meta.turn, armies: [army.id] },
      },
    };
    return {
      state: {
        ...state,
        settlements: withEntry(state.settlements, cmd.settlementId, settled, batch),
        armies: withEntry(state.armies, army.id, { ...army, movement: 0 }),
      },
      events: [
        { type: 'SiegeBegun', settlementId: cmd.settlementId, by: army.owner, owner: st.owner },
      ],
    };
  }
  // The garrison, and every army of either side within a tile of the town (owner request, January
  // 2027), whether or not it is walled or besieged.
  const { besiegers, defenders, inside } = townBattleArmies(
    world,
    state,
    cmd.settlementId,
    army.id,
  );
  const gUnits = garrisonUnits(st);
  const dUnits = [...gUnits, ...defenders.flatMap((x) => x.units)];
  // Nobody holds the walls when the only defenders stand beside the town.
  const kind: BattleRecord['kind'] =
    walled && (gUnits.length > 0 || inside > 0) ? 'assault' : 'field';
  if (dUnits.length === 0) {
    const s: GameState = { ...state, armies: { ...state.armies } };
    s.armies[army.id] = { ...army, movement: movementAfterVictory(world, army) };
    return takeTown(world, siege, s, cmd.settlementId, army.id, cmd.onCapture);
  }
  const inp = battleInputs(world, siege, state, cmd)!;
  const r = resolveBattle(rules, inp.attacker, inp.defender, inp.field, state.rng);
  let s: GameState = { ...state, rng: r.rng, armies: { ...state.armies } };
  const aWon = r.winner === 'attacker';
  // Losses fall on each army in turn, in the order the sides were drawn up.
  const aLoss = splitLosses(besiegers, r.attackerLosses);
  const dLoss = splitLosses(defenders, r.defenderLosses.slice(gUnits.length));
  const garrison = garrisonAfter(st.garrison, r.defenderLosses);
  const fought = (outcome: BattleRecord['outcome']): BattleRecord => ({
    ...record(
      kind,
      tile,
      army.owner,
      st.owner,
      army.id,
      inp.defenderArmy,
      cmd.settlementId,
      besiegers.flatMap((x) => x.units),
      dUnits,
      r,
      outcome,
    ),
    ...joinedOf(besiegers, army.id, defenders, inp.defenderArmy),
  });
  if (aWon) {
    // Storming is a turn's work for the besiegers; armies that only came up keep their movement.
    const camp = new Set(siegeIds(st));
    besiegers.forEach((x, i) =>
      standFast(
        s,
        x,
        aLoss[i]!,
        siege.experiencePerWin,
        x.id === army.id
          ? { movement: movementAfterVictory(world, army) }
          : camp.has(x.id)
            ? { movement: 0 }
            : {},
      ),
    );
    const taker = takerOf(s, besiegers);
    if (taker) {
      // Those inside are lost with the town; those beside it fall back from it.
      for (const x of defenders.slice(0, inside)) delete s.armies[x.id];
      // (Whoever goes in for a commander that fell stays there: its turn and its march are over.)
      if (taker.id !== army.id)
        s.armies[taker.id] = { ...s.armies[taker.id]!, movement: 0, plan: undefined };
      // An ally's army that has to take the town never sacks it on the commander's word.
      const mode = taker.owner === army.owner ? cmd.onCapture : 'occupy';
      const cap = takeTown(world, siege, s, cmd.settlementId, taker.id, mode);
      s = cap.state;
      if (defenders.length > inside) {
        s = { ...s, armies: { ...s.armies } };
        defenders.forEach((x, i) => {
          if (i >= inside) fallBack(world, s, x, dLoss[i]!, tile);
        });
      }
      s = liftSieges(s, defenders, cmd.settlementId);
      return { state: s, events: [fought('captured-settlement'), ...cap.events] };
    }
  }
  // Held (or won by attackers of whom nobody is left to go in): the beaten fall back.
  if (aWon) defenders.forEach((x, i) => fallBack(world, s, x, dLoss[i]!, tile, i < inside));
  else {
    defenders.forEach((x, i) => standFast(s, x, dLoss[i]!, siege.experiencePerWin));
    besiegers.forEach((x, i) => fallBack(world, s, x, aLoss[i]!, tile));
  }
  s = liftSieges(s, aWon ? defenders : besiegers, cmd.settlementId);
  // The siege ends at once when none of its armies is left; the turn's end lifts it when those
  // that are left have been driven from the walls.
  const going = siegeOf(
    s,
    st,
    siegeIds(st).filter((id) => s.armies[id]),
  );
  const held: SettlementState = {
    ...st,
    garrison,
    // A storm uses up the change of mind (Phase 17a, M6): no second storm this turn.
    siege: going ? withoutFresh(going) : null,
  };
  s = { ...s, settlements: withEntry(s.settlements, cmd.settlementId, held, batch) };
  return { state: s, events: [fought('held')] };
}

/**
 * The army that goes into a stormed town: the commander's; if it was wiped out, another of its
 * realm, then an ally's (of a realm that still exists).
 */
function takerOf(s: GameState, besiegers: readonly ArmyState[]): ArmyState | undefined {
  const main = besiegers[0]!;
  const left = besiegers.filter((x) => s.armies[x.id] && s.factions[x.owner]);
  return left.find((x) => x.id === main.id) ?? left.find((x) => x.owner === main.owner) ?? left[0];
}

/** `capture`; an army that stood in the town and took no side makes room, unharmed. */
function takeTown(
  world: World,
  siege: SiegeRules,
  s: GameState,
  settlementId: string,
  armyId: string,
  mode: CaptureMode,
): Applied {
  const tile = world.settlementTile[settlementId]!;
  const bystanders = sortedIds(s.armies).filter((id) => s.armies[id]!.tile === tile);
  const cap = capture(world, siege, s, settlementId, armyId, mode);
  return bystanders.length ? { ...cap, state: marchOut(world, cap.state, tile, bystanders) } : cap;
}

/**
 * End-of-turn siege upkeep: lift sieges whose army left or died, build
 * equipment, use up supplies and starve the garrison when they run out.
 */
export function resolveSieges(world: World, siege: SiegeRules, state: GameState): Applied {
  const events: CombatEvent[] = [];
  let s = state;
  // Speed pass 5: one working copy of the towns for all the sieges (each one copied all 1,516
  // towns once or twice), written into in place. Later sieges read it, so they see what earlier
  // ones changed. A surrender leaves a state of its own: the next change copies that one.
  let towns: Record<string, SettlementState> | null = null;
  const setTown = (sid: string, town: SettlementState) => {
    if (!towns) {
      towns = sameKeysAs({ ...s.settlements }, s.settlements);
      s = { ...s, settlements: towns };
    }
    towns[sid] = town;
  };
  // The armies by the tile they stand on, listed once; a surrender moves armies, so it is dropped
  // then. (Listed here with `sortedIds`: the turn hands in its working army list, which a
  // remembered lookup would seal.)
  let standing: Map<number, string[]> | null = null;
  const armiesOn = (tile: number): readonly string[] => {
    if (!standing) {
      standing = new Map();
      for (const id of sortedIds(s.armies)) {
        const at = s.armies[id]!.tile;
        const list = standing.get(at);
        if (list) list.push(id);
        else standing.set(at, [id]);
      }
    }
    return standing.get(tile) ?? [];
  };
  for (const sid of stableIds(state.settlements)) {
    const st = s.settlements[sid]!;
    if (!st.siege) continue;
    const tile = world.settlementTile[sid];
    // Joined armies that left or fell drop out; if the leader is gone, the first joined army leads.
    const still = (id: string) => {
      const a = s.armies[id];
      return (
        !!a &&
        tile !== undefined &&
        areAdjacent(world, a.tile, tile) &&
        isHostile(s, a.owner, st.owner)
      );
    };
    const joined = (st.siege.joined ?? []).filter(still);
    let cur = st.siege;
    if (!still(cur.armyId) && joined.length) {
      const [lead, ...rest] = joined;
      cur = { ...cur, armyId: lead!, by: s.armies[lead!]!.owner, joined: rest };
    } else if (joined.length !== (cur.joined ?? []).length) cur = { ...cur, joined };
    const army = s.armies[cur.armyId];
    if (
      !army ||
      tile === undefined ||
      !areAdjacent(world, army.tile, tile) ||
      army.owner !== cur.by ||
      !isHostile(s, army.owner, st.owner)
    ) {
      setTown(sid, { ...st, siege: null });
      events.push({ type: 'SiegeLifted', settlementId: sid, by: cur.by });
      continue;
    }
    const force = [army, ...(cur.joined ?? []).map((id) => s.armies[id]!).filter(Boolean)];
    const equipment = cur.equipment + siegeWorksPerTurn(world, siege, force);
    // Phase 17b (N4): the garrison and any of the owner's armies sheltering inside share the stores.
    const inside = armiesOn(tile).filter((id) => s.armies[id]!.owner === st.owner);
    let garrison = st.garrison;
    let suppliesLeft = cur.suppliesLeft;
    let hunger = cur.hunger ?? 0;
    let armies = s.armies;
    if (suppliesLeft > 0)
      suppliesLeft = Math.max(0, suppliesLeft - 1 - inside.length * siege.insideArmyUse);
    else {
      hunger++;
      let lost = 0;
      const starve = <T extends { men: number }>(list: readonly T[]): T[] =>
        list
          .map((g) => {
            const k = Math.max(1, Math.trunc((g.men * siege.starvationBp) / 10000));
            lost += Math.min(k, g.men);
            return { ...g, men: g.men - k };
          })
          .filter((g) => g.men > 0);
      garrison = starve(st.garrison);
      for (const id of [...inside].sort())
        armies = { ...armies, [id]: { ...armies[id]!, units: starve(armies[id]!.units) } };
      events.push({ type: 'Starvation', settlementId: sid, owner: st.owner, lost, hunger });
    }
    setTown(sid, {
      ...st,
      garrison,
      siege: { ...cur, equipment, suppliesLeft, ...(hunger ? { hunger } : {}) },
    });
    if (armies !== s.armies) s = { ...s, armies };
    if (hunger >= siege.surrenderAfterTurns) {
      // A besieger whose dynasty has died out has no realm to take the town for (`destroyFaction`):
      // the first allied army in the siege does, or else the siege ends.
      const taker = [cur.armyId, ...(cur.joined ?? [])].find(
        (id) => s.factions[s.armies[id]!.owner],
      );
      if (taker === undefined) {
        setTown(sid, { ...s.settlements[sid]!, siege: null });
        events.push({ type: 'SiegeLifted', settlementId: sid, by: cur.by });
        continue;
      }
      const done = surrender(world, siege, s, sid, taker, inside);
      s = done.state;
      towns = null;
      standing = null;
      events.push(...done.events);
    }
  }
  return { state: s, events };
}

/**
 * Phase 17b (N4): turns of food a town holds when a siege begins: a base, more for farms and
 * granaries (its farming bonus), less for a big town's many mouths. At least one turn.
 */
export function siegeStores(
  world: World,
  siege: SiegeRules,
  st: SettlementState,
  pacing: Pacing,
): number {
  const farm = Math.max(0, effect(world, st, 'farmBp'));
  const tiers = siege.storesLessPctByTier;
  const less = tiers[Math.max(0, Math.min(tiers.length - 1, st.tier))] ?? 0;
  // Phase 17d: turns of a year and a half hold two thirds as many turns of food.
  if (pacing === '18m') {
    const hundredths =
      siege.supplyYears * 100 + Math.trunc((farm * 100) / siege.storeFarmBpPerYear) - less;
    return Math.max(1, Math.trunc((hundredths * 2) / 300));
  }
  return Math.max(
    1,
    siege.supplyYears * pacing +
      Math.trunc((farm * pacing) / siege.storeFarmBpPerYear) -
      Math.trunc((less * pacing) / 100),
  );
}

/**
 * Phase 17b (N4): a starving town opens its gates. The besieger occupies it (never sacks); the
 * owner's armies inside march out under terms to the nearest ground they may stand on, or go
 * home if there is none. No one is harmed.
 */
function surrender(
  world: World,
  siege: SiegeRules,
  state: GameState,
  settlementId: string,
  armyId: string,
  inside: readonly string[],
): Applied {
  const from = state.settlements[settlementId]!.owner;
  const taken = capture(world, siege, state, settlementId, armyId, 'occupy');
  const s = marchOut(world, taken.state, world.settlementTile[settlementId]!, [...inside].sort());
  return {
    state: s,
    events: [
      { type: 'Surrendered', settlementId, from, to: s.armies[armyId]!.owner },
      ...taken.events,
    ],
  };
}

/** Armies leave a town's square unharmed for the nearest ground they may stand on, or go home. */
function marchOut(world: World, state: GameState, tile: number, ids: readonly string[]): GameState {
  let s = state;
  const used = new Set(sortedIds(s.armies).map((id) => s.armies[id]!.tile));
  for (const id of ids) {
    const a = s.armies[id]!;
    const foreignTown = (t: number) =>
      settlementsOn(world, t).some((sid) => s.settlements[sid]!.owner !== a.owner);
    const to = nearestOpenTile(world, s, a.owner, tile, used, foreignTown);
    const armies = { ...s.armies };
    if (to === null) delete armies[id];
    else {
      used.add(to);
      const moved = { ...a, tile: to };
      delete moved.plan;
      armies[id] = moved;
    }
    s = { ...s, armies };
  }
  return s;
}
