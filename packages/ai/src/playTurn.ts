import {
  TurnInProgress,
  runSteps,
  stableIds,
  type Command,
  type GameEvent,
  type GameState,
  type Steps,
  type World,
} from '@anno/sim';
import { Budget } from './budget.ts';
import { decideEconomy, type AiSettings } from './economyAi.ts';
import { planMilitarySteps, type MilitarySettings } from './militaryAi.ts';
import { planAgentsSteps, planCourt, type CourtSettings } from './courtAi.ts';
import { decideDiplomacy, type DiplomacySettings } from './diplomacyAi.ts';
import { decideFaith } from './faithAi.ts';
import { decideFleets } from './fleetAi.ts';
import { decideRulings } from './rulingsAi.ts';

export interface PlayTurnResult {
  state: GameState;
  events: GameEvent[];
  /** Every command applied this turn (players, then AI factions in id order, then EndTurns): replays exactly. */
  log: Command[];
  /** Work units spent per AI faction, for reports. */
  aiWork: Record<string, number>;
}

/**
 * One full turn: the players' commands, then each AI faction's decisions in
 * faction-id order (each seeing the state left by the previous one), then
 * end-of-turn resolution. `onWork` is a test hook for injected delay.
 */
export function playTurn(
  world: World,
  state: GameState,
  playerCommands: readonly Command[],
  settings: AiSettings,
  onWork?: () => void,
  military?: MilitarySettings,
  court?: CourtSettings,
  diplomacy?: DiplomacySettings,
  /**
   * Multiplayer (19 December 2026): human realms whose player is away this turn (disconnected);
   * the computer leads them for this turn. Every laptop must be given the same set.
   */
  away: ReadonlySet<string> = new Set(),
): PlayTurnResult {
  return runSteps(
    playTurnSteps(world, state, playerCommands, settings, onWork, military, court, diplomacy, away),
  );
}

/**
 * `playTurn` in pieces (speed pass 4, December 2026): the same turn, with a pause possible after
 * every step. The game's worker works through it while the player is still thinking and throws it
 * away when an order changes what it began from. Nothing outside sees the turn before it is done,
 * and what it reads (`state`, the orders) is never changed in place, so it does not matter when
 * the pieces run or what is asked in between.
 */
export function* playTurnSteps(
  world: World,
  state: GameState,
  playerCommands: readonly Command[],
  settings: AiSettings,
  onWork?: () => void,
  military?: MilitarySettings,
  court?: CourtSettings,
  diplomacy?: DiplomacySettings,
  away: ReadonlySet<string> = new Set(),
): Steps<PlayTurnResult> {
  // The turn is played once, step by step (speed pass, December 2026): each realm's orders are
  // applied as they are chosen and the state they arrive at is the result. (Before, the finished
  // log was applied a second time from the start of the turn.) `TurnInProgress.finish` gives
  // exactly what `processTurn(world, state, log)` gives, so a command log still replays exactly.
  const turn = new TurnInProgress(world, state);
  turn.apply(playerCommands.filter((c) => c.type !== 'EndTurn'));
  yield;
  const humans = new Set(
    state.players.map((p) => p.factionId).filter((f): f is string => f !== null && !away.has(f)),
  );
  const aiWork: Record<string, number> = {};
  for (const f of stableIds(turn.state.factions)) {
    if (humans.has(f)) continue;
    if (f === 'independent') continue;
    const budget = new Budget(settings.targetsCap, onWork);
    turn.apply(decideEconomy(world, turn.state, f, settings, budget), true);
    yield;
    if (diplomacy) turn.apply(decideDiplomacy(world, turn.state, f, diplomacy, budget));
    yield;
    if (diplomacy?.faith) turn.apply(decideFaith(world, turn.state, f, diplomacy.faith, budget));
    if (diplomacy?.rulings)
      turn.apply(decideRulings(world, turn.state, f, diplomacy.rulings, budget));
    yield;
    if (court) {
      const plan = planCourt(world, turn.state, f, court, budget, turn.batch);
      turn.take(plan.commands, plan.state, plan.events);
      yield;
    }
    let militaryWork = 0;
    if (military && world.map) {
      // Phase 13a: the military planner has its own work budget, so realms with many
      // settlements (whose building choices used up the shared one) still lead their armies.
      const targets = new Budget(military.targetsCap, onWork);
      const resolves = new Budget(military.aiResolves * 8, onWork);
      const budgets = { targets, resolves };
      const plan = yield* planMilitarySteps(world, turn.state, f, military, budgets, turn.batch);
      turn.take(plan.commands, plan.state, plan.events);
      yield;
      turn.apply(decideFleets(world, turn.state, f, military, budget));
      militaryWork = targets.spent + resolves.spent;
      yield;
    }
    if (court && world.map) {
      const plan = yield* planAgentsSteps(world, turn.state, f, court, budget, turn.batch);
      turn.take(plan.commands, plan.state, plan.events);
    }
    aiWork[f] = budget.spent + militaryWork;
    yield;
  }
  turn.apply(state.players.map((p): Command => ({ type: 'EndTurn', playerId: p.id })));
  const result = yield* turn.finishSteps();
  return { state: result.state, events: result.events, log: turn.log, aiWork };
}
