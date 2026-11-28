/// <reference lib="webworker" />
import * as Comlink from 'comlink';
import { gunzipSync, gzipSync, strFromU8, strToU8 } from 'fflate';
import {
  dateOfTurn,
  hashState,
  makeSave,
  newGame,
  processTurn,
  readSave,
  type Command,
  type GameEvent,
  type GameState,
  type Pacing,
} from '@anno/sim';

export interface WorkerGameView {
  turn: number;
  year: number;
  season: 'summer' | 'winter' | null;
  pacing: Pacing;
  seed: number;
  stateHash: string;
  winterSeverity: number;
  owners: Record<string, string>;
}

let state: GameState | null = null;
let log: Command[][] = [];

function view(): WorkerGameView {
  if (!state) throw new Error('no game running');
  const d = dateOfTurn(state.meta.turn, state.meta.pacing, state.meta.startYear);
  const owners: Record<string, string> = {};
  for (const [id, s] of Object.entries(state.settlements)) owners[id] = s.owner;
  return {
    turn: state.meta.turn,
    year: d.year,
    season: d.season,
    pacing: state.meta.pacing,
    seed: state.meta.seed,
    stateHash: hashState(state),
    winterSeverity: state.meta.winterSeverity,
    owners,
  };
}

const api = {
  newGame(
    seed: number,
    pacing: Pacing,
    startYear: number,
    winterSeverityBp: number[],
    owners: { id: string; owner: string }[],
  ): WorkerGameView {
    state = newGame({
      seed,
      pacing,
      startYear,
      winterSeverityBp,
      owners,
      players: [{ id: 'p1', factionId: null }],
    });
    log = [];
    return view();
  },
  endTurn(playerId: string): { view: WorkerGameView; events: GameEvent[] } {
    if (!state) throw new Error('no game running');
    const commands: Command[] = [{ type: 'EndTurn', playerId }];
    const r = processTurn(state, commands, state.rng);
    state = r.state;
    log.push(commands);
    return { view: view(), events: r.events };
  },
  view,
  /** Gzipped save bytes (transferred, not copied). */
  save(gameVersion: string): Uint8Array {
    if (!state) throw new Error('no game running');
    const bytes = gzipSync(strToU8(JSON.stringify(makeSave(state, log, gameVersion))), {
      level: 6,
    });
    return Comlink.transfer(bytes, [bytes.buffer as ArrayBuffer]);
  },
  load(
    bytes: Uint8Array,
  ):
    | { ok: true; view: WorkerGameView; savedHash: string; migratedFrom: number | null }
    | { ok: false; reason: string } {
    let raw: unknown;
    try {
      raw = JSON.parse(strFromU8(gunzipSync(bytes)));
    } catch {
      return { ok: false, reason: 'the file is damaged or not a save' };
    }
    const r = readSave(raw);
    if (!r.ok) return r;
    state = r.save.state;
    log = r.save.recentLog;
    return { ok: true, view: view(), savedHash: r.save.stateHash, migratedFrom: r.migratedFrom };
  },
};

export type WorkerApi = typeof api;
Comlink.expose(api);
