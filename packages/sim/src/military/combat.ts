/**
 * Battles, sieges and capture on the map (brief §5.8 retreat, §5.9 sieges,
 * §6 resolver). Every function is pure and draws randomness from state.rng.
 */
import { z } from 'zod';
import { dateOfTurn } from '../calendar.ts';
import type { Balance } from '../data/schemas.ts';
import type { World } from '../economy/world.ts';
import { effect } from '../economy/formulas.ts';
import type { GameState, SettlementState } from '../state.ts';
import { leadershipOf } from '../characters/posts.ts';
import { activeSanctionedWarAgainst } from '../religion/religion.ts';
import { stableIds } from '../util/sortedIds.ts';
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
} from './movement.ts';
import type { ArmyState, ArmyUnit } from './state.ts';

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
    onCapture: z.enum(['occupy', 'sack']),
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
  occupyOrderBp: number;
  sackOrderBp: number;
  conquestYears: number;
  sackCoinPerPopMilli: number;
  sackPopulationBp: number;
  sackMemoryYears: number;
  experiencePerWin: number;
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
    occupyOrderBp: v('capture.occupyOrderBp') as number,
    sackOrderBp: v('capture.sackOrderBp') as number,
    conquestYears: v('capture.conquestYears') as number,
    sackCoinPerPopMilli: v('capture.sackCoinPerPopMilli') as number,
    sackPopulationBp: v('capture.sackPopulationBp') as number,
    sackMemoryYears: v('capture.sackMemoryYears') as number,
    experiencePerWin: v('battle.experiencePerWin') as number,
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
  kind: 'field' | 'assault' | 'sally' | 'relief';
  winner: 'attacker' | 'defender';
  decisive: boolean;
  rounds: number;
  attackerUnits: { unit: string; men: number; lost: number }[];
  defenderUnits: { unit: string; men: number; lost: number }[];
  strength: { attacker: number; defender: number }[];
  events: BattleEvent[];
  /** What happened afterwards. */
  outcome: 'retreat' | 'destroyed' | 'captured-settlement' | 'held' | 'siege-begun';
}

export type CombatEvent =
  | BattleRecord
  | { type: 'SiegeBegun'; settlementId: string; by: string; owner: string }
  | { type: 'SiegeJoined'; settlementId: string; by: string; armyId: string }
  | { type: 'SiegeLifted'; settlementId: string; by: string }
  | { type: 'Starvation'; settlementId: string; owner: string; lost: number }
  | {
      type: 'SettlementCaptured';
      settlementId: string;
      from: string;
      to: string;
      sacked: boolean;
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

function battlefield(world: World, from: number, to: number, wallPct: number): Battlefield {
  const map = world.map!;
  const cols = map.cols;
  const fc = from % cols;
  const fr = Math.floor(from / cols);
  const dcRaw = (to % cols) - fc;
  const dc = dcRaw > 1 ? -1 : dcRaw < -1 ? 1 : dcRaw;
  const dr = Math.floor(to / cols) - fr;
  return {
    terrain: map.terrainKeys[map.terrain[to]!] ?? 'plains',
    riverCrossing: crossesRiver(map, fc, fr, dc, dr),
    wallPct,
  };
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
function retreatTile(world: World, state: GameState, army: ArmyState, from: number): number | null {
  const map = world.map!;
  const zoc = hostileZocLazy(world, state, army.owner);
  const { armyAt, settlementAt } = occupancy(world, state);
  const snow = currentSnow(state);
  const c = army.tile % map.cols;
  const r = Math.floor(army.tile / map.cols);
  const fc = from % map.cols;
  const fr = Math.floor(from / map.cols);
  let best: { tile: number; d: number } | null = null;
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
      if (!best || d > best.d || (d === best.d && t < best.tile)) best = { tile: t, d };
    }
  }
  return best?.tile ?? null;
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
  if (army.movement <= 0) return 'no movement left this turn';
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
  return null;
}

interface Applied {
  state: GameState;
  events: CombatEvent[];
}

