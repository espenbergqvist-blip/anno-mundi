import { describe, expect, it } from 'vitest';
import { MAP_COLS, TERRAIN_ID, type GameState } from '@anno/sim';
import { balance, testGame, testWorld } from '../../sim/src/testing/fixtures.ts';
import { Budget } from './budget.ts';
import { decideFleets } from './fleetAi.ts';
import { militarySettingsFrom } from './settings.ts';

const T = (c: number, r: number) => r * MAP_COLS + c;

/** The test map with a channel of sea along row 203 (as in the sim's fleet tests). */
function seaWorld() {
  const w = testWorld();
  const terrain = new Uint8Array(w.map!.terrain);
  for (let c = 96; c <= 134; c++) terrain[T(c, 203)] = TERRAIN_ID.coastal_water;
  return { ...w, map: { ...w.map!, terrain } };
}

describe('fleet AI hunts enemy fleets (Phase 17a, M12)', () => {
  const world = seaWorld();
  const settings = militarySettingsFrom(balance);
  const fleet = (id: string, owner: string, col: number, ships: number) => ({
    id,
    owner,
    tile: T(col, 203),
    ships: Array.from({ length: ships }, () => ({ unit: 'lw_ship', men: 80 })),
    movement: 4000,
    carrying: null,
  });
  const at = (fleets: GameState['fleets']): GameState => ({
    ...testGame(world),
    fleets,
    wars: ['alpha|beta'],
  });

  it('sails up beside a clearly weaker enemy fleet within reach', () => {
    const s = at({ hunter: fleet('hunter', 'alpha', 100, 6), prey: fleet('prey', 'beta', 120, 1) });
    const cmds = decideFleets(world, s, 'alpha', settings, new Budget(1000));
    const move = cmds.find((c) => c.type === 'MoveFleet');
    expect(move).toBeDefined();
    if (move?.type === 'MoveFleet') expect(move.path.at(-1)).toBe(T(119, 203));
  });

  it('attacks when alongside, and leaves a stronger fleet alone', () => {
    const near = at({
      hunter: fleet('hunter', 'alpha', 118, 6),
      prey: fleet('prey', 'beta', 119, 1),
    });
    expect(decideFleets(world, near, 'alpha', settings, new Budget(1000))).toContainEqual({
      type: 'AttackFleet',
      factionId: 'alpha',
      fleetId: 'hunter',
      targetFleetId: 'prey',
    });
    const strong = at({
      hunter: fleet('hunter', 'alpha', 100, 1),
      prey: fleet('prey', 'beta', 120, 6),
    });
    expect(
      decideFleets(world, strong, 'alpha', settings, new Budget(1000)).some(
        (c) => c.type === 'MoveFleet' && c.path.at(-1) === T(119, 203),
      ),
    ).toBe(false);
  });
});
