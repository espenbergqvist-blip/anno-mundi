import { describe, expect, it } from 'vitest';
import { realmSizeUpkeep } from '../../packages/sim/src/economy/formulas.ts';
import type { EconomyRules } from '../../packages/sim/src/economy/rules.ts';
import { testWorld } from '../../packages/sim/src/testing/fixtures.ts';

/** Phase 17b-2 (N11): soldiers cost more in a big realm. */
describe('realm-size upkeep (N11)', () => {
  const rules: EconomyRules = {
    ...testWorld().rules,
    realmUpkeepPctPerTown: 2,
    realmUpkeepFreeTowns: 8,
    realmUpkeepMaxPct: 60,
  };

  it('leaves small realms alone and grows 2% a settlement beyond eight', () => {
    expect(realmSizeUpkeep(rules, 8, 1000)).toBe(0);
    expect(realmSizeUpkeep(rules, 9, 1000)).toBe(20);
    expect(realmSizeUpkeep(rules, 20, 1000)).toBe(240);
  });

  it('stops at 60%, and is nothing without soldiers or without the rule', () => {
    expect(realmSizeUpkeep(rules, 38, 1000)).toBe(600);
    expect(realmSizeUpkeep(rules, 200, 1000)).toBe(600);
    expect(realmSizeUpkeep(rules, 50, 0)).toBe(0);
    expect(realmSizeUpkeep({ ...rules, realmUpkeepPctPerTown: 0 }, 50, 1000)).toBe(0);
  });
});

describe('pricier top building levels (N11)', () => {
  it('level 3 costs 10% more than listed, level 4 30%; the first two as listed', async () => {
    const { buildingLevelCost } = await import('../../packages/sim/src/economy/eligibility.ts');
    const w = testWorld();
    const chain = Object.keys(w.buildings)
      .sort()
      .find((id) => (w.buildings[id]?.levels.length ?? 0) >= 3)!;
    const listed = (l: number) => w.buildings[chain]!.levels[l - 1]!.cost;
    expect(w.rules.levelCostPct).toEqual([100, 100, 110, 130, 160, 200]);
    expect(buildingLevelCost(w, chain, 1)).toBe(listed(1));
    expect(buildingLevelCost(w, chain, 2)).toBe(listed(2));
    expect(buildingLevelCost(w, chain, 3)).toBe(Math.trunc((listed(3) * 110) / 100));
  });
});
