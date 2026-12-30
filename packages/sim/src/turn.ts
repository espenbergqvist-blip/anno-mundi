import { resolveAmbitions } from './events/ambitions.ts';
import { byLevel } from './difficulty.ts';
import { applyPrepareForCrisis, resolveCrises } from './events/crises.ts';
import { applySetPolicy, applySetPolicySpend } from './policy.ts';
import { DEFAULT_MEMORY_RULES, forget, newRulerForgets, remember } from './diplomacy/memory.ts';
import { dateOfTurn } from './calendar.ts';
import { yearlyLifeSteps, type LifeState } from './characters/life.ts';
import { moveArmy } from './military/armyCommands.ts';
import { evictTrespassersSteps } from './military/trespass.ts';
import { afterBattle, applyPostCommand, isPostCommand, refreshPosts } from './characters/posts.ts';
import { runTriggers } from './characters/traits.ts';
import { updateIntel } from './fog.ts';
import { learnFromSight } from './knowledge.ts';
import { applyDeal, isHuman, itemProblem, valueDeal } from './diplomacy/deals.ts';
import { changeReputation, tradeAllowed, withRelation } from './diplomacy/relations.ts';
import { onWarDeclared, turnlyDiplomacy, yearlyDiplomacy } from './diplomacy/upkeep.ts';
import { yearlyConversionSteps } from './religion/religion.ts';
import {
  applyReligionCommand,
  isReligionCommand,
  resolveSanctionedWars,
} from './religion/holyWar.ts';
import { applyFaithRuling, isFaithRuling, yearlyRulings } from './religion/rulings.ts';
import {
  applyFaithCommand,
  isFaithCommand,
  siteTaken,
  turnlyFaith,
  yearlyFaith,
  yearlyStandingSteps,
} from './religion/faith.ts';
import {
  agentUpkeepYear,
  applyAgentCommand,
  isAgentCommand,
  enrolAgents,
  resolveAgents,
  type AgentKind,
} from './agents/agents.ts';
import { agentDeaths } from './agents/clerics.ts';
import { clericTasks } from './agents/clericTasks.ts';
import { rollWinterSeverity } from './climate.ts';
import {
  type Command,
  CommandSchema,
  applyCommand,
  newCommandBatch,
  type CommandBatch,
  isCombatCommand,
  plainForm,
  validateCommand,
} from './commands.ts';
import { applyCombatCommand, resolveSieges } from './military/combat.ts';
import { acceptsPeace, endWar, recordWar } from './military/war.ts';
import { basicInfantry } from './newGame.ts';
import {
  garrisonUpkeepYear,
  realmSizeUpkeep,
  grownPopulation,
  orderTotal,
  perTurn,
  revoltChanceBp,
  soldiersInTown,
  townRevoltChanceBp,
  townSqualorBp,
  riotChanceBp,
  settlementIncomeYear,
  effect,
} from './economy/formulas.ts';
import { movePeople } from './economy/migration.ts';
import type { FactionState, SettlementState } from './economy/state.ts';
import { isNorthernRow, isSnowy } from './climate.ts';
import { DEFAULT_WEATHER_RULES, weatherLosses } from './military/weather.ts';
import { movementOf } from './military/armyCommands.ts';
import { currentSnow, settlementsOn } from './military/movement.ts';
import { findPath } from './military/path.ts';
import type { ArmyState } from './military/state.ts';
import type { World } from './economy/world.ts';
import { destroyLandless } from './factionEnd.ts';
import { applyChooseEvent, applySetEventNudge, resolveStoriesSteps } from './events/story.ts';
import { refreshTechBonus, yearlyTechSteps } from './tech/tech.ts';
import { resolveWorldEvents } from './events/world.ts';
import { checkOutcome } from './victory.ts';
import {
  applyFleetCommand,
  fleetUpkeep,
  isFleetCommand,
  launchShip,
  seaStorms,
  seaCold,
} from './military/fleets.ts';
import type { GameEvent } from './events.ts';
import { nextInt, rollBp, type RngState } from './rng.ts';
import type { GameState } from './state.ts';
import { withEntry } from './indexes.ts';
import { forgetIndexes, verifyingCaches } from './util/verify.ts';
import { compareIds, keysWith, sameKeysAs, sortedIds, stableIds } from './util/sortedIds.ts';
import { runSteps, type Steps } from './util/steps.ts';
import { cultureKinship } from './culture.ts';
import { advanceMonuments, monumentUpkeepYear, refreshMonuments } from './monuments/monuments.ts';
import { religionOf } from './religion/realmReligion.ts';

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
  const r = applyCommandsStep(world, state, commands);
  // A human player's own orders can reveal new ground; the AI's are recorded at the end of the turn.
  return {
    state: byHuman(state, commands) ? updateIntel(world, r.state) : r.state,
    events: r.events,
    ended: r.ended,
  };
}

/** True when any of the commands was given by a human player's realm. */
function byHuman(state: GameState, commands: readonly Command[]): boolean {
  const humans = new Set(state.players.map((p) => p.factionId));
  return commands.some((c) => 'factionId' in c && humans.has(c.factionId));
}

/**
 * `applyCommands` without the closing look around for the human players (speed pass, December
 * 2026). A turn's commands can be applied in several steps, each on the state the step before
 * left, and give exactly the state one `applyCommands` call over all of them would, once
 * `TurnInProgress` (below) has done that look around at the end.
 */
