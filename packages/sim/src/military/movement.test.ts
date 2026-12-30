import { describe, expect, it } from 'vitest';
import type { Command } from '../commands.ts';
import { FLAG, MAP_COLS } from '../data/mapFormat.ts';
import type { World } from '../economy/world.ts';
import type { GameState } from '../state.ts';
import {
  EQUATOR_ROW,
  ROW_45,
  ROW_60,
  SETTLEMENT_ROW,
  testGame,
  testWorld,
} from '../testing/fixtures.ts';
import { applyCommands, processTurn } from '../turn.ts';
import { tradeLinks } from '../economy/formulas.ts';
import { ZOC_ATTACK_MOVEMENT, moveArmy, movementOf, warKey } from './armyCommands.ts';
import { IMPASSABLE, hostileZoc, moveStepCost, stepCost } from './movement.ts';
import { findPath, landComponents, sameLandMass } from './path.ts';
import type { ArmyState } from './state.ts';

const world = testWorld();
const T = (col: number, row = SETTLEMENT_ROW) => row * MAP_COLS + col;
const noSnow = { north: -1, south: -1 };

function withArmies(s: GameState, armies: Partial<ArmyState>[], wars: string[] = []): GameState {
  const out: Record<string, ArmyState> = {};
  armies.forEach((a, i) => {
    const id = a.id ?? `a${i}`;
    out[id] = {
      id,
      owner: 'alpha',
      tile: T(100),
      units: [{ unit: 'lw_levy', men: 150, exp: 0 }],
      captain: { command: 1 },
      general: null,
      landed: false,
      movement: 1200,
      ...a,
    };
  });
  return { ...s, armies: out, wars };
}

describe('movement costs (brief §4 row width, §5.8 terrain)', () => {
  it('east–west steps scale with latitude: 100% at the equator, about 71% at 45°, 50% at 60°', () => {
    expect(stepCost(world, noSnow, 50, EQUATOR_ROW, 1, 0)).toBe(200);
    expect(stepCost(world, noSnow, 50, ROW_45, 1, 0)).toBe(
      Math.trunc((200 * world.map!.rowWidthPct[ROW_45]!) / 100),
    );
    expect(world.map!.rowWidthPct[ROW_45]).toBeGreaterThanOrEqual(70);
    expect(world.map!.rowWidthPct[ROW_45]).toBeLessThanOrEqual(71);
    expect(stepCost(world, noSnow, 50, ROW_60, 1, 0)).toBe(
      Math.trunc((200 * world.map!.rowWidthPct[ROW_60]!) / 100),
    );
    expect(world.map!.rowWidthPct[ROW_60]).toBe(50);
  });

  it('north–south steps cost the full terrain cost; diagonals average the two', () => {
    expect(stepCost(world, noSnow, 50, ROW_60, 0, 1)).toBe(200);
    const w = world.map!.rowWidthPct[ROW_60 + 1]!;
    expect(stepCost(world, noSnow, 50, ROW_60, 1, 1)).toBe(Math.trunc((200 * (100 + w)) / 200));
  });

  it('impassable peaks and water cannot be entered; snow costs 150%', () => {
    expect(stepCost(world, noSnow, 114, 190, 1, 0)).toBe(IMPASSABLE);
    expect(stepCost(world, noSnow, 124, 205, 1, 0)).toBe(IMPASSABLE); // lake
    const plain = stepCost(world, noSnow, 10, 50, 0, 1);
    expect(stepCost(world, { north: 3, south: -1 }, 10, 50, 0, 1)).toBe(
      Math.trunc((plain * 150) / 100),
    );
  });

  it('an army moves at its slowest unit: infantry 10, cavalry 15', () => {
    expect(movementOf(world, [{ unit: 'lw_knights' }])).toBe(1500);
    expect(movementOf(world, [{ unit: 'lw_knights' }, { unit: 'lw_levy' }])).toBe(1000);
  });
});

