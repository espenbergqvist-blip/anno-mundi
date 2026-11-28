import type { Balance } from '@anno/sim';
import type { AiSettings } from './economyAi.ts';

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
  };
}
