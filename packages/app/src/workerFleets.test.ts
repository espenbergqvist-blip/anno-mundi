import { describe, expect, it } from 'vitest';
import {
  applyCommands,
  chebyshev,
  isHostile,
  isSea,
  newGame,
  type FleetState,
  type GameState,
} from '@anno/sim';
import { loadWorld } from '../../../tools/lib/world.ts';
import { fleetOrder } from './workerFleets.ts';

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
