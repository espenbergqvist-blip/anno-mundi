import type { Pacing } from './calendar.ts';
import type { WinterSeverity } from './climate.ts';
import type { FactionState, SettlementState } from './economy/state.ts';
import type { ArmyState } from './military/state.ts';
import type { WarRecord } from './military/war.ts';
import type { RngState } from './rng.ts';

export type { FactionState, SettlementState } from './economy/state.ts';
export type { ArmyState, ArmyUnit } from './military/state.ts';

/** Bump when the GameState shape changes; add a migration in save.ts. */
export const SAVE_VERSION = 4;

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
    /** Next number for army ids (army_1, army_2, …). */
    nextArmyId: number;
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
  armies: Record<string, ArmyState>;
  /** Pairs at war, as "a|b" with a < b, sorted. */
  wars: string[];
  /** Per war: when it began and what each side has lost. */
  warInfo: Record<string, WarRecord>;
  /** Sacks remembered by the victims' culture group until a year (brief §5.9; used by diplomacy in Phase 5). */
  sackMemory: { culture: string; by: string; untilYear: number }[];
}