export function applyCommandsStep(
  world: World,
  state: GameState,
  commands: readonly Command[],
  /**
   * The caller's own batch, to carry on over several calls: only for a caller that alone holds
   * the states in between (a turn in progress, a planner trying its orders one by one; see
   * `CommandBatch`).
   */
  batch: CommandBatch = newCommandBatch(),
  /** The computer's own planners made these orders: most need no form check (see `plainForm`). */
  made = false,
): { state: GameState; events: GameEvent[]; ended: Set<string> } {
  const events: GameEvent[] = [];
  const ended = new Set<string>();
  let s = state;
  for (const raw of commands) {
    const plain = made && plainForm(raw);
    let cmd = raw;
    if (!plain || verifyingCaches()) {
      const parsed = CommandSchema.safeParse(raw);
      if (!parsed.success) {
        if (plain) throw new Error(`a planner made a malformed order: ${JSON.stringify(raw)}`);
        events.push({
          type: 'CommandRejected',
          commandType: String((raw as { type?: unknown }).type),
          reason: 'malformed',
        });
        continue;
      }
      cmd = parsed.data;
    }
    const was = s;
    const reason = validateCommand(world, s, cmd);
    if (reason !== null) {
      events.push({ type: 'CommandRejected', commandType: cmd.type, reason });
      continue;
    }
    if (cmd.type === 'EndTurn') ended.add(cmd.playerId);
    else if (cmd.type === 'ProposePeace') {
      if (acceptsPeace(world.war, s, cmd.target, cmd.factionId)) {
        s = endWar(s, cmd.factionId, cmd.target);
        s = withRelation(s, cmd.factionId, cmd.target, (r) => ({
          ...r,
          stance: 'peace',
          sinceTurn: s.meta.turn,
          lastWarTurn: s.meta.turn,
        }));
        events.push({ type: 'PeaceMade', a: cmd.factionId, b: cmd.target });
      } else events.push({ type: 'PeaceRefused', by: cmd.target, target: cmd.factionId });
    } else if (cmd.type === 'DeclareWar') {
      const r = onWarDeclared(world, s, cmd.factionId, cmd.target);
      s = r.state;
      events.push({ type: 'WarDeclared', by: cmd.factionId, target: cmd.target }, ...r.events);
    } else if (cmd.type === 'ProposeDeal') {
      if (isHuman(s, cmd.target)) {
        const id = `offer_${s.meta.nextDealId}`;
        s = {
          ...s,
          meta: { ...s.meta, nextDealId: s.meta.nextDealId + 1 },
          offers: [
            ...s.offers,
            {
              id,
              from: cmd.factionId,
              to: cmd.target,
              items: cmd.items,
              expiresTurn: s.meta.turn + world.diplomacy.offerTurns,
            },
          ],
        };
        events.push({ type: 'OfferReceived', offerId: id, from: cmd.factionId, to: cmd.target });
      } else if (valueDeal(world, s, cmd.factionId, cmd.target, cmd.items).accepts) {
        s = applyDeal(world, s, cmd.factionId, cmd.target, cmd.items);
        events.push({
          type: 'DealAccepted',
          from: cmd.factionId,
          to: cmd.target,
          items: cmd.items.length,
        });
      } else events.push({ type: 'DealRefused', from: cmd.factionId, to: cmd.target });
    } else if (cmd.type === 'AnswerOffer') {
      const o = s.offers.find((x) => x.id === cmd.offerId)!;
      s = { ...s, offers: s.offers.filter((x) => x.id !== cmd.offerId) };
      const stillOk = o.items.every((i) => itemProblem(world, s, o.from, o.to, i) === null);
      if (cmd.accept && stillOk) {
        s = applyDeal(world, s, o.from, o.to, o.items);
        events.push({ type: 'DealAccepted', from: o.from, to: o.to, items: o.items.length });
      } else events.push({ type: 'DealRefused', from: o.from, to: o.to });
    } else if (isFleetCommand(cmd)) {
      const r = applyFleetCommand(world, s, cmd);
      s = r.state;
      events.push(...r.events);
    } else if (cmd.type === 'ChooseEvent') {
      const r = applyChooseEvent(world, s, cmd);
      s = r.state;
      events.push(...r.events);
    } else if (cmd.type === 'SetEventNudge') {
      s = applySetEventNudge(s, cmd);
    } else if (cmd.type === 'SetPolicy') {
      s = applySetPolicy(s, cmd);
    } else if (cmd.type === 'SetPolicySpend') {
      s = applySetPolicySpend(s, cmd);
    } else if (cmd.type === 'PrepareForCrisis') {
      const r = applyPrepareForCrisis(world, s, cmd);
      s = r.state;
      events.push(...r.events);
    } else if (isFaithRuling(cmd)) {
      const r = applyFaithRuling(world, s, cmd);
      s = r.state;
      events.push(...r.events);
    } else if (isFaithCommand(cmd)) {
      const r = applyFaithCommand(world, s, cmd);
      s = r.state;
      events.push(...r.events);
    } else if (isReligionCommand(cmd)) {
      const r = applyReligionCommand(world, s, cmd);
      s = r.state;
      events.push(...r.events);
    } else if (isCombatCommand(cmd)) {
      const before = s.armies;
      const r = applyCombatCommand(world, world.siege, s, cmd, batch);
      s = r.state;
      // Fighting ends any standing march order of the armies involved.
      const involved = 'armyId' in cmd ? [cmd.armyId] : [];
      if (cmd.type === 'AttackArmy') involved.push(cmd.targetArmyId);
      for (const id of involved)
        if (s.armies[id]?.plan) {
          const { plan: _drop, ...rest } = s.armies[id]!;
          void _drop;
          s = { ...s, armies: withEntry(s.armies, id, rest) };
        }
      const captured = r.events.find((e) => e.type === 'SettlementCaptured');
      const how =
        captured && captured.type === 'SettlementCaptured'
          ? captured.sacked
            ? 'sacked'
            : 'occupied'
          : null;
      const extra: GameEvent[] = [];
      for (const e of r.events) {
        if (e.type === 'Battle') {
          const lostA = e.attackerUnits.reduce((t, u) => t + u.lost, 0);
          const lostD = e.defenderUnits.reduce((t, u) => t + u.lost, 0);
          s = recordWar(s, e.attacker, e.defender, lostA, lostD, null);
          const after = afterBattle(world, s, e, how, before);
          s = after.state;
          extra.push(...after.events);
        } else if (e.type === 'SettlementCaptured') {
          s = recordWar(s, e.to, e.from, 0, 0, e.from);
          // Sacking costs reputation (brief §5.10). The loser remembers the town taken, and a sack
          // longer; a town won back puts right the memory of losing it (Phase 15a).
          const mem = world.memory ?? DEFAULT_MEMORY_RULES;
          // Owner request (23 December 2026): a massacre costs far more, and is remembered longer.
          if (e.sacked)
            s = changeReputation(
              s,
              e.to,
              -(e.massacred ? world.diplomacy.massacreRep : world.diplomacy.sackRep),
            );
          s = remember(
            world,
            s,
            e.from,
            e.to,
            e.sacked ? 'sacked' : 'landTaken',
            e.massacred ? mem.massacred : e.sacked ? mem.sacked : mem.landTaken,
            e.settlementId,
          );
          s = forget(s, e.to, e.from, 'landTaken', e.settlementId);
          s = forget(s, e.to, e.from, 'sacked', e.settlementId);
          // Phase 18b (R4): the faithful everywhere take note when a holy town falls.
          const holy = siteTaken(world, s, e);
          s = holy.state;
          extra.push(...holy.events);
        }
      }
      events.push(...r.events, ...extra);
    } else if (isPostCommand(cmd)) s = applyPostCommand(world, s, cmd, batch);
    else if (isAgentCommand(cmd)) {
      const r = applyAgentCommand(world, s, cmd, batch);
      s = r.state;
      events.push(...r.events);
      // Assassins: a killing leaves a grievance; a caught assassin costs reputation (brief §5.10).
      for (const e of r.events) {
        if (
          e.type !== 'AgentResult' ||
          e.action !== 'assassinate' ||
          e.targetOwner === 'independent'
        )
          continue;
        const mem = world.memory ?? DEFAULT_MEMORY_RULES;
        if (e.success)
          s = remember(world, s, e.targetOwner, e.owner, 'assassination', mem.assassination);
        else if (e.agentLost) {
          s = changeReputation(s, e.owner, -world.diplomacy.assassinRep);
          s = remember(world, s, e.targetOwner, e.owner, 'assassination', mem.assassinCaught);
        }
      }
    } else {
      s = applyCommand(world, s, cmd, batch);
      if (cmd.type === 'FormArmy' && cmd.path)
        events.push({
          type: 'MarchedOut',
          settlementId: cmd.settlementId,
          armyId: `army_${was.meta.nextArmyId}`,
          owner: cmd.factionId,
        });
    }
    // Speed pass 5: a register that is another one after this order was made by it (a captured
    // town's, a town won for a faith, the realms after a payment). Nobody else has seen it, so the
    // batch's later orders may write into it; the next realm's first order used to copy the towns
    // and the realms again.
    if (s.settlements !== was.settlements) batch.own.add(s.settlements);
    if (s.factions !== was.factions) batch.own.add(s.factions);
    if (s.agents !== was.agents) batch.own.add(s.agents);
  }
  return { state: s, events, ended };
}

