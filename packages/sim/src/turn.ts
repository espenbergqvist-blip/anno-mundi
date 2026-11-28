import { dateOfTurn } from './calendar.ts';
import { rollWinterSeverity } from './climate.ts';
import { type Command, CommandSchema, applyCommand, validateCommand } from './commands.ts';
import {
  garrisonUpkeepYear,
  grownPopulation,
  orderBreakdown,
  perTurn,
  revoltChanceBp,
  riotChanceBp,
  settlementIncomeYear,
  effect,
} from './economy/formulas.ts';
import type { FactionState, SettlementState } from './economy/state.ts';
import type { World } from './economy/world.ts';
import type { GameEvent } from './events.ts';
import { nextInt, rollBp, type RngState } from './rng.ts';
import type { GameState } from './state.ts';
import { compareIds, sortedIds } from './util/sortedIds.ts';

export interface TurnResult {
  state: GameState;
  events: GameEvent[];
  rng: RngState;
}

/** Validates and applies commands in order. EndTurn commands are recorded, not applied. */
export function applyCommands(
  world: World,
  state: GameState,
  commands: readonly Command[],
): { state: GameState; events: GameEvent[]; ended: Set<string> } {
  const events: GameEvent[] = [];
  const ended = new Set<string>();
  let s = state;
  for (const raw of commands) {
    const parsed = CommandSchema.safeParse(raw);
    if (!parsed.success) {
      events.push({
        type: 'CommandRejected',
        commandType: String((raw as { type?: unknown }).type),
        reason: 'malformed',
      });
      continue;
    }
    const cmd = parsed.data;
    const reason = validateCommand(world, s, cmd);
    if (reason !== null) {
      events.push({ type: 'CommandRejected', commandType: cmd.type, reason });
      continue;
    }
    if (cmd.type === 'EndTurn') ended.add(cmd.playerId);
    else s = applyCommand(world, s, cmd);
  }
  return { state: s, events, ended };
}

/**
 * The pure turn processor: applies the turn's commands in order, then runs
 * end-of-turn resolution once every player has ended the turn. Never
 * mutates its inputs. AI commands are produced by packages/ai and included
 * in `commands` (see ai/playTurn), so a command log replays exactly.
 */
export function processTurn(
  world: World,
  state: GameState,
  commands: readonly Command[],
  rng: RngState,
): TurnResult {
  const applied = applyCommands(world, state, commands);
  const allEnded = state.players.every((p) => applied.ended.has(p.id));
  if (!allEnded) return { state: applied.state, events: applied.events, rng };
  const resolved = resolveTurn(world, applied.state, rng);
  return {
    state: resolved.state,
    events: [...applied.events, ...resolved.events],
    rng: resolved.rng,
  };
}

/**
 * End-of-turn resolution. Fixed order (changing it is a save-format change):
 *   1. public order, riots and revolts
 *   2. income and upkeep per faction
 *   3. bankruptcy
 *   4. growth
 *   5. construction
 *   6. recruitment
 *   7. calendar, then the new turn's winter severity
 */
