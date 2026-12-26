import { describe, expect, it } from 'vitest';
import { rules, testGame, testWorld } from '../testing/fixtures.ts';
import type { ArmyState } from '../state.ts';
import {
  buildTurns,
  corruptionBp,
  effect,
  farmYear,
  garrisonUpkeepYear,
  grownPopulation,
  growthBpYear,
  growthBreakdown,
  majorityReligion,
  orderBreakdown,
  perTurn,
  revoltChanceBp,
  townRevoltChanceBp,
  riotChanceBp,
  settlementIncomeYear,
  sizeGrowthBp,
  soldiersInTown,
  squalorBp,
  squalorOrderBp,
  taxYear,
  tradeLinks,
} from './formulas.ts';

describe('perTurn', () => {
  it('splits a year exactly across turns, extra unit first', () => {
    expect(perTurn(101, 2, 0) + perTurn(101, 2, 1)).toBe(101);
    expect(perTurn(101, 2, 0)).toBe(51);
    expect(perTurn(101, 2, 1)).toBe(50);
    expect(perTurn(-7, 2, 0) + perTurn(-7, 2, 1)).toBe(-7);
    expect(perTurn(99, 1, 5)).toBe(99);
  });
});

describe('tax, farming, corruption', () => {
  it('tax follows population × base × factor × modifiers (brief §5.4)', () => {
    // 2000 pop × 0.095 coin = 190 at Normal; Low 60%, Very High 180% (design review, 14 December 2026).
    expect(taxYear(rules, 2000, 1, 0, false)).toBe(190);
    expect(taxYear(rules, 2000, 0, 0, false)).toBe(114);
    expect(taxYear(rules, 2000, 3, 0, false)).toBe(342);
    expect(taxYear(rules, 2000, 1, 5000, false)).toBe(285);
    expect(taxYear(rules, 2000, 1, 0, true)).toBe(114); // castles 60%
  });

  it('farming scales with farm effect', () => {
    expect(farmYear(rules, 10000, 0)).toBe(0);
    expect(farmYear(rules, 10000, 10000)).toBe(600);
  });

  it('corruption grows per step and is capped at 40%', () => {
    expect(corruptionBp(rules, 0)).toBe(0);
    expect(corruptionBp(rules, 2)).toBe(800);
    expect(corruptionBp(rules, 50)).toBe(4000);
    expect(corruptionBp(rules, undefined)).toBe(4000);
  });
});

describe('settlement economy in the test world', () => {
  const world = testWorld();
  const game = testGame(world);

  it('sums current-level building effects only', () => {
    expect(effect(world, game.settlements['aa']!, 'portLevel')).toBe(1);
    expect(effect(world, game.settlements['aa']!, 'taxBp')).toBe(400 + 500); // government L3 + market L1
  });

  it('land trade reaches neighbours, roads extend it; sea trade needs ports at both ends', () => {
    const fromA = tradeLinks(world, game.settlements, 'aa');
    expect(fromA.map((l) => `${l.to}:${l.kind}`)).toEqual(['bb:land', 'dd:sea']);
    const fromB = tradeLinks(world, game.settlements, 'bb');
    expect(fromB.some((l) => l.kind === 'sea')).toBe(false);
    // Roads at both ends add a step of reach: aa now also reaches cc, whose wine adds half its value.
    const roads = { ...game.settlements } as typeof game.settlements;
    for (const id of ['aa', 'cc'])
      roads[id] = { ...roads[id]!, buildings: { ...roads[id]!.buildings, roads: 1 } };
    const withRoads = tradeLinks(world, roads, 'aa');
    expect(withRoads.map((l) => `${l.to}:${l.kind}`)).toEqual(['bb:land', 'cc:land', 'dd:sea']);
    expect(withRoads.find((l) => l.to === 'cc')!.value).toBeGreaterThan(
      withRoads.find((l) => l.to === 'bb')!.value,
    );
  });

  it('income is zero for independents and while rioting; corruption rises away from the capital', () => {
    expect(settlementIncomeYear(world, game.settlements, 'cc').net).toBe(0);
    const rioting = { ...game.settlements, aa: { ...game.settlements['aa']!, rioting: true } };
    expect(settlementIncomeYear(world, rioting, 'aa').net).toBe(0);
    expect(settlementIncomeYear(world, game.settlements, 'aa').corruption).toBe(0);
    expect(settlementIncomeYear(world, game.settlements, 'bb').corruption).toBeGreaterThan(0);
  });

  it('free garrison slots cover the costliest units', () => {
    const st = {
      ...game.settlements['aa']!,
      garrison: [
        { unit: 'lw_levy', men: 150 },
        { unit: 'lw_knights', men: 60 },
      ],
    };
    // City: 1 free slot + core government L3 gives 2 more → all free.
    expect(garrisonUpkeepYear(world, st)).toBe(0);
    const bare = { ...st, buildings: {} };
    expect(garrisonUpkeepYear(world, bare)).toBe(60); // knights free, levy paid
  });

  it('unit cost and upkeep scales from balance.json apply to every unit', () => {
    const scaled = testWorld({ ...rules, unitCostPct: 200, unitUpkeepPct: 300 });
    const base = world.units['lw_levy']!;
    expect(scaled.units['lw_levy']!.cost).toBe(base.cost * 2);
    expect(scaled.units['lw_levy']!.upkeep).toBe(base.upkeep * 3);
  });
});

