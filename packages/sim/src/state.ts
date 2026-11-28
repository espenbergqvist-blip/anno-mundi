import type { Pacing } from './calendar.ts';
import type { WinterSeverity } from './climate.ts';
import type { RngState } from './rng.ts';

/** Bump when the GameState shape changes; add a migration in save.ts. */
export const SAVE_VERSION = 2;

export interface PlayerSlot {
  id: string;
  /** null = observer (Phase 1 has no faction selection yet). */
  factionId: string | null;
}

export interface SettlementState {
  owner: string;
}

export interface GameState {
  meta: {
    saveVersion: number;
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
  settlements: Record<string, SettlementState>;
}
