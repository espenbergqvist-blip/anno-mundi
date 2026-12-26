import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { rules, testGame, testWorld } from '../testing/fixtures.ts';
import { builtForPopulation, migrationFlows, mixedFaiths, movePeople } from './migration.ts';
import { startWar } from '../military/war.ts';
import type { GameState } from '../state.ts';
import type { SettlementState } from './state.ts';

const world = testWorld();
/** The test game (aa–bb–cc–dd in a row), with some towns changed. */
function game(change: Record<string, Partial<SettlementState>>): GameState {
  const s = testGame(world);
  const settlements = { ...s.settlements };
  for (const id of Object.keys(settlements))
    settlements[id] = { ...settlements[id]!, ...(change[id] ?? {}) };
  return { ...s, settlements };
}
const total = (s: GameState) =>
  Object.values(s.settlements).reduce((n, st) => n + st.population, 0);
const into = (s: GameState, id: string) =>
  migrationFlows(world, s)
    .filter((f) => f.to === id)
    .reduce((n, f) => n + f.people, 0);

describe('people moving into emptied towns (owner request, 26 December 2026)', () => {
  it('a town is built for its size: the city’s size limit, a village’s 300, half a castle’s cap', () => {
    const of = (type: 'city' | 'castle', tier: number) => builtForPopulation(rules, { type, tier });
    expect([1, 2, 3, 4].map((t) => of('city', t))).toEqual([300, 400, 2000, 6000]);
    expect([1, 2].map((t) => of('castle', t))).toEqual([300, 750]);
  });

  it('nobody moves while every town has at least half the people it was built for', () => {
    expect(migrationFlows(world, game({}))).toEqual([]);
    expect(into(game({ bb: { population: 200 } }), 'bb')).toBe(0);
  });

  it('nine people beside towns of nine thousand: neighbours come, a few of each town at most', () => {
    const s = game({
      aa: { population: 9000 },
      bb: { population: 9, tier: 3 },
      cc: { population: 9000, owner: 'alpha' },
    });
    const flows = migrationFlows(world, s);
    expect(flows.map((f) => `${f.from}>${f.to}`)).toEqual(['aa>bb', 'cc>bb']);
    // At most 0.5% of 9,000 a year from each, and no more than a tenth of the 991 lacking (99).
    for (const f of flows) expect(f.people).toBe(45);
    // The rule stops at half of what the town was built for.
    expect(into(game({ aa: { population: 9000 }, bb: { population: 1000, tier: 3 } }), 'bb')).toBe(
      0,
    );
  });

  it('fewer come over a border, nobody from an enemy, and nobody into or out of a siege', () => {
    const big = { population: 9000 };
    const siege = { armyId: 'x', by: 'beta', suppliesLeft: 3, equipment: 0 };
    const base = { aa: big, bb: { population: 9, tier: 3 }, cc: { ...big, owner: 'beta' } };
    const s = game(base);
    const from = (g: GameState, id: string) =>
      migrationFlows(world, g).find((f) => f.from === id)?.people ?? 0;
    expect(from(s, 'aa')).toBe(45);
    expect(from(s, 'cc')).toBe(22);
    expect(from(startWar(s, 'alpha', 'beta'), 'cc')).toBe(0);
    expect(from(game({ ...base, aa: { ...big, siege } }), 'aa')).toBe(0);
    expect(into(game({ ...base, bb: { ...base.bb, siege } }), 'bb')).toBe(0);
    expect(into(game({ ...base, bb: { ...base.bb, dormant: true } }), 'bb')).toBe(0);
  });

  it('a town that is itself emptied sends nobody', () => {
    const s = game({ aa: { population: 900 }, bb: { population: 9 }, cc: { population: 900 } });
    expect(into(s, 'bb')).toBe(0);
  });

  it('a town asked by two shares out those who may leave', () => {
    const s = game({
      aa: { population: 9, tier: 3 },
      bb: { population: 9000 },
      cc: { population: 9, tier: 3, owner: 'alpha' },
      dd: { population: 9 },
    });
    const out = migrationFlows(world, s).filter((f) => f.from === 'bb');
    expect(out.map((f) => f.to)).toEqual(['aa', 'cc']);
    const sum = out.reduce((n, f) => n + f.people, 0);
    expect(sum).toBeLessThanOrEqual(45);
    expect(sum).toBeGreaterThanOrEqual(43);
  });

  it('a lone island draws people from ports a short sail away', () => {
    const lone = {
      ...world,
      neighbours: { ...world.neighbours, bb: [] },
      seaLanes: {
        bb: [
          { to: 'aa', tiles: 5, deep: false },
          { to: 'cc', tiles: 21, deep: false },
          { to: 'dd', tiles: 5, deep: true },
        ],
      },
    };
    const big = { population: 9000, owner: 'alpha' };
    const s = game({ aa: big, bb: { population: 9 }, cc: big, dd: big });
    expect(migrationFlows(lone, s).map((f) => f.from)).toEqual(['aa']);
  });

  it('newcomers bring their faith; shares stay whole and sum to 100%', () => {
    expect(
      mixedFaiths([
        { people: 100, religion: { a: 10000 } },
        { people: 300, religion: { a: 5000, b: 5000 } },
      ]),
    ).toEqual({ a: 6250, b: 3750 });
    fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.integer({ min: 1, max: 60000 }), fc.integer({ min: 0, max: 10000 })), {
          minLength: 1,
          maxLength: 8,
        }),
        (gs) => {
          const mix = mixedFaiths(
            gs.map(([people, a]) => ({ people, religion: { a, b: 10000 - a } })),
          );
          expect(Object.values(mix).reduce((n, v) => n + v, 0)).toBe(10000);
          for (const v of Object.values(mix)) expect(Number.isInteger(v) && v > 0).toBe(true);
        },
      ),
    );
  });

  it('nobody is made or lost, whatever the towns’ sizes (property)', () => {
    const pop = fc.integer({ min: 1, max: 40000 });
    const tier = fc.integer({ min: 1, max: 6 });
    fc.assert(
      fc.property(fc.array(fc.tuple(pop, tier), { minLength: 4, maxLength: 4 }), (t) => {
        const ids = ['aa', 'bb', 'cc', 'dd'];
        const s = game(
          Object.fromEntries(ids.map((id, i) => [id, { population: t[i]![0], tier: t[i]![1] }])),
        );
        const before = total(s);
        const was = Object.fromEntries(ids.map((id) => [id, s.settlements[id]!.population]));
        movePeople(world, s);
        expect(total(s)).toBe(before);
        for (const id of ids) {
          const st = s.settlements[id]!;
          // No town loses more than 0.5% a year.
          expect(was[id]! - st.population).toBeLessThanOrEqual(Math.trunc(was[id]! / 200));
          expect(Object.values(st.religion).reduce((n, v) => n + v, 0)).toBe(10000);
        }
      }),
    );
  });
});
