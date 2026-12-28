import { describe, expect, it } from 'vitest';
import {
  fleetMovementOf,
  type FleetState,
  merchantIncomeYear,
  newGame,
  sortedIds,
  stableIds,
  type AgentState,
} from '@anno/sim';
import { loadWorld } from '../../../tools/lib/world.ts';
import { isIdle, isIdleAgent, waitsAboard } from './idle.ts';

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

  // Owner request (27 December 2026): agents with nothing to do are listed too.
  const agent = (kind: AgentState['kind'], more: Partial<AgentState> = {}): AgentState => ({
    id: 'a',
    kind,
    name: 'A',
    owner: 'byzantium',
    tile: world.settlementTile[id]!,
    skill: 2,
    movement: world.agents.movementPoints,
    birthYear: 970,
    lifespan: 70,
    ...more,
  });

  it('a cleric is idle until it has a task or moves', () => {
    expect(isIdleAgent(world, agent('cleric'))).toBe(true);
    expect(isIdleAgent(world, agent('cleric', { task: 'calm' }))).toBe(false);
    expect(isIdleAgent(world, agent('cleric', { task: 'spread' }))).toBe(false);
    expect(isIdleAgent(world, agent('cleric', { movement: 100 }))).toBe(false);
    expect(isIdleAgent(world, agent('cleric', { plan: [1] }))).toBe(false);
  });

  it('a merchant is idle where it earns nothing; the others until they move or act', () => {
    const tiles = sortedIds(world.settlementTile).map((x) => world.settlementTile[x]!);
    const pays = (tile: number) => merchantIncomeYear(world, agent('merchant', { tile })) > 0;
    const good = tiles.find(pays)!;
    const away = [...Array(world.map!.terrain.length).keys()].find((x) => !pays(x))!;
    expect(isIdleAgent(world, agent('merchant', { tile: good }))).toBe(false);
    expect(isIdleAgent(world, agent('merchant', { tile: away }))).toBe(true);
    for (const kind of ['diplomat', 'spy', 'assassin'] as const) {
      expect(isIdleAgent(world, agent(kind))).toBe(true);
      expect(isIdleAgent(world, agent(kind, { movement: 0 }))).toBe(false);
    }
  });

  it('an army aboard waits when its fleet has no voyage and has not sailed this turn', () => {
    const full = fleetMovementOf(world);
    const army = { id: 'x', owner: 'byzantium', tile: 0, units: [], general: null, movement: 0 };
    const f = { id: 'f', owner: 'byzantium', tile: 0, ships: [], movement: full, carrying: army };
    const waits = (more: object) => waitsAboard(world, { ...f, ...more } as unknown as FleetState);
    expect(waits({})).toBe(true);
    expect(waits({ plan: [] })).toBe(true);
    expect(waits({ plan: [5] })).toBe(false);
    expect(waits({ movement: full - 1 })).toBe(false);
    expect(waits({ carrying: null })).toBe(false);
  });
});
