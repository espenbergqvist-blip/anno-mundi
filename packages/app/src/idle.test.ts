import { describe, expect, it } from 'vitest';
import { newGame, sortedIds, stableIds } from '@anno/sim';
import { loadWorld } from '../../../tools/lib/world.ts';
import { isIdle } from './idle.ts';

/** Phase 17a (M11): towns with nothing they can build leave the idle list. */
describe('idle towns', () => {
  const { world, data } = loadWorld('regional_slice');
  const sc = data.scenarios.find((x) => x.id === 'regional_slice')!;
  const s0 = newGame(world, {
    scenarioId: sc.id,
    seed: 3,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: [2500, 5000, 2000, 500],
    players: [{ id: 'p1', factionId: 'byzantium' }],
    startingTreasury: sc.startingTreasury,
  });
  const id = sortedIds(s0.settlements).find((x) => s0.settlements[x]!.owner === 'byzantium')!;

  it('a town with an empty queue and something to build is idle', () => {
    expect(s0.settlements[id]!.buildQueue).toHaveLength(0);
    expect(isIdle(world, s0, id)).toBe(true);
  });

  it('a town that is building something is not idle', () => {
    const st = s0.settlements[id]!;
    const busy = {
      ...s0,
      settlements: {
        ...s0.settlements,
        [id]: { ...st, buildQueue: [{ chain: 'barracks', level: 1, turnsLeft: 2, cost: 0 }] },
      },
    } as typeof s0;
    expect(isIdle(world, busy, id)).toBe(false);
  });

  it('a town where everything is built is not idle, even with money in the treasury', () => {
    const st = s0.settlements[id]!;
    const full: Record<string, number> = {};
    for (const c of stableIds(world.buildings)) full[c] = world.buildings[c]!.levels.length;
    const done = {
      ...s0,
      settlements: { ...s0.settlements, [id]: { ...st, buildings: full } },
    } as typeof s0;
    expect(isIdle(world, done, id)).toBe(false);
  });
});
