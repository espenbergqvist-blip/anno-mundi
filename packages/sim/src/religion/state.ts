/** Phase 18d (R8): how a realm answered a call to a holy war. */
export const CALL_ANSWERS = ['join', 'pay', 'promise', 'refuse', 'silent'] as const;
export type CallAnswer = (typeof CALL_ANSWERS)[number];

/** Why a holy war was called. */
export const CALL_REASONS = ['history', 'petition', 'site', 'border', 'censure', 'ruler'] as const;
export type CallReason = (typeof CALL_REASONS)[number];

/** A Sanctioned War (brief §5.11): a call to take one settlement from another faith or a realm in bad standing. */
export interface SanctionedWar {
  id: string;
  /** Who declared it: a religious authority id, or a faction whose ruler has Piety ≥ 7. */
  by: string;
  religion: string;
  target: string;
  /** Owner of the target when it was declared. */
  targetOwner: string;
  declaredTurn: number;
  endsTurn: number;
  joiners: string[];
  /** Joiners who turned back (and lost men to desertion). */
  left: string[];
  // ---- Phase 18d ----
  reason: CallReason;
  /** The historical call it is (`data/faith/calls.json`), or null. */
  call: string | null;
  answers: Record<string, CallAnswer>;
  /** What each realm has done for it (battles, towns, coin). */
  score: Record<string, number>;
  /** A great host is on the road, and arrives this turn. */
  hostTurn: number | null;
  /** The first goal, if its leaders have turned aside from it. */
  aside: string | null;
  /** What the defender has already tried. */
  defences: string[];
  /** It has succeeded: the victor must settle what becomes of the town by this turn. */
  spoils: { winner: string; formerOwner: string; untilTurn: number } | null;
}
