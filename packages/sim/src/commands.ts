import { z } from 'zod';
import { byLevel, humanRealm } from './difficulty.ts';
import { dateOfTurn, turnsForYears } from './calendar.ts';
import {
  ChooseEventSchema,
  SetEventNudgeSchema,
  validateChooseEvent,
  type ChooseEvent,
  type SetEventNudge,
} from './events/story.ts';
import { PrepareForCrisisSchema, prepareProblem, type PrepareForCrisis } from './events/crises.ts';
import {
  SetPolicySchema,
  SetPolicySpendSchema,
  setPolicyProblem,
  type SetPolicy,
  type SetPolicySpend,
} from './policy.ts';
import {
  FLEET_COMMAND_SCHEMAS,
  isFleetCommand,
  isSea,
  validateFleetCommand,
  type FleetCommand,
} from './military/fleets.ts';
import { buildingLevelCost, checkBuild, checkRecruit } from './economy/eligibility.ts';
import { capitalOf, cutBy, effect } from './economy/formulas.ts';
import { WorkOnMonumentSchema, monumentProblem, orderMonument } from './monuments/monuments.ts';
import type { World } from './economy/world.ts';
import {
  ARMY_COMMAND_SCHEMAS,
  applyArmyCommand,
  validateArmyCommand,
  type ArmyCommand,
} from './military/armyCommands.ts';
import {
  COMBAT_COMMAND_SCHEMAS,
  validateCombatCommand,
  type CombatCommand,
} from './military/combat.ts';
import { ProposePeaceSchema, type ProposePeace } from './military/war.ts';
import {
  AnswerOfferSchema,
  ProposeDealSchema,
  validateDealCommand,
  type AnswerOffer,
  type ProposeDeal,
} from './diplomacy/deals.ts';
import {
  FaithActionSchema,
  isFaithCommand,
  validateFaithCommand,
  type FaithActionCommand,
} from './religion/faith.ts';
import {
  RELIGION_COMMAND_SCHEMAS,
  isReligionCommand,
  validateReligionCommand,
  type ReligionCommand,
} from './religion/holyWar.ts';
import {
  AGENT_COMMAND_SCHEMAS,
  isAgentCommand,
  validateAgentCommand,
  type AgentCommand,
} from './agents/agents.ts';
import {
  POST_COMMAND_SCHEMAS,
  isPostCommand,
  validatePostCommand,
  type PostCommand,
} from './characters/posts.ts';
import type { GameState } from './state.ts';
import { replacedOne, sameKeysAs } from './util/sortedIds.ts';
import { replacedInPlace } from './indexes.ts';
import {
  type FaithRuling,
  FaithRulingSchema,
  isFaithRuling,
  validateFaithRuling,
} from './religion/rulings.ts';

const Id = z.string().min(1);

export const EndTurnSchema = z.object({ type: z.literal('EndTurn'), playerId: Id }).strict();
export const SetTaxRateSchema = z
  .object({
    type: z.literal('SetTaxRate'),
    factionId: Id,
    settlementId: Id,
    rate: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  })
  .strict();
export const QueueBuildingSchema = z
  .object({ type: z.literal('QueueBuilding'), factionId: Id, settlementId: Id, chain: Id })
  .strict();
export const CancelBuildingSchema = z
  .object({
    type: z.literal('CancelBuilding'),
    factionId: Id,
    settlementId: Id,
    index: z.number().int().min(0),
  })
  .strict();
/** Tears down the top level of a building (owner request, Phase 8). */
export const DemolishBuildingSchema = z
  .object({ type: z.literal('DemolishBuilding'), factionId: Id, settlementId: Id, chain: Id })
  .strict();
export const RecruitUnitSchema = z
  .object({ type: z.literal('RecruitUnit'), factionId: Id, settlementId: Id, unit: Id })
  .strict();
export const CancelRecruitSchema = z
  .object({
    type: z.literal('CancelRecruit'),
    factionId: Id,
    settlementId: Id,
    index: z.number().int().min(0),
  })
  .strict();

