import { TECH_KEYS, type TechRules } from '../tech/tech.ts';
import type { Balance } from '../data/schemas.ts';
import { sortedIds } from '../util/sortedIds.ts';

/** Every economy, growth and order number, read from balance.json (brief §5.4–5.5). */
export interface EconomyRules {
  baseTaxPerPopMilli: number;
  taxFactorPct: readonly number[];
  castleTaxPct: number;
  castleTradePct: number;
  farmCoinPerPopMilli: number;
  corruptionPerStepBp: number;
  corruptionCapBp: number;
  tradeBaseCoin: number;
  tradeLinkMaxSteps: number;
  marketTradePctPerLevel: number;
  roadTradePctPerLevel: number;
  seaTradeTilesPerBonusPct: number;
  seaTradeMaxTiles: number;
  seaLanesPerPort: number;
  freeGarrisonSlots: readonly number[];
  bankruptcyTurns: number;
  bankruptcyOrderBp: number;
  growthBaseBp: number;
  growthTaxBp: readonly number[];
  squalorPerThousandBp: number;
  orderBaseBp: number;
  garrisonPerManBp: number;
  garrisonCapBp: number;
  orderTaxBp: readonly number[];
  distancePerStepBp: number;
  /** Most that communication technologies can cut the cost of distance, basis points. */
  distanceMaxCutBp: number;
  /** Moving the capital (owner request, December 2026): coin, and years before it can move again. */
  capitalMoveCost: number;
  capitalMoveCooldownYears: number;
  faithMaxBp: number;
  cultureDifferenceBp: number;
  /**
   * Owner request (23 December 2026): order lost to squalor grows with the square of population:
   * thousandths of a basis point per (thousand people)², and the most it can take.
   */
  squalorOrderMilliPerKSq: number;
  squalorOrderMaxBp: number;
  /** Owner request (23 December 2026): the town size at which growth is neither sped nor slowed. */
  growthSizeRefPop: number;
  /** Owner request (26 December 2026): people moving into emptied towns (see economy/migration.ts). */
  migrationVillagePop: number;
  migrationCastlePct: number;
  migrationFillPct: number;
  migrationDrawBp: number;
  migrationLeaveBp: number;
  migrationForeignPct: number;
  migrationSeaTiles: number;
  orderThresholdsBp: readonly number[];
  /** Phase 17b-2 (N10): order at or above this is content (display only: sounds and looks). */
  orderContentBp?: number;
  /** Phase 17b-2 (N11): upkeep that grows with the size of the realm (see `realmSizeUpkeep`). */
  realmUpkeepPctPerTown?: number;
  realmUpkeepFreeTowns?: number;
  realmUpkeepMaxPct?: number;
  /** Phase 17b-2 (N11): building price by level, percent of the data's price (levels 1, 2, …). */
  levelCostPct?: readonly number[];
  /** Phase 17c-1 (J1): a river's change of course (see events/world.ts `riverShift`). */
  floodDeathsBp?: number;
  floodOrderBp?: number;
  floodGrowthBp?: number;
  floodYears?: number;
  floodReachTiles?: number;
  riotChancePerBp: number;
  revoltChancePerBp: number;
  revoltDefectBp: number;
  cityTierMinPop: readonly number[];
  castleTierPopCap: readonly number[];
  buildQueueMax: number;
  /** Share of a level's cost returned when it is torn down (Phase 8). */
  demolishRefundPct: number;
  recruitQueueMax: number;
  startGarrisonUnitsByTier: readonly number[];
  /** Scale on every unit's recruitment cost and yearly upkeep, in percent (Phase 3 balance). */
  unitCostPct: number;
  unitUpkeepPct: number;
  /**
   * Owner request (6 December 2026), by difficulty [Easy, Normal, Hard, Very hard]: the human realms'
   * income (+/− percent), recruitment cost (percent) and starting coin (percent), and how much
   * computer realms favour a human realm as a war target (percent; 100 = like any other).
   */
  playerIncomePct: readonly number[];
  playerRecruitCostPct: readonly number[];
  playerStartCoinPct: readonly number[];
  aiTargetHumanPct: readonly number[];
  /** Review (14 December 2026): strength a computer realm needs at the front to declare war, by level (percent). */
  aiDeclareMarginPct: readonly number[];
  /** Owner request (14 December 2026): years a starting war on a human realm is a ceasefire, by level. */
  startCeasefireYears: readonly number[];
  /** Design review, batch 4: quiet turns before a human realm is offered a small decision (0 = never). */
  quietTurnsBeforeNudge: number;
  nudgeRegionalWeight: number;
}