/** Captures a settlement: new owner, army moves in, Occupy or Sack effects (brief §5.9). */
function capture(
  world: World,
  siege: SiegeRules,
  state: GameState,
  settlementId: string,
  armyId: string,
  sack: boolean,
): Applied {
  const army = state.armies[armyId]!;
  const st = state.settlements[settlementId]!;
  const tile = world.settlementTile[settlementId]!;
  const from = st.owner;
  const pacing = state.meta.pacing;
  const date = dateOfTurn(state.meta.turn, pacing, state.meta.startYear);
  const coin = sack ? Math.trunc((st.population * siege.sackCoinPerPopMilli) / 1000) : 0;
  const population = sack
    ? st.population - Math.trunc((st.population * siege.sackPopulationBp) / 10000)
    : st.population;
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
    conquest: {
      turnsLeft: siege.conquestYears * pacing,
      totalTurns: siege.conquestYears * pacing,
      orderBp: sack ? siege.sackOrderBp : siege.occupyOrderBp,
    },
  };
  const factions = { ...state.factions };
  const fs = factions[army.owner]!;
  factions[army.owner] = { ...fs, treasury: fs.treasury + coin };
  const culture = world.settlements[settlementId]?.culture ?? '';
  const sackMemory = sack
    ? [
        ...state.sackMemory,
        { culture, by: army.owner, untilYear: date.year + siege.sackMemoryYears },
      ]
    : state.sackMemory;
  return {
    state: {
      ...state,
      factions,
      sackMemory,
      settlements: { ...state.settlements, [settlementId]: settled },
      armies: { ...state.armies, [armyId]: { ...army, tile, movement: 0 } },
    },
    events: [
      { type: 'SettlementCaptured', settlementId, from, to: army.owner, sacked: sack, coin },
    ],
  };
}

function record(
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
    const aUnits = [...a.units, ...garrison];
    const aMen = aUnits.reduce((t, u) => t + u.men, 0);
    const dMen = d.units.reduce((t, u) => t + u.men, 0);
    return {
      attacker: sideOf(
        world,
        state,
        a.owner,
        aUnits,
        leadershipOf(world, state, a),
        cmd.stance,
        d.tile,
      ),
      defender: sideOf(
        world,
        state,
        d.owner,
        d.units,
        leadershipOf(world, state, d),
        aiStance(aMen, dMen),
        d.tile,
      ),
      field: battlefield(world, a.tile, d.tile, 100),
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
        garrisonLead(world, state, st),
        cmd.stance,
        besieger.tile,
      ),
      defender: sideOf(
        world,
        state,
        besieger.owner,
        besieger.units,
        leadershipOf(world, state, besieger),
        aiStance(0, 1),
        besieger.tile,
      ),
      field: battlefield(world, tile, besieger.tile, 100),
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
      leadershipOf(world, state, army),
      cmd.stance,
      tile,
    ),
    defender: sideOf(
      world,
      state,
      st.owner,
      dUnits,
      insideArmy ? leadershipOf(world, state, insideArmy) : garrisonLead(world, state, st),
      aiStance(aMen, dMen),
      tile,
    ),
    field: battlefield(world, army.tile, tile, wallPct),
  };
}

