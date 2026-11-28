import type { Pacing } from './calendar.ts';
import type { WinterSeverity } from './climate.ts';
import type { FactionState, SettlementState } from './economy/state.ts';
import type { RngState } from './rng.ts';

export type { FactionState, SettlementState } from './economy/state.ts';

/** Bump when the GameState shape changes; add a migration in save.ts. */
export const SAVE_VERSION = 3;

export interface PlayerSlot {
  id: string;
  /** null = observer (no faction). */
  factionId: string | null;
}

export interface GameState {
  meta: {
    saveVersion: number;
    scenarioId: string;
    seed: number;
    pacing: Pacing;
    startYear: number;
    turn: number;
    /** Severity of the winter in whichever hemisphere is in winter this turn (rolled each turn). */
    winterSeverity: WinterSeverity;
  };
  /** Rule numbers copied from balance.json at game start, so a save replays with its own rules. */
  rules: {
    /** Weights in basis points for [mild, normal, cold, harsh] winters. */
    winterSeverityBp: number[];
  };
  rng: RngState;
  players: PlayerSlot[];
  factions: Record<string, FactionState>;
  settlements: Record<string, SettlementState>;
}