/** Moves the realm's capital to one of its settlements (owner request, December 2026). */
export const MoveCapitalSchema = z
  .object({ type: z.literal('MoveCapital'), factionId: Id, settlementId: Id })
  .strict();

/**
 * Owner request (Phase 17c-3): where the town's newly trained land troops march (a land tile), or
 * null to keep them in the garrison.
 */
export const SetRallySchema = z
  .object({
    type: z.literal('SetRally'),
    factionId: Id,
    settlementId: Id,
    tile: z.number().int().min(0).nullable(),
  })
  .strict();

export const CommandSchema = z.discriminatedUnion('type', [
  EndTurnSchema,
  SetTaxRateSchema,
  QueueBuildingSchema,
  CancelBuildingSchema,
  DemolishBuildingSchema,
  RecruitUnitSchema,
  CancelRecruitSchema,
  MoveCapitalSchema,
  SetRallySchema,
  ...ARMY_COMMAND_SCHEMAS,
  ...COMBAT_COMMAND_SCHEMAS,
  ProposePeaceSchema,
  ...POST_COMMAND_SCHEMAS,
  ...AGENT_COMMAND_SCHEMAS,
  ProposeDealSchema,
  AnswerOfferSchema,
  ...RELIGION_COMMAND_SCHEMAS,
  FaithActionSchema,
  FaithRulingSchema,
  ChooseEventSchema,
  SetEventNudgeSchema,
  ...FLEET_COMMAND_SCHEMAS,
  PrepareForCrisisSchema,
  SetPolicySchema,
  SetPolicySpendSchema,
  WorkOnMonumentSchema,
]);
export type Command = z.infer<typeof CommandSchema>;

/** Recruitment cost: joiners of an active Sanctioned War pay less (brief §5.11). */
export function recruitCost(
  world: World,
  state: GameState,
  faction: string,
  listed: number,
  /** Phase 19: basis points off, as for ships built beside a famous shipyard (`shipCutBp`). */
  cutBp = 0,
): number {
  const base = cutBy(listed, cutBp);
  const joined = state.sanctionedWars.some(
    (w) => w.joiners.includes(faction) && w.endsTurn >= state.meta.turn,
  );
  const cost = joined ? Math.trunc((base * (100 - world.religion.joinRecruitPct)) / 100) : base;
  // Owner request (6 December 2026): a human realm's soldiers cost less on Easy.
  if (!humanRealm(state, faction)) return cost;
  return Math.trunc(
    (cost * byLevel(world.rules.playerRecruitCostPct, state.rules.difficulty, 100)) / 100,
  );
}

/** Phase 19: what a monument takes off the price of a unit raised in a town (ships only), bp. */
export function shipCutBp(
  world: World,
  st: GameState['settlements'][string],
  unit: { tags: readonly string[] },
): number {
  return unit.tags.includes('naval') ? effect(world, st, 'shipCostBp') : 0;
}

/**
 * Whether the top level of a building can be torn down (owner request, Phase 8): the city's
 * government (its size) cannot, nor a building with an upgrade queued (cancel that first).
 */
export function demolishCheck(
  world: World,
  st: GameState['settlements'][string],
  chain: string,
): string | null {
  if (!world.buildings[chain]) return 'unknown building';
  if ((st.buildings[chain] ?? 0) < 1) return 'not built here';
  if (chain === 'core_government') return 'the seat of government cannot be torn down';
  if (st.buildQueue.some((q) => q.chain === chain)) return 'cancel its queued upgrade first';
  return null;
}

