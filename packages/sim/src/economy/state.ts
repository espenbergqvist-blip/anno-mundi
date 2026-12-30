import type { AgentKind } from '../agents/agents.ts';
/** Tax rate index: 0 Low, 1 Normal, 2 High, 3 Very High. */
export type TaxRate = 0 | 1 | 2 | 3;

export interface QueuedBuilding {
  chain: string;
  level: number;
  turnsLeft: number;
  /** Coin paid when queued (refunded in full if cancelled). */
  cost: number;
}

export interface QueuedUnit {
  /** The unit's id (for an agent, its kind). */
  unit: string;
  /** Owner request (27 December 2026): agents are trained too; they appear when they are ready. */
  agent?: AgentKind;
  turnsLeft: number;
  cost: number;
}

export interface GarrisonUnit {
  unit: string;
  men: number;
  /**
   * Movement left this turn, of troops that marched here this turn (owner request, 30 December
   * 2026: from town to town they used to cross a realm in one turn). Not set: all of their own.
   */
  movement?: number;
}

/** Phase 19: a town's monument. Absent: nothing stands and nothing is begun. */
export interface MonumentState {
  /** Finished stages: 1 foundations (or the old building of 1000), 2 main work, 3 complete. */
  stage: 0 | 1 | 2 | 3;
  /** Harmed when the town was sacked: no effect until it is repaired. */
  damaged?: true;
  works?: {
    kind: 'build' | 'repair';
    /** The realm that pays; if the town changes hands, the work is lost. */
    by: string;
    turnsLeft: number;
    total: number;
    /** Coin paid (given back if the order is taken back in the same turn). */
    cost: number;
    /** Taken off the price for an old landmark. */
    credit?: number;
    since: number;
  };
  /** Of the old landmark's price, what has been taken off so far. */
  credited?: number;
}

export interface SettlementState {
  /** Faction id or 'independent'. */
  owner: string;
  /** Shown as "Independent [name]" while independent. */
  independentName: string | null;
  type: 'city' | 'castle';
  tier: number;
  population: number;
  taxRate: TaxRate;
  /** Building chain id → current level. */
  buildings: Record<string, number>;
  buildQueue: QueuedBuilding[];
  recruitQueue: QueuedUnit[];
  garrison: GarrisonUnit[];
  /** Religion shares in basis points (sum 10000). */
  religion: Record<string, number>;
  /** Public order computed at the last resolution, basis points (10000 = 100%). */
  order: number;
  /** True for the turn after a riot: no income and no construction. */
  rioting: boolean;
  /** Active siege by another faction's army (brief §5.9). */
  siege: {
    armyId: string;
    by: string;
    suppliesLeft: number;
    equipment: number;
    /** Further armies that joined the siege (owner request, Phase 7); they storm the walls together. */
    joined?: string[];
    /**
     * Owner request (Phase 17a, M6): the armies that began or joined the siege this turn. They may
     * still storm the walls this turn (a change of mind); storming uses it up.
     */
    fresh?: { turn: number; armies: string[] };
    /** Phase 17b (N4): turns the town has gone without food; it surrenders at `siege.surrenderAfterTurns`. */
    hunger?: number;
  } | null;
  /** Recent conquest: an order penalty fading over totalTurns (brief §5.9 Occupy/Sack). */
  conquest: { turnsLeft: number; totalTurns: number; orderBp: number } | null;
  /**
   * Owner request (26 December 2026): the town's people were massacred. While it lasts the survivors
   * are too frightened to revolt, and order is higher by `orderBp` (it doesn't fade).
   */
  petrified?: { turnsLeft: number; orderBp: number };
  /**
   * Phase 17c-1 (J1): the river changed course over the town. Order and growth suffer, fading over
   * `totalTurns`.
   */
  flood?: { turnsLeft: number; totalTurns: number; orderBp: number; growthBp: number };
  /**
   * Owner request (Phase 17c-3): where newly trained land troops march, set by the realm that held
   * the town then (a new owner does not inherit it).
   */
  rally?: { tile: number; owner: string };
  /** The character governing the settlement (Phase 4). */
  governor: string | null;
  /** The governor's effect, recomputed when assigned and every year. */
  governorBonus: GovernorBonus | null;
  /** Buildings completed since the last new year (for governor traits). */
  builtThisYear: number;
  /** A spy's infiltration: the gates are open to that faction until the given turn. */
  infiltrated: { by: string; untilTurn: number } | null;
  /** A hostile fleet lies off the harbour: no sea trade this turn (Phase 6b). */
  blockaded?: boolean;
  /** Not yet settled (Aotearoa, Rapa Nui at the start; Phase 7): no people, no garrison, cannot be attacked. */
  dormant?: boolean;
  /** Effects of the owner's technologies (Phase 7), recomputed at the end of each turn. */
  techBonus?: Record<string, number>;
  /** Phase 19: the town's monument, and what all monuments add here (see `refreshMonuments`). */
  monument?: MonumentState;
  wonderBonus?: Record<string, number>;
  /** Phase 18b: coin a year from pilgrims, worked out each New Year. */
  pilgrimCoin?: number;
  /** Phase 18b: order from a holy site, a relic or a religious figure here (bp). */
  holyOrderBp?: number;
}

export interface GovernorBonus {
  /** Added to the settlement's gross income (bp). */
  incomeBp: number;
  /** Added to public order (bp). */
  orderBp: number;
  /** Taken off corruption (bp of income). */
  corruptionCutBp: number;
}

export interface FactionState {
  treasury: number;
  /** Consecutive resolutions that ended with a negative treasury. */
  negativeTurns: number;
  /** Order penalty applies this turn (set by bankruptcy). */
  bankrupt: boolean;
  /** Last resolution's figures, for the UI and the turn summary. */
  lastIncome: number;
  lastExpenses: number;
  /** Standing with the religious authority of the faction's faith, −100 … +100 (brief §5.11, Phase 5). */
  standing?: number;
  /** Phase 18b: order in every town from a blessing, a censure or an absent ruler (bp). */
  faithOrderBp?: number;
  /** Phase 18d (R11): the faith the crown follows, once a ruler has changed it. */
  religion?: string;
  /** Technologies held (Phase 7; brief §5.13), sorted. */
  techs?: string[];
  /** The realm's capital when moved by its ruler (owner request, December 2026); absent: the historical one. */
  capital?: string;
  /** Turn the capital was last moved. */
  capitalMovedTurn?: number;
}
