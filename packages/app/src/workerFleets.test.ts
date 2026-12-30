import { describe, expect, it } from 'vitest';
import {
  applyCommands,
  chebyshev,
  harbourTile,
  isHostile,
  isSea,
  landOpen,
  movementOf,
  newGame,
  type ArmyState,
  type FleetState,
  type GameState,
} from '@anno/sim';
import { loadWorld } from '../../../tools/lib/world.ts';
import { boardPlan, fleetDetail, fleetOrder } from './workerFleets.ts';

/**
 * Owner request (6 December 2026): towns on islands no bigger than a town (Lakeba, Tutuila, …) could
 * not be invaded, because the town's marker hid the one square an army can land on. A right-click
 * on the town with a loaded fleet now lands the army beside it, sailing up first if need be.
 */
describe('landing beside a town on a small island', { timeout: 120_000 }, () => {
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
  const towns = [
    'tutuila',
    'lakeba',
    'amami',
    'ambon',
    'awal',
    'banda',
    'birsay',
    'cozumel',
    'dembeni',
    'efate',
    'mangareva',
    'mtambwe',
    'nuku_hiva',
    'peel',
    'sima',
    'sulu',
  ];
  it.each(towns)('%s', (town) => {
    const at = world.settlementTile[town]!;
    const owner = base.settlements[town]!.owner;
    const me = owner === 'tonga' ? 'byzantium' : 'tonga';
    let s: GameState = base;
    // At war with the town's owner (set directly: far-off realms may not have met).
    if (!isHostile(s, me, owner))
      s = { ...s, wars: [...s.wars, me < owner ? `${me}|${owner}` : `${owner}|${me}`].sort() };
    // A loaded fleet on the nearest sea square two squares from the town.
    const col = at % map.cols;
    const row = Math.floor(at / map.cols);
    let start = -1;
    for (let dr = -2; dr <= 2 && start < 0; dr++)
      for (let dc = -2; dc <= 2 && start < 0; dc++) {
        const t = (row + dr) * map.cols + ((col + dc + map.cols) % map.cols);
        if (chebyshev(world, t, at) === 2 && isSea(world, t)) start = t;
      }
    expect(start).toBeGreaterThanOrEqual(0);
    const fleet: FleetState = {
      id: 'fx',
      owner: me,
      tile: start,
      ships: [{ unit: 'lw_cog', men: 60 }],
      movement: 100_000,
      carrying: {
        id: 'ax',
        owner: me,
        tile: start,
        units: [{ unit: 'lw_levy', men: 150, exp: 0 }],
        captain: { command: 1 },
        general: null,
        landed: false,
        movement: 1200,
      },
    } as FleetState;
    s = { ...s, fleets: { ...s.fleets, fx: fleet } };
    let o = fleetOrder(world, s, 'fx', col, row, map.cols);
    if (o.kind === 'move') {
      expect(o.landAt).toBe(at);
      s = applyCommands(world, s, [o.command]).state;
      o = fleetOrder(world, s, 'fx', col, row, map.cols);
    }
    expect(o.kind).toBe('land');
    if (o.kind !== 'land') return;
    const r = applyCommands(world, s, [o.command]);
    const army = r.state.armies['ax']!;
    expect(army).toBeDefined();
    expect(army.tile).not.toBe(at);
    expect(chebyshev(world, army.tile, at)).toBe(1);
  });
});

/**
 * Owner report (26 December 2026): the line to where a fleet can go did not always appear, as an
 * army's does. Every square it can reach, now or later, has one.
 */