describe('zones of control (brief §5.8, the four standard cases)', () => {
  const base = testGame(world);

  it('1. entering an enemy zone of control ends movement', () => {
    const s = withArmies(
      base,
      [
        { id: 'mine', tile: T(100, 195) },
        { id: 'foe', owner: 'beta', tile: T(104, 195) },
      ],
      [warKey('alpha', 'beta')],
    );
    const path = [T(101, 195), T(102, 195), T(103, 194), T(104, 193), T(105, 193)];
    const out = moveArmy(world, s, 'mine', path);
    expect(out.stop).toBe('zoc');
    expect(out.state.armies['mine']!.tile).toBe(T(103, 194));
    // Owner request: it cannot march on, but it may still attack the army that stopped it.
    expect(out.state.armies['mine']!.movement).toBe(ZOC_ATTACK_MOVEMENT);
    const on = moveArmy(world, out.state, 'mine', [T(102, 195)]);
    expect(on.state.armies['mine']!.tile).toBe(T(103, 194));
    const attack = applyCommands(world, out.state, [
      {
        type: 'AttackArmy',
        factionId: 'alpha',
        armyId: 'mine',
        targetArmyId: 'foe',
        stance: 'balanced',
      },
    ]);
    expect(attack.events.map((e) => e.type)).not.toContain('CommandRejected');
  });

  it('2. an army cannot slip between two enemy zones without stopping', () => {
    const s = withArmies(
      base,
      [
        { id: 'mine', tile: T(99, 196) },
        { id: 'f1', owner: 'beta', tile: T(102, 195) },
        { id: 'f2', owner: 'beta', tile: T(102, 197) },
      ],
      [warKey('alpha', 'beta')],
    );
    // (101,196) lies in both enemies' zones; the gap tile (102,196) cannot be reached without stopping first.
    const out = moveArmy(world, s, 'mine', [
      T(100, 196),
      T(101, 196),
      T(102, 196),
      T(103, 196),
      T(104, 196),
    ]);
    expect(out.stop).toBe('zoc');
    expect(out.state.armies['mine']!.tile).toBe(T(101, 196));
  });

  it('3. moving onto an enemy army stops next to it as contact (an attack, not a pass)', () => {
    const s = withArmies(
      base,
      [
        { id: 'mine', tile: T(100, 196) },
        { id: 'foe', owner: 'beta', tile: T(102, 196) },
      ],
      [warKey('alpha', 'beta')],
    );
    const out = moveArmy(world, s, 'mine', [T(101, 196), T(102, 196)]);
    expect(out.stop).toBe('contact');
    expect(out.contact).toEqual({ armyId: 'foe' });
    expect(out.state.armies['mine']!.tile).toBe(T(101, 196));
  });

  it('4. armies of factions at peace exert no zone of control (they only block their own tile)', () => {
    const s = withArmies(base, [
      { id: 'mine', tile: T(100, 196) },
      { id: 'neutral', owner: 'beta', tile: T(102, 195) },
    ]);
    const zoc = hostileZoc(world, s, 'alpha');
    expect(zoc.has(T(102, 196))).toBe(false); // around beta's army: no zone (only the Independent town CC projects one)
    const out = moveArmy(world, s, 'mine', [T(101, 196), T(102, 196), T(103, 196)]);
    expect(out.stop).toBe('arrived');
    expect(out.state.armies['mine']!.tile).toBe(T(103, 196));
  });
});

