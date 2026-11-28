import type { Pacing } from './calendar.ts';
import { rollWinterSeverity, validateSeverityWeights } from './climate.ts';
import { seedRng } from './rng.ts';
import { SAVE_VERSION, type GameState, type PlayerSlot } from './state.ts';
import { compareIds } from './util/sortedIds.ts';

export interface NewGameConfig {
  seed: number;
  pacing: Pacing;
  startYear: number;
  players: PlayerSlot[];
  /** balance.json `climate.winterSeverityBp`. */
  winterSeverityBp: readonly number[];
  /** Settlement id → starting owner (from data). */
  owners: ReadonlyArray<{ id: string; owner: string }>;
}

export function newGame(config: NewGameConfig): GameState {
  if (config.players.length === 0) throw new Error('at least one player slot is required');
  const weightsProblem = validateSeverityWeights(config.winterSeverityBp);
  if (weightsProblem) throw new Error(`winterSeverityBp: ${weightsProblem}`);
  const [winterSeverity, rng] = rollWinterSeverity(seedRng(config.seed), config.winterSeverityBp);
  const settlements: GameState['settlements'] = {};
  const sorted = [...config.owners].sort((a, b) => compareIds(a.id, b.id));
  for (const s of sorted) {
    if (settlements[s.id]) throw new Error(`duplicate settlement ${s.id}`);
    settlements[s.id] = { owner: s.owner };
  }
  return {
    meta: {
      saveVersion: SAVE_VERSION,
      seed: config.seed,
      pacing: config.pacing,
      startYear: config.startYear,
      turn: 0,
      winterSeverity,
    },
    rules: { winterSeverityBp: [...config.winterSeverityBp] },
    rng,
    players: config.players.map((p) => ({ ...p })),
    settlements,
  };
}
