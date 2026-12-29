/** What the wonder card and the Wonders window show of one monument (Phase 19, W11 and W12). */
import type { MonumentRank } from './card.ts';

/**
 * unknown: the player has no recent news of the town; waiting: something is still missing (see
 * `next.why`); ready: work can be ordered now; working: a stage or a repair is under way; other:
 * held by another realm (or by nobody's).
 */
export type WonderState =
  'unknown' | 'waiting' | 'ready' | 'working' | 'finished' | 'damaged' | 'other';

export interface WonderEffectView {
  kind: string;
  /** In its own town. */
  home: number;
  /** In each other town it reaches. */
  far: number;
  main: boolean;
  /** The present holder's faith is not the monument's: this part rests. */
  rests: boolean;
}

export interface WonderView {
  id: string;
  name: string;
  localName: string | null;
  lang: string | null;
  region: string;
  rank: MonumentRank;
  town: string;
  townName: string;
  builder: string | null;
  begun: number | null;
  finished: number | null;
  approx: boolean;
  history: string;
  why: string;
  state: WonderState;
  /** Finished stages (0–3), or null without recent news. */
  stage: 0 | 1 | 2 | 3 | null;
  damaged: boolean;
  /** It stood already in 1000 (not built from nothing). */
  standing: boolean;
  holder: { id: string; name: string; color: string } | null;
  mine: boolean;
  works: {
    kind: 'build' | 'repair';
    left: number;
    total: number;
    /** A siege or unrest has stopped the work. */
    halted: boolean;
    /** Ordered this turn: it can be taken back. */
    undo: boolean;
  } | null;
  /** The next piece of work, for its holder. */
  next: {
    action: 'build' | 'repair';
    stage: number;
    cost: number;
    /** Taken off for the old landmark it replaces. */
    credit: number;
    turns: number;
    ok: boolean;
    why: { key: string; params: Record<string, string | number> } | null;
  } | null;
  /** Whole price and yearly upkeep when finished. */
  cost: number;
  upkeep: number;
  /** Effects when finished, and those working now. */
  effects: WonderEffectView[];
  now: WonderEffectView[];
  /** Other towns of the holder it reaches now. */
  reaches: number;
}

/**
 * What the start of a turn has to say of one of the player's wonders. stage, finished, repaired:
 * work was completed this turn; ready: nothing was completed, but the next step can be ordered now
 * and could not a turn ago; waiting: begun, and its next step could be ordered already before.
 */
export interface WonderNews extends Pick<
  WonderView,
  'id' | 'name' | 'rank' | 'standing' | 'town' | 'townName' | 'next'
> {
  what: 'stage' | 'finished' | 'repaired' | 'ready' | 'waiting';
  /** Finished steps now. */
  stage: number;
  /** A ruler of this game has worked on it, or it lies damaged. */
  begun: boolean;
}
