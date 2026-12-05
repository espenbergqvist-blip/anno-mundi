import { describe, expect, it } from 'vitest';
import {
  IMPASSABLE,
  dateOfTurn,
  findPath,
  findSeaPath,
  fireWorldEvent,
  isSea,
  newGame,
  seedRng,
  stepCost,
  tileOf,
  validateFleetCommand,
  type GameState,
} from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

/**
 * Phase 17a (owner request M5): "Add a land crossing between India and Sri Lanka that armies can
 * walk across until 1480. From 1480 on it is sea, and the crossing only works by ship."
 */
describe('Adam’s Bridge (Rama Setu)', { timeout: 60_000 }, () => {
  const { world, data } = loadWorld('world_1000');
  const map = world.map!;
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
  const T = (c: number, r: number) => tileOf(map, c, r);
  const india = T(1034, 250);
  const lanka = T(1041, 252);
  const owner = 'test_realm';

  /** The game in a given year, with every town near the strait in one realm's hands (so borders don't matter). */
  function inYear(year: number): GameState {
    let turn = 0;
    while (dateOfTurn(turn, base.meta.pacing, base.meta.startYear).year < year) turn++;
    const settlements = { ...base.settlements };
    for (let r = 244; r <= 258; r++)
      for (let c = 1028; c <= 1048; c++) {
        const sid = map.regionSettlement[map.region[T(c, r)] ?? 0];
        if (sid && settlements[sid]) settlements[sid] = { ...settlements[sid]!, owner };
      }
    const someone = Object.keys(base.factions).sort()[0]!;
    return {
      ...base,
      meta: { ...base.meta, turn },
      settlements,
      factions: { ...base.factions, [owner]: base.factions[someone]! },
      armies: {},
      fleets: {},
    };
  }

  it('the data puts the bridge on water tiles of the baked map', () => {
    const bridge = data.landBridges.find((b) => b.id === 'rama_setu')!;
    expect(bridge.untilYear).toBe(1480);
    for (const [c, r] of bridge.tiles) expect(isSea(world, T(c, r))).toBe(true);
  });

  it('a step onto the bridge costs like plains before 1480 and is impassable from 1480', () => {
    const plains = world.army.terrainCost[0]!;
    const open = stepCost(world, { north: 0, south: 0, year: 1400 }, 1035, 250, 1, 0);
    expect(open).not.toBe(IMPASSABLE);
    expect(open).toBeLessThanOrEqual(plains);
    expect(stepCost(world, { north: 0, south: 0, year: 1480 }, 1035, 250, 1, 0)).toBe(IMPASSABLE);
    // Without a year (old callers) the bridge is closed.
    expect(stepCost(world, { north: 0, south: 0 }, 1035, 250, 1, 0)).toBe(IMPASSABLE);
  });

  it('an army walks from India to Sri Lanka in 1400 but not in 1481', () => {
    const before = findPath(world, inYear(1400), owner, india, lanka);
    expect(before).not.toBeNull();
    expect(before!.tiles).toContain(T(1039, 251));
    expect(findPath(world, inYear(1481), owner, india, lanka)).toBeNull();
  });

  it('ships must sail round Sri Lanka before 1480, and may cross from 1480', () => {
    // From the Gulf of Mannar (south of the bridge) to Palk Bay (north of it).
    const south = T(1037, 253);
    const north = T(1037, 248);
    expect(isSea(world, south) && isSea(world, north)).toBe(true);
    const ship = Object.keys(world.units)
      .sort()
      .find((u) => world.units[u]!.tags.includes('naval'));
    const fleet = (s: GameState): GameState => ({
      ...s,
      fleets: {
        f1: {
          id: 'f1',
          owner,
          tile: south,
          ships: ship ? [{ unit: ship, men: world.units[ship]!.men }] : [],
          movement: 1000,
          carrying: null,
        },
      },
    });
    const early = fleet(inYear(1400));
    const late = fleet(inYear(1481));
    const round = findSeaPath(world, early, owner, south, north);
    const across = findSeaPath(world, late, owner, south, north);
    expect(across).not.toBeNull();
    // Before 1480 the route avoids the bridge (it may be null if the way round is too long to search).
    if (round) {
      expect(round.tiles).not.toContain(T(1039, 251));
      expect(round.tiles).not.toContain(T(1036, 250));
      expect(round.tiles.length).toBeGreaterThan(across!.tiles.length);
    }
    // A hand-made route through the bridge is refused before 1480.
    const through = [T(1038, 252), T(1039, 251), T(1039, 250)];
    expect(
      validateFleetCommand(world, early, {
        type: 'MoveFleet',
        factionId: owner,
        fleetId: 'f1',
        path: through,
      }),
    ).toMatch(/land bridge/);
  });

  it('the breach in 1480 moves an army off the bridge to the nearest shore', () => {
    const s = inYear(1480);
    const onBridge: GameState = {
      ...s,
      armies: {
        a1: {
          id: 'a1',
          owner,
          tile: T(1039, 251),
          units: [],
          captain: { command: 0 },
          general: null,
          landed: false,
          movement: 0,
        },
      },
    };
    const r = fireWorldEvent(world, onBridge, world.worldEvents['rama_setu_breach']!, seedRng(1));
    const moved = r.state.armies['a1']!.tile;
    expect(moved).not.toBe(T(1039, 251));
    expect(isSea(world, moved)).toBe(false);
    expect(r.events).toEqual([
      { type: 'WorldEvent', event: 'rama_setu_breach', faction: null, settlement: 'rameswaram' },
    ]);
  });
});
