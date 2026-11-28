import type { Pacing } from './calendar.ts';
import type { RngState } from './rng.ts';

/** Bump when the GameState shape changes; add a migration in save.ts. */
export const SAVE_VERSION = 1;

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
  };
  rng: RngState;
  players: PlayerSlot[];
  settlements: Record<string, SettlementState>;
}