describe('rivers, merging and garrisons', () => {
  const base = testGame(world);

  it('crossing a river costs extra movement but does not stop the army (owner request)', () => {
    const s = withArmies(base, [{ id: 'mine', tile: T(104, 202) }]);
    // The river runs along the east edge of tile 105: 105 → 106 costs 200 + 600.
    const out = moveArmy(world, s, 'mine', [T(105, 202), T(106, 202), T(107, 202), T(108, 202)]);
    expect(out.stop).toBe('movement');
    expect(out.state.armies['mine']!.tile).toBe(T(107, 202));
    expect(out.state.armies['mine']!.plan).toEqual([T(108, 202)]);
  });

  it('an army that cannot pay the crossing waits on the near bank, then crosses next turn', () => {
    const s = withArmies(base, [{ id: 'mine', tile: T(104, 202), movement: 300 }]);
    const out = moveArmy(world, s, 'mine', [T(105, 202), T(106, 202)]);
    expect(out.state.armies['mine']!.tile).toBe(T(105, 202));
    expect(out.state.armies['mine']!.plan).toEqual([T(106, 202)]);
    const next = {
      ...out.state,
      armies: { ...out.state.armies, mine: { ...out.state.armies['mine']!, movement: 1200 } },
    };
    expect(moveArmy(world, next, 'mine', [T(106, 202)]).state.armies['mine']!.tile).toBe(
      T(106, 202),
    );
  });

  // A river along the east edge of column 101 (rows 190–210), inside settlement aa's region.
  const riverWorld = (() => {
    const flags = new Uint8Array(world.map!.flags);
    for (let r = 190; r <= 210; r++) flags[T(101, r)] = flags[T(101, r)]! | FLAG.riverEast;
    return { ...world, map: { ...world.map!, flags } };
  })();
  const withRoads = (s: GameState, level: number): GameState => ({
    ...s,
    settlements: {
      ...s.settlements,
      aa: {
        ...s.settlements['aa']!,
        buildings: { ...s.settlements['aa']!.buildings, roads: level },
      },
    },
  });
  const path6 = [102, 103, 104, 105, 106, 107].map((c) => T(c, 194));

  it("the region city's highest roads (Highway) make river crossings quick; lower roads do not", () => {
    const start = withArmies(testGame(riverWorld), [{ id: 'mine', tile: T(101, 194) }]);
    const quick = moveArmy(riverWorld, withRoads(start, 3), 'mine', path6);
    expect(quick.state.armies['mine']!.tile).toBe(T(107, 194));
    // Paved roads: the crossing still costs half a turn; the cheaper steps give one more square.
    const slow = moveArmy(riverWorld, withRoads(start, 2), 'mine', path6);
    expect(slow.state.armies['mine']!.tile).toBe(T(105, 194));
    const none = moveArmy(riverWorld, withRoads(start, 0), 'mine', path6);
    expect(none.state.armies['mine']!.tile).toBe(T(104, 194));
  });

  it('roads speed up marching: each road level makes a step cheaper (owner request)', () => {
    const s = withArmies(testGame(world), []);
    const plain = moveStepCost(world, s, noSnow, 101, 196, 1, 0);
    const pct = world.army.roadStepCostPct!;
    for (const level of [1, 2, 3])
      expect(moveStepCost(world, withRoads(s, level), noSnow, 101, 196, 1, 0)).toBe(
        Math.trunc((plain * pct[level - 1]!) / 100),
      );
    // Agents travel as before.
    expect(stepCost(world, noSnow, 101, 196, 1, 0)).toBe(plain);
  });

  it('on a Highway an army marches farther in a turn, and the route planner finds it', () => {
    const path = Array.from({ length: 12 }, (_, d) => T(101 + d, 196));
    const start = withArmies(testGame(world), [{ id: 'mine', tile: T(100, 196) }]);
    const plainMove = moveArmy(world, start, 'mine', path).state.armies['mine']!.tile;
    const roadMove = moveArmy(world, withRoads(start, 3), 'mine', path).state.armies['mine']!.tile;
    expect(roadMove).toBeGreaterThan(plainMove);
    const s = withArmies(testGame(world), []);
    const a = findPath(world, s, 'alpha', T(100, 196), T(110, 196))!;
    const b = findPath(world, withRoads(s, 3), 'alpha', T(100, 196), T(110, 196))!;
    expect(b.costs.reduce((x, y) => x + y, 0)).toBeLessThan(a.costs.reduce((x, y) => x + y, 0));
  });

  it("the route planner counts the crossing in each step's cost", () => {
    const s = withArmies(testGame(riverWorld), []);
    const q = findPath(riverWorld, s, 'alpha', T(101, 192), T(103, 192))!;
    expect(q.rivers.filter(Boolean)).toHaveLength(1);
    expect(Math.max(...q.costs)).toBeGreaterThan(world.army.riverCrossingCost);
    const r = findPath(riverWorld, withRoads(s, 3), 'alpha', T(101, 192), T(103, 192))!;
    expect(r.rivers.some(Boolean)).toBe(false);
  });

  it('runs out of movement after six plains steps for infantry', () => {
    const s = withArmies(base, [{ id: 'mine', tile: T(100, 196) }]);
    const path = [1, 2, 3, 4, 5, 6, 7].map((d) => T(100 + d, 196));
    const out = moveArmy(world, s, 'mine', path);
    expect(out.stop).toBe('movement');
    expect(out.state.armies['mine']!.tile).toBe(T(106, 196));
  });

  it('forming an army from the garrison, moving it into another army, then garrisoning it', () => {
    let s = testGame(world);
    const garrisonBefore = s.settlements['aa']!.garrison.length;
    s = applyCommands(world, s, [
      { type: 'FormArmy', factionId: 'alpha', settlementId: 'aa', units: [0] },
    ]).state;
    expect(Object.keys(s.armies)).toEqual(['army_1']);
    expect(s.settlements['aa']!.garrison.length).toBe(garrisonBefore - 1);
    const moved = applyCommands(world, s, [
      { type: 'MoveArmy', factionId: 'alpha', armyId: 'army_1', path: [T(101)] },
    ]).state;
    expect(moved.armies['army_1']!.tile).toBe(T(101));
    const back = applyCommands(world, moved, [
      { type: 'MoveArmy', factionId: 'alpha', armyId: 'army_1', path: [T(100)] },
      { type: 'GarrisonArmy', factionId: 'alpha', armyId: 'army_1' },
    ]).state;
    expect(back.armies).toEqual({});
    expect(back.settlements['aa']!.garrison.length).toBe(garrisonBefore);
  });

  // Owner request (30 December 2026): highlighted troops of a garrison march with a right-click.
  describe('troops that march straight out of a garrison', () => {
    /** Three units in the town at column 100, its army (if any) and one of the enemy's. */
    const town = (armies: Partial<ArmyState>[] = [], wars: string[] = []): GameState => {
      const s = testGame(world);
      const aa = s.settlements['aa']!;
      return withArmies(
        {
          ...s,
          settlements: {
            ...s.settlements,
            aa: {
              ...aa,
              garrison: [
                { unit: 'lw_levy', men: 150 },
                { unit: 'lw_knights', men: 60 },
                { unit: 'lw_levy', men: 90 },
              ],
            },
          },
        },
        armies,
        wars,
      );
    };
    const out = (units: number[], path: number[], garrison?: boolean): Command => ({
      type: 'FormArmy',
      factionId: 'alpha',
      settlementId: 'aa',
      units,
      path,
      ...(garrison ? { garrison } : {}),
    });

    it('is the same as forming an army in the town and then ordering it off', () => {
      const s = town();
      const way = [1, 2, 3, 4, 5, 6, 7, 8].map((d) => T(100 + d));
      const at = applyCommands(world, s, [out([0, 1], way)]);
      const id = `army_${s.meta.nextArmyId}`;
      const twice = applyCommands(world, s, [
        { type: 'FormArmy', factionId: 'alpha', settlementId: 'aa', units: [0, 1] },
        { type: 'MoveArmy', factionId: 'alpha', armyId: id, path: way },
      ]);
      expect(at.state).toEqual(twice.state);
      expect(at.events).toEqual([
        { type: 'MarchedOut', settlementId: 'aa', armyId: id, owner: 'alpha' },
      ]);
      // What it cannot walk this turn it keeps as its order.
      expect(at.state.armies[id]!.plan?.at(-1)).toBe(T(108));
      expect(at.state.settlements['aa']!.garrison).toEqual([{ unit: 'lw_levy', men: 90 }]);
    });

    it('goes past an army that stands in the town, which stays as it is', () => {
      const s = town([{ id: 'home', tile: T(100) }]);
      const r = applyCommands(world, s, [out([1], [T(101), T(102)])]);
      expect(r.state.armies['home']).toEqual(s.armies['home']);
      const id = `army_${s.meta.nextArmyId}`;
      expect(r.state.armies[id]).toMatchObject({
        tile: T(102),
        units: [{ unit: 'lw_knights', men: 60, exp: 0 }],
      });
      // Without a way they join the army there, as before.
      const joined = applyCommands(world, s, [
        { type: 'FormArmy', factionId: 'alpha', settlementId: 'aa', units: [1] },
      ]);
      expect(Object.keys(joined.state.armies)).toEqual(['home']);
      expect(joined.state.armies['home']!.units).toHaveLength(2);
      expect(joined.events).toEqual([]);
    });

    describe('troops that marched into a town this turn (owner request, 30 December 2026)', () => {
      const near: World = { ...world, settlementTile: { ...world.settlementTile, bb: T(103) } };
      const both = (armies: Partial<ArmyState>[] = []) => {
        const s = town(armies);
        const bb = { ...s.settlements['bb']!, owner: 'alpha', garrison: [] };
        const settlements: GameState['settlements'] = { ...s.settlements, bb };
        return { ...s, settlements };
      };
      const there = [T(101), T(102), T(103)];
      const from = (id: string, path?: number[]): Command => ({
        type: 'FormArmy',
        factionId: 'alpha',
        settlementId: id,
        units: [0],
        ...(path ? { path } : {}),
      });

      it('go on with what they had left, and with all of it next turn', () => {
        const s = both();
        const walked = applyCommands(near, s, [out([0], there)]).state;
        const left = walked.armies[`army_${s.meta.nextArmyId}`]!.movement;
        const inside = applyCommands(near, s, [out([0], there, true)]).state;
        expect(inside.settlements['bb']!.garrison).toEqual([
          { unit: 'lw_levy', men: 150, movement: left },
        ]);
        const id = `army_${inside.meta.nextArmyId}`;
        expect(applyCommands(near, inside, [from('bb')]).state.armies[id]!.movement).toBe(left);
        const next = processTurn(
          near,
          inside,
          [{ type: 'EndTurn', playerId: 'p1' }],
          inside.rng,
        ).state;
        expect(next.settlements['bb']!.garrison[0]).toEqual({ unit: 'lw_levy', men: 150 });
        const again = applyCommands(near, next, [from('bb')]).state;
        expect(again.armies[`army_${next.meta.nextArmyId}`]!.movement).toBe(
          world.army.movementPoints[0],
        );
      });

      it('stand ready with their order when nothing is left, or stay if an army is there', () => {
        const tired = { unit: 'lw_levy', men: 150, movement: 0 };
        const s = both();
        s.settlements['aa'] = { ...s.settlements['aa']!, garrison: [tired] };
        const r = applyCommands(near, s, [from('aa', there)]).state;
        expect(r.armies[`army_${s.meta.nextArmyId}`]).toMatchObject({
          tile: T(100),
          movement: 0,
          plan: there,
        });
        const taken = both([{ id: 'home', tile: T(100) }]);
        taken.settlements['aa'] = { ...taken.settlements['aa']!, garrison: [tired] };
        expect(applyCommands(near, taken, [from('aa', there)]).events[0]).toMatchObject({
          reason: 'these troops have marched this turn: they can go on next turn',
        });
        // Joined by them, the army there is as tired as they are.
        const joined = applyCommands(near, taken, [from('aa')]).state;
        expect(joined.armies['home']!.movement).toBe(0);
      });

      it('an army that has not marched yet goes in and out with all its movement', () => {
        const s = both([{ id: 'home', tile: T(100) }]);
        const r = applyCommands(near, s, [
          { type: 'GarrisonArmy', factionId: 'alpha', armyId: 'home' },
        ]).state;
        expect(r.settlements['aa']!.garrison.every((g) => g.movement === undefined)).toBe(true);
      });
    });

    it('an army is never in its own way, and never takes two squares at once', () => {
      const s = town([{ id: 'x', tile: T(102), plan: [T(102)] }]);
      expect(moveArmy(world, s, 'x', [T(102)]).state.armies['x']).toMatchObject({ tile: T(102) });
      expect(moveArmy(world, s, 'x', [T(104)]).state.armies['x']!.tile).toBe(T(102));
    });

    it('joins the army at the end of its way', () => {
      const s = town([{ id: 'field', tile: T(102) }]);
      const r = applyCommands(world, s, [out([0], [T(101), T(102)])]);
      expect(Object.keys(r.state.armies)).toEqual(['field']);
      expect(r.state.armies['field']!.units).toHaveLength(2);
      // The number of the army that set out is used up all the same.
      expect(r.state.meta.nextArmyId).toBe(s.meta.nextArmyId + 1);
    });

    it('joins the garrison of another town of its realm, past an army that stands there', () => {
      // (Here the second town is alpha's too, and only a few squares away.)
      const near: World = { ...world, settlementTile: { ...world.settlementTile, bb: T(103) } };
      const both = (armies: Partial<ArmyState>[]) => {
        const s = town(armies);
        const bb = { ...s.settlements['bb']!, owner: 'alpha' };
        bb.garrison = [{ unit: 'lw_levy', men: 40 }];
        return { ...s, settlements: { ...s.settlements, bb } };
      };
      const way = [T(101), T(102), T(103)];
      for (const armies of [[], [{ id: 'guard', tile: T(103) }]]) {
        const s = both(armies);
        const r = applyCommands(near, s, [out([0, 2], way, true)]);
        expect(r.events.map((e) => e.type)).toEqual(['MarchedOut']);
        expect(r.state.armies).toEqual(s.armies);
        expect(r.state.settlements['bb']!.garrison.map((g) => g.men)).toEqual([40, 150, 90]);
        expect(r.state.settlements['aa']!.garrison).toEqual([{ unit: 'lw_knights', men: 60 }]);
      }
      // Too far for one turn: they are on their way as an army that will join the garrison there.
      const s = both([]);
      const far: World = { ...world, settlementTile: { ...world.settlementTile, bb: T(109) } };
      const long = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => T(100 + d));
      const off = applyCommands(far, s, [out([0], long, true)]);
      const army = off.state.armies[`army_${s.meta.nextArmyId}`]!;
      expect(army.garrisonAt).toBe('bb');
      expect(army.plan?.at(-1)).toBe(T(109));
      expect(off.state.settlements['bb']!.garrison).toHaveLength(1);
    });

    it('stays in the garrison when it cannot take the first step, or the order is wrong', () => {
      const foe = town([{ id: 'foe', owner: 'beta', tile: T(101) }], [warKey('alpha', 'beta')]);
      const other = town([{ id: 'other', owner: 'beta', tile: T(101) }]);
      const levy = { unit: 'lw_levy', men: 150, exp: 0 };
      const full = town([
        { id: 'full', tile: T(101), units: Array.from({ length: 20 }, () => levy) },
      ]);
      // The square beside the town belongs to another realm, with whom there is peace.
      const region = world.map!.region.slice();
      region[T(101)] = world.map!.regionSettlement.indexOf('dd');
      const shut: World = { ...world, map: { ...world.map!, region } };
      // Troops so slow that one step is more than a turn. They may take it, also to join an army.
      const points = world.army.movementPoints.map(() => 100);
      const slow: World = { ...world, army: { ...world.army, movementPoints: points } };
      const near = town([{ id: 'near', tile: T(101) }]);
      expect(applyCommands(slow, town(), [out([0], [T(101)])]).events[0]!.type).toBe('MarchedOut');
      for (const [s, cmd, why, w = world] of [
        [foe, out([0], [T(101), T(102)]), 'an enemy is in the way'],
        [other, out([0], [T(101), T(102)]), 'an army of another faction stands there'],
        [
          full,
          out([0], [T(101)]),
          'the army there has no room for them: an army holds at most 20 units',
        ],
        [town(), out([0], [T(101)]), 'the land there is closed to your troops', shut],
        [near, out([0], [T(101)]), null, slow],
        [town(), out([0], [T(100, SETTLEMENT_ROW + 1)]), null],
        [town(), out([0], [T(103)]), 'the path is not continuous'],
        [town(), out([0], [T(101)], true), 'only an own town can take the army into its garrison'],
        [town(), out([7], [T(101)]), 'no such garrison units'],
        [town(), out([1, 1], [T(101)]), 'no such garrison units'],
      ] as [GameState, Command, string | null, World?][]) {
        const r = applyCommands(w, s, [cmd]);
        if (!why) {
          expect(r.events.map((e) => e.type)).toEqual(['MarchedOut']);
          continue;
        }
        expect(r.events).toEqual([
          { type: 'CommandRejected', commandType: 'FormArmy', reason: why },
        ]);
        expect(r.state.armies).toEqual(s.armies);
        expect(r.state.settlements['aa']!.garrison).toHaveLength(3);
      }
    });

    it('sends off the troops that were meant, or nobody', () => {
      const s = town();
      const knights = { unit: 'lw_knights', men: 60 };
      const order = (seen: { unit: string; men: number }[], path?: number[]): Command => ({
        type: 'FormArmy',
        factionId: 'alpha',
        settlementId: 'aa',
        units: [1],
        seen,
        ...(path ? { path } : {}),
      });
      for (const path of [undefined, [T(101)]]) {
        const ok = applyCommands(world, s, [order([knights], path)]);
        expect(ok.state.settlements['aa']!.garrison.map((g) => g.men)).toEqual([150, 90]);
        // (The unit before them has deserted, or they have lost men, since the order was given.)
        for (const seen of [[{ unit: 'lw_levy', men: 90 }], [{ ...knights, men: 80 }], []])
          expect(applyCommands(world, s, [order(seen, path)]).events).toEqual([
            {
              type: 'CommandRejected',
              commandType: 'FormArmy',
              reason: 'the garrison has changed meanwhile: highlight the troops again',
            },
          ]);
      }
    });

    it('holds as many units as an army may, whatever stands in the town', () => {
      const s = town([
        {
          id: 'home',
          tile: T(100),
          units: Array.from({ length: 20 }, () => ({ unit: 'lw_levy', men: 150, exp: 0 })),
        },
      ]);
      const many = {
        ...s,
        settlements: {
          ...s.settlements,
          aa: {
            ...s.settlements['aa']!,
            garrison: Array.from({ length: 25 }, () => ({ unit: 'lw_levy', men: 150 })),
          },
        },
      };
      const first = (n: number) => Array.from({ length: n }, (_, i) => i);
      const ok = applyCommands(world, many, [out(first(20), [T(101)])]);
      expect(ok.state.armies[`army_${many.meta.nextArmyId}`]!.units).toHaveLength(20);
      expect(ok.state.settlements['aa']!.garrison).toHaveLength(5);
      const no = applyCommands(world, many, [out(first(21), [T(101)])]);
      expect(no.events).toEqual([
        {
          type: 'CommandRejected',
          commandType: 'FormArmy',
          reason: 'an army holds at most 20 units',
        },
      ]);
    });
  });

  it('rejects discontinuous paths and foreign armies; without movement the route becomes next turn’s order', () => {
    const s = withArmies(base, [
      { id: 'mine', tile: T(100, 196) },
      { id: 'tired', tile: T(90, 196), movement: 0 },
    ]);
    const bad: Command[] = [
      { type: 'MoveArmy', factionId: 'alpha', armyId: 'mine', path: [T(103, 196)] },
      { type: 'MoveArmy', factionId: 'beta', armyId: 'mine', path: [T(101, 196)] },
    ];
    expect(applyCommands(world, s, bad).events.map((e) => e.type)).toEqual([
      'CommandRejected',
      'CommandRejected',
    ]);
    const later = applyCommands(world, s, [
      { type: 'MoveArmy', factionId: 'alpha', armyId: 'tired', path: [T(91, 196)] },
    ]).state;
    expect(later.armies['tired']!.tile).toBe(T(90, 196));
    expect(later.armies['tired']!.plan).toEqual([T(91, 196)]);
  });
});

