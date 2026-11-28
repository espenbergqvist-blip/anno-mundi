import { describe, expect, it } from 'vitest';
import { newGame } from './newGame.ts';
import { testGame, testWorld, WINTER } from './testing/fixtures.ts';
import { sortedIds } from './util/sortedIds.ts';

describe('newGame', () => {
  const world = testWorld();

  it('builds settlements from data in sorted id order with owners, buildings and garrisons', () => {
    const s = testGame(world);
    expect(Object.keys(s.settlements)).toEqual(['aa', 'bb', 'cc', 'dd']);
    expect(sortedIds(s.settlements)).toEqual(Object.keys(s.settlements));
    expect(s.settlements['cc']!.owner).toBe('independent');
    expect(s.settlements['cc']!.independentName).toBe('Free town of CC');
    expect(s.settlements['aa']!.buildings).toEqual({ core_government: 3, markets: 1, ports: 1 });
    expect(s.settlements['aa']!.garrison.map((g) => g.unit)).toEqual(['lw_levy', 'lw_levy']); // tier 3 → 2 units
    expect(s.settlements['dd']!.garrison.map((g) => g.unit)).toEqual(['aa_levy', 'aa_levy']);
    expect(s.factions).toMatchObject({ alpha: { treasury: 5000 }, beta: { treasury: 3000 } });
    expect(s.settlements['aa']!.order).toBeGreaterThan(0);
    expect(s.meta.turn).toBe(0);
  });

  it('rejects empty player lists, unknown player factions and bad winter weights', () => {
    const base = {
      scenarioId: 't',
      seed: 1,
      pacing: 2 as const,
      startYear: 1000,
      winterSeverityBp: WINTER,
      players: [{ id: 'p1', factionId: null }],
      startingTreasury: {},
    };
    expect(() => newGame(world, { ...base, players: [] })).toThrow();
    expect(() => newGame(world, { ...base, players: [{ id: 'p1', factionId: 'gamma' }] })).toThrow(
      /holds nothing/,
    );
    expect(() => newGame(world, { ...base, winterSeverityBp: [1, 2, 3, 4] })).toThrow(
      /winterSeverityBp/,
    );
  });
});