/**
 * A turn being played step by step (speed pass, December 2026). The computer realms decide one
 * after another, each seeing the orders already given, so their orders are applied as they are
 * chosen. Before this, the finished list of orders was then applied a second time from the start
 * of the turn to produce the result; now the state the steps arrived at is the result. `finish`
 * gives exactly what `processTurn` gives for the same commands (processTurn is built on this).
 */
export class TurnInProgress {
  /** The state with every command so far applied. */
  state: GameState;
  readonly events: GameEvent[] = [];
  readonly log: Command[] = [];
  private readonly ended = new Set<string>();
  private readonly start: GameState;
  private readonly world: World;
  /**
   * One batch for the whole turn: the copies the turn's economy orders make are the turn's own
   * until `finish`, so one realm's orders can write into the copy the realm before it made.
   * (Whoever is shown `state` in between, a planner deciding its orders, only reads it, and is
   * done before the next `apply`. Speed pass 5: a planner that tries its orders one by one may be
   * handed this batch and write into the turn's own records too, because the state it arrives at
   * is the one the turn goes on from, through `take`: it must not throw a tried order away.)
   */
  readonly batch = newCommandBatch();

  constructor(world: World, start: GameState) {
    this.world = world;
    this.start = start;
    this.state = start;
  }

  /**
   * Validates and applies commands on the current state, in order. (`made`: the computer's own
   * planners made them, see `applyCommandsStep`.)
   */
  apply(commands: readonly Command[], made = false): void {
    const r = applyCommandsStep(this.world, this.state, commands, this.batch, made);
    this.take(commands, r.state, r.events);
    for (const id of r.ended) this.ended.add(id);
  }

  /**
   * Records commands a caller has already applied one by one to `this.state` (the computer's
   * planners try each order on a working copy): `state` is where they arrived and `events` what
   * happened, in order.
   */
  take(commands: readonly Command[], state: GameState, events: readonly GameEvent[]): void {
    this.state = state;
    for (const c of commands) this.log.push(c);
    for (const e of events) this.events.push(e);
  }

  /**
   * The commands' result; with every player's EndTurn among them, the end of the turn too.
   * `rngIfOpen` is handed back when the turn stays open (not every player has ended it).
   */
  finish(rngIfOpen: RngState = this.start.rng): TurnResult {
    return runSteps(this.finishSteps(rngIfOpen));
  }

  /** `finish` in pieces (speed pass 4): the caller may pause between them. */
  *finishSteps(rngIfOpen: RngState = this.start.rng): Steps<TurnResult> {
    const applied = byHuman(this.start, this.log)
      ? updateIntel(this.world, this.state)
      : this.state;
    const allEnded = this.start.players.every((p) => this.ended.has(p.id));
    if (!allEnded) return { state: applied, events: this.events, rng: rngIfOpen };
    // Commands may have drawn on the RNG (battles), so resolution continues from the applied state's RNG.
    const resolved = yield* resolveTurnSteps(this.world, applied, applied.rng);
    return {
      state: resolved.state,
      events: [...this.events, ...resolved.events],
      rng: resolved.rng,
    };
  }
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
  const turn = new TurnInProgress(world, state);
  turn.apply(commands);
  return turn.finish(rng);
}

