import { DIFFICULTIES, type Difficulty, type GameState } from './state.ts';

/**
 * A per-difficulty balance value [Easy, Normal, Hard, Very hard] (owner request, 6 December 2026);
 * `fallback` when the list or the level is missing (worlds built for tests, old saves).
 */
export function byLevel(
  list: readonly number[] | undefined,
  difficulty: Difficulty | undefined,
  fallback: number,
): number {
  const i = DIFFICULTIES.indexOf(difficulty ?? 'normal');
  return list?.[i] ?? fallback;
}

/** Whether a human player holds this realm. */
export function humanRealm(state: GameState, faction: string): boolean {
  return state.players.some((p) => p.factionId === faction);
}
