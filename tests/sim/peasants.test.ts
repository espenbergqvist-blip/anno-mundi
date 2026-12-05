import { describe, expect, it } from 'vitest';
import { checkRecruit, groupOf, newGame, sortedIds, unitsOfCulture } from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

/**
 * Phase 17b (owner request N12): "A Peasants unit for every culture, recruitable from turn 1 in
 * every settlement without any building. Clearly worse than village levies in every stat that
 * matters, cheap to raise but with poor morale."
 */
describe('peasants', { timeout: 60_000 }, () => {
  const { world, data } = loadWorld('world_1000');
  const sc = data.scenarios.find((s) => s.id === 'world_1000')!;
  const peasants = data.units.filter((u) => u.tags.includes('peasant'));
  const groups = [...new Set(data.cultures.map((c) => groupOf(world, c.id)))].sort();

  it('every culture group has exactly one peasants unit', () => {
    for (const g of groups)
      expect(
        peasants.filter((u) => u.culture === g).map((u) => u.id),
        g,
      ).toHaveLength(1);
  });

  it('peasants are worse than every levy of their group, and cheaper', () => {
    for (const p of peasants) {
      const levies = data.units.filter(
        (u) =>
          u.tags.includes('levy') &&
          !u.tags.includes('peasant') &&
          groupOf(world, u.culture) === p.culture,
      );
      expect(levies.length, p.id).toBeGreaterThan(0);
      for (const l of levies) {
        for (const k of ['attack', 'defence', 'armour', 'morale', 'cost', 'upkeep'] as const)
          expect(p[k], `${p.id} ${k} vs ${l.id}`).toBeLessThan(l[k]);
        expect(p.charge, `${p.id} charge vs ${l.id}`).toBeLessThanOrEqual(l.charge);
      }
    }
  });

  it('every playable realm can raise peasants on turn 1 in every town it holds, with no building', () => {
    const s = newGame(world, {
      scenarioId: sc.id,
      seed: 1,
      pacing: 2,
      startYear: 1000,
      winterSeverityBp: [2500, 5000, 1700, 800],
      players: [{ id: 'p1', factionId: null }],
      startingTreasury: sc.startingTreasury,
    });
    for (const f of sc.playableFactions) {
      const culture = world.factions[f]!.culture;
      const p = unitsOfCulture(world, culture).find((u) => u.tags.includes('peasant'));
      expect(p, f).toBeDefined();
      for (const sid of sortedIds(s.settlements).filter((id) => s.settlements[id]!.owner === f)) {
        const bare = { ...s.settlements[sid]!, buildings: {}, recruitQueue: [] };
        expect(checkRecruit(world, bare, p!.id, 1000, []).ok, `${f} ${sid}`).toBe(true);
      }
    }
  });
});