export function applyCombatCommand(
  world: World,
  siege: SiegeRules,
  state: GameState,
  cmd: CombatCommand,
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
    const aUnits = [...a.units, ...garrison];
    const inp = battleInputs(world, siege, state, cmd)!;
    const r = resolveBattle(rules, inp.attacker, inp.defender, inp.field, state.rng);
    const aWon = r.winner === 'attacker';
    const aArmyUnits = applyLosses(
      a.units,
      r.attackerLosses.slice(0, a.units.length),
      aWon ? siege.experiencePerWin : 0,
    );
    const newD = applyLosses(d.units, r.defenderLosses, aWon ? 0 : siege.experiencePerWin);
    let s: GameState = { ...state, rng: r.rng, armies: { ...state.armies } };
    if (relieved) {
      const gLosses = r.attackerLosses.slice(a.units.length);
      const st = s.settlements[relieved]!;
      s = {
        ...s,
        settlements: {
          ...s.settlements,
          [relieved]: {
            ...st,
            garrison: st.garrison
              .map((g, i) => ({ ...g, men: Math.max(0, g.men - (gLosses[i] ?? 0)) }))
              .filter((g) => g.men > 0),
          },
        },
      };
    }
    if (aArmyUnits.length) s.armies[a.id] = { ...a, units: aArmyUnits, movement: 0 };
    else delete s.armies[a.id];
    let outcome: BattleRecord['outcome'] = 'retreat';
    const loser = aWon ? d.id : a.id;
    const loserUnits = aWon ? newD : aArmyUnits;
    if (!aWon && !newD.length) delete s.armies[d.id];
    else if (!aWon) s.armies[d.id] = { ...d, units: newD };
    if (loserUnits.length && s.armies[loser]) {
      const winnerTile = aWon ? a.tile : d.tile;
      const spot = retreatTile(world, s, { ...s.armies[loser]!, units: loserUnits }, winnerTile);
      if (spot === null) {
        delete s.armies[loser];
        outcome = 'destroyed';
      } else s.armies[loser] = { ...s.armies[loser]!, units: loserUnits, tile: spot, movement: 0 };
    } else if (aWon) {
      if (newD.length) {
        const spot = retreatTile(world, s, { ...d, units: newD }, a.tile);
        if (spot === null) outcome = 'destroyed';
        else s.armies[d.id] = { ...d, units: newD, tile: spot, movement: 0 };
      } else outcome = 'destroyed';
      if (outcome === 'destroyed') delete s.armies[d.id];
    }
    // Lift a siege whose besieger was beaten.
    if (aWon) {
      for (const sid of stableIds(s.settlements)) {
        if (s.settlements[sid]!.siege?.armyId === d.id)
          s = {
            ...s,
            settlements: { ...s.settlements, [sid]: { ...s.settlements[sid]!, siege: null } },
          };
      }
    }
    return {
      state: s,
      events: [
        record(
          relieved ? 'relief' : 'field',
          d.tile,
          a.owner,
          d.owner,
          a.id,
          d.id,
          relieved ?? null,
          aUnits,
          d.units,
          r,
          outcome,
        ),
      ],
    };
  }

  if (cmd.type === 'Sally') {
    const st = state.settlements[cmd.settlementId]!;
    const besieger = state.armies[st.siege!.armyId]!;
    const tile = world.settlementTile[cmd.settlementId]!;
    const gUnits = st.garrison.map((g) => ({ unit: g.unit, men: g.men, exp: 0 }));
    const inp = battleInputs(world, siege, state, cmd)!;
    const r = resolveBattle(rules, inp.attacker, inp.defender, inp.field, state.rng);
    const gWon = r.winner === 'attacker';
    const newG = applyLosses(gUnits, r.attackerLosses, 0).map((u) => ({
      unit: u.unit,
      men: u.men,
    }));
    const newB = applyLosses(besieger.units, r.defenderLosses, gWon ? 0 : siege.experiencePerWin);
    let s: GameState = { ...state, rng: r.rng, armies: { ...state.armies } };
    let outcome: BattleRecord['outcome'] = 'held';
    if (gWon) {
      const spot = newB.length ? retreatTile(world, s, { ...besieger, units: newB }, tile) : null;
      if (spot === null) {
        delete s.armies[besieger.id];
        outcome = 'destroyed';
      } else {
        s.armies[besieger.id] = { ...besieger, units: newB, tile: spot, movement: 0 };
        outcome = 'retreat';
      }
    } else s.armies[besieger.id] = { ...besieger, units: newB };
    s = {
      ...s,
      settlements: {
        ...s.settlements,
        [cmd.settlementId]: { ...st, garrison: newG, siege: gWon ? null : st.siege },
      },
    };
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
      return {
        state: {
          ...state,
          settlements: {
            ...state.settlements,
            [cmd.settlementId]: { ...st, siege: { ...st.siege, joined } },
          },
          armies: { ...state.armies, [army.id]: { ...army, movement: 0 } },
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
    const pacing = state.meta.pacing;
    const supplies =
      siege.supplyYears * pacing + Math.trunc(((st.buildings['farms'] ?? 0) * pacing) / 2);
    const settled: SettlementState = {
      ...st,
      siege: { armyId: army.id, by: army.owner, suppliesLeft: supplies, equipment: 0 },
    };
    return {
      state: {
        ...state,
        settlements: { ...state.settlements, [cmd.settlementId]: settled },
        armies: { ...state.armies, [army.id]: { ...army, movement: 0 } },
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
    const cap = capture(world, siege, s, cmd.settlementId, army.id, cmd.onCapture === 'sack');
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
      const spot = retreatTile(world, s, { ...other, units: left }, tile);
      if (spot === null) delete s.armies[other.id];
      else s.armies[other.id] = { ...other, units: left, tile: spot, movement: 0 };
    }
  }
  const gLoss = r.defenderLosses.slice(0, gUnits.length);
  const iLoss = r.defenderLosses.slice(gUnits.length);
  const newG = applyLosses(gUnits, gLoss, 0).map((u) => ({ unit: u.unit, men: u.men }));
  const newI = insideArmy
    ? applyLosses(insideArmy.units, iLoss, aWon ? 0 : siege.experiencePerWin)
    : [];
  if (newA.length) s.armies[army.id] = { ...army, units: newA, movement: 0 };
  else delete s.armies[army.id];
  if (insideArmy) {
    if (aWon || !newI.length) delete s.armies[insideArmy.id];
    else s.armies[insideArmy.id] = { ...insideArmy, units: newI };
  }
  if (aWon && newA.length) {
    s = {
      ...s,
      settlements: {
        ...s.settlements,
        [cmd.settlementId]: { ...s.settlements[cmd.settlementId]!, garrison: [] },
      },
    };
    const cap = capture(world, siege, s, cmd.settlementId, army.id, cmd.onCapture === 'sack');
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
  s = {
    ...s,
    settlements: {
      ...s.settlements,
      [cmd.settlementId]: {
        ...s.settlements[cmd.settlementId]!,
        garrison: newG,
        siege: newA.length ? st.siege : null,
      },
    },
  };
  if (newA.length) {
    const spot = retreatTile(world, s, { ...army, units: newA }, tile);
    if (spot === null) delete s.armies[army.id];
    else s.armies[army.id] = { ...army, units: newA, tile: spot, movement: 0 };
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
    if (!still(st.siege.armyId) && joined.length) {
      const [lead, ...rest] = joined;
      s = {
        ...s,
        settlements: {
          ...s.settlements,
          [sid]: {
            ...st,
            siege: { ...st.siege, armyId: lead!, by: s.armies[lead!]!.owner, joined: rest },
          },
        },
      };
    } else if (joined.length !== (st.siege.joined ?? []).length)
      s = {
        ...s,
        settlements: { ...s.settlements, [sid]: { ...st, siege: { ...st.siege, joined } } },
      };
    const cur = s.settlements[sid]!.siege!;
    const army = s.armies[cur.armyId];
    if (
      !army ||
      tile === undefined ||
      !areAdjacent(world, army.tile, tile) ||
      army.owner !== cur.by ||
      !isHostile(s, army.owner, st.owner)
    ) {
      s = { ...s, settlements: { ...s.settlements, [sid]: { ...st, siege: null } } };
      events.push({ type: 'SiegeLifted', settlementId: sid, by: cur.by });
      continue;
    }
    const force = [army, ...(cur.joined ?? []).map((id) => s.armies[id]!).filter(Boolean)];
    const units = force.flatMap((a) => a.units);
    const big = units.length >= 8 || units.some((u) => world.units[u.unit]?.tags.includes('siege'));
    const equipment = cur.equipment + (siege.equipmentPerTurn[big ? 1 : 0] ?? 1);
    let garrison = st.garrison;
    let suppliesLeft = cur.suppliesLeft;
    if (suppliesLeft > 0) suppliesLeft--;
    else {
      let lost = 0;
      garrison = st.garrison
        .map((g) => {
          const k = Math.max(1, Math.trunc((g.men * siege.starvationBp) / 10000));
          lost += Math.min(k, g.men);
          return { ...g, men: g.men - k };
        })
        .filter((g) => g.men > 0);
      events.push({ type: 'Starvation', settlementId: sid, owner: st.owner, lost });
    }
    s = {
      ...s,
      settlements: {
        ...s.settlements,
        [sid]: { ...st, garrison, siege: { ...cur, equipment, suppliesLeft } },
      },
    };
  }
  return { state: s, events };
}
