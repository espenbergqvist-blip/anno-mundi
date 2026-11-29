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
import { decideMilitary, type MilitarySettings } from './militaryAi.ts';
import { decideAgents, decideCourt, type CourtSettings } from './courtAi.ts';
import { decideDiplomacy, type DiplomacySettings } from './diplomacyAi.ts';
import { decideFleets } from './fleetAi.ts';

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
    if (f === 'independent') continue;
    const budget = new Budget(settings.targetsCap, onWork);
    const cmds = decideEconomy(world, s, f, settings, budget);
    s = applyCommands(world, s, cmds).state;
    log.push(...cmds);
    if (diplomacy) {
      const dcmds = decideDiplomacy(world, s, f, diplomacy, budget);
      s = applyCommands(world, s, dcmds).state;
      log.push(...dcmds);
    }
    if (court) {
      const ccmds = decideCourt(world, s, f, court, budget);
      s = applyCommands(world, s, ccmds).state;
      log.push(...ccmds);
    }
    let work = budget.spent;
    if (military && world.map) {
      const resolves = new Budget(military.aiResolves * 8, onWork);
      const mcmds = decideMilitary(world, s, f, military, { targets: budget, resolves });
      s = applyCommands(world, s, mcmds).state;
      log.push(...mcmds);
      work = budget.spent + resolves.spent;
      const fcmds = decideFleets(world, s, f, military, budget);
      s = applyCommands(world, s, fcmds).state;
      log.push(...fcmds);
      work = budget.spent + resolves.spent;
    }
    if (court && world.map) {
      const acmds = decideAgents(world, s, f, court, budget);
      s = applyCommands(world, s, acmds).state;
      log.push(...acmds);
      work = Math.max(work, budget.spent);
    }
    aiWork[f] = work;
  }
  for (const p of state.players) log.push({ type: 'EndTurn', playerId: p.id });
  const result = processTurn(world, state, log, state.rng);
  return { state: result.state, events: result.events, log, aiWork };
}
