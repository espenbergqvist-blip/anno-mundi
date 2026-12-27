import { describe, expect, it } from 'vitest';
import { MAP_COLS, TERRAIN_ID } from '../data/mapFormat.ts';
import type { GameState } from '../state.ts';
import { testGame, testWorld } from '../testing/fixtures.ts';
import { applyCommands, processTurn } from '../turn.ts';
import { tradeLinks } from '../economy/formulas.ts';
import { findSeaPath, fleetUpkeep, harbourTile, launchShip } from './fleets.ts';

const T = (c: number, r: number) => r * MAP_COLS + c;

/** The test map with a channel of sea along row 203 from col 96 to col 134. */
function seaWorld() {
  const w = testWorld();
  const terrain = new Uint8Array(w.map!.terrain);
  for (let c = 96; c <= 134; c++) terrain[T(c, 203)] = TERRAIN_ID.coastal_water;
  return { ...w, map: { ...w.map!, terrain } };
}
const ship = (unit = 'lw_ship', men = 80) => ({ unit, men });
const withFleets = (s: GameState, fleets: GameState['fleets'], wars: string[] = []): GameState => ({
  ...s,
  fleets,
  wars,
});

describe('fleets (Phase 6b)', () => {
  const world = seaWorld();

  it("sailing onto one of the realm's own fleets joins them (owner request)", () => {
    const army = {
      id: 'a1',
      owner: 'alpha',
      tile: T(100, 200),
      units: [],
      captain: { command: 1 },
      general: null,
      landed: false,
      movement: 0,
    };
    const fleet = (
      id: string,
      col: number,
      ships: number,
      carrying: typeof army | null = null,
    ) => ({
      id,
      owner: 'alpha',
      tile: T(col, 203),
      ships: Array.from({ length: ships }, () => ship()),
      movement: 500,
      carrying,
    });
    const s = withFleets(testGame(world), {
      f1: fleet('f1', 100, 2),
      f2: fleet('f2', 103, 1, army),
    });
    const route = findSeaPath(world, s, 'alpha', T(100, 203), T(103, 203))!;
    const r = applyCommands(world, s, [
      { type: 'MoveFleet', factionId: 'alpha', fleetId: 'f1', path: route.tiles },
    ]);
    expect(Object.keys(r.state.fleets)).toEqual(['f2']);
    expect(r.state.fleets['f2']!.ships).toHaveLength(3);
    expect(r.state.fleets['f2']!.carrying?.id).toBe('a1');
    expect(r.events.map((e) => e.type)).toContain('FleetsMerged');
    // Two fleets that both carry an army do not join: the mover stops alongside.
    const both = withFleets(testGame(world), {
      f1: fleet('f1', 100, 2, { ...army, id: 'a2' }),
      f2: fleet('f2', 103, 1, army),
    });
    const r2 = applyCommands(world, both, [
      { type: 'MoveFleet', factionId: 'alpha', fleetId: 'f1', path: route.tiles },
    ]);
    expect(Object.keys(r2.state.fleets).sort()).toEqual(['f1', 'f2']);
    expect(r2.state.fleets['f1']!.tile).toBe(T(102, 203));
  });

  it('ships built in a harbour form a fleet there, and later ships join it', () => {
    const s = testGame(world);
    const h = harbourTile(world, 'aa');
    expect(h).not.toBeNull();
    const one = launchShip(world, s, 'aa', 'lw_ship');
    const id = Object.keys(one.fleets)[0]!;
    expect(one.fleets[id]).toMatchObject({ owner: 'alpha', tile: h, ships: [ship()] });
    const two = launchShip(world, one, 'aa', 'lw_ship');
    expect(two.fleets[id]!.ships).toHaveLength(2);
    expect(Object.keys(two.fleets)).toHaveLength(1);
  });

  it('a fleet sails along a sea route and keeps the rest as its voyage', () => {
    const s = withFleets(testGame(world), {
      f: {
        id: 'f',
        owner: 'alpha',
        tile: T(98, 203),
        ships: [ship()],
        movement: 500,
        carrying: null,
      },
    });
    const route = findSeaPath(world, s, 'alpha', T(98, 203), T(130, 203))!;
    expect(route.tiles.at(-1)).toBe(T(130, 203));
    const r = applyCommands(world, s, [
      { type: 'MoveFleet', factionId: 'alpha', fleetId: 'f', path: route.tiles },
    ]);
    expect(r.state.fleets['f']!.tile).toBe(T(103, 203));
    expect(r.state.fleets['f']!.plan?.at(-1)).toBe(T(130, 203));
    const land = applyCommands(world, s, [
      { type: 'MoveFleet', factionId: 'alpha', fleetId: 'f', path: [T(98, 202)] },
    ]);
    expect(land.events[0]).toMatchObject({ type: 'CommandRejected' });
  });

  describe('fleets sail past one another (owner request, 27 December 2026)', () => {
    const fleet = (id: string, col: number, owner = 'alpha', movement = 500) => ({
      id,
      owner,
      tile: T(col, 203),
      ships: [ship()],
      movement,
      carrying: null,
    });
    const at = (s: GameState, id: string) => s.fleets[id]!.tile % MAP_COLS;
    const send = (s: GameState, from: number, to: number) =>
      applyCommands(world, s, [
        {
          type: 'MoveFleet',
          factionId: 'alpha',
          fleetId: 'f',
          path: findSeaPath(world, s, 'alpha', T(from, 203), T(to, 203))!.tiles,
        },
      ]).state;

    it('whoever they belong to, at war or not: the channel is one square wide', () => {
      for (const [owner, wars] of [
        ['alpha', []],
        ['beta', []],
        ['beta', ['alpha|beta']],
      ] as const) {
        const s = withFleets(
          testGame(world),
          { f: fleet('f', 98), other: fleet('other', 100, owner) },
          [...wars],
        );
        const r = send(s, 98, 130);
        expect(at(r, 'f'), owner).toBe(103);
        expect(r.fleets['f']!.plan?.[0]).toBe(T(104, 203));
        expect(r.fleets['other']).toEqual(s.fleets['other']);
      }
    });

    it('stops short of a square where another lies, keeps its voyage and arrives', () => {
      let s = withFleets(testGame(world), {
        f: fleet('f', 98),
        x: fleet('x', 103, 'beta'),
        y: fleet('y', 102, 'beta'),
      });
      s = send(s, 98, 112);
      expect(at(s, 'f')).toBe(101);
      expect(s.fleets['f']!.movement).toBe(200);
      expect(s.fleets['f']!.plan?.[0]).toBe(T(102, 203));
      // The voyage goes on by itself, past both of them.
      const turns = [];
      for (let i = 0; i < 5 && s.fleets['f']!.plan; i++) {
        s = fleetUpkeep(world, s).state;
        turns.push(at(s, 'f'));
      }
      expect(turns.at(-1)).toBe(112);
      expect(new Set(Object.values(s.fleets).map((x) => x.tile)).size).toBe(3);
    });

    it('a voyage to a square taken by a fleet it cannot join ends beside it', () => {
      const s = send(
        withFleets(testGame(world), { f: fleet('f', 98), x: fleet('x', 101, 'beta') }),
        98,
        101,
      );
      expect(at(s, 'f')).toBe(100);
      expect(s.fleets['f']!.plan).toBeUndefined();
    });

    it("a new ship lies beside another realm's fleet in the harbour instead of being lost", () => {
      const h = harbourTile(world, 'aa')!;
      const s = withFleets(testGame(world), { x: { ...fleet('x', 0, 'beta'), tile: h } });
      const r = launchShip(world, s, 'aa', 'lw_ship');
      const mine = Object.values(r.fleets).filter((x) => x.owner === 'alpha');
      expect(mine).toHaveLength(1);
      expect(mine[0]!.tile).not.toBe(h);
      expect(Math.abs((mine[0]!.tile % MAP_COLS) - (h % MAP_COLS))).toBeLessThanOrEqual(1);
    });
  });

  it('an army embarks in port, the fleet carries it, and it lands beside the fleet', () => {
    let s = withFleets(testGame(world), {
      f: {
        id: 'f',
        owner: 'alpha',
        tile: T(99, 203),
        ships: [ship()],
        movement: 4000,
        carrying: null,
      },
    });
    s = {
      ...s,
      armies: {
        a: {
          id: 'a',
          owner: 'alpha',
          tile: T(99, 202),
          units: [{ unit: 'lw_levy', men: 150, exp: 0 }],
          captain: { command: 1 },
          general: null,
          landed: false,
          movement: 1200,
        },
      },
    };
    const on = applyCommands(world, s, [
      { type: 'EmbarkArmy', factionId: 'alpha', armyId: 'a', fleetId: 'f' },
    ]).state;
    expect(on.armies['a']).toBeUndefined();
    expect(on.fleets['f']!.carrying?.id).toBe('a');
    const off = applyCommands(world, on, [
      { type: 'DisembarkArmy', factionId: 'alpha', fleetId: 'f', tile: T(100, 204) },
    ]).state;
    expect(off.armies['a']).toMatchObject({ tile: T(100, 204), movement: 0, landed: true });
    expect(off.fleets['f']!.carrying).toBeNull();
  });

  it('too small a fleet cannot take the army', () => {
    const s = withFleets(testGame(world), {
      f: {
        id: 'f',
        owner: 'alpha',
        tile: T(99, 203),
        ships: [ship()],
        movement: 4000,
        carrying: null,
      },
    });
    const big = {
      ...s,
      armies: {
        a: {
          id: 'a',
          owner: 'alpha',
          tile: T(99, 202),
          units: Array.from({ length: 5 }, () => ({ unit: 'lw_levy', men: 150, exp: 0 })),
          captain: { command: 1 },
          general: null,
          landed: false,
          movement: 1200,
        },
      },
    };
    const r = applyCommands(world, big, [
      { type: 'EmbarkArmy', factionId: 'alpha', armyId: 'a', fleetId: 'f' },
    ]);
    expect(r.events[0]).toMatchObject({ type: 'CommandRejected' });
  });

  it('a hostile fleet off a harbour blockades it and cuts its sea trade', () => {
    const base = testGame(world);
    const h = harbourTile(world, 'dd')!;
    const s = withFleets(
      base,
      { f: { id: 'f', owner: 'alpha', tile: h, ships: [ship()], movement: 0, carrying: null } },
      ['alpha|beta'],
    );
    const r = fleetUpkeep(world, s);
    expect(r.state.settlements['dd']!.blockaded).toBe(true);
    expect(r.events).toContainEqual({ type: 'PortBlockaded', settlementId: 'dd', owner: 'beta' });
    const seaLinks = (st: GameState) =>
      tradeLinks(world, st.settlements, 'dd').filter((l) => l.kind === 'sea').length;
    const open = {
      ...base,
      settlements: {
        ...base.settlements,
        aa: {
          ...base.settlements['aa']!,
          buildings: { ...base.settlements['aa']!.buildings, ports: 1 },
        },
        dd: {
          ...base.settlements['dd']!,
          buildings: { ...base.settlements['dd']!.buildings, ports: 1 },
        },
      },
    };
    const shut = {
      ...open,
      settlements: { ...open.settlements, dd: { ...open.settlements['dd']!, blockaded: true } },
    };
    expect(seaLinks(shut)).toBeLessThanOrEqual(seaLinks(open));
    expect(seaLinks(shut)).toBe(0);
  });

  it('a sea battle sinks ships, and a destroyed fleet loses the army aboard', () => {
    const army = {
      id: 'a',
      owner: 'beta',
      tile: 0,
      units: [{ unit: 'aa_levy', men: 150, exp: 0 }],
      captain: { command: 1 },
      general: null,
      landed: false,
      movement: 0,
    };
    const s = withFleets(
      testGame(world),
      {
        big: {
          id: 'big',
          owner: 'alpha',
          tile: T(110, 203),
          ships: Array.from({ length: 6 }, () => ship()),
          movement: 4000,
          carrying: null,
        },
        small: {
          id: 'small',
          owner: 'beta',
          tile: T(111, 203),
          ships: [ship('aa_ship', 30)],
          movement: 4000,
          carrying: army,
        },
      },
      ['alpha|beta'],
    );
    const r = applyCommands(world, s, [
      { type: 'AttackFleet', factionId: 'alpha', fleetId: 'big', targetFleetId: 'small' },
    ]);
    expect(r.events.find((e) => e.type === 'SeaBattle')).toMatchObject({ winner: 'alpha' });
    expect(r.state.fleets['small']).toBeUndefined();
    expect(r.events).toContainEqual({
      type: 'FleetDestroyed',
      fleetId: 'small',
      owner: 'beta',
      armyLost: 'a',
    });
  });

  it('a sea battle leaves a full battle record for the report (Phase 17a, M12)', () => {
    const fleet = (id: string, owner: string, col: number, ships: number) => ({
      id,
      owner,
      tile: T(col, 203),
      ships: Array.from({ length: ships }, () => ship()),
      movement: 4000,
      carrying: null,
    });
    const s = withFleets(
      testGame(world),
      { big: fleet('big', 'alpha', 110, 6), small: fleet('small', 'beta', 111, 1) },
      ['alpha|beta'],
    );
    const r = applyCommands(world, s, [
      {
        type: 'AttackFleet',
        factionId: 'alpha',
        fleetId: 'big',
        targetFleetId: 'small',
        stance: 'aggressive',
      },
    ]);
    const rec = r.events.find((e) => e.type === 'Battle');
    expect(rec).toMatchObject({
      kind: 'sea',
      attacker: 'alpha',
      defender: 'beta',
      winner: 'attacker',
      tile: T(111, 203),
    });
    // Sunk when the beaten fleet is gone, otherwise it drew off.
    expect(rec?.type === 'Battle' && rec.outcome).toBe(
      r.state.fleets['small'] ? 'withdrew' : 'sunk',
    );
    if (rec?.type === 'Battle') {
      expect(rec.attackerUnits).toHaveLength(6);
      expect(rec.defenderUnits).toHaveLength(1);
    }
  });

  it('a recruited ship puts to sea at the end of the turn', () => {
    const s0 = testGame(world);
    const s = {
      ...s0,
      settlements: {
        ...s0.settlements,
        aa: {
          ...s0.settlements['aa']!,
          buildings: { ...s0.settlements['aa']!.buildings, ports: 1 },
          recruitQueue: [{ unit: 'lw_ship', turnsLeft: 1, cost: 500 }],
        },
      },
    };
    const r = processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng);
    const fleets = Object.values(r.state.fleets);
    expect(fleets).toHaveLength(1);
    expect(fleets[0]).toMatchObject({ owner: 'alpha', ships: [ship()] });
    expect(r.state.settlements['aa']!.garrison.some((g) => g.unit === 'lw_ship')).toBe(false);
  });
});
