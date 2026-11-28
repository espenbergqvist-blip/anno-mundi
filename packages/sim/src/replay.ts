import type { Command } from './commands.ts';
import type { World } from './economy/world.ts';
import { hashState } from './hash.ts';
import type { GameState } from './state.ts';
import { processTurn } from './turn.ts';

/** Re-runs a command log (one list per turn) from an initial state. */
export function replay(
  world: World,
  initial: GameState,
  log: readonly (readonly Command[])[],
): GameState {
  let state = initial;
  for (const turnCommands of log) {
    state = processTurn(world, state, turnCommands, state.rng).state;
  }
  return state;
}

export function replayHash(
  world: World,
  initial: GameState,
  log: readonly (readonly Command[])[],
): string {
  return hashState(replay(world, initial, log));
}