describe('pathfinding', () => {
  const base = testGame(world);

  it('goes around the mountain wall through its single gap and reports a cost per step', () => {
    const s = withArmies(base, []);
    const p = findPath(world, s, 'alpha', T(112, 195), T(118, 195))!;
    expect(p).not.toBeNull();
    expect(p.tiles).toContain(T(115, 200));
    expect(p.tiles.at(-1)).toBe(T(118, 195));
    expect(p.costs.every((c) => c > 0)).toBe(true);
  });

  it('respects the node budget and blocked goals', () => {
    const s = withArmies(base, []);
    expect(findPath(world, s, 'alpha', T(112, 195), T(118, 195), 5)).toBeNull();
    expect(findPath(world, s, 'alpha', T(100), T(130))).toBeNull(); // dd belongs to beta, at peace
    expect(
      findPath(world, { ...s, wars: [warKey('alpha', 'beta')] }, 'alpha', T(100), T(130)),
    ).not.toBeNull();
  });
});

describe('upkeep and attrition at the end of turn', () => {
  it('armies pay full upkeep and get their movement back', () => {
    const s = withArmies(testGame(world), [{ id: 'mine', tile: T(101), movement: 0 }]);
    const r = processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng);
    expect(r.state.armies['mine']!.movement).toBe(1000);
    const noArmy = processTurn(
      world,
      { ...s, armies: {} },
      [{ type: 'EndTurn', playerId: 'p1' }],
      s.rng,
    );
    expect(r.state.factions['alpha']!.lastExpenses).toBeGreaterThan(
      noArmy.state.factions['alpha']!.lastExpenses,
    );
  });

  it('armies on snow outside their own territory lose men in winter', () => {
    // Turn 1 is Winter 1000 in 2-turn mode; tundra rows 40–60 snow at every severity.
    let s = withArmies(testGame(world), [
      { id: 'cold', tile: T(10, 50) },
      { id: 'home', tile: T(100) },
    ]);
    s = { ...s, meta: { ...s.meta, turn: 1 } };
    const r = processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng);
    expect(r.state.armies['cold']!.units[0]!.men).toBeLessThan(150);
    expect(r.state.armies['home']!.units[0]!.men).toBe(150);
  });

  it('armies in wilderness lose men in every season (brief §4)', () => {
    // Mark plains row 230 as a wilderness region (index 5); the same tile in settled-free land does not bleed.
    const region = new Uint16Array(world.map!.region);
    region[T(60, 230)] = 5;
    const wild = {
      ...world,
      map: {
        ...world.map!,
        region,
        regionType: ['none', 'settled', 'settled', 'settled', 'settled', 'wilderness'],
      },
    };
    let s = withArmies(testGame(wild), [
      { id: 'lost', tile: T(60, 230) },
      { id: 'fine', tile: T(64, 230) },
    ]);
    s = { ...s, meta: { ...s.meta, turn: 2 } };
    const r = processTurn(wild, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng);
    expect(r.state.armies['lost']!.units[0]!.men).toBeLessThan(150);
    expect(r.state.armies['fine']!.units[0]!.men).toBe(150);
  });
});

