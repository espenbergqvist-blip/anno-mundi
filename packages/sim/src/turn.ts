import { dateOfTurn } from './calendar.ts';
import { rollWinterSeverity } from './climate.ts';
import { type Command, CommandSchema, validateCommand } from './commands.ts';
import type { GameEvent } from './events.ts';
import type { RngState } from './rng.ts';
import type { GameState } from './state.ts';

export interface TurnResult {
  state: GameState;
  events: GameEvent[];
  rng: RngState;
}

/**
 * The pure turn processor: applies the turn's commands in order, then runs
 * end-of-turn resolution once every player has ended the turn. Never
 * mutates its inputs.
 *
 * Global resolution order (fixed; changing it is a save-format change):
 *   1. advance calendar
 *   2. roll the new turn's winter severity
 * Later phases append: economy → growth → order → construction →
 * recruitment → ageing → events → diffusion.
 */
export function processTurn(
  state: GameState,
  commands: readonly Command[],
  rng: RngState,
): TurnResult {
  const events: GameEvent[] = [];
  const ended = new Set<string>();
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
    const reason = validateCommand(state, cmd);
    if (reason !== null) {
      events.push({ type: 'CommandRejected', commandType: cmd.type, reason });
      continue;
    }
    switch (cmd.type) {
      case 'EndTurn':
        ended.add(cmd.playerId);
        break;
    }
  }

  const allEnded = state.players.every((p) => ended.has(p.id));
  if (!allEnded) return { state, events, rng };

  const turn = state.meta.turn + 1;
  const [winterSeverity, rngAfter] = rollWinterSeverity(rng, state.rules.winterSeverityBp);
  const next: GameState = {
    ...state,
    meta: { ...state.meta, turn, winterSeverity },
    rng: rngAfter,
  };
  const date = dateOfTurn(turn, next.meta.pacing, next.meta.startYear);
  events.push({ type: 'TurnStarted', turn, year: date.year, season: date.season, winterSeverity });
  return { state: next, events, rng: rngAfter };
}
