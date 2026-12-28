import type { Balance } from '@anno/sim';
import type { AiSettings } from './economyAi.ts';
import type { CourtSettings } from './courtAi.ts';
import type { DiplomacySettings } from './diplomacyAi.ts';
import type { MilitarySettings } from './militaryAi.ts';

export function aiSettingsFrom(balance: Balance): AiSettings {
  const num = (k: string): number => {
    const v = balance[k]?.value;
    if (typeof v !== 'number') throw new Error(`balance.json is missing ${k}`);
    return v;
  };
  const list = balance['ai.spendingPeaceBp']?.value;
  if (!Array.isArray(list)) throw new Error('balance.json is missing ai.spendingPeaceBp');
  return {
    targetsCap: num('ai.budget.regional.targetsScored'),
    spendingPeaceBp: list,
    orderLowerTaxBelowBp: num('ai.orderLowerTaxBelowBp'),
    orderRaiseTaxAboveBp: num('ai.orderRaiseTaxAboveBp'),
    orderRecruitBelowBp: num('ai.orderRecruitBelowBp'),
    buildQueueTarget: num('ai.buildQueueTarget'),
    spendingWarBp: balance['ai.spendingWarBp']!.value as number[],
    warGarrisonExtra: num('ai.warGarrisonExtra'),
    peaceGarrisonExtra: num('ai.peaceGarrisonExtra'),
    richTreasuryYears: num('ai.richTreasuryYears'),
    richGarrisonBonus: num('ai.richGarrisonBonus'),
    shipsPerRealm: num('ai.shipsPerRealm'),
    richMaxSteps: num('ai.richMaxSteps'),
    garrisonExtraByDifficulty: balance['ai.garrisonExtraByDifficulty']!.value as number[],
    disbandReserveTurns: num('ai.disbandReserveTurns'),
    monuments: {
      reserveYears: num('ai.monumentReserveYears'),
      saveYears: num('ai.monumentSaveYears'),
      saveBuildPct: num('ai.monumentSaveBuildPct'),
      minOrderBp: num('ai.monumentMinOrderBp'),
      interestBp: balance['ai.monumentInterestBp']!.value as number[],
      startChanceBp: num('ai.monumentStartChanceBp'),
    },
  };
}

export function militarySettingsFrom(balance: Balance): MilitarySettings {
  const v = (k: string) => {
    const e = balance[k];
    if (!e) throw new Error(`balance.json is missing ${k}`);
    return e.value;
  };
  return {
    warGraceYears: v('ai.warGraceYears') as number,
    declareWarChanceBp: v('ai.declareWarChanceBp') as number[],
    declareWarStrengthPct: v('ai.declareWarStrengthPct') as number,
    frontRadiusTiles: v('ai.frontRadiusTiles') as number,
    enemyWarDiscountPct: v('ai.enemyWarDiscountPct') as number,
    declareWarMinTotalPct: v('ai.declareWarMinTotalPct') as number,
    declareWarReserveTurns: v('ai.declareWarReserveTurns') as number,
    independentTargetPenaltyTiles: v('ai.independentTargetPenaltyTiles') as number,
    ambitionTargetPullTiles: v('ai.ambitionTargetPullTiles') as number,
    holyTargetPullTiles: v('ai.holyTargetPullTiles') as number,
    ambitionWarBonusPct: v('ai.ambitionWarBonusPct') as number,
    armyActionsPerTurn: v('ai.armyActionsPerTurn') as number[],
    targetsCap: v('ai.budget.military.targetsScored') as number,
    maxWars: v('ai.maxWars') as number,
    maxWarsByDifficulty: v('ai.maxWarsByDifficulty') as number[],
    attackMinBp: v('ai.attackMinBpByDifficulty') as number[],
    assaultMaxWallPct: v('ai.assaultMaxWallPctByDifficulty') as number[],
    fieldArmyPerSettlements: v('ai.fieldArmyPerSettlements') as number,
    fieldArmyPerSettlementsByDifficulty: v('ai.fieldArmyPerSettlementsByDifficulty') as number[],
    fleetHuntTiles: v('ai.fleetHuntTiles') as number,
    fleetAttackRatioPct: v('ai.fleetAttackRatioPct') as number,
    pathNodes: v('ai.budget.regional.pathNodes') as number,
    pathHeuristicPct: v('ai.pathHeuristicPct') as number,
    aiResolves: v('battle.aiResolves') as number,
    aiCloseCallBp: v('battle.aiCloseCallBp') as number[],
  };
}

export function courtSettingsFrom(balance: Balance): CourtSettings {
  const num = (k: string): number => {
    const v = balance[k]?.value;
    if (typeof v !== 'number') throw new Error(`balance.json is missing ${k}`);
    return v;
  };
  return {
    agentMinChanceBp: num('ai.agentMinChanceBp'),
    agentReserveYears: num('ai.agentReserveYears'),
    pathNodes: num('ai.budget.regional.pathNodes'),
    pathHeuristicPct: num('ai.pathHeuristicPct'),
  };
}

export function diplomacySettingsFrom(balance: Balance): DiplomacySettings {
  const num = (k: string): number => {
    const v = balance[k]?.value;
    if (typeof v !== 'number') throw new Error(`balance.json is missing ${k}`);
    return v;
  };
  return {
    dealsPerTurn: num('ai.dealsPerTurn'),
    allianceAttitude: num('ai.allianceAttitude'),
    marriageChanceBp: num('ai.marriageChanceBp'),
    vassalStrengthPct: num('ai.vassalStrengthPct'),
    humanOfferChanceBp: num('ai.humanOfferChanceBp'),
    peaceOfferPaymentTurns: num('ai.peaceOfferPaymentTurns'),
    faith: { standingGoal: num('ai.faithStandingGoal'), spendPct: num('ai.faithSpendPct') },
    rulings: { spendPct: num('ai.faithSpendPct'), convertBp: num('ai.faithConvertBp') },
  };
}
