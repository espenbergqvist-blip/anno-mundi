import { describe, expect, it } from 'vitest';
import { applyCommands, newGame, sortedIds } from '@anno/sim';
import { loadWorld } from '../../../tools/lib/world.ts';
import { candidates } from './workerCourt.ts';

/** Owner request: the governor list shows only people who are free (plus this city's governor). */
describe('governor candidates', () => {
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
  const cities = sortedIds(s0.settlements).filter(
    (id) => s0.settlements[id]!.owner === 'byzantium' && !s0.settlements[id]!.governor,
  );
  const [a, b] = cities as [string, string];

  it('someone governing one city is offered only for that city', () => {
    const pick = candidates(world, s0, 'byzantium', 'governor', a)[0]!;
    const s1 = applyCommands(world, s0, [
      { type: 'AssignGovernor', factionId: 'byzantium', settlementId: a, characterId: pick.id },
    ]).state;
    expect(s1.settlements[a]!.governor).toBe(pick.id);
    expect(candidates(world, s1, 'byzantium', 'governor', a).map((c) => c.id)).toContain(pick.id);
    expect(candidates(world, s1, 'byzantium', 'governor', b).map((c) => c.id)).not.toContain(
      pick.id,
    );
    expect(candidates(world, s1, 'byzantium', 'general').map((c) => c.id)).not.toContain(pick.id);
  });
});
