/**
 * Owner bug report (22 December 2026): Byzantium won the short campaign after one turn (it starts
 * with 46 settlements; the goal was 40), and Song started past the long campaign's goals. No realm
 * may have won before it has played: goals are measured from each realm's start.
 */
import { describe, expect, it } from 'vitest';
import { checkOutcome, goalProgress, newGame } from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

describe('no realm starts having won', () => {
  const { world, data } = loadWorld('world_1000');
  const sc = data.scenarios.find((s) => s.id === 'world_1000')!;
  for (const campaign of ['short', 'long'] as const)
    it(`${campaign} campaign`, () => {
      const s = newGame(world, {
        scenarioId: sc.id,
        seed: 1,
        pacing: 2,
        campaign,
        startYear: 1000,
        winterSeverityBp: data.balance['climate.winterSeverityBp']!.value as number[],
        players: [{ id: 'p1', factionId: null }],
        startingTreasury: sc.startingTreasury,
      });
      const won = Object.keys(s.factions)
        .sort()
        .filter((f) => {
          const players = [{ id: 'p1', factionId: f }];
          return checkOutcome(world, { ...s, players }, []).state.meta.outcome?.kind === 'victory';
        });
      expect(won).toEqual([]);
      // The large realms' goals grow with them; small realms keep the old goals.
      const byz = goalProgress(world, s, 'byzantium');
      const song = goalProgress(world, s, 'song');
      if (campaign === 'short') {
        expect(byz.settlementsNeeded).toBe(byz.settlements + 20);
        expect(goalProgress(world, s, 'cordoba').settlementsNeeded).toBe(45); // 25 at the start
        expect(goalProgress(world, s, 'srivijaya').settlementsNeeded).toBe(40); // 19 at the start
      } else {
        expect(song.settlementsNeeded).toBe(song.settlements + 50);
        expect(song.greatCitiesNeeded).toBe(song.greatCities + 2);
        expect(byz.settlementsNeeded).toBe(100);
        expect(byz.greatCitiesNeeded).toBe(4);
      }
      // (The whole world, once for every realm: slow on a busy computer.)
    }, 60_000);
});