describe('sea transport (simplified Phase 3 fleets)', () => {
  it('an army in an own port sails to a hostile port and lands beside it; neutral ports and moved armies cannot', () => {
    let s = testGame(world);
    s = {
      ...s,
      armies: {
        fleet: {
          id: 'fleet',
          owner: 'alpha',
          tile: T(100),
          units: [{ unit: 'lw_levy', men: 150, exp: 0 }],
          captain: { command: 1 },
          general: null,
          landed: false,
          movement: 1200,
        },
      },
      fleets: {
        fl: {
          id: 'fl',
          owner: 'alpha',
          tile: T(98, 203),
          ships: [{ unit: 'lw_ship', men: 80 }],
          movement: 4000,
          carrying: null,
        },
      },
    };
    const peace = applyCommands(world, s, [
      { type: 'SailArmy', factionId: 'alpha', armyId: 'fleet', toSettlement: 'dd' },
    ]);
    expect(peace.events[0]).toMatchObject({
      type: 'CommandRejected',
      reason: 'you cannot land at a neutral port',
    });
    const war = { ...s, wars: ['alpha|beta'] };
    const moved = applyCommands(
      world,
      { ...war, armies: { fleet: { ...war.armies['fleet']!, movement: 600 } } },
      [{ type: 'SailArmy', factionId: 'alpha', armyId: 'fleet', toSettlement: 'dd' }],
    );
    expect(moved.events[0]).toMatchObject({ type: 'CommandRejected' });
    const sailed = applyCommands(world, war, [
      { type: 'SailArmy', factionId: 'alpha', armyId: 'fleet', toSettlement: 'dd' },
    ]).state;
    const tile = sailed.armies['fleet']!.tile;
    expect(tile).not.toBe(T(100));
    expect(Math.abs((tile % MAP_COLS) - 130)).toBeLessThanOrEqual(1);
    expect(sailed.armies['fleet']!.movement).toBe(0);
  });
});