/** Returns null when legal, otherwise a reason. */
export function validateCommand(world: World, state: GameState, cmd: Command): string | null {
  if (cmd.type === 'EndTurn') {
    return state.players.some((p) => p.id === cmd.playerId)
      ? null
      : `unknown player ${cmd.playerId}`;
  }
  if (isArmyCommand(cmd)) return validateArmyCommand(world, state, cmd);
  if (isCombatCommand(cmd)) return validateCombatCommand(world, state, cmd);
  if (isPostCommand(cmd)) return validatePostCommand(world, state, cmd);
  if (isAgentCommand(cmd)) return validateAgentCommand(world, state, cmd);
  if (cmd.type === 'ProposeDeal' || cmd.type === 'AnswerOffer')
    return validateDealCommand(world, state, cmd);
  if (isFaithCommand(cmd)) return validateFaithCommand(world, state, cmd);
  if (isFaithRuling(cmd)) return validateFaithRuling(world, state, cmd);
  if (isReligionCommand(cmd)) return validateReligionCommand(world, state, cmd);
  if (cmd.type === 'ChooseEvent') return validateChooseEvent(world, state, cmd);
  if (cmd.type === 'SetEventNudge') return state.factions[cmd.factionId] ? null : 'unknown realm';
  if (cmd.type === 'PrepareForCrisis') return prepareProblem(world, state, cmd);
  if (cmd.type === 'SetPolicy') return setPolicyProblem(world, state, cmd);
  if (cmd.type === 'SetPolicySpend') return state.factions[cmd.factionId] ? null : 'unknown realm';
  if (isFleetCommand(cmd)) return validateFleetCommand(world, state, cmd);
  if (cmd.type === 'ProposePeace') {
    if (!state.factions[cmd.factionId] || !state.factions[cmd.target]) return 'unknown faction';
    const key =
      cmd.factionId < cmd.target
        ? `${cmd.factionId}|${cmd.target}`
        : `${cmd.target}|${cmd.factionId}`;
    return state.wars.includes(key) ? null : 'not at war';
  }
  return validateEconomyCommand(world, state, cmd as EconomyCommand);
}

type EconomyCommand = Exclude<
  Command,
  | ArmyCommand
  | CombatCommand
  | ProposePeace
  | PostCommand
  | AgentCommand
  | ProposeDeal
  | AnswerOffer
  | ReligionCommand
  | FaithActionCommand
  | FaithRuling
  | ChooseEvent
  | SetEventNudge
  | PrepareForCrisis
  | SetPolicy
  | SetPolicySpend
  | FleetCommand
  | { type: 'EndTurn' }
>;

const COMBAT_TYPES: ReadonlySet<string> = new Set(['AttackArmy', 'AttackSettlement', 'Sally']);
export function isCombatCommand(cmd: Command): cmd is CombatCommand {
  return COMBAT_TYPES.has(cmd.type);
}

const ARMY_TYPES: ReadonlySet<string> = new Set([
  'SailArmy',
  'FormArmy',
  'MoveArmy',
  'GarrisonArmy',
  'DisbandUnit',
  'DeclareWar',
]);
function isArmyCommand(cmd: Command): cmd is ArmyCommand {
  return ARMY_TYPES.has(cmd.type);
}