/**
 * End-of-turn resolution. Fixed order (changing it is a save-format change):
 *   1. public order, riots and revolts
 *   2. income and upkeep per faction
 *   3. bankruptcy
 *   4. growth, and people moving into emptied towns
 *   5. construction
 *   6. recruitment
 *   7. calendar, then the new turn's winter severity
 */
export function resolveTurn(world: World, stateIn: GameState, rngIn: RngState): TurnResult {
  return runSteps(resolveTurnSteps(world, stateIn, rngIn));
}

/**
 * `resolveTurn` in pieces (speed pass 4): every `yield` is only a place where the caller may pause.
 * The working copies below belong to this call alone, so nothing can see or change them meanwhile.
 */
export function* resolveTurnSteps(
  world: World,
  stateIn: GameState,
  rngIn: RngState,
): Steps<TurnResult> {
  const events: GameEvent[] = [];
  // Agents first: clerics move people to their faith, merchants earn, infiltrations expire.
  // Owner request (27 December 2026): before that, each cleric's standing task.
  const tasks = clericTasks(world, stateIn, rngIn);
  events.push(...tasks.events);
  const agentTurn = resolveAgents(world, tasks.state);
  let state = agentTurn.state;
  let rng = tasks.rng;
  const r = world.rules;
  const pacing = state.meta.pacing;
  const turn = state.meta.turn;
  yield;
  const settlements: Record<string, SettlementState> = {};
  for (const id of stableIds(state.settlements)) {
    const st = state.settlements[id]!;
    // (Speed pass 4: the building list is shared, not copied: a finished building makes a new list,
    // and what the buildings add up to is remembered by the list itself.)
    settlements[id] = {
      ...st,
      buildQueue: [...st.buildQueue],
      recruitQueue: [...st.recruitQueue],
      garrison: [...st.garrison],
    };
  }
  const factions: Record<string, FactionState> = {};
  for (const id of sortedIds(state.factions)) factions[id] = { ...state.factions[id]! };
  // (The copy has the keys of the record it was made from: they need not be sorted again.)
  const ids = stableIds(sameKeysAs(settlements, state.settlements));
  let armies: Record<string, ArmyState> = {};
  for (const aid of sortedIds(state.armies))
    armies[aid] = { ...state.armies[aid]!, units: [...state.armies[aid]!.units] };

  yield;
  // 1. Public order, riots and revolts.
  for (const id of ids) {
    const st = settlements[id]!;
    st.order = orderTotal(world, settlements, factions, id);
    st.rioting = false;
    if (st.owner === 'independent') continue;
    const [riot, r1] = rollBp(rng, riotChanceBp(r, st.order));
    rng = r1;
    // (The soldiers are only counted where a revolt is possible at all.)
    const soldiers = revoltChanceBp(r, st.order) ? soldiersInTown(world, armies, id, st) : 0;
    const [revolt, r2] = rollBp(rng, townRevoltChanceBp(r, st, st.order, soldiers));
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
            cultureKinship(world, world.factions[o]?.culture ?? '', culture ?? '') > 0 &&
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

  yield;
  // 2. Income and upkeep (per faction, in id order).
  const income: Record<string, number> = {};
  const expenses: Record<string, number> = {};
  /** Phase 17b-2 (N11): garrison and army upkeep, and settlements held, for realm-size upkeep. */
  const military: Record<string, number> = {};
  const towns: Record<string, number> = {};
  // (Speed pass: whether two realms may trade is asked once per pair, not once per trade link.)
  const tradeMemo = new Map<string, Map<string, boolean>>();
  const canTrade = (a: string, b: string): boolean => {
    let row = tradeMemo.get(a);
    if (!row) tradeMemo.set(a, (row = new Map()));
    let ok = row.get(b);
    if (ok === undefined) row.set(b, (ok = tradeAllowed(state, a, b)));
    return ok;
  };
  let counted = 0;
  for (const id of ids) {
    if (++counted % 200 === 0) yield;
    const st = settlements[id]!;
    if (st.owner === 'independent') continue;
    income[st.owner] =
      (income[st.owner] ?? 0) +
      perTurn(
        settlementIncomeYear(world, settlements, id, canTrade, state.factions).net,
        pacing,
        turn,
      );
    const garrisonCost = perTurn(garrisonUpkeepYear(world, st), pacing, turn);
    expenses[st.owner] =
      (expenses[st.owner] ?? 0) +
      garrisonCost +
      perTurn(monumentUpkeepYear(world, id, st), pacing, turn);
    military[st.owner] = (military[st.owner] ?? 0) + garrisonCost;
    if (!st.dormant) towns[st.owner] = (towns[st.owner] ?? 0) + 1;
  }
  yield;
  // Difficulty (Phase 7): computer realms earn a bonus on their income.
  const humans = new Set(state.players.map((p) => p.factionId));
  const bonus = state.rules.aiIncomePct ?? 0;
  // Owner request (6 December 2026): the human realms' own income changes with difficulty too, and
  // the computer's may be lower than normal (Easy).
  const playerBonus = byLevel(world.rules.playerIncomePct, state.rules.difficulty, 0);
  for (const f of sortedIds(income)) {
    const pct = humans.has(f) ? playerBonus : bonus;
    if (pct !== 0) income[f] = Math.max(0, income[f]! + Math.trunc((income[f]! * pct) / 100));
  }
  // Armies in the field pay full upkeep (free slots apply to garrisons only).
  for (const aid of sortedIds(armies)) {
    const a = armies[aid]!;
    if (a.owner === 'independent') continue;
    const yearly = a.units.reduce((sum, u) => sum + (world.units[u.unit]?.upkeep ?? 0), 0);
    const armyCost = perTurn(yearly, pacing, turn);
    expenses[a.owner] = (expenses[a.owner] ?? 0) + armyCost;
    military[a.owner] = (military[a.owner] ?? 0) + armyCost;
  }
  for (const f of sortedIds(military))
    expenses[f] = expenses[f]! + realmSizeUpkeep(world.rules, towns[f] ?? 0, military[f]!);
  for (const f of sortedIds(factions)) {
    income[f] = (income[f] ?? 0) + (agentTurn.coin[f] ?? 0);
    expenses[f] = (expenses[f] ?? 0) + perTurn(agentUpkeepYear(world, state, f), pacing, turn);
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
    let worstArmy: { army: string; index: number; upkeep: number } | null = null;
    for (const aid of sortedIds(armies)) {
      const a = armies[aid]!;
      if (a.owner !== f) continue;
      a.units.forEach((u, index) => {
        const upkeep = world.units[u.unit]?.upkeep ?? 0;
        if (!worstArmy || upkeep > worstArmy.upkeep) worstArmy = { army: aid, index, upkeep };
      });
    }
    const w = worst as { settlement: string; index: number; upkeep: number } | null;
    const wa = worstArmy as { army: string; index: number; upkeep: number } | null;
    let deserted: string | null = null;
    if (wa && (!w || wa.upkeep > w.upkeep)) {
      const a = armies[wa.army]!;
      deserted = a.units[wa.index]!.unit;
      const units = a.units.filter((_, i) => i !== wa.index);
      if (units.length) armies[wa.army] = { ...a, units };
      else delete armies[wa.army];
    } else if (w) {
      deserted = settlements[w.settlement]!.garrison[w.index]!.unit;
      settlements[w.settlement]!.garrison.splice(w.index, 1);
    }
    // A realm with no settlements and no troops has nothing left to lose: no bankruptcy.
    if (deserted === null && !ids.some((id) => settlements[id]!.owner === f)) {
      fs.bankrupt = false;
      continue;
    }
    events.push({ type: 'Bankruptcy', factionId: f, desertedUnit: deserted });
  }

  yield;
  // 4. Growth.
  for (const id of ids) {
    const st = settlements[id]!;
    st.population = grownPopulation(world, st, pacing, turn);
  }
  // Owner request (26 December 2026): people from the towns around move into emptied ones.
  movePeople(world, { ...state, settlements });

  yield;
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
    // A new building list, not an edit of the old one: what was worked out from the old list
    // (its effects, remembered by the list itself) must not be mistaken for the new one's.
    st.buildings = { ...st.buildings, [front.chain]: front.level };
    st.builtThisYear += 1;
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

  // Phase 19: monuments are built on a track of their own.
  events.push(...advanceMonuments(world, settlements, turn));

  // 6. Recruitment: as many queue items progress as the settlement has recruitment slots.
  // Ships are launched into the harbour's fleet after the settlements are settled (Phase 6b).
  const launched: [string, string][] = [];
  // Owner request (27 December 2026): agents train here too, beside the soldiers.
  const enrolled: { owner: string; settlementId: string; kind: AgentKind }[] = [];
  // Owner request (Phase 17c-3): land troops trained in a town with a rally point march there.
  const rallied: { sid: string; unit: string; event: number }[] = [];
  for (const id of ids) {
    const st = settlements[id]!;
    // Phase 17b (N4): training stops while the town is besieged.
    if (st.owner === 'independent' || st.recruitQueue.length === 0 || st.siege) continue;
    const slots = Math.max(1, effect(world, st, 'recruitSlots'));
    const remaining = [];
    let soldiers = 0;
    for (const item of st.recruitQueue) {
      if (!item.agent && soldiers++ >= slots) {
        remaining.push(item);
        continue;
      }
      if (item.turnsLeft > 1) {
        remaining.push({ ...item, turnsLeft: item.turnsLeft - 1 });
        continue;
      }
      if (item.agent) {
        enrolled.push({ owner: st.owner, settlementId: id, kind: item.agent });
        continue;
      }
      const unit = world.units[item.unit];
      if (unit?.tags.includes('naval')) launched.push([id, unit.id]);
      else if (unit && st.rally?.owner === st.owner)
        rallied.push({ sid: id, unit: unit.id, event: events.length });
      else if (unit) st.garrison.push({ unit: unit.id, men: unit.men });
      events.push({ type: 'UnitRecruited', settlementId: id, owner: st.owner, unit: item.unit });
    }
    st.recruitQueue = remaining;
  }

  yield;
  // Attrition (brief §5.8): armies outside their own territory lose men on snow, in summer desert
  // and in wilderness.
  if (world.map) {
    const map = world.map;
    const snow = currentSnow(state);
    const date = dateOfTurn(turn, pacing, state.meta.startYear);
    const [normalBp = 300, harshBp = 500] = world.army.attritionBp;
    for (const aid of sortedIds(armies)) {
      const a = armies[aid]!;
      const regionIdx = map.region[a.tile] ?? 0;
      const regionOwner = regionIdx
        ? settlements[map.regionSettlement[regionIdx] ?? '']?.owner
        : undefined;
      const inOwnSettlement = settlementsOn(world, a.tile).some(
        (sid) => settlements[sid]?.owner === a.owner,
      );
      if (regionOwner === a.owner || inOwnSettlement) continue;
      const row = Math.floor(a.tile / map.cols);
      const level = isNorthernRow(row) ? snow.north : snow.south;
      const onSnow = isSnowy(map.snowTier[a.tile] ?? 255, level);
      const climate = map.terrainKeys[map.terrain[a.tile]!] === 'desert';
      const summerDesert =
        climate &&
        ((date.season === 'summer' && isNorthernRow(row)) ||
          (date.season === 'winter' && !isNorthernRow(row)) ||
          date.season === null);
      // Wilderness (brief §4): crossable, but always with the harsh rate.
      const wilderness = map.regionType?.[regionIdx] === 'wilderness';
      if (!onSnow && !summerDesert && !wilderness) continue;
      const bp = wilderness || (onSnow && state.meta.winterSeverity >= 2) ? harshBp : normalBp;
      const units = a.units
        .map((u) => ({ ...u, men: u.men - Math.max(1, Math.trunc((u.men * bp) / 10000)) }))
        .filter((u) => u.men > 0);
      if (units.length) armies[aid] = { ...a, units };
      else delete armies[aid];
    }
    // Phase 17b-2: the cold hurts troops from warm lands (N7), sandstorms strike in the desert (N8).
    events.push(
      ...weatherLosses(
        world,
        world.army.weather ?? DEFAULT_WEATHER_RULES,
        { ...state.meta, pacing },
        armies,
        (a) => {
          const row = Math.floor(a.tile / map.cols);
          const level = isNorthernRow(row) ? snow.north : snow.south;
          return {
            onSnow: isSnowy(map.snowTier[a.tile] ?? 255, level),
            winterTurn: date.season !== 'summer',
            desert: map.terrainKeys[map.terrain[a.tile]!] === 'desert',
            inOwnTown: settlementsOn(world, a.tile).some(
              (sid) => settlements[sid]?.owner === a.owner,
            ),
          };
        },
      ),
    );
  }
  yield;
  // Sieges: lift abandoned ones, build equipment, starve garrisons out of supplies (brief §5.9).
  {
    const sieged = resolveSieges(world, world.siege, { ...state, settlements, armies });
    for (const sid of stableIds(sieged.state.settlements))
      settlements[sid] = sieged.state.settlements[sid]!;
    // Phase 17b (N4): armies inside starve, and march out when their town surrenders.
    if (sieged.state.armies !== armies) {
      for (const aid of sortedIds(armies)) if (!sieged.state.armies[aid]) delete armies[aid];
      for (const aid of sortedIds(sieged.state.armies)) armies[aid] = sieged.state.armies[aid]!;
    }
    events.push(...sieged.events);
  }
  // Independent bands appear near restless settlements (brief §5.5), at most one per region.
  if (world.map && world.independent.spawnChanceBp > 0) {
    const map = world.map;
    const riotBelow = r.orderThresholdsBp[1] ?? 6000;
    let nextId = state.meta.nextArmyId;
    for (const id of ids) {
      const st = settlements[id]!;
      const tile = world.settlementTile[id];
      if (st.owner === 'independent' || st.order >= riotBelow || tile === undefined) continue;
      const region = map.region[tile] ?? 0;
      const present = sortedIds(armies).filter(
        (aid) =>
          armies[aid]!.owner === 'independent' && (map.region[armies[aid]!.tile] ?? 0) === region,
      ).length;
      if (present >= world.independent.maxPerRegion) continue;
      const [spawn, rNext] = rollBp(rng, world.independent.spawnChanceBp);
      rng = rNext;
      if (!spawn) continue;
      const unit =
        basicInfantry(world, world.settlements[id]?.culture ?? '') ?? stableIds(world.units)[0];
      if (!unit) continue;
      const taken = new Set(sortedIds(armies).map((aid) => armies[aid]!.tile));
      const c = tile % map.cols;
      const row = Math.floor(tile / map.cols);
      let spot: number | null = null;
      for (let dr = -1; dr <= 1 && spot === null; dr++) {
        for (let dc = -1; dc <= 1 && spot === null; dc++) {
          if ((dr === 0 && dc === 0) || row + dr < 0 || row + dr >= map.rows) continue;
          const t = (row + dr) * map.cols + ((((c + dc) % map.cols) + map.cols) % map.cols);
          const key = map.terrainKeys[map.terrain[t]!] ?? '';
          if (
            taken.has(t) ||
            ['deep_ocean', 'shallow_sea', 'coastal_water', 'lake', 'high_mountains'].includes(key)
          )
            continue;
          if (settlementsOn(world, t).length > 0) continue;
          spot = t;
        }
      }
      if (spot === null) continue;
      const armyId = `army_${nextId++}`;
      const men = world.units[unit]!.men;
      armies[armyId] = {
        id: armyId,
        owner: 'independent',
        tile: spot,
        units: [
          { unit, men, exp: 0 },
          { unit, men, exp: 0 },
        ],
        captain: { command: 1 },
        general: null,
        landed: false,
        movement: 0,
      };
      events.push({ type: 'IndependentBand', settlementId: id, armyId });
    }
    state = { ...state, meta: { ...state.meta, nextArmyId: nextId } };
  }
  // Owner request (Phase 17c-3): the new troops set out for their town's rally point. They join an
  // army in the town that is bound for the same place, or form a new one; with no way there (or
  // another army standing in the town) they stay in the garrison.
  if (rallied.length && world.map) {
    let nextId = state.meta.nextArmyId;
    for (const r of rallied) {
      const st = settlements[r.sid]!;
      const home = world.settlementTile[r.sid]!;
      const goal = st.rally!.tile;
      const men = world.units[r.unit]!.men;
      const here = sortedIds(armies).find((aid) => armies[aid]!.tile === home);
      const ev = events[r.event] as Extract<GameEvent, { type: 'UnitRecruited' }>;
      const bound = here ? armies[here]! : null;
      if (bound) {
        const sameWay =
          bound.owner === st.owner &&
          bound.plan?.[bound.plan.length - 1] === goal &&
          bound.units.length < world.army.maxUnits;
        if (sameWay) {
          armies = {
            ...armies,
            [here!]: { ...bound, units: [...bound.units, { unit: r.unit, men, exp: 0 }] },
          };
          events[r.event] = { ...ev, rally: 'marching' };
        } else {
          st.garrison.push({ unit: r.unit, men });
          events[r.event] = { ...ev, rally: 'stayed' };
        }
        continue;
      }
      const path = findPath(world, { ...state, settlements, armies }, st.owner, home, goal);
      if (!path || path.tiles.length === 0) {
        st.garrison.push({ unit: r.unit, men });
        events[r.event] = { ...ev, rally: 'stayed' };
        continue;
      }
      const goalTown = settlementsOn(world, goal).find(
        (sid) => settlements[sid]?.owner === st.owner,
      );
      const armyId = `army_${nextId++}`;
      // (A new record: the working one may be shared with an earlier step and frozen.)
      armies = {
        ...armies,
        [armyId]: {
          id: armyId,
          owner: st.owner,
          tile: home,
          units: [{ unit: r.unit, men, exp: 0 }],
          captain: { command: world.army.captainCommand[0] ?? 1 },
          general: null,
          landed: false,
          movement: 0,
          plan: path.tiles,
          // A rally point in another own town: the troops join its garrison there.
          ...(goalTown ? { garrisonAt: goalTown } : {}),
        },
      };
      events[r.event] = { ...ev, rally: 'marching' };
    }
    state = { ...state, meta: { ...state.meta, nextArmyId: nextId } };
  }
  yield;
  // Conquest unrest fades.
  for (const id of ids) {
    const c = settlements[id]!.conquest;
    if (c)
      settlements[id]!.conquest = c.turnsLeft > 1 ? { ...c, turnsLeft: c.turnsLeft - 1 } : null;
    // Owner request (26 December 2026): the fear after a massacre ends all at once.
    const p = settlements[id]!.petrified;
    if (p) {
      if (p.turnsLeft > 1) settlements[id]!.petrified = { ...p, turnsLeft: p.turnsLeft - 1 };
      else delete settlements[id]!.petrified;
    }
    // Phase 17c-1 (J1): so does the harm of a flood.
    const f = settlements[id]!.flood;
    if (f) {
      if (f.turnsLeft > 1) settlements[id]!.flood = { ...f, turnsLeft: f.turnsLeft - 1 };
      else delete settlements[id]!.flood;
    }
  }
  // Movement is restored for the next turn.
  for (const aid of sortedIds(armies))
    armies[aid] = {
      ...armies[aid]!,
      movement: movementOf(world, armies[aid]!.units),
      landed: false,
    };
  for (const id of ids) {
    const st = settlements[id]!;
    if (st.garrison.some((g) => g.movement !== undefined))
      st.garrison = st.garrison.map((g) => ({ unit: g.unit, men: g.men }));
  }
  yield;
  // Standing orders: armies with a planned march carry on with the new turn's movement.
  let marched = false;
  for (const aid of sortedIds(armies)) {
    const plan = armies[aid]?.plan;
    if (!plan || plan.length === 0) continue;
    yield;
    const moved = moveArmy(world, { ...state, armies, settlements }, aid, plan);
    // The march's result becomes the working record. (Speed pass 4: as it is, so that who stands
    // where is carried over from one march to the next; the steps after the last march, which
    // write to the record, get a copy of their own.)
    if (moved.state.armies !== armies) {
      armies = moved.state.armies;
      marched = true;
    }
    // Owner request (Phase 17c-3): an army that marched into its town's garrison.
    if (moved.stop === 'garrisoned')
      for (const sid of stableIds(settlements))
        if (moved.state.settlements[sid] !== settlements[sid])
          settlements[sid] = moved.state.settlements[sid]!;
  }
  if (marched) armies = { ...armies };

  yield;
  // Order shown to players reflects the new state.
  for (const id of ids) settlements[id]!.order = orderTotal(world, settlements, factions, id);

  yield;
  // 7. Calendar; on a new calendar year, family life (ageing, deaths, marriages, births, succession).
  const nextTurn = turn + 1;
  const yearNow = dateOfTurn(turn, pacing, state.meta.startYear).year;
  const yearNext = dateOfTurn(nextTurn, pacing, state.meta.startYear).year;
  // (Speed pass 4: the register of people is copied only when a year begins, and else handed on with
  // everything known of it: nobody is born, marries or dies in the middle of a year here.)
  const newYear = yearNext > yearNow;
  const life: LifeState = {
    characters: newYear ? { ...state.characters } : state.characters,
    courts: { ...state.courts },
    factions,
    settlements,
    armies,
    wars: [...state.wars],
    players: state.players.map((p) => ({ ...p })),
    nextCharacterId: state.meta.nextCharacterId,
  };
  // Phase 17d: a turn of a year and a half may cross two New Years; each year is lived in turn.
  for (let year = yearNow + 1; year <= yearNext; year++) {
    const lived = yield* yearlyLifeSteps(world, life, year, rng);
    rng = lived.rng;
    events.push(...lived.events);
    yield;
    // Governors: yearly governor traits, then this year's building count starts again.
    for (const id of ids) {
      const st = life.settlements[id]!;
      const gov = st.governor ? life.characters[st.governor] : undefined;
      if (gov && gov.deathYear === null && gov.faction === st.owner) {
        const vars = {
          age: year - gov.birthYear,
          'governor.order': st.order,
          'governor.taxRate': st.taxRate,
          'governor.rioting': st.rioting ? 1 : 0,
          'governor.built': st.builtThisYear,
          'governor.squalor': townSqualorBp(world, st),
          'governor.faithMatch':
            (st.religion[religionOf(world, life, st.owner) ?? ''] ?? 0) >= 5000 ? 1 : 0,
        };
        const res = runTriggers(world, gov, 'governor', vars, rng);
        rng = res.rng;
        life.characters[gov.id] = res.character;
        events.push(...res.events);
      }
      st.builtThisYear = 0;
    }
  }
  yield;
  // The steps above edited their own copies of these records in place. From here on they are
  // only copied, so any lookup worked out while they were changing is dropped now (speed pass).
  for (const record of [life.settlements, life.factions, life.armies, life.courts])
    forgetIndexes(record);
  if (newYear) {
    forgetIndexes(life.characters);
    // (Speed pass 4: everybody who joined got the next number, so the register's sorted ids need
    // no sorting anew.)
    const joined: string[] = [];
    for (let n = state.meta.nextCharacterId; n < life.nextCharacterId; n++) joined.push(`ch_${n}`);
    keysWith(life.characters, state.characters, joined);
  }
  const [winterSeverity, rngAfter] = rollWinterSeverity(rng, state.rules.winterSeverityBp);
  const next: GameState = {
    ...state,
    meta: { ...state.meta, turn: nextTurn, winterSeverity, nextCharacterId: life.nextCharacterId },
    rng: rngAfter,
    settlements: life.settlements,
    factions: life.factions,
    armies: life.armies,
    wars: life.wars,
    players: life.players,
    characters: life.characters,
    courts: life.courts,
  };
  // Diplomacy and religion (brief §5.10–5.11): every turn, and on each new year.
  let after: GameState = newYear ? refreshPosts(world, next) : next;
  // Phase 15a: a new ruler lets part of the realm's old quarrels and debts go.
  if (newYear)
    for (const e of events)
      if (e.type === 'Succession' && e.from !== null)
        after = newRulerForgets(world, after, e.faction);
  yield;
  // Fleets (Phase 6b): new ships put to sea, fleets regain movement, harbours are blockaded.
  for (const [sid, unit] of launched) after = launchShip(world, after, sid, unit);
  const joining = enrolAgents(
    world,
    after,
    enrolled.filter((a) => after.factions[a.owner]),
  );
  after = joining.state;
  events.push(...joining.events);
  const fleetTurn = fleetUpkeep(world, after);
  after = fleetTurn.state;
  events.push(...fleetTurn.events);
  // Phase 17b (N6): storms at sea, where the fleets ended their voyages.
  const storms = seaStorms(world, after);
  after = storms.state;
  events.push(...storms.events);
  // Phase 17c-2 (J4): the cold of the northern routes, for troops aboard.
  const cold = seaCold(world, after);
  after = cold.state;
  events.push(...cold.events);
  yield;
  const turnly = turnlyDiplomacy(after);
  after = turnly.state;
  events.push(...turnly.events);
  let faithRng = rngAfter;
  for (let year = yearNow + 1; year <= yearNext; year++) {
    // Owner request (26 December 2026): agents die of old age.
    const old = agentDeaths(after, year);
    after = old.state;
    events.push(...old.events);
    yield;
    const yearly = yearlyDiplomacy(world, after);
    yield;
    const converted = yield* yearlyConversionSteps(world, yearly.state);
    yield;
    after = yield* yearlyStandingSteps(world, converted);
    events.push(...yearly.events);
    yield;
    // Phase 18b: leaders of the faiths, censures, religious figures and pilgrims.
    const lived = yearlyFaith(world, after, year, faithRng);
    after = lived.state;
    events.push(...lived.events);
    yield;
    // Phase 18d: movements, the strain between the churches, and rival claimants.
    const ruled = yearlyRulings(world, after, year, lived.rng);
    after = ruled.state;
    faithRng = ruled.rng;
    events.push(...ruled.events);
  }
  yield;
  const home = turnlyFaith(world, after, faithRng);
  after = home.state;
  events.push(...home.events);
  yield;
  const holy = resolveSanctionedWars(world, after, newYear, home.rng, events);
  events.push(...holy.events);
  // Technology (Phase 7): inventions and diffusion once a year; effects follow owners every turn.
  let techState = holy.state;
  let techRng = holy.rng;
  yield;
  for (let year = yearNow + 1; year <= yearNext; year++) {
    const tech = yield* yearlyTechSteps(world, techState, year, techRng);
    techState = tech.state;
    techRng = tech.rng;
    events.push(...tech.events);
  }
  yield;
  techState = refreshMonuments(world, refreshTechBonus(world, techState));
  // Realm events with choices (Phase 6b).
  yield;
  const stories = yield* resolveStoriesSteps(world, techState, techRng);
  events.push(...stories.events);
  // Era crises (Phase 15a): warnings, preparations, outbreaks and aftermaths.
  yield;
  const crisisTurn = resolveCrises(world, stories.state, stories.rng);
  events.push(...crisisTurn.events);
  // Historical world events and the plague's course (Phase 7).
  yield;
  const worldTurn = resolveWorldEvents(world, crisisTurn.state, crisisTurn.rng);
  events.push(...worldTurn.events);
  // Ambitions (Phase 15a): steps whose needs now hold are done; finished ones pay their reward.
  yield;
  const ambitions = resolveAmbitions(world, worldTurn.state);
  events.push(...ambitions.events);
  // Owner request (Phase 6a): realms left without a settlement are destroyed.
  yield;
  const landless = destroyLandless(world, ambitions.state);
  events.push(...landless.events);
  // Phase 17b (N13): armies left in a realm they may not enter walk out.
  yield;
  const evicted = yield* evictTrespassersSteps(world, landless.state);
  events.push(...evicted.events);
  yield;
  // Victory, defeat and the campaign's end (Phase 7).
  const outcome = checkOutcome(
    world,
    evicted.state,
    // Every realm destroyed this turn: its dynasty ended, or it lost its last settlement.
    events.flatMap((e) => (e.type === 'FactionDestroyed' ? [e.faction] : [])),
  );
  events.push(...outcome.events);
  // Phase 17c-3 (J3): realms learn the lands they see.
  yield;
  const settled = updateIntel(
    world,
    learnFromSight(world, { ...outcome.state, rng: worldTurn.rng }),
  );
  const date = dateOfTurn(nextTurn, pacing, state.meta.startYear);
  events.push({
    type: 'TurnStarted',
    turn: nextTurn,
    year: date.year,
    season: date.season,
    winterSeverity,
  });
  return { state: settled, events, rng: worldTurn.rng };
}