describe('ocean navigation (brief §5.8)', () => {
  const deepWorld = (deepCulture: boolean) => ({
    ...world,
    seaLanes: {
      aa: [{ to: 'dd', tiles: 120, deep: true }],
      dd: [{ to: 'aa', tiles: 120, deep: true }],
    },
    cultures: {
      ...world.cultures,
      latin_west: { ...world.cultures['latin_west']!, deepWater: deepCulture },
    },
  });
  const fleet = (s: GameState): GameState => ({
    ...s,
    fleets: {
      fl: {
        id: 'fl',
        owner: 'alpha',
        tile: T(98, 203),
        ships: [{ unit: 'lw_ship', men: 80 }],
        movement: 4000,
        carrying: null,
      },
    },
    wars: ['alpha|beta'],
    armies: {
      fleet: {
        id: 'fleet',
        owner: 'alpha',
        tile: T(100),
        units: [{ unit: 'lw_levy', men: 150, exp: 0 }],
        captain: { command: 1 },
        general: null,
        landed: false,
        movement: 1200,
      },
    },
  });
  const sail: Command = {
    type: 'SailArmy',
    factionId: 'alpha',
    armyId: 'fleet',
    toSettlement: 'dd',
  };

  it('a lane across open ocean needs a deep-water culture', () => {
    const coastal = deepWorld(false);
    const r = applyCommands(coastal, fleet(testGame(coastal)), [sail]);
    expect(r.events[0]).toMatchObject({ type: 'CommandRejected' });
    expect(JSON.stringify(r.events[0])).toContain('open ocean');
    const seafaring = deepWorld(true);
    const ok = applyCommands(seafaring, fleet(testGame(seafaring)), [sail]);
    expect(ok.events.find((e) => e.type === 'CommandRejected')).toBeUndefined();
    expect(ok.state.armies['fleet']!.tile).not.toBe(T(100));
  });

  it('armies sail only from a city with a built harbour', () => {
    const seafaring = deepWorld(true);
    const s = fleet(testGame(seafaring));
    const noHarbour = {
      ...s,
      settlements: {
        ...s.settlements,
        aa: { ...s.settlements['aa']!, buildings: { ...s.settlements['aa']!.buildings, ports: 0 } },
      },
    };
    const r = applyCommands(seafaring, noHarbour, [sail]);
    expect(JSON.stringify(r.events[0])).toContain('harbour');
  });

  it('sea trade over a deep lane needs a deep-water culture on one side', () => {
    const base = deepWorld(false);
    const links = (w: typeof base) => ({
      ...w,
      tradeLinks: {
        ...w.tradeLinks,
        aa: [{ to: 'dd', kind: 'sea' as const, seaTiles: 120, deep: true }],
      },
    });
    const s = testGame(base);
    expect(tradeLinks(links(base), s.settlements, 'aa')).toHaveLength(0);
    expect(tradeLinks(links(deepWorld(true)), s.settlements, 'aa')).toHaveLength(1);
  });
});