const KEYS: Readonly<Record<keyof EconomyRules, string>> = {
  baseTaxPerPopMilli: 'economy.baseTaxPerPopMilli',
  taxFactorPct: 'economy.taxFactorPct',
  castleTaxPct: 'economy.castleTaxPct',
  castleTradePct: 'economy.castleTradePct',
  farmCoinPerPopMilli: 'economy.farmCoinPerPopMilli',
  corruptionPerStepBp: 'economy.corruptionPerStepBp',
  corruptionCapBp: 'economy.corruptionCapBp',
  tradeBaseCoin: 'economy.tradeBaseCoin',
  tradeLinkMaxSteps: 'economy.tradeLinkMaxSteps',
  marketTradePctPerLevel: 'economy.marketTradePctPerLevel',
  roadTradePctPerLevel: 'economy.roadTradePctPerLevel',
  seaTradeTilesPerBonusPct: 'economy.seaTradeTilesPerBonusPct',
  seaTradeMaxTiles: 'economy.seaTradeMaxTiles',
  seaLanesPerPort: 'economy.seaLanesPerPort',
  freeGarrisonSlots: 'economy.freeGarrisonSlots',
  unitCostPct: 'economy.unitCostPct',
  unitUpkeepPct: 'economy.unitUpkeepPct',
  playerIncomePct: 'difficulty.playerIncomePct',
  playerRecruitCostPct: 'difficulty.playerRecruitCostPct',
  playerStartCoinPct: 'difficulty.playerStartCoinPct',
  aiTargetHumanPct: 'difficulty.aiTargetHumanPct',
  aiDeclareMarginPct: 'difficulty.aiDeclareMarginPct',
  startCeasefireYears: 'difficulty.startCeasefireYears',
  quietTurnsBeforeNudge: 'events.quietTurnsBeforeNudge',
  nudgeRegionalWeight: 'events.nudgeRegionalWeight',
  bankruptcyTurns: 'economy.bankruptcyTurns',
  bankruptcyOrderBp: 'economy.bankruptcyOrderBp',
  growthBaseBp: 'growth.baseBp',
  growthTaxBp: 'growth.taxBp',
  squalorPerThousandBp: 'growth.squalorPerThousandBp',
  orderBaseBp: 'order.baseBp',
  garrisonPerManBp: 'order.garrisonPerManBp',
  garrisonCapBp: 'order.garrisonCapBp',
  orderTaxBp: 'order.taxBp',
  distancePerStepBp: 'order.distancePerStepBp',
  distanceMaxCutBp: 'order.distanceMaxCutBp',
  capitalMoveCost: 'capital.moveCost',
  capitalMoveCooldownYears: 'capital.moveCooldownYears',
  faithMaxBp: 'order.faithMaxBp',
  cultureDifferenceBp: 'order.cultureDifferenceBp',
  squalorOrderMilliPerKSq: 'order.squalorMilliPerThousandSq',
  squalorOrderMaxBp: 'order.squalorMaxBp',
  growthSizeRefPop: 'growth.sizeRefPop',
  migrationVillagePop: 'migration.villagePop',
  migrationCastlePct: 'migration.castlePct',
  migrationFillPct: 'migration.fillPct',
  migrationDrawBp: 'migration.drawBp',
  migrationLeaveBp: 'migration.leaveBp',
  migrationForeignPct: 'migration.foreignPct',
  migrationSeaTiles: 'migration.seaTiles',
  orderThresholdsBp: 'order.thresholdsBp',
  orderContentBp: 'order.contentBp',
  realmUpkeepPctPerTown: 'economy.realmUpkeepPctPerTown',
  realmUpkeepFreeTowns: 'economy.realmUpkeepFreeTowns',
  realmUpkeepMaxPct: 'economy.realmUpkeepMaxPct',
  levelCostPct: 'construction.levelCostPct',
  floodDeathsBp: 'rivers.floodDeathsBp',
  floodOrderBp: 'rivers.floodOrderBp',
  floodGrowthBp: 'rivers.floodGrowthBp',
  floodYears: 'rivers.floodYears',
  floodReachTiles: 'rivers.floodReachTiles',
  riotChancePerBp: 'order.riotChancePerBp',
  revoltChancePerBp: 'order.revoltChancePerBp',
  revoltDefectBp: 'order.revoltDefectBp',
  cityTierMinPop: 'settlement.cityTierMinPop',
  castleTierPopCap: 'settlement.castleTierPopCap',
  buildQueueMax: 'construction.queueMax',
  demolishRefundPct: 'construction.demolishRefundPct',
  recruitQueueMax: 'recruitment.queueMax',
  startGarrisonUnitsByTier: 'start.garrisonUnitsByTier',
};

