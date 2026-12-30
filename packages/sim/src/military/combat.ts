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
import { replacedOne, sameKeysAs, sortedIds, stableIds } from '../util/sortedIds.ts';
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
  /** Armies that joined from next to the battle (owner request, December 2026). */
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
    if (st.garrison.length === 0) return 'no garrison to sally with';
    return state.armies[st.siege.armyId] ? null : 'the besiegers are gone';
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

/** Who fights whom, and where, if this (valid) combat command leads to a battle; null when it does not. */

/**
 * Owner request (Phase 7): the armies besieging a settlement that storm it together with the
 * commanding army — the siege's leader and joined armies, still beside the walls, of the same
 * side (the commander's realm or its allies at war with the defender). The commander comes first.
 */
export function stormingArmies(
  world: World,
  state: GameState,
  settlementId: string,
  commanderId: string,
): ArmyState[] {
  const st = state.settlements[settlementId];
  const tile = world.settlementTile[settlementId];
  const commander = state.armies[commanderId];
  if (!st || tile === undefined || !commander) return commander ? [commander] : [];
  const ids = st.siege ? [st.siege.armyId, ...(st.siege.joined ?? [])] : [];
  const others = ids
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
  if (st.infiltrated?.by === army.owner && st.infiltrated.untilTurn >= state.meta.turn) return null;
  const defended =
    st.garrison.length > 0 ||
    (armiesByTile(state.armies).get(tile) ?? []).some(
      (id) => state.armies[id]!.owner !== army.owner,
    );
  if (!defended) return null;
  const force = stormingArmies(world, state, settlementId, armyId);
  // Siege engines and artillery (tag `siege`) and war elephants, which batter gates (owner
  // request, Phase 17b-2), let an army storm sooner; infantry and horse alone must besiege first.
  const engines = force
    .flatMap((a) => a.units)
    .filter((u) => {
      const tags = world.units[u.unit]?.tags ?? [];
      return tags.includes('siege') || tags.includes('elephant');
    }).length;
  const have = (st.siege?.equipment ?? 0) + engines * siege.equipmentPerSiegeUnit;
  const perTurn = siegeWorksPerTurn(world, siege, force);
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

export function battleInputs(
  world: World,
  siege: SiegeRules,
  state: GameState,
  cmd: CombatCommand,
): { attacker: BattleSideInput; defender: BattleSideInput; field: Battlefield } | null {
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
    };
  }
  if (cmd.type === 'Sally') {
    const st = state.settlements[cmd.settlementId];
    const besieger = st?.siege ? state.armies[st.siege.armyId] : undefined;
    const tile = world.settlementTile[cmd.settlementId];
    if (!st || !besieger || tile === undefined) return null;
    const gUnits = st.garrison.map((g) => ({ unit: g.unit, men: g.men, exp: 0 }));
    return {
      attacker: sideOf(
        world,
        state,
        st.owner,
        gUnits,
        hungry(siege, st, garrisonLead(world, state, st)),
        cmd.stance,
        besieger.tile,
      ),
      defender: sideOf(
        world,
        state,
        besieger.owner,
        besieger.units,
        fightLead(world, state, besieger),
        aiStance(0, 1),
        besieger.tile,
      ),
      field: battlefield(world, state, tile, besieger.tile, 100),
    };
  }
  const army = state.armies[cmd.armyId];
  const st = state.settlements[cmd.settlementId];
  const tile = world.settlementTile[cmd.settlementId];
  if (!army || !st || tile === undefined) return null;
  // A successful infiltration opens the gates to the spy's faction: no wall bonus.
  const open = st.infiltrated?.by === army.owner && st.infiltrated.untilTurn >= state.meta.turn;
  const wallPct = open ? 100 : wallPctOf(world, siege, st);
  if (wallPct > 100 && !cmd.assault) return null;
  const { armyAt } = occupancy(world, state);
  const inside = armyAt.get(tile);
  const insideArmy = inside ? state.armies[inside]! : null;
  const gUnits = st.garrison.map((g) => ({ unit: g.unit, men: g.men, exp: 0 }));
  const dUnits = [...gUnits, ...(insideArmy?.units ?? [])];
  if (dUnits.length === 0) return null;
  // Every besieging army beside the walls storms together (owner request, Phase 7).
  const together = stormingArmies(world, state, cmd.settlementId, army.id);
  const aUnits = together.flatMap((a) => a.units);
  const aMen = aUnits.reduce((t, u) => t + u.men, 0);
  const dMen = dUnits.reduce((t, u) => t + u.men, 0);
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
      hungry(
        siege,
        st,
        insideArmy ? fightLead(world, state, insideArmy) : garrisonLead(world, state, st),
      ),
      aiStance(aMen, dMen),
      tile,
    ),
    field: battlefield(
      world,
      state,
      army.tile,
      tile,
      wallPct,
      open ? 0 : effect(world, st, 'wallLevel'),
    ),
  };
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
    winners.forEach((x, i) => {
      const left = applyLosses(x.units, winLoss[i]!, siege.experiencePerWin);
      if (!left.length) delete s.armies[x.id];
      else
        s.armies[x.id] = {
          ...x,
          units: left,
          // The attacker keeps the rest of its movement after a win (owner request, Phase 12b).
          ...(x.id === a.id ? { movement: aWon ? movementAfterVictory(world, a) : 0 } : {}),
        };
    });
    let outcome: BattleRecord['outcome'] = 'retreat';
    // Each beaten army falls back in turn (by its place in the battle), so later ones see the
    // tiles taken by earlier ones.
    losers.forEach((x, i) => {
      const beaten = afterDefeat(world, s, x, applyLosses(x.units, loseLoss[i]!, 0));
      if (!beaten) {
        delete s.armies[x.id];
        if (i === 0) outcome = 'destroyed';
        return;
      }
      const spot = retreatTile(world, s, { ...x, units: beaten.units }, winnerTile);
      if (spot === null) {
        delete s.armies[x.id];
        if (i === 0) outcome = 'destroyed';
      } else
        s.armies[x.id] = {
          ...x,
          units: beaten.units,
          defeats: beaten.defeats,
          tile: spot,
          movement: 0,
          plan: undefined,
        };
    });
    // Lift any siege held by a beaten army.
    for (const loser of losers) {
      for (const sid of stableIds(s.settlements)) {
        if (s.settlements[sid]!.siege?.armyId === loser.id)
          s = {
            ...s,
            settlements: withEntry(s.settlements, sid, { ...s.settlements[sid]!, siege: null }),
          };
      }
    }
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
    const joined = [
      ...attackers
        .slice(1)
        .map((x) => ({ armyId: x.id, owner: x.owner, side: 'attacker' as const })),
      ...defenders
        .slice(1)
        .map((x) => ({ armyId: x.id, owner: x.owner, side: 'defender' as const })),
    ];
    return { state: s, events: [joined.length ? { ...rec, joined } : rec] };
  }

  if (cmd.type === 'Sally') {
    const st = state.settlements[cmd.settlementId]!;
    const besieger = state.armies[st.siege!.armyId]!;
    const tile = world.settlementTile[cmd.settlementId]!;
    const gUnits = st.garrison.map((g) => ({ unit: g.unit, men: g.men, exp: 0 }));
    const inp = battleInputs(world, siege, state, cmd)!;
    const r = resolveBattle(rules, inp.attacker, inp.defender, inp.field, state.rng);
    const gWon = r.winner === 'attacker';
    const newG = garrisonAfter(st.garrison, r.attackerLosses);
    const newB = applyLosses(besieger.units, r.defenderLosses, gWon ? 0 : siege.experiencePerWin);
    let s: GameState = { ...state, rng: r.rng, armies: { ...state.armies } };
    let outcome: BattleRecord['outcome'] = 'held';
    if (gWon) {
      const beaten = afterDefeat(world, s, besieger, newB);
      const spot = beaten
        ? retreatTile(world, s, { ...besieger, units: beaten.units }, tile)
        : null;
      if (spot === null || !beaten) {
        delete s.armies[besieger.id];
        outcome = 'destroyed';
      } else {
        s.armies[besieger.id] = {
          ...besieger,
          units: beaten.units,
          defeats: beaten.defeats,
          tile: spot,
          movement: 0,
          plan: undefined,
        };
        outcome = 'retreat';
      }
    } else s.armies[besieger.id] = { ...besieger, units: newB };
    const after = { ...st, garrison: newG, siege: gWon ? null : st.siege };
    s = { ...s, settlements: withEntry(s.settlements, cmd.settlementId, after, batch) };
    return {
      state: s,
      events: [
        record(
          'sally',
          besieger.tile,
          st.owner,
          besieger.owner,
          null,
          besieger.id,
          cmd.settlementId,
          gUnits,
          besieger.units,
          r,
          outcome,
        ),
      ],
    };
  }

  // AttackSettlement
  const army = state.armies[cmd.armyId]!;
  const st = state.settlements[cmd.settlementId]!;
  const tile = world.settlementTile[cmd.settlementId]!;
  const gatesOpen =
    st.infiltrated?.by === army.owner && st.infiltrated.untilTurn >= state.meta.turn;
  const wallPct = gatesOpen ? 100 : wallPctOf(world, siege, st);
  const walled = wallPct > 100;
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
  // Defenders: the garrison plus any army of the owner standing in the settlement.
  const { armyAt } = occupancy(world, state);
  const inside = armyAt.get(tile);
  const insideArmy = inside ? state.armies[inside]! : null;
  const gUnits = st.garrison.map((g) => ({ unit: g.unit, men: g.men, exp: 0 }));
  const dUnits = [...gUnits, ...(insideArmy?.units ?? [])];
  const kind: BattleRecord['kind'] = walled ? 'assault' : 'field';
  let s: GameState = { ...state, armies: { ...state.armies } };
  if (dUnits.length === 0) {
    s.armies[army.id] = { ...army, movement: movementAfterVictory(world, army) };
    const cap = capture(world, siege, s, cmd.settlementId, army.id, cmd.onCapture);
    return { state: cap.state, events: cap.events };
  }
  const inp = battleInputs(world, siege, s, cmd)!;
  const r = resolveBattle(rules, inp.attacker, inp.defender, inp.field, s.rng);
  s = { ...s, rng: r.rng };
  const aWon = r.winner === 'attacker';
  // Losses fall on each storming army in turn (the commander's units come first).
  const together = stormingArmies(world, state, cmd.settlementId, army.id);
  let offset = 0;
  const lossesOf = (a: ArmyState) => {
    const part = r.attackerLosses.slice(offset, offset + a.units.length);
    offset += a.units.length;
    return part;
  };
  const newA = applyLosses(army.units, lossesOf(army), aWon ? siege.experiencePerWin : 0);
  for (const other of together.slice(1)) {
    const left = applyLosses(other.units, lossesOf(other), aWon ? siege.experiencePerWin : 0);
    if (!left.length) delete s.armies[other.id];
    else if (aWon) s.armies[other.id] = { ...other, units: left, movement: 0 };
    else {
      const beaten = afterDefeat(world, s, other, left);
      const spot = beaten ? retreatTile(world, s, { ...other, units: beaten.units }, tile) : null;
      if (spot === null || !beaten) delete s.armies[other.id];
      else
        s.armies[other.id] = {
          ...other,
          units: beaten.units,
          defeats: beaten.defeats,
          tile: spot,
          movement: 0,
          plan: undefined,
        };
    }
  }
  const gLoss = r.defenderLosses.slice(0, gUnits.length);
  const iLoss = r.defenderLosses.slice(gUnits.length);
  const newG = garrisonAfter(st.garrison, gLoss);
  const newI = insideArmy
    ? applyLosses(insideArmy.units, iLoss, aWon ? 0 : siege.experiencePerWin)
    : [];
  if (newA.length)
    s.armies[army.id] = {
      ...army,
      units: newA,
      movement: aWon ? movementAfterVictory(world, army) : 0,
    };
  else delete s.armies[army.id];
  if (insideArmy) {
    if (aWon || !newI.length) delete s.armies[insideArmy.id];
    else s.armies[insideArmy.id] = { ...insideArmy, units: newI };
  }
  if (aWon && newA.length) {
    // (Speed pass 5: the garrison is gone in the captured town's new record; it used to be taken
    // out in a copy of all the towns of its own first.)
    const cap = capture(world, siege, s, cmd.settlementId, army.id, cmd.onCapture);
    return {
      state: cap.state,
      events: [
        record(
          kind,
          tile,
          army.owner,
          st.owner,
          army.id,
          inside ?? null,
          cmd.settlementId,
          army.units,
          dUnits,
          r,
          'captured-settlement',
        ),
        ...cap.events,
      ],
    };
  }
  // Phase 17b (N9): a beaten storming army may break; if it does, the siege ends with it.
  const beaten = newA.length ? afterDefeat(world, s, army, newA) : null;
  const held: SettlementState = {
    ...st,
    garrison: newG,
    // A storm uses up the change of mind (Phase 17a, M6): no second storm this turn.
    siege: beaten && st.siege ? withoutFresh(st.siege) : null,
  };
  s = { ...s, settlements: withEntry(s.settlements, cmd.settlementId, held, batch) };
  if (!beaten) delete s.armies[army.id];
  else {
    const spot = retreatTile(world, s, { ...army, units: beaten.units }, tile);
    if (spot === null) delete s.armies[army.id];
    else
      s.armies[army.id] = {
        ...army,
        units: beaten.units,
        defeats: beaten.defeats,
        tile: spot,
        movement: 0,
        plan: undefined,
      };
  }
  return {
    state: s,
    events: [
      record(
        kind,
        tile,
        army.owner,
        st.owner,
        army.id,
        inside ?? null,
        cmd.settlementId,
        army.units,
        dUnits,
        r,
        'held',
      ),
    ],
  };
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
  let s = taken.state;
  const tile = world.settlementTile[settlementId]!;
  const used = new Set(sortedIds(s.armies).map((id) => s.armies[id]!.tile));
  for (const id of [...inside].sort()) {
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
  return {
    state: s,
    events: [
      { type: 'Surrendered', settlementId, from, to: s.armies[armyId]!.owner },
      ...taken.events,
    ],
  };
}