describe('land masses', () => {
  it('labels connected land; water is 0; the AI can skip searches across water', () => {
    const labels = landComponents(world);
    expect(labels[T(125, 205)]).toBe(0); // the lake
    expect(sameLandMass(world, T(100), T(130))).toBe(true); // through the mountain gap
    expect(sameLandMass(world, T(100), T(125, 205))).toBe(false);
    expect(landComponents(world)).toBe(labels); // cached
  });
});

describe('standing march orders (owner request)', () => {
  it('a long march keeps the rest of its route and carries on next turn until it arrives', () => {
    const s0 = testGame(world);
    const start = T(100, 190);
    const s = {
      ...s0,
      armies: {
        a: {
          id: 'a',
          owner: 'alpha',
          tile: start,
          units: [{ unit: 'lw_spear', men: 100, exp: 0 }],
          captain: { command: 1 },
          general: null,
          landed: false,
          movement: 1200,
        },
      },
    };
    const path = Array.from({ length: 12 }, (_, i) => T(101 + i, 190));
    let st = applyCommands(world, s, [
      { type: 'MoveArmy', factionId: 'alpha', armyId: 'a', path },
    ]).state;
    const firstStop = st.armies['a']!.tile;
    expect(firstStop).not.toBe(path.at(-1));
    expect(st.armies['a']!.plan?.at(-1)).toBe(path.at(-1));
    for (let t = 0; t < 4 && st.armies['a']!.plan; t++)
      st = processTurn(world, st, [{ type: 'EndTurn', playerId: 'p1' }], st.rng).state;
    expect(st.armies['a']!.tile).toBe(path.at(-1));
    expect(st.armies['a']!.plan).toBeUndefined();
  });

  it('a new order replaces the old one; arriving ends it', () => {
    const s0 = testGame(world);
    const s = {
      ...s0,
      armies: {
        a: {
          id: 'a',
          owner: 'alpha',
          tile: T(100, 190),
          units: [{ unit: 'lw_spear', men: 100, exp: 0 }],
          captain: { command: 1 },
          general: null,
          landed: false,
          movement: 1200,
        },
      },
    };
    const st = applyCommands(world, s, [
      { type: 'MoveArmy', factionId: 'alpha', armyId: 'a', path: [T(101, 190)] },
    ]).state;
    expect(st.armies['a']!.plan).toBeUndefined();
  });
});
