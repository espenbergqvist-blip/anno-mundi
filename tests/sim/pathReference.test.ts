/**
 * Speed pass (December 2026): the fast route search (flat arrays reused between searches) must
 * return exactly what the search it replaced returned: the same tiles, step costs, river
 * crossings and number of tiles expanded, for armies and agents, exact and weighted, and when
 * the node budget runs out.
 */
import { describe, expect, it } from 'vitest';
import {
  aiSettingsFrom,
  courtSettingsFrom,
  diplomacySettingsFrom,
  militarySettingsFrom,
  playTurn,
} from '@anno/ai';
import { findPath, newGame, nextInt, seedRng, stableIds, type GameState } from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';
import { findPathReference } from './pathReference.ts';

const { world, data } = loadWorld();
const scenario = data.scenarios.find((s) => s.id === 'regional_slice')!;

function someTurns(turns: number): GameState {
  let s = newGame(world, {
    scenarioId: scenario.id,
    seed: 21,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: data.balance['climate.winterSeverityBp']!.value as number[],
    players: [{ id: 'p1', factionId: null }],
    startingTreasury: scenario.startingTreasury,
  });
  for (let i = 0; i < turns; i++)
    s = playTurn(
      world,
      s,
      [{ type: 'EndTurn', playerId: 'p1' }],
      aiSettingsFrom(data.balance),
      undefined,
      militarySettingsFrom(data.balance),
      courtSettingsFrom(data.balance),
      diplomacySettingsFrom(data.balance),
    ).state;
  return s;
}

describe('the fast route search', () => {
  it('gives exactly the routes of the search it replaced', () => {
    // A few turns in, so that armies stand in the field and some realms are at war.
    const s = someTurns(8);
    const map = world.map!;
    const tiles = [
      ...stableIds(world.settlementTile).map((id) => world.settlementTile[id]!),
      ...stableIds(s.armies).map((id) => s.armies[id]!.tile),
    ];
    const factions = stableIds(s.factions);
    let rng = seedRng(4242);
    const pick = (n: number) => {
      const [v, next] = nextInt(rng, n);
      rng = next;
      return v;
    };
    let found = 0;
    let none = 0;
    for (let i = 0; i < 300; i++) {
      const faction = factions[pick(factions.length)]!;
      let start = tiles[pick(tiles.length)]!;
      let goal = tiles[pick(tiles.length)]!;
      // Half the searches stay within a few tiles, so that many of them find a route.
      if (pick(2) === 0)
        goal = Math.max(
          0,
          Math.min(map.cols * map.rows - 1, start + (pick(13) - 6) * map.cols + pick(13) - 6),
        );
      // Some searches start or end on open ground beside a settlement or army.
      if (pick(4) === 0) start = Math.min(map.cols * map.rows - 1, start + 1 + pick(3));
      if (pick(4) === 0) goal = Math.max(0, goal - 1 - pick(3) * map.cols);
      const budget = [600, 4000, 40000][pick(3)]!;
      const heuristic = pick(2) === 0 ? 100 : 150;
      const rivers = pick(5) !== 0;
      const fast = findPath(world, s, faction, start, goal, budget, heuristic, rivers);
      const reference = findPathReference(
        world,
        s,
        faction,
        start,
        goal,
        budget,
        heuristic,
        rivers,
      );
      expect(fast, `search ${i}: ${faction} ${start} → ${goal}`).toEqual(reference);
      if (fast) found++;
      else none++;
    }
    // The sample must exercise both outcomes.
    expect(found).toBeGreaterThan(30);
    expect(none).toBeGreaterThan(10);
  }, 120_000);
});
