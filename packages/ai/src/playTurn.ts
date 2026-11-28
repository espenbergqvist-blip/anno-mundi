import {
  applyCommands,
  processTurn,
  sortedIds,
  type Command,
  type GameEvent,
  type GameState,
  type World,
} from '@anno/sim';
import { Budget } from './budget.ts';
import { decideEconomy, type AiSettings } from './economyAi.ts';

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
): PlayTurnResult {
  const nonEnd = playerCommands.filter((c) => c.type !== 'EndTurn');
  const log: Command[] = [...nonEnd];
  let s = applyCommands(world, state, nonEnd).state;
  const humans = new Set(
    state.players.map((p) => p.factionId).filter((f): f is string => f !== null),
  );
  const aiWork: Record<string, number> = {};
  for (const f of sortedIds(s.factions)) {
    if (humans.has(f)) continue;
    const budget = new Budget(settings.targetsCap, onWork);
    const cmds = decideEconomy(world, s, f, settings, budget);
    aiWork[f] = budget.spent;
    s = applyCommands(world, s, cmds).state;
    log.push(...cmds);
  }
  for (const p of state.players) log.push({ type: 'EndTurn', playerId: p.id });
  const result = processTurn(world, state, log, state.rng);
  return { state: result.state, events: result.events, log, aiWork };
}