describe('growth and squalor', () => {
  const world = testWorld();
  const game = testGame(world);

  it('squalor rises with population and falls with health', () => {
    expect(squalorBp(rules, 12000, 0)).toBe(180);
    expect(squalorBp(rules, 12000, 4000)).toBe(108);
    expect(squalorBp(rules, 12000, 99999)).toBe(18); // health reduces at most 90%
  });

  it('growth is base + buildings + tax − squalor, halved below 80% order', () => {
    const st = { ...game.settlements['bb']!, order: 10000 };
    const g = growthBpYear(world, st);
    const raw = 90 - squalorBp(rules, st.population, 0);
    expect(g).toBe(raw + sizeGrowthBp(rules, st.population, raw));
    expect(growthBpYear(world, { ...st, order: 7000 })).toBe(Math.trunc(g / 2));
    expect(growthBpYear(world, { ...st, taxRate: 3 })).toBeLessThan(g);
  });

  it('the growth breakdown adds up to the growth, with the low-order loss shown', () => {
    const st = { ...game.settlements['bb']!, order: 10000 };
    for (const v of [st, { ...st, order: 7000 }, { ...st, taxRate: 3 as const }]) {
      const b = growthBreakdown(world, v);
      expect(b.base + b.buildings + b.tax - b.squalor - b.flood + b.size - b.lowOrder).toBe(
        b.total,
      );
      expect(b.total).toBe(growthBpYear(world, v));
    }
    expect(growthBreakdown(world, st).lowOrder).toBe(0);
    const low = growthBreakdown(world, { ...st, order: 7000 });
    expect(low.lowOrder).toBe(growthBreakdown(world, st).total - low.total);
  });

  // Owner request (23 December 2026): all else equal, small towns grow faster than large ones.
  it('a town of 2,500 grows faster than one of 5,000, and 15,000 slower still', () => {
    expect(sizeGrowthBp(rules, 5000, 90)).toBe(0); // the reference size: unchanged
    expect(sizeGrowthBp(rules, 2500, 90)).toBe(30); // 1.33×
    expect(sizeGrowthBp(rules, 15000, 90)).toBe(-45); // 0.5×
    expect(sizeGrowthBp(rules, 30000, 90)).toBe(-65); // 0.29×
    expect(sizeGrowthBp(rules, 2500, -50)).toBe(0); // shrinking is not sped up
    const st = { ...game.settlements['bb']!, order: 10000 };
    const rate = (population: number) => growthBpYear(world, { ...st, population });
    expect(rate(2500)).toBeGreaterThan(rate(5000));
    expect(rate(5000)).toBeGreaterThan(rate(15000));
  });

  // Owner request (23 December 2026): order lost to squalor grows with the square of population.
  it('squalor costs a 15,000 city 25 times the order of a 3,000 town, capped at 40%', () => {
    expect(squalorOrderBp(rules, 3000, 0)).toBe(99);
    expect(squalorOrderBp(rules, 15000, 0)).toBe(2499);
    expect(squalorOrderBp(rules, 40000, 0)).toBe(4000);
    expect(squalorOrderBp(rules, 15000, 5000)).toBe(1249); // health buildings halve it
    expect(squalorOrderBp(rules, 1_000_000, 9000)).toBe(4000);
  });

  it('castles stop at their population cap and population never drops below 1', () => {
    const castle = {
      ...game.settlements['bb']!,
      type: 'castle' as const,
      tier: 1,
      population: 600,
      order: 10000,
    };
    expect(grownPopulation(world, castle, 2, 0)).toBe(600);
    const dying = { ...game.settlements['bb']!, population: 1, taxRate: 3 as const, order: 10000 };
    expect(grownPopulation(world, dying, 2, 0)).toBe(1);
  });
});