export function resolveTurn(world: World, state: GameState, rngIn: RngState): TurnResult {
  const events: GameEvent[] = [];
  let rng = rngIn;
  const r = world.rules;
  const pacing = state.meta.pacing;
  const turn = state.meta.turn;
  const settlements: Record<string, SettlementState> = {};
  for (const id of sortedIds(state.settlements)) {
    const st = state.settlements[id]!;
    settlements[id] = {
      ...st,
      buildings: { ...st.buildings },
      buildQueue: [...st.buildQueue],
      recruitQueue: [...st.recruitQueue],
      garrison: [...st.garrison],
    };
  }
  const factions: Record<string, FactionState> = {};
  for (const id of sortedIds(state.factions)) factions[id] = { ...state.factions[id]! };
  const ids = sortedIds(settlements);

  // 1. Public order, riots and revolts.
  for (const id of ids) {
    const st = settlements[id]!;
    st.order = orderBreakdown(world, settlements, factions, id).total;
    st.rioting = false;
    if (st.owner === 'independent') continue;
    const [riot, r1] = rollBp(rng, riotChanceBp(r, st.order));
    rng = r1;
    const [revolt, r2] = rollBp(rng, revoltChanceBp(r, st.order));
    rng = r2;
    if (revolt) {
      const from = st.owner;
      const culture = world.settlements[id]?.culture;
      const candidates = (world.neighbours[id] ?? [])
        .map((n) => settlements[n]!.owner)
        .filter(
          (o, i, all) =>
            o !== 'independent' &&
            o !== from &&
            world.factions[o]?.culture === culture &&
            all.indexOf(o) === i,
        )
        .sort(compareIds);
      const [defects, r3] = rollBp(rng, candidates.length ? r.revoltDefectBp : 0);
      rng = r3;
      let to = 'independent';
      if (defects) {
        const [pick, r4] = nextInt(rng, candidates.length);
        rng = r4;
        to = candidates[pick]!;
      }
      st.owner = to;
      st.independentName =
        to === 'independent'
          ? (world.settlements[id]?.localPolityName ?? world.settlements[id]?.name ?? id)
          : null;
      st.buildQueue = [];
      st.recruitQueue = [];
      st.taxRate = 1;
      if (to !== 'independent' && !factions[to])
        factions[to] = {
          treasury: 0,
          negativeTurns: 0,
          bankrupt: false,
          lastIncome: 0,
          lastExpenses: 0,
        };
      events.push({ type: 'Revolt', settlementId: id, from, to });
    } else if (riot) {
      st.rioting = true;
      events.push({ type: 'Riot', settlementId: id, owner: st.owner });
    }
  }

  // 2. Income and upkeep (per faction, in id order).
  const income: Record<string, number> = {};
  const expenses: Record<string, number> = {};
  for (const id of ids) {
    const st = settlements[id]!;
    if (st.owner === 'independent') continue;
    income[st.owner] =
      (income[st.owner] ?? 0) +
      perTurn(settlementIncomeYear(world, settlements, id).net, pacing, turn);
    expenses[st.owner] =
      (expenses[st.owner] ?? 0) + perTurn(garrisonUpkeepYear(world, st), pacing, turn);
  }
  for (const f of sortedIds(factions)) {
    const fs = factions[f]!;
    fs.lastIncome = income[f] ?? 0;
    fs.lastExpenses = expenses[f] ?? 0;
    fs.treasury += fs.lastIncome - fs.lastExpenses;
    fs.negativeTurns = fs.treasury < 0 ? fs.negativeTurns + 1 : 0;
    fs.bankrupt = false;
    events.push({
      type: 'FactionIncome',
      factionId: f,
      income: fs.lastIncome,
      expenses: fs.lastExpenses,
      treasury: fs.treasury,
    });
  }

  // 3. Bankruptcy: the most expensive unit deserts; order suffers next turn.
  for (const f of sortedIds(factions)) {
    const fs = factions[f]!;
    if (fs.negativeTurns < r.bankruptcyTurns) continue;
    fs.bankrupt = true;
    let worst: { settlement: string; index: number; upkeep: number } | null = null;
    for (const id of ids) {
      const st = settlements[id]!;
      if (st.owner !== f) continue;
      st.garrison.forEach((g, index) => {
        const upkeep = world.units[g.unit]?.upkeep ?? 0;
        if (!worst || upkeep > worst.upkeep) worst = { settlement: id, index, upkeep };
      });
    }
    const w = worst as { settlement: string; index: number; upkeep: number } | null;
    const deserted = w ? settlements[w.settlement]!.garrison[w.index]!.unit : null;
    if (w) settlements[w.settlement]!.garrison.splice(w.index, 1);
    events.push({ type: 'Bankruptcy', factionId: f, desertedUnit: deserted });
  }

  // 4. Growth.
  for (const id of ids) {
    const st = settlements[id]!;
    st.population = grownPopulation(world, st, pacing, turn);
  }

  // 5. Construction (one slot; paused while rioting).
  for (const id of ids) {
    const st = settlements[id]!;
    const front = st.buildQueue[0];
    if (!front || st.rioting) continue;
    const turnsLeft = front.turnsLeft - 1;
    if (turnsLeft > 0) {
      st.buildQueue[0] = { ...front, turnsLeft };
      continue;
    }
    st.buildQueue.shift();
    st.buildings[front.chain] = front.level;
    events.push({
      type: 'BuildingCompleted',
      settlementId: id,
      owner: st.owner,
      chain: front.chain,
      level: front.level,
    });
    if (front.chain === 'core_government' && front.level > st.tier) {
      st.tier = front.level;
      events.push({ type: 'TierUp', settlementId: id, owner: st.owner, tier: st.tier });
    }
  }

  // 6. Recruitment: as many queue items progress as the settlement has recruitment slots.
  for (const id of ids) {
    const st = settlements[id]!;
    if (st.owner === 'independent' || st.recruitQueue.length === 0) continue;
    const slots = Math.max(1, effect(world, st, 'recruitSlots'));
    const remaining = [];
    for (let i = 0; i < st.recruitQueue.length; i++) {
      const item = st.recruitQueue[i]!;
      if (i >= slots) {
        remaining.push(item);
        continue;
      }
      if (item.turnsLeft > 1) {
        remaining.push({ ...item, turnsLeft: item.turnsLeft - 1 });
        continue;
      }
      const unit = world.units[item.unit];
      if (unit) st.garrison.push({ unit: unit.id, men: unit.men });
      events.push({ type: 'UnitRecruited', settlementId: id, owner: st.owner, unit: item.unit });
    }
    st.recruitQueue = remaining;
  }

  // Order shown to players reflects the new state.
  for (const id of ids)
    settlements[id]!.order = orderBreakdown(world, settlements, factions, id).total;

  // 7. Calendar and winter.
  const nextTurn = turn + 1;
  const [winterSeverity, rngAfter] = rollWinterSeverity(rng, state.rules.winterSeverityBp);
  const next: GameState = {
    ...state,
    meta: { ...state.meta, turn: nextTurn, winterSeverity },
    rng: rngAfter,
    settlements,
    factions,
  };
  const date = dateOfTurn(nextTurn, pacing, state.meta.startYear);
  events.push({
    type: 'TurnStarted',
    turn: nextTurn,
    year: date.year,
    season: date.season,
    winterSeverity,
  });
  return { state: next, events, rng: rngAfter };
}