export function economyRulesFrom(balance: Balance): EconomyRules {
  const out: Record<string, number | readonly number[]> = {};
  for (const field of sortedIds(KEYS)) {
    const key = KEYS[field as keyof EconomyRules];
    const entry = balance[key];
    if (!entry) throw new Error(`balance.json is missing "${key}"`);
    out[field] = entry.value;
  }
  return out as unknown as EconomyRules;
}

import type { ArmyRules } from './world.ts';

export function armyRulesFrom(balance: Balance): ArmyRules {
  const get = (k: string) => {
    const e = balance[k];
    if (!e) throw new Error(`balance.json is missing "${k}"`);
    return e.value;
  };
  return {
    maxUnits: get('army.maxUnits') as number,
    movementPoints: get('army.movementPoints') as number[],
    terrainCost: get('army.terrainCost') as number[],
    snowCostPct: get('army.snowCostPct') as number,
    riverCrossingCost: get('army.riverCrossingCost') as number,
    roadStepCostPct: get('army.roadStepCostPct') as number[],
    fleetMovement: get('army.fleetMovement') as number,
    stormChanceBp: get('sea.stormChanceBp') as number[],
    stormSeasons: get('sea.stormSeasons') as number[],
    stormSinkBp: get('sea.stormSinkBp') as number,
    stormLossBp: get('sea.stormLossBp') as number,
    battleCostPct: get('army.battleCostPct') as number,
    attritionBp: get('army.attritionBp') as number[],
    weather: {
      coldBp: get('attrition.coldBp') as number[],
      coldTownPct: get('attrition.coldTownPct') as number,
      acclimatiseWinters: get('attrition.acclimatiseWinters') as number,
      sandstormChanceBp: get('attrition.sandstormChanceBp') as number[],
      sandstormLossBp: get('attrition.sandstormLossBp') as number[],
      coldSeaLat: get('attrition.coldSeaLat') as number,
    },
    captainCommand: get('army.captainCommand') as number[],
  };
}

/** Technology diffusion rules from balance.json (`tech.*`, Phase 7). */
export function techRulesFrom(balance: Balance): TechRules {
  const out: Partial<Record<keyof TechRules, number>> = {};
  for (const k of TECH_KEYS) {
    const v = balance[`tech.${k}`]?.value;
    if (typeof v !== 'number') throw new Error(`balance.json is missing tech.${k}`);
    out[k] = v;
  }
  return out as TechRules;
}