function validateEconomyCommand(
  world: World,
  state: GameState,
  cmd: EconomyCommand,
): string | null {
  const st = state.settlements[cmd.settlementId];
  if (!st) return `unknown settlement ${cmd.settlementId}`;
  if (st.owner !== cmd.factionId) return `${cmd.factionId} does not hold ${cmd.settlementId}`;
  const faction = state.factions[cmd.factionId];
  if (!faction) return `unknown faction ${cmd.factionId}`;
  switch (cmd.type) {
    case 'SetTaxRate':
      return null;
    case 'QueueBuilding': {
      const check = checkBuild(
        world,
        st,
        cmd.settlementId,
        cmd.chain,
        state.meta.pacing,
        state.settlements,
        state.factions[st.owner]?.techs ?? [],
        state.factions[st.owner]?.religion,
      );
      if (!check.ok) return check.reason;
      return faction.treasury >= check.cost ? null : 'not enough coin';
    }
    case 'CancelBuilding':
      return cmd.index < st.buildQueue.length ? null : 'no such queued building';
    case 'DemolishBuilding':
      return demolishCheck(world, st, cmd.chain);
    case 'RecruitUnit': {
      const check = checkRecruit(
        world,
        st,
        cmd.unit,
        dateOfTurn(state.meta.turn, state.meta.pacing, state.meta.startYear).year,
        state.factions[st.owner]?.techs ?? [],
      );
      if (!check.ok) return check.reason;
      return faction.treasury >=
        recruitCost(world, state, cmd.factionId, check.unit.cost, shipCutBp(world, st, check.unit))
        ? null
        : 'not enough coin';
    }
    case 'CancelRecruit':
      return cmd.index < st.recruitQueue.length ? null : 'no such queued unit';
    case 'WorkOnMonument':
      return monumentProblem(world, state, cmd);
    case 'MoveCapital':
      return moveCapitalCheck(world, state, cmd.factionId, cmd.settlementId);
    case 'SetRally': {
      if (cmd.tile === null) return null;
      const map = world.map;
      if (!map || cmd.tile >= map.cols * map.rows) return 'not on the map';
      if (isSea(world, cmd.tile)) return 'troops cannot gather at sea';
      return cmd.tile === world.settlementTile[cmd.settlementId] ? 'that is the town itself' : null;
    }
  }
}

/**
 * Whether a realm may move its capital to a settlement now (owner request, December 2026); the
 * reason when not. The caller has checked that the realm holds the settlement.
 */
export function moveCapitalCheck(
  world: World,
  state: GameState,
  factionId: string,
  settlementId: string,
): string | null {
  const st = state.settlements[settlementId];
  const faction = state.factions[factionId];
  if (!st || !faction) return 'unknown settlement';
  if (capitalOf(world, state.factions, factionId) === settlementId) return 'already the capital';
  if (st.dormant) return 'no one lives there yet';
  if (st.siege) return 'the settlement is besieged';
  if (st.conquest) return 'the settlement is not yet settled under your rule';
  const r = world.rules;
  if (faction.capitalMovedTurn !== undefined) {
    const ready =
      faction.capitalMovedTurn + turnsForYears(r.capitalMoveCooldownYears, state.meta.pacing);
    if (state.meta.turn < ready) return 'the capital was moved too recently';
  }
  return faction.treasury >= r.capitalMoveCost ? null : 'not enough coin';
}

/**
 * Applies one already-validated non-EndTurn command, returning a new state.
 * Coin is paid when an item is queued and refunded in full when cancelled.
 */
export function applyCommand(
  world: World,
  state: GameState,
  cmd: Exclude<Command, { type: 'EndTurn' } | CombatCommand | ProposePeace>,
  batch?: CommandBatch,
): GameState {
  if (isArmyCommand(cmd)) return applyArmyCommand(world, state, cmd);
  return applyEconomyCommand(world, state, cmd as EconomyCommand, batch);
}

/**
 * Commands applied one after another in one call (speed pass, December 2026). The first economy
 * command of a batch copies the settlements and factions records, as every command used to (two
 * copies of 1,500 and 130 entries); those copies belong to the batch, nothing outside has seen
 * them, so the batch's later economy commands write into them directly. The state handed to the
 * batch is never touched, and the result is the same state, value for value.
 */
export interface CommandBatch {
  /** Records created by this batch and still private to it. */
  own: WeakSet<object>;
}

export function newCommandBatch(): CommandBatch {
  return { own: new WeakSet() };
}

