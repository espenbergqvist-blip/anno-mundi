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
}
