import { describe, expect, it } from 'vitest';
import { MAP_COLS } from './data/mapFormat.ts';
import { knownOwners, updateIntel, visibleTiles } from './fog.ts';
import { SETTLEMENT_ROW, testGame, testWorld } from './testing/fixtures.ts';
import { applyCommands, processTurn } from './turn.ts';

const world = testWorld();
const T = (col: number, row = SETTLEMENT_ROW) => row * MAP_COLS + col;

describe('fog of war', () => {
  it('a faction sees around its settlements, armies and agents — spies farthest', () => {
    const s = testGame(world);
    const vis = visibleTiles(world, s, 'alpha');
    expect(vis[T(100)]).toBe(1); // its capital
    expect(vis[T(110)]).toBe(1); // bb, its other city
    expect(vis[T(130)]).toBe(0); // beta's capital, 20 tiles away
    const spy = {
      ...s,
      agents: {
        s1: {
          id: 's1',
          owner: 'alpha',
          kind: 'spy' as const,
          name: 's',
          skill: 2,
          tile: T(120, 190),
          movement: 0,
          birthYear: 970,
          lifespan: 70,
        },
      },
    };
    const v2 = visibleTiles(world, spy, 'alpha');
    expect(v2[T(131, 190)]).toBe(1); // 11 tiles: inside a spy's 12
    expect(v2[T(133, 190)]).toBe(0);
  });

  it('a fleet lifts the fog around it at sea (owner request, Phase 8)', () => {
    const s = testGame(world);
    const far = T(130, 203);
    expect(visibleTiles(world, s, 'alpha')[far]).toBe(0);
    const sailed = {
      ...s,
      fleets: {
        f: {
          id: 'f',
          owner: 'alpha',
          tile: T(125, 203),
          ships: [{ unit: 'lw_ship', men: 80 }],
          movement: 0,
          carrying: null,
        },
      },
    };
    expect(visibleTiles(world, sailed, 'alpha')[far]).toBe(1);
    expect(visibleTiles(world, sailed, 'beta')[T(125, 190)]).toBe(0); // another realm's fleet
  });

  it('sight wraps across the date line', () => {
    const s = testGame(world);
    const edge = {
      ...s,
      armies: {
        a: {
          id: 'a',
          owner: 'alpha',
          tile: T(0, 100),
          units: [],
          captain: { command: 1 },
          general: null,
          landed: false,
          movement: 0,
        },
      },
    };
    expect(visibleTiles(world, edge, 'alpha')[T(MAP_COLS - 3, 100)]).toBe(1);
  });

  it('out of sight, a player remembers the last owner seen; in sight, the truth', () => {
    let s = testGame(world); // player p1 is alpha
    s = updateIntel(world, s);
    expect(s.intel['alpha']!['aa']).toBe('alpha');
    expect(s.intel['alpha']!['dd']).toBeUndefined(); // never seen
    // dd changes hands out of alpha's sight: alpha still believes the 1000 owner.
    const flipped = {
      ...s,
      settlements: { ...s.settlements, dd: { ...s.settlements['dd']!, owner: 'independent' } },
    };
    expect(knownOwners(world, flipped, 'alpha')['dd']).toBe('beta');
    // An army walks up: now the truth is seen, and remembered.
    const near = {
      ...flipped,
      armies: {
        a: {
          id: 'a',
          owner: 'alpha',
          tile: T(126),
          units: [],
          captain: { command: 1 },
          general: null,
          landed: false,
          movement: 0,
        },
      },
    };
    expect(knownOwners(world, near, 'alpha')['dd']).toBe('independent');
    expect(updateIntel(world, near).intel['alpha']!['dd']).toBe('independent');
  });

  it('memory is kept through turns and saved with the game; only human players keep one', () => {
    const s = testGame(world);
    const r = processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng).state;
    expect(Object.keys(r.intel)).toEqual(['alpha']);
    const again = applyCommands(world, r, [
      { type: 'SetTaxRate', factionId: 'alpha', settlementId: 'aa', rate: 2 },
    ]).state;
    expect(again.intel['alpha']).toEqual(r.intel['alpha']);
  });
});