function applyEconomyCommand(
  world: World,
  state: GameState,
  cmd: EconomyCommand,
  batch?: CommandBatch,
): GameState {
  const st = state.settlements[cmd.settlementId]!;
  const faction = state.factions[cmd.factionId]!;
  const withChanges = (settlement: typeof st, treasuryDelta: number): GameState => {
    const paid = { ...faction, treasury: faction.treasury + treasuryDelta };
    if (batch && batch.own.has(state.settlements) && batch.own.has(state.factions)) {
      // Both records are this batch's own copies: write in place, and drop whatever was worked
      // out from their old contents.
      (state.settlements as Record<string, typeof st>)[cmd.settlementId] = settlement;
      (state.factions as Record<string, typeof faction>)[cmd.factionId] = paid;
      replacedInPlace(state.settlements, cmd.settlementId, st);
      replacedInPlace(state.factions, cmd.factionId, faction);
      return state;
    }
    const settlements = replacedOne(
      { ...state.settlements, [cmd.settlementId]: settlement },
      state.settlements,
      cmd.settlementId,
    );
    const factions = replacedOne(
      { ...state.factions, [cmd.factionId]: paid },
      state.factions,
      cmd.factionId,
    );
    if (batch) {
      batch.own.add(settlements);
      batch.own.add(factions);
    }
    return { ...state, settlements, factions };
  };
  switch (cmd.type) {
    case 'SetTaxRate':
      return withChanges({ ...st, taxRate: cmd.rate }, 0);
    case 'SetRally': {
      const { rally: _old, ...rest } = st;
      void _old;
      return withChanges(
        cmd.tile === null ? rest : { ...rest, rally: { tile: cmd.tile, owner: cmd.factionId } },
        0,
      );
    }
    case 'MoveCapital': {
      const factions = sameKeysAs(
        {
          ...state.factions,
          [cmd.factionId]: {
            ...faction,
            treasury: faction.treasury - world.rules.capitalMoveCost,
            capital: cmd.settlementId,
            capitalMovedTurn: state.meta.turn,
          },
        },
        state.factions,
      );
      if (batch) batch.own.add(factions);
      return { ...state, factions };
    }
    case 'QueueBuilding': {
      const check = checkBuild(
        world,
        st,
        cmd.settlementId,
        cmd.chain,
        state.meta.pacing,
        state.settlements,
        state.factions[st.owner]?.techs ?? [],
        state.factions[st.owner]?.religion,
      );
      if (!check.ok) throw new Error(check.reason);
      return withChanges(
        {
          ...st,
          buildQueue: [
            ...st.buildQueue,
            { chain: check.chain, level: check.level, turnsLeft: check.turns, cost: check.cost },
          ],
        },
        -check.cost,
      );
    }
    case 'WorkOnMonument': {
      const r = orderMonument(world, state, cmd);
      return withChanges(r.settlement, r.coin);
    }
    case 'CancelBuilding': {
      // Cancelling also removes later queued levels of the same chain (they depended on it).
      const target = st.buildQueue[cmd.index]!;
      const kept = st.buildQueue.filter(
        (q, i) =>
          i < cmd.index || (i > cmd.index && !(q.chain === target.chain && q.level > target.level)),
      );
      const removed = st.buildQueue.filter((q) => !kept.includes(q));
      return withChanges(
        { ...st, buildQueue: kept },
        removed.reduce((sum, q) => sum + q.cost, 0),
      );
    }
    case 'DemolishBuilding': {
      const level = st.buildings[cmd.chain]!;
      const cost = buildingLevelCost(world, cmd.chain, level);
      const buildings = { ...st.buildings };
      if (level <= 1) delete buildings[cmd.chain];
      else buildings[cmd.chain] = level - 1;
      return withChanges(
        { ...st, buildings },
        Math.trunc((cost * world.rules.demolishRefundPct) / 100),
      );
    }
    case 'RecruitUnit': {
      const unit = world.units[cmd.unit]!;
      const cost = recruitCost(world, state, cmd.factionId, unit.cost, shipCutBp(world, st, unit));
      return withChanges(
        {
          ...st,
          recruitQueue: [...st.recruitQueue, { unit: unit.id, turnsLeft: unit.turns, cost }],
        },
        -cost,
      );
    }
    case 'CancelRecruit': {
      const item = st.recruitQueue[cmd.index]!;
      return withChanges(
        { ...st, recruitQueue: st.recruitQueue.filter((_, i) => i !== cmd.index) },
        item.cost,
      );
    }
  }
}
