/** Phase 19: the numbers behind the monuments (`monuments.*` in balance.json). */
import type { Balance, MonumentEffectKind, MonumentRank } from '../data/schemas.ts';

/** Strength in the monument's own town, near a local one, near a regional one, and realm-wide. */
export type EffectReach = readonly [home: number, local: number, regional: number, realm: number];

export interface MonumentRules {
  /** Full price by rank: local, regional, realm-wide. */
  cost: readonly number[];
  /** Local monuments: percent of the price by the town's size in 1000. */
  sizePct: readonly number[];
  /** Shares of the price for the foundations, the main work and the completion. */
  stageCostPct: readonly number[];
  /** Years per stage, by rank. */
  stageYears: Readonly<Record<MonumentRank, readonly number[]>>;
  /** Share of the full effect (and upkeep) after each stage. */
  stageEffectPct: readonly number[];
  upkeep: readonly number[];
  repairCostPct: number;
  repairYears: readonly number[];
  earlyYears: number;
  /** Regions away a local and a regional monument are felt. */
  reachSteps: readonly number[];
  minorPct: number;
  capPct: number;
  prestigeCap: number;
  landmarkCreditPct: number;
  effects: Readonly<Partial<Record<MonumentEffectKind, EffectReach>>>;
  /** Effects counted once for the realm, at the monument's own town, by its rank. */
  byRank: Readonly<Partial<Record<MonumentEffectKind, readonly number[]>>>;
}

/** Whole steps (walls, roads, places): half a step rounds up, and a minor one is at least one. */
export const STEP_KINDS: ReadonlySet<MonumentEffectKind> = new Set([
  'wallLevel',
  'portLevel',
  'roadLevel',
  'garrisonSlots',
  'agentSkill',
]);
/** Steps lent to other towns only where the thing itself stands already. */
export const LENT_KINDS: ReadonlySet<MonumentEffectKind> = new Set([
  'wallLevel',
  'portLevel',
  'roadLevel',
]);

export const RANKS: readonly MonumentRank[] = ['local', 'regional', 'realm'];
export const rankIndex = (r: MonumentRank): number => RANKS.indexOf(r);

export const EFFECTS_WITH_REACH: readonly MonumentEffectKind[] = [
  'orderBp',
  'taxBp',
  'tradeBp',
  'farmBp',
  'growthBp',
  'healthBp',
  'conversionBp',
  'mineCoin',
  'pilgrimCoin',
  'garrisonSlots',
  'wallLevel',
  'portLevel',
  'roadLevel',
  'distanceCutBp',
  'agentSkill',
  'buildCostBp',
  'shipCostBp',
  'armyUpkeepBp',
];
export const EFFECTS_BY_RANK: readonly MonumentEffectKind[] = ['techDiffusionBp', 'prestige'];

export function monumentRulesFrom(balance: Balance): MonumentRules {
  const get = (k: string) => {
    const e = balance[`monuments.${k}`];
    if (!e) throw new Error(`balance.json is missing "monuments.${k}"`);
    return e.value;
  };
  const list = (k: string) => get(k) as number[];
  const num = (k: string) => get(k) as number;
  return {
    cost: list('cost'),
    sizePct: list('sizePct'),
    stageCostPct: list('stageCostPct'),
    stageYears: {
      local: list('stageYearsLocal'),
      regional: list('stageYearsRegional'),
      realm: list('stageYearsRealm'),
    },
    stageEffectPct: list('stageEffectPct'),
    upkeep: list('upkeep'),
    repairCostPct: num('repairCostPct'),
    repairYears: list('repairYears'),
    earlyYears: num('earlyYears'),
    reachSteps: list('reachSteps'),
    minorPct: num('minorPct'),
    capPct: num('capPct'),
    prestigeCap: num('prestigeCap'),
    landmarkCreditPct: num('landmarkCreditPct'),
    effects: Object.fromEntries(
      EFFECTS_WITH_REACH.map((k) => [k, list(`effect.${k}`)]),
    ) as MonumentRules['effects'],
    byRank: Object.fromEntries(
      EFFECTS_BY_RANK.map((k) => [k, list(`effectByRank.${k}`)]),
    ) as MonumentRules['byRank'],
  };
}
