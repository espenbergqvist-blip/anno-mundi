import { describe, expect, it } from 'vitest';
import { hashState, type GameState } from '@anno/sim';
import { balance, monumentWorld, testGame, testMonument } from '../../sim/src/testing/fixtures.ts';
import { Budget } from './budget.ts';
import { decideEconomy } from './economyAi.ts';
import { planMonument } from './monumentAi.ts';
import { playTurn } from './playTurn.ts';
import { aiSettingsFrom } from './settings.ts';

const settings = aiSettingsFrom(balance);
const real = settings.monuments!;
/** Always interested, always ready to begin: the rolls have a test of their own. */
const mine = { ...real, interestBp: [10000, 10000], startChanceBp: 20000 };
const world = monumentWorld([
  testMonument('aa', { effects: { main: 'wallLevel', minor: null } }),
  testMonument('bb', { effects: { main: 'tradeBp', minor: null } }),
]);
const calm = (treasury: number): GameState => {
  const s = testGame(world, 1, null);
  return {
    ...s,
    factions: { ...s.factions, alpha: { ...s.factions['alpha']!, treasury } },
    settlements: {
      ...s.settlements,
      aa: { ...s.settlements['aa']!, order: 9000 },
      bb: { ...s.settlements['bb']!, order: 9000 },
    },
  };
};
const books = { atWar: false, yearIncome: 3000, yearExpenses: 2000 };
const plan = (s: GameState, b = books) => planMonument(world, s, 'alpha', mine, b, new Budget(100));

describe('computer realms and monuments', () => {
  it('a rich realm at peace begins the one that suits its character', () => {
    // alpha is mercantile: the one that brings trade.
    expect(plan(calm(100_000)).command).toEqual({
      type: 'WorkOnMonument',
      factionId: 'alpha',
      settlementId: 'bb',
      action: 'build',
    });
  });
  it('keeps a year of expenses in reserve, and saves for what it can soon afford', () => {
    // The stage costs 16,875; with 2,000 kept back, 18,874 is one coin short.
    expect(plan(calm(18_875)).command).not.toBeNull();
    expect(plan(calm(18_874))).toEqual({ command: null, spent: 0, saving: true });
  });
  it('builds nothing at war, in the red, or in a town near revolt', () => {
    expect(plan(calm(100_000), { ...books, atWar: true }).command).toBeNull();
    expect(plan(calm(100_000), { ...books, yearExpenses: 3000 }).command).toBeNull();
    const s = calm(100_000);
    const angry = {
      ...s,
      settlements: { ...s.settlements, bb: { ...s.settlements['bb']!, order: 6999 } },
    };
    expect(plan(angry).command).toMatchObject({ settlementId: 'aa' });
  });
  it('finishes what it began, and repairs before it builds', () => {
    const s = calm(100_000);
    const begun = {
      ...s,
      settlements: {
        ...s.settlements,
        aa: { ...s.settlements['aa']!, monument: { stage: 1 as const } },
      },
    };
    expect(plan(begun).command).toMatchObject({ settlementId: 'aa', action: 'build' });
    const harmed = {
      ...begun,
      settlements: {
        ...begun.settlements,
        aa: {
          ...begun.settlements['aa'],
          monument: { stage: 1 as const, damaged: true as const },
        },
      },
    } as GameState;
    expect(plan(harmed).command).toMatchObject({ settlementId: 'aa', action: 'repair' });
  });
  it('begins only some, now and then, and not the same ones in every game', () => {
    const begins = (seed: number) => {
      const s = calm(100_000);
      let turns = 0;
      for (let turn = 0; turn < 400; turn++) {
        const at = { ...s, meta: { ...s.meta, seed, turn } };
        if (planMonument(world, at, 'alpha', real, books, new Budget(100)).command) turns++;
      }
      return turns;
    };
    const counts = Array.from({ length: 40 }, (_, i) => begins(i + 1));
    // Some games never see one here; in the others about 1 turn in 40 (5% a year) starts one.
    expect(counts.some((n) => n === 0)).toBe(true);
    const some = counts.filter((n) => n > 0);
    expect(some.length).toBeGreaterThan(20);
    const mean = some.reduce((a, b) => a + b, 0) / some.length;
    expect(mean).toBeGreaterThan(4);
    expect(mean).toBeLessThan(18);
  });
  it('stays within the work limit', () => {
    expect(
      planMonument(world, calm(100_000), 'alpha', mine, books, new Budget(0)).command,
    ).toBeNull();
  });
  it('spends the rest of the treasury, never the same coin twice', () => {
    const s = calm(60_000);
    const rich = {
      ...s,
      factions: {
        ...s.factions,
        alpha: { ...s.factions['alpha']!, lastIncome: 1500, lastExpenses: 100 },
      },
    };
    const cmds = decideEconomy(
      world,
      rich,
      'alpha',
      { ...settings, monuments: mine },
      new Budget(1000),
    );
    expect(cmds.some((c) => c.type === 'WorkOnMonument')).toBe(true);
  });
  it('plays 120 turns the same way twice, and finishes something', () => {
    const run = () => {
      let s = calm(200_000);
      for (let i = 0; i < 120; i++)
        s = playTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], {
          ...settings,
          monuments: mine,
        }).state;
      return s;
    };
    const a = run();
    expect(hashState(run())).toBe(hashState(a));
    expect(Object.values(a.settlements).some((t) => (t.monument?.stage ?? 0) === 3)).toBe(true);
    for (const f of Object.values(a.factions)) expect(Number.isInteger(f.treasury)).toBe(true);
  });
});
