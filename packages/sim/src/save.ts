import { z } from 'zod';
import { CommandSchema, type Command } from './commands.ts';
import { hashState } from './hash.ts';
import { SAVE_VERSION, type GameState } from './state.ts';

const U32 = z.number().int().min(0).max(0xffffffff);

export const GameStateSchema = z
  .object({
    meta: z
      .object({
        saveVersion: z.number().int(),
        seed: z.number().int(),
        pacing: z.union([z.literal(1), z.literal(2)]),
        startYear: z.number().int(),
        turn: z.number().int().min(0),
        winterSeverity: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
      })
      .strict(),
    rules: z.object({ winterSeverityBp: z.array(z.number().int().min(0)).length(4) }).strict(),
    rng: z.tuple([U32, U32, U32, U32]),
    players: z
      .array(z.object({ id: z.string().min(1), factionId: z.string().nullable() }).strict())
      .min(1),
    settlements: z.record(z.string(), z.object({ owner: z.string() }).strict()),
  })
  .strict();

export const SaveFileSchema = z
  .object({
    saveVersion: z.number().int().min(1),
    gameVersion: z.string(),
    createdAtTurn: z.number().int().min(0),
    seed: z.number().int(),
    pacing: z.union([z.literal(1), z.literal(2)]),
    stateHash: z.string().regex(/^[0-9a-f]{16}$/),
    state: z.unknown(),
    recentLog: z.array(z.array(CommandSchema)),
  })
  .strict();

export interface SaveFile {
  saveVersion: number;
  gameVersion: string;
  createdAtTurn: number;
  seed: number;
  pacing: 1 | 2;
  stateHash: string;
  state: GameState;
  /** Commands of the last turns (outer array = turns), for replay checks and bug reports. */
  recentLog: Command[][];
}

/** How many past turns of commands a save keeps. */
export const RECENT_LOG_TURNS = 20;

export function makeSave(
  state: GameState,
  log: readonly (readonly Command[])[],
  gameVersion: string,
): SaveFile {
  return {
    saveVersion: SAVE_VERSION,
    gameVersion,
    createdAtTurn: state.meta.turn,
    seed: state.meta.seed,
    pacing: state.meta.pacing,
    stateHash: hashState(state),
    state,
    recentLog: log.slice(-RECENT_LOG_TURNS).map((t) => [...t]),
  };
}

/** Default rules given to saves made before rules were stored in the state. */
export const V1_DEFAULT_WINTER_WEIGHTS_BP = [2000, 4500, 2500, 1000];

type Json = Record<string, unknown>;

/**
 * Migrations: MIGRATIONS[n] turns a version-n save into version n+1 and
 * recomputes stateHash, because the state changes.
 */
export const MIGRATIONS: Readonly<Record<number, (save: Json) => Json>> = {
  /** v1 → v2: adds meta.winterSeverity (a normal winter) and rules.winterSeverityBp. */
  1: (save) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const migrated: Json = {
      ...state,
      meta: { ...meta, saveVersion: 2, winterSeverity: 1 },
      rules: { winterSeverityBp: [...V1_DEFAULT_WINTER_WEIGHTS_BP] },
    };
    return { ...save, saveVersion: 2, state: migrated, stateHash: hashState(migrated) };
  },
};

export type LoadResult =
  | { ok: true; save: SaveFile; hashMatches: true; migratedFrom: number | null }
  | { ok: false; reason: string };

/** Validates, migrates and hash-checks a parsed save. Never throws. */
export function readSave(raw: unknown): LoadResult {
  try {
    let obj = raw as Record<string, unknown>;
    if (typeof obj !== 'object' || obj === null) return { ok: false, reason: 'not a save file' };
    const declared = obj['saveVersion'];
    if (typeof declared !== 'number') return { ok: false, reason: 'missing saveVersion' };
    let version: number = declared;
    if (version < SAVE_VERSION) {
      // Check the old save's own fingerprint before migrating, so damage is never hidden by a migration.
      const oldHash = typeof obj['stateHash'] === 'string' ? obj['stateHash'] : '';
      if (hashState(obj['state']) !== oldHash)
        return { ok: false, reason: 'state hash mismatch in the original save' };
    }
    if (version > SAVE_VERSION) {
      return { ok: false, reason: `save is from a newer game version (format ${version})` };
    }
    while (version < SAVE_VERSION) {
      const step = MIGRATIONS[version];
      if (!step) return { ok: false, reason: `no migration from format ${version}` };
      obj = step(obj);
      version = obj['saveVersion'] as number;
    }
    const parsed = SaveFileSchema.safeParse(obj);
    if (!parsed.success)
      return { ok: false, reason: parsed.error.issues[0]?.message ?? 'invalid save' };
    const state = GameStateSchema.safeParse(parsed.data.state);
    if (!state.success)
      return { ok: false, reason: `invalid state: ${state.error.issues[0]?.message ?? ''}` };
    const hash = hashState(state.data);
    if (hash !== parsed.data.stateHash) {
      return {
        ok: false,
        reason: `state hash mismatch (saved ${parsed.data.stateHash}, computed ${hash})`,
      };
    }
    return {
      ok: true,
      hashMatches: true,
      migratedFrom: declared < SAVE_VERSION ? declared : null,
      save: { ...parsed.data, state: state.data as GameState },
    };
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : String(e) };
  }
}