describe('the line to where a fleet can go', { timeout: 120_000 }, () => {
  const { world, data } = loadWorld('world_1000');
  const cols = world.map!.cols;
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
  const home = harbourTile(world, 'constantinople')!;
  const withFleet = (change: Partial<FleetState>): GameState => ({
    ...base,
    fleets: {
      fx: {
        id: 'fx',
        owner: 'byzantium',
        tile: home,
        ships: [{ unit: 'lw_cog', men: 60 }],
        movement: 1200,
        carrying: null,
        ...change,
      } as FleetState,
    },
  });
  const to = (s: GameState, tile: number) =>
    fleetOrder(world, s, 'fx', tile % cols, Math.floor(tile / cols), cols);
  const genoa = harbourTile(world, 'genoa')!;

  it('shows the turn of each square, also when the fleet has no movement left', () => {
    const o = to(withFleet({}), genoa);
    expect(o.kind).toBe('move');
    if (o.kind !== 'move') return;
    expect(o.stepTurns).toHaveLength(o.tiles.length);
    expect(o.stepTurns[0]).toBe(1);
    expect(o.stepTurns.at(-1)).toBeGreaterThan(1);
    const spent = to(withFleet({ movement: 0 }), genoa);
    expect(spent.kind).toBe('move');
    if (spent.kind === 'move') expect(spent.stepTurns[0]).toBe(2);
  });

  it('a port on land means its harbour, and a coast the water beside it', () => {
    const port = to(withFleet({}), world.settlementTile['genoa']!);
    expect(port.kind).toBe('move');
    if (port.kind === 'move')
      expect(port.tiles.at(-1)).toEqual({ col: genoa % cols, row: Math.floor(genoa / cols) });
    // Its own port: it is there already. Far inland: no way.
    expect(to(withFleet({}), world.settlementTile['constantinople']!)).toEqual({
      kind: 'none',
      reason: 'here',
    });
    expect(to(withFleet({}), world.settlementTile['prague']!)).toEqual({
      kind: 'none',
      reason: 'notSea',
    });
  });

  it('finds the way across the widest ocean, and at once that there is none', () => {
    // From Constantinople round Africa and Asia to the Pacific side of Japan, along the coasts.
    const far = harbourTile(world, 'tagajo')!;
    const o = to(withFleet({}), far);
    expect(o.kind).toBe('move');
    if (o.kind === 'move') expect(o.tiles.length).toBeGreaterThan(300);
    // The Caspian is a sea of its own.
    expect(to(withFleet({}), harbourTile(world, 'baku')!)).toEqual({
      kind: 'none',
      reason: 'noRoute',
    });
  });

  it('is worked out in time to follow the pointer', () => {
    const s = withFleet({});
    to(s, genoa); // (the bodies of water are worked out once)
    const t0 = performance.now();
    to(s, harbourTile(world, 'tagajo')!);
    to(s, harbourTile(world, 'baku')!);
    // A guard against a search that hangs, with room for a busy machine.
    expect(performance.now() - t0).toBeLessThan(10_000);
  });

  it('an enemy fleet alongside, and the voyage under way, have their squares too', () => {
    const next = [home - 1, home + 1, home - cols, home + cols].find((t) => isSea(world, t))!;
    const s = withFleet({ plan: [next] });
    const foe = { ...s.fleets['fx']!, id: 'fy', owner: 'bulgaria', tile: next };
    delete foe.plan;
    const war = { ...s, fleets: { ...s.fleets, fy: foe }, wars: ['bulgaria|byzantium'] };
    const o = to(war, next);
    expect(o.kind).toBe('attack');
    if (o.kind === 'attack') expect(o.tiles).toHaveLength(1);
    expect(fleetDetail(world, s, 'fx', 'byzantium', cols)!.plan!.stepTurns).toEqual([2]);
    // A foreign fleet keeps its destination to itself.
    expect(fleetDetail(world, s, 'fx', 'bulgaria', cols)!.plan).toBeNull();
  });
});

/** Review of 30 December 2026: an army sent aboard went to the nearest shore, also if it was closed. */
describe('going aboard beside a closed coast', { timeout: 120_000 }, () => {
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

  it('begins on a shore the realm may enter, if there is one', () => {
    const ways = new Set<string>();
    for (const town of ['starigard', 'senj', 'constantinople']) {
      const home = world.settlementTile[town]!;
      const me = base.settlements[town]!.owner;
      const units = [{ unit: 'lw_levy', men: 100, exp: 0 }];
      const army: ArmyState = {
        id: 'a',
        owner: me,
        tile: home,
        units,
        movement: movementOf(world, units),
        general: null,
        captain: { command: 1 },
        landed: false,
      } as unknown as ArmyState;
      for (let dr = -4; dr <= 4; dr++)
        for (let dc = -4; dc <= 4; dc++) {
          const tile = home + dr * map.cols + dc;
          if (!isSea(world, tile)) continue;
          const fleet: FleetState = {
            id: 'f',
            owner: me,
            tile,
            ships: [{ unit: 'lw_cog', men: 60 }],
            movement: 100_000,
            carrying: null,
          };
          const s = { ...base, armies: {}, fleets: { f: fleet } };
          const plan = boardPlan(world, s, army, tile, me, map.cols)!;
          ways.add(plan.kind === 'board' ? 'aboard' : plan.reason);
          if (plan.kind !== 'board' || !plan.movePath.length) continue;
          expect(landOpen(world, s, me, plan.movePath.at(-1)!)).toBe(true);
        }
    }
    expect([...ways].sort()).toEqual(['aboard', 'noRoute']);
  });
});
