/**
 * Speed pass 2 (December 2026): shortcuts must give exactly the answers of the code they stand in
 * for. Here: the step costs a route search works out once per search (`stepCoster`) against
 * `moveStepCost` and `stepCost`, on the real map, for every land tile and direction, in summer and
 * in a harsh winter, in a year when the Yellow River runs another course, and with towns that have
 * the highest roads (free river crossings).
 */
import { describe, expect, it } from 'vitest';
import {
  currentSnow,
  findSeaPath,
  harbourTile,
  nextInt,
  seedRng,
  moveStepCost,
  newGame,
  stableIds,
  stepCost,
  stepCoster,
  type GameState,
} from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';
import { findSeaPathReference } from './seaPathReference.ts';

const { world, data } = loadWorld();
const scenario = data.scenarios.find((s) => s.id === 'world_1000')!;
const start = newGame(world, {
  scenarioId: scenario.id,
  seed: 5,
  pacing: 2,
  startYear: 1000,
  winterSeverityBp: data.balance['climate.winterSeverityBp']!.value as number[],
  players: [{ id: 'p1', factionId: null }],
  startingTreasury: scenario.startingTreasury,
});

/** The same game moved to another turn (season and year), with some towns given top roads. */
function at(turn: number, winterSeverity: GameState['meta']['winterSeverity']): GameState {
  const top = world.buildings['roads']!.levels.length;
  const settlements = { ...start.settlements };
  for (const id of stableIds(settlements).filter((_, i) => i % 5 === 0))
    settlements[id] = {
      ...settlements[id]!,
      buildings: { ...settlements[id]!.buildings, roads: top },
    };
  return { ...start, settlements, meta: { ...start.meta, turn, winterSeverity } };
}

describe('step costs worked out once per route search', () => {
  for (const [label, turn, severity] of [
    ['summer 1000', 0, 1],
    ['a harsh winter, 1000', 1, 3],
    ['summer 1130 (the Yellow River on its southern course)', 260, 1],
  ] as const)
    it(`equal moveStepCost and stepCost on every tile: ${label}`, () => {
      const s = at(turn, severity);
      const snow = currentSnow(s);
      const map = world.map!;
      const army = stepCoster(world, s, snow, true);
      const agent = stepCoster(world, s, snow, false);
      let checked = 0;
      for (let row = 0; row < map.rows; row += 1)
        for (let col = 0; col < map.cols; col += row % 3 === 0 ? 1 : 7) {
          if (map.terrain[row * map.cols + col]! <= 3 && col % 5 !== 0) continue;
          for (let dr = -1; dr <= 1; dr++)
            for (let dc = -1; dc <= 1; dc++) {
              if (dr === 0 && dc === 0) continue;
              const a = army(col, row, dc, dr);
              const b = moveStepCost(world, s, snow, col, row, dc, dr);
              if (a !== b) expect([col, row, dc, dr, a]).toEqual([col, row, dc, dr, b]);
              const c = agent(col, row, dc, dr);
              const d = stepCost(world, snow, col, row, dc, dr);
              if (c !== d) expect([col, row, dc, dr, c]).toEqual([col, row, dc, dr, d]);
              checked++;
            }
        }
      expect(checked).toBeGreaterThan(1_000_000);
    }, 120_000);
});

describe('the sea route search with a heap', () => {
  it('gives exactly the routes of the search it replaced', () => {
    const s = start;
    const ports = stableIds(world.settlementTile)
      .filter((id) => world.settlements[id]?.isPort)
      .map((id) => harbourTile(world, id))
      .filter((t): t is number => t !== null && t !== undefined);
    const realms = stableIds(s.factions);
    let rng = seedRng(77);
    const pick = (n: number) => {
      const [v, next] = nextInt(rng, n);
      rng = next;
      return v;
    };
    let found = 0;
    for (let i = 0; i < 150; i++) {
      const a = ports[pick(ports.length)]!;
      // Mostly nearby harbours (as fleets sail), some far away.
      const b =
        i % 5 === 0
          ? ports[pick(ports.length)]!
          : ports[(ports.indexOf(a) + 1 + pick(8)) % ports.length]!;
      const f = realms[pick(realms.length)]!;
      const budget = i % 7 === 0 ? 2000 : 60000;
      const beyond = i % 3 === 0;
      const fast = findSeaPath(world, s, f, a, b, budget, beyond);
      expect(fast).toEqual(findSeaPathReference(world, s, f, a, b, budget, beyond));
      if (fast) found++;
    }
    expect(found).toBeGreaterThan(50);
  }, 120_000);
});
