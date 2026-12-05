import { describe, expect, it } from 'vitest';
import { newGame, sortedIds } from '@anno/sim';
import { checkBuild, checkRecruit } from '../../packages/sim/src/economy/eligibility.ts';
import { loadWorld } from '../../tools/lib/world.ts';

/** Owner request (Phase 17b-2): even villages can build a carpenter, which makes ladders. */
describe('carpenters and ladder parties on the whole world', { timeout: 60_000 }, () => {
  const { world, data } = loadWorld('world_1000');
  const sc = data.scenarios.find((s) => s.id === 'world_1000')!;
  const s = newGame(world, {
    scenarioId: sc.id,
    seed: 1,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: [2500, 5000, 1700, 800],
    players: [{ id: 'p1', factionId: null }],
    startingTreasury: sc.startingTreasury,
  });
  const owned = sortedIds(s.settlements).filter((id) => {
    const st = s.settlements[id]!;
    return st.owner !== 'independent' && !st.dormant && !st.siege;
  });

  it('every realm’s villages (size 1) can build one', () => {
    const villages = owned.filter((id) => s.settlements[id]!.tier === 1);
    expect(villages.length).toBeGreaterThan(5);
    for (const id of villages) {
      const r = checkBuild(world, s.settlements[id]!, id, 'carpenter', 2, s.settlements, []);
      expect(r.ok, `${id}: ${r.ok ? '' : r.reason}`).toBe(true);
    }
  });

  it('with a carpenter, every realm can train its ladder party', () => {
    const byFaction = new Map<string, string>();
    for (const id of owned) {
      const owner = s.settlements[id]!.owner;
      if (!byFaction.has(owner)) byFaction.set(owner, id);
    }
    for (const [faction, id] of byFaction) {
      const st = s.settlements[id]!;
      const withCarpenter = {
        ...st,
        buildings: { ...st.buildings, carpenter: 1 },
        recruitQueue: [],
      };
      const ladders = sortedIds(world.units).filter(
        (u) =>
          world.units[u]!.tags.includes('ladders') &&
          checkRecruit(world, withCarpenter, u, 1000).ok,
      );
      expect(ladders.length, faction).toBeGreaterThan(0);
      // Without the workshop, none.
      const without = { ...withCarpenter, buildings: { ...st.buildings, carpenter: 0 } };
      expect(ladders.some((u) => checkRecruit(world, without, u, 1000).ok)).toBe(false);
    }
  });
});
