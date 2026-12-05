import { describe, expect, it } from 'vitest';
import {
  crossesRiver,
  dateOfTurn,
  courseIn,
  fireWorldEvent,
  floodLeft,
  newGame,
  riverMapIn,
  seedRng,
  traceRiverEdges,
  worldEventEligible,
  type GameState,
} from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

/**
 * Phase 17c-1 (J1): "Research the major course changes of the Yellow River between 1000 and 1500…
 * At the right year, switch the river. People in the flooded and affected settlements die, and food
 * and order suffer for a while."
 */
describe('tracing a river onto tile edges', () => {
  it('walks along tile edges between the snapped points', () => {
    // A quarter-degree grid: one degree east along a parallel is four south edges in one row.
    const edges = traceRiverEdges([
      [0, 10],
      [1, 10],
    ]);
    expect(edges).toHaveLength(4);
    expect(edges.every((e) => (e & 3) === 2)).toBe(true);
    // Going north is east edges.
    const up = traceRiverEdges([
      [0, 10],
      [0, 11],
    ]);
    expect(up).toHaveLength(4);
    expect(up.every((e) => (e & 3) === 1)).toBe(true);
  });
});

describe('the Yellow River', { timeout: 60_000 }, () => {
  const { world, data } = loadWorld('world_1000');
  const map = world.map!;
  const river = map.movingRivers!.find((r) => r.id === 'huang_he')!;
  const sc = data.scenarios.find((s) => s.id === 'world_1000')!;
  const base = newGame(world, {
    scenarioId: sc.id,
    seed: 1,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: [2500, 5000, 1700, 800],
    players: [{ id: 'p1', factionId: null }],
    startingTreasury: sc.startingTreasury,
  });
  const inYear = (year: number): GameState => {
    let turn = 0;
    while (dateOfTurn(turn, base.meta.pacing, base.meta.startYear).year < year) turn++;
    return { ...base, meta: { ...base.meta, turn } };
  };
  /** Does stepping across this edge cross the river in `year`? */
  const crosses = (edge: number, year: number) => {
    const t = edge >> 2;
    const c = t % map.cols;
    const r = Math.floor(t / map.cols);
    const m = riverMapIn(map, year);
    return (edge & 3) === 1 ? crossesRiver(m, c, r, 1, 0) : crossesRiver(m, c, r, 0, 1);
  };

  it('has its courses in order, from the Eastern Han course in 1000 to Liu Daxia’s in 1495', () => {
    expect(river.courses.map((c) => c.fromYear)).toEqual([
      900, 1048, 1128, 1194, 1344, 1351, 1391, 1495,
    ]);
    expect(courseIn(river, 1000).id).toBe('huang_he_1000');
    expect(courseIn(river, 1047).id).toBe('huang_he_1000');
    expect(courseIn(river, 1048).id).toBe('huang_he_1048');
    expect(courseIn(river, 1400).id).toBe('huang_he_1391');
    expect(courseIn(river, 1500).id).toBe('huang_he_1495');
    for (const c of river.courses) expect(c.edges.length).toBeGreaterThan(20);
  });

  it('is crossed where it runs in that year, and not where it used to run', () => {
    const han = new Set(courseIn(river, 1000).edges);
    const north = new Set(courseIn(river, 1050).edges);
    const onlyHan = [...han].find((e) => !north.has(e))!;
    const onlyNorth = [...north].find((e) => !han.has(e))!;
    expect(crosses(onlyHan, 1000)).toBe(true);
    expect(crosses(onlyHan, 1050)).toBe(false);
    expect(crosses(onlyNorth, 1000)).toBe(false);
    expect(crosses(onlyNorth, 1050)).toBe(true);
    // The baked map leaves the moving stretch out entirely.
    const t = onlyHan >> 2;
    expect(map.flags[t]! & (onlyHan & 3)).toBe(0);
  });

  it('gives the same map for the same course (cached), a new one when the course changes', () => {
    expect(riverMapIn(map, 1001)).toBe(riverMapIn(map, 1040));
    expect(riverMapIn(map, 1050)).not.toBe(riverMapIn(map, 1040));
  });

  it('changes course in the right year', () => {
    const def = world.worldEvents['huang_he_1128']!;
    expect(worldEventEligible(world, inYear(1127), def)).toBe(false);
    expect(worldEventEligible(world, inYear(1128), def)).toBe(true);
  });

  it('floods the towns on its new course: people lost, order and growth harmed for years', () => {
    const def = world.worldEvents['huang_he_1128']!;
    const s = inYear(1128);
    const r = fireWorldEvent(world, s, def, seedRng(1));
    const floods = r.events.filter((e) => e.type === 'RiverFlood');
    expect(floods.length).toBeGreaterThan(0);
    expect(r.events[0]).toMatchObject({ type: 'WorldEvent', event: 'huang_he_1128' });
    const ids = floods.map((e) => (e as { settlementId: string }).settlementId);
    expect(ids).toContain('caozhou');
    for (const id of ids) {
      const before = s.settlements[id]!;
      const after = r.state.settlements[id]!;
      expect(after.population).toBe(
        Math.max(1, before.population - Math.trunc((before.population * 1500) / 10000)),
      );
      expect(after.flood).toEqual({ turnsLeft: 10, totalTurns: 10, orderBp: 2000, growthBp: 100 });
      expect(floodLeft(after, 'orderBp')).toBe(2000);
    }
    // Towns far from the river are untouched.
    expect(ids).not.toContain('yangzhou');
    expect(ids).not.toContain('jiangning');
    // The same on a replay.
    expect(fireWorldEvent(world, s, def, seedRng(1)).state).toEqual(r.state);
  });

  it('floods nobody when the change is a closing of breaches', () => {
    const def = world.worldEvents['huang_he_1351']!;
    const r = fireWorldEvent(world, inYear(1351), def, seedRng(1));
    expect(r.events.filter((e) => e.type === 'RiverFlood')).toEqual([]);
    expect(r.events).toHaveLength(1);
  });

  it('fades the harm evenly over its turns', () => {
    const st = {
      ...base.settlements['kaifeng']!,
      flood: { turnsLeft: 5, totalTurns: 10, orderBp: 2000, growthBp: 100 },
    };
    expect(floodLeft(st, 'orderBp')).toBe(1000);
    expect(floodLeft(st, 'growthBp')).toBe(50);
    expect(floodLeft(base.settlements['kaifeng']!, 'orderBp')).toBe(0);
  });
});