describe('public order', () => {
  const world = testWorld();
  const game = testGame(world);

  it('lists every term and clamps the total to 0–200%', () => {
    const b = orderBreakdown(world, game.settlements, game.factions, 'bb');
    expect(b.base).toBe(10000);
    expect(b.distance).toBe(700); // one step from the capital
    expect(b.faith).toBe(1000); // 100% ruler's faith
    expect(b.culture).toBe(0);
    expect(b.total).toBe(
      Math.max(
        0,
        Math.min(
          20000,
          b.base +
            b.garrison +
            b.buildings +
            b.faith +
            b.tax -
            b.squalor -
            b.distance -
            b.culture -
            b.bankruptcy,
        ),
      ),
    );
  });

  it('a different culture and faith lower order', () => {
    const takenBy = { ...game.settlements, dd: { ...game.settlements['dd']!, owner: 'alpha' } };
    const b = orderBreakdown(world, takenBy, game.factions, 'dd');
    expect(b.culture).toBe(1500);
    expect(b.faith).toBe(Math.trunc((1000 * (2 * 1500 - 10000)) / 10000));
  });

  it('tax rates shift order; bankruptcy costs order', () => {
    const high = { ...game.settlements, bb: { ...game.settlements['bb']!, taxRate: 3 as const } };
    expect(orderBreakdown(world, high, game.factions, 'bb').tax).toBe(-3000);
    const broke = { ...game.factions, alpha: { ...game.factions['alpha']!, bankrupt: true } };
    expect(orderBreakdown(world, game.settlements, broke, 'bb').bankruptcy).toBe(2000);
  });

  it('riot and revolt chances follow the thresholds (brief §5.5)', () => {
    expect(riotChanceBp(rules, 8000)).toBe(0);
    expect(riotChanceBp(rules, 6000)).toBe(0);
    expect(riotChanceBp(rules, 3000)).toBe(3000);
    expect(revoltChanceBp(rules, 3000)).toBe(0);
    expect(revoltChanceBp(rules, 0)).toBe(6000);
    expect(revoltChanceBp(rules, -99999)).toBe(10000);
    // Owner request (26 December 2026): no revolt while petrified, however low the order.
    const town = { owner: 'alpha', population: 1000 };
    expect(townRevoltChanceBp(rules, town, 0, 0)).toBe(6000);
    expect(townRevoltChanceBp(rules, { ...town, owner: 'independent' }, 0, 0)).toBe(0);
    const petrified = { turnsLeft: 1, orderBp: 1000 };
    expect(townRevoltChanceBp(rules, { ...town, petrified }, 0, 0)).toBe(0);
    // Owner request (same day): no revolt while the soldiers outnumber the people.
    expect(townRevoltChanceBp(rules, town, 0, 1000)).toBe(6000);
    expect(townRevoltChanceBp(rules, town, 0, 1001)).toBe(0);
  });

  it('soldiers in a town: its garrison and the realm’s own armies standing in it', () => {
    const st = { owner: 'alpha', garrison: [{ unit: 'x', men: 120 }] };
    const tile = world.settlementTile['aa'];
    const army = (id: string, owner: string, at: number) =>
      ({ id, owner, tile: at, units: [{ unit: 'x', men: 300, exp: 0 }] }) as unknown as ArmyState;
    expect(soldiersInTown(world, {}, 'aa', st)).toBe(120);
    const at = tile ?? 0;
    const armies = {
      a1: army('a1', 'alpha', at),
      a2: army('a2', 'beta', at),
      a3: army('a3', 'alpha', at + 1),
    };
    expect(soldiersInTown({ ...world, settlementTile: { aa: at } }, armies, 'aa', st)).toBe(420);
  });

  it('even the smallest town grows by someone a year when it grows at all', () => {
    const tiny = { ...game.settlements['bb']!, population: 9, order: 10000 };
    expect(growthBpYear(world, tiny)).toBeGreaterThan(0);
    expect(grownPopulation(world, tiny, 1, 0)).toBe(10);
    expect(grownPopulation(world, tiny, 2, 0) + grownPopulation(world, tiny, 2, 1)).toBe(19);
    expect(grownPopulation(world, { ...tiny, dormant: true }, 1, 0)).toBe(9);
  });

  it('majority religion and build turns', () => {
    expect(majorityReligion({ judaism: 500, sunni_islam: 8000, latin_christianity: 1500 })).toBe(
      'sunni_islam',
    );
    expect(buildTurns(3, 2)).toBe(6);
    expect(buildTurns(0, 1)).toBe(1);
  });
});
