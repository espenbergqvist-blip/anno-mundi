/**
 * Phase 13a (owner: the computer was too passive): war declarations measured at the shared
 * front, opportunism, difficulty thresholds, and armies acting more than once a turn.
 */
import { describe, expect, it } from 'vitest';
import { MAP_COLS, pairKey, relationOf, type GameState } from '@anno/sim';
import { SETTLEMENT_ROW, balance, testGame, testWorld } from '../../sim/src/testing/fixtures.ts';
import { Budget } from './budget.ts';
import {
  armyActionsFor,
  byDifficulty,
  factionStrength,
  frontStrength,
  planMilitary,
  type MilitarySettings,
} from './militaryAi.ts';
import { playTurn } from './playTurn.ts';
import { aiSettingsFrom, militarySettingsFrom } from './settings.ts';

const world = testWorld();
const base = militarySettingsFrom(balance);
/** Always roll a declaration and no grace years, so the tests see the strength rule alone. */
const eager: MilitarySettings = {
  ...base,
  warGraceYears: 0,
  declareWarChanceBp: [10000, 10000, 10000, 10000, 10000],
};
const T = (col: number) => SETTLEMENT_ROW * MAP_COLS + col;
const levies = (unit: string, n: number) =>
  Array.from({ length: n }, () => ({ unit, men: 150, exp: 0 }));
const budgets = () => ({ targets: new Budget(base.targetsCap), resolves: new Budget(800) });

/**
 * alpha holds aa and bb; beta holds cc (bordering bb) and dd (its heartland, far from alpha).
 * Beta keeps `deep` levies in dd and `front` in cc; alpha keeps `mine` in bb and one in aa.
 */
function border(mine: number, front: number, deep: number, aggressionPct = 100): GameState {
  const s = testGame(world, 1, null);
  const set = (id: string, owner: string, garrison: { unit: string; men: number; exp: number }[]) =>
    ({
      ...s.settlements[id]!,
      owner,
      garrison,
      siege: null,
    }) as GameState['settlements'][string];
  return {
    ...s,
    wars: [],
    relations: {},
    armies: {},
    rules: { ...s.rules, aiAggressionPct: aggressionPct },
    settlements: {
      ...s.settlements,
      aa: set('aa', 'alpha', levies('lw_levy', 1)),
      bb: set('bb', 'alpha', levies('lw_levy', mine)),
      cc: set('cc', 'beta', levies('aa_levy', front)),
      dd: set('dd', 'beta', levies('aa_levy', deep)),
    },
  };
}

const declares = (s: GameState, settings = eager) =>
  planMilitary(world, s, 'alpha', settings, budgets()).commands.some(
    (c) => c.type === 'DeclareWar' && c.target === 'beta',
  );

describe('war declarations at the front (Phase 13a)', () => {
  it('counts only the settlements that border each other and armies near them', () => {
    const s = border(4, 2, 12);
    const f = frontStrength(world, s, 'alpha', 'beta', base.frontRadiusTiles);
    expect(f.mine).toBeGreaterThan(0);
    expect(f.mine * 2).toBe(f.theirs * 4); // bb's 4 levies against cc's 2; aa and dd are behind
  });

  it('declares on a neighbour that is weak at the border though stronger overall', () => {
    const s = border(4, 2, 12);
    expect(factionStrength(world, s, 'beta')).toBeGreaterThan(factionStrength(world, s, 'alpha'));
    expect(declares(s)).toBe(true);
  });

  it('does not declare when the border is held in strength', () => {
    expect(declares(border(4, 4, 2))).toBe(false);
  });

  it('a target already at war elsewhere counts for less (opportunism)', () => {
    const even = border(4, 4, 2);
    expect(declares(even)).toBe(false);
    const busy: GameState = {
      ...even,
      factions: { ...even.factions, gamma: even.factions['beta']! },
      wars: ['beta|gamma'],
    };
    expect(declares(busy)).toBe(true);
  });

  it('never declares on a realm more than 100 / declareWarMinTotalPct times its strength', () => {
    const s = border(4, 2, 200);
    expect(declares(s, { ...eager, declareWarMinTotalPct: 10 })).toBe(false);
  });

  it('keeps a reserve: no declaration with an empty treasury or a deficit', () => {
    const s = border(4, 2, 12);
    const alpha = s.factions['alpha']!;
    const poor: GameState = {
      ...s,
      factions: { ...s.factions, alpha: { ...alpha, treasury: 0, lastExpenses: 100 } },
    };
    expect(declares(poor)).toBe(false);
    const deficit: GameState = {
      ...s,
      factions: {
        ...s.factions,
        alpha: { ...alpha, treasury: 100000, lastIncome: 50, lastExpenses: 100 },
      },
    };
    expect(declares(deficit)).toBe(false);
  });
});

describe('difficulty moves the thresholds (Phase 13a)', () => {
  it('Normal keeps 1.3×, 60% and ×1.3 walls; Hard and Very hard lower the bars; Easy raises them', () => {
    expect(balance['difficulty.aiDeclareMarginPct']!.value).toEqual([160, 130, 110, 80]);
    const all = ['easy', 'normal', 'hard', 'very_hard'];
    expect(all.map((d) => byDifficulty(base.attackMinBp, d))).toEqual([8000, 6000, 5000, 4500]);
    expect(all.map((d) => byDifficulty(base.assaultMaxWallPct, d))).toEqual([100, 130, 140, 150]);
  });

  it('Very hard is bold, Hard attacks only when ahead (owner decision, 14 December 2026)', () => {
    const at = (s: GameState, d: GameState['rules']['difficulty']): GameState => ({
      ...s,
      rules: { ...s.rules, difficulty: d, aiAggressionPct: 10000 },
    });
    // An even border: enough on Very hard (80%), not on Normal (130%) or Hard (110%).
    const even = border(4, 4, 2);
    expect(declares(at(even, 'very_hard'))).toBe(true);
    expect(declares(at(even, 'normal'))).toBe(false);
    expect(declares(at(even, 'hard'))).toBe(false);
    // 5 against 4 (1.25×): enough on Hard, still not on Normal.
    const ahead = border(5, 4, 2);
    expect(declares(at(ahead, 'hard'))).toBe(true);
    expect(declares(at(ahead, 'normal'))).toBe(false);
  });

  it('the margin is the same against a human realm and a computer one', () => {
    const even = border(4, 4, 2);
    const hard = { ...even.rules, difficulty: 'hard' as const, aiAggressionPct: 10000 };
    expect(declares({ ...even, rules: hard, players: [{ id: 'p1', factionId: 'beta' }] })).toBe(
      false,
    );
    expect(declares({ ...even, rules: hard })).toBe(false);
  });
});

describe('armies act more than once a turn (Phase 13a)', () => {
  /** alpha at war with beta; an alpha army next to an empty beta town cc, with dd further east. */
  function raid(): GameState {
    const s = border(1, 0, 1);
    return {
      ...s,
      wars: ['alpha|beta'],
      armies: {
        a1: {
          id: 'a1',
          owner: 'alpha',
          tile: T(119),
          units: levies('lw_levy', 6),
          captain: { command: 1 },
          general: null,
          landed: false,
          movement: 1200,
        },
      },
    };
  }
  const ordersOf = (settings: MilitarySettings) =>
    planMilitary(world, raid(), 'alpha', settings, budgets())
      .commands.filter((c) => 'armyId' in c && c.armyId === 'a1')
      .map((c) => c.type);

  it('takes the town, then marches on with the movement it has left', () => {
    const orders = ordersOf(base);
    expect(orders.slice(0, 2)).toEqual(['AttackSettlement', 'MoveArmy']);
    expect(orders.length).toBeLessThanOrEqual(3);
  });

  it('acts once when armyActionsPerTurn is 1', () => {
    expect(ordersOf({ ...base, armyActionsPerTurn: [1, 1, 1, 1] })).toEqual(['AttackSettlement']);
  });

  it('by difficulty: one action on Easy, two on Normal, three on Hard and Very hard', () => {
    expect(['easy', 'normal', 'hard', 'very_hard'].map((d) => armyActionsFor(base, d))).toEqual([
      1, 2, 3, 3,
    ]);
    const at = (difficulty: GameState['rules']['difficulty']) => {
      const s = raid();
      return planMilitary(
        world,
        { ...s, rules: { ...s.rules, difficulty } },
        'alpha',
        base,
        budgets(),
      ).commands.filter((c) => 'armyId' in c && c.armyId === 'a1').length;
    };
    expect(at('easy')).toBe(1);
    expect(at('normal')).toBe(2);
  });

  it('on Easy besieges a walled town it would storm on Normal', () => {
    const walled = (difficulty: GameState['rules']['difficulty'], works = 1) => {
      const s = raid();
      // Palisade, ×1.2; Phase 17b (N5): storming it needs a siege work, here already built.
      const cc = {
        ...s.settlements['cc']!,
        techBonus: { wallLevel: 1 },
        siege: { armyId: 'a1', by: 'alpha', suppliesLeft: 4, equipment: works },
      };
      const plan = planMilitary(
        world,
        { ...s, rules: { ...s.rules, difficulty }, settlements: { ...s.settlements, cc } },
        'alpha',
        base,
        budgets(),
      );
      const order = plan.commands.find((c) => c.type === 'AttackSettlement');
      return order?.type === 'AttackSettlement' ? order.assault : null;
    };
    expect(walled('normal')).toBe(true);
    expect(walled('easy')).toBe(null); // keeps up the siege
  });

  it('besieges walls it lacks the siege works for, even when it would win the storm (N5)', () => {
    const s = raid();
    // A small garrison it would easily beat.
    const cc = {
      ...s.settlements['cc']!,
      techBonus: { wallLevel: 1 },
      garrison: [{ unit: 'lw_levy', men: 20 }],
    };
    const plan = planMilitary(
      world,
      { ...s, settlements: { ...s.settlements, cc } },
      'alpha',
      base,
      budgets(),
    );
    const order = plan.commands.find((c) => c.type === 'AttackSettlement');
    expect(order?.type === 'AttackSettlement' && order.assault).toBe(false);
  });

  it('is deterministic', () => {
    const a = planMilitary(world, raid(), 'alpha', base, budgets());
    const b = planMilitary(world, raid(), 'alpha', base, budgets());
    expect(b.commands).toEqual(a.commands);
  });
});

describe('armies next to a town count in its battles (owner request, January 2027)', () => {
  const army = (id: string, owner: string, tile: number, n: number) => ({
    id,
    owner,
    tile,
    units: levies('lw_levy', n),
    captain: { command: 1 },
    general: null,
    landed: false,
    movement: 1200,
  });
  const beside = (col: number, row: number) => T(col) + row * MAP_COLS;
  const withArmies = (s: GameState, list: ReturnType<typeof army>[]): GameState => ({
    ...s,
    armies: Object.fromEntries(list.map((a) => [a.id, a])),
  });
  const orders = (s: GameState) =>
    planMilitary(world, s, 'alpha', { ...base, armyActionsPerTurn: [1, 1, 1, 1] }, budgets())
      .commands;

  it('storms a town together that one army alone would leave', () => {
    const s = { ...border(1, 5, 1), wars: ['alpha|beta'] };
    const a1 = army('a1', 'alpha', T(119), 4);
    const stormed = (list: ReturnType<typeof army>[]) =>
      orders(withArmies(s, list)).some((c) => c.type === 'AttackSettlement' && c.armyId === 'a1');
    expect(stormed([a1])).toBe(false);
    expect(stormed([a1, army('a2', 'alpha', beside(119, 1), 12)])).toBe(true);
  });

  /** alpha's bb, with a garrison of `mine` levies, besieged by beta's b1 of `theirs`. */
  const besieged = (mine: number, theirs: number, more: ReturnType<typeof army>[] = []) => {
    const s = border(mine, 1, 1);
    const bb = {
      ...s.settlements['bb']!,
      siege: { armyId: 'b1', by: 'beta', suppliesLeft: 4, equipment: 0 },
    };
    const ally = { ...relationOf(s, 'alpha', 'gamma'), stance: 'alliance' as const };
    return withArmies(
      {
        ...s,
        wars: ['alpha|beta', 'beta|gamma'],
        relations: { [pairKey('alpha', 'gamma')]: ally },
        settlements: { ...s.settlements, bb },
      },
      [army('b1', 'beta', T(111), theirs), ...more],
    );
  };
  const sallies = (s: GameState) => orders(s).some((c) => c.type === 'Sally');

  it('sallies when an ally beside the town makes it strong enough', () => {
    expect(sallies(besieged(3, 6))).toBe(false);
    expect(sallies(besieged(3, 6, [army('g1', 'gamma', beside(109, 1), 12)]))).toBe(true);
  });

  it('does not sally against one besieger when a second one stands beside the town', () => {
    expect(sallies(besieged(8, 2))).toBe(true);
    expect(sallies(besieged(8, 2, [army('b2', 'beta', beside(111, 1), 14)]))).toBe(false);
  });
});

describe('the military AI has its own work budget (Phase 13a)', () => {
  it('still declares war when buildings and diplomacy used up the shared budget', () => {
    const s = border(4, 2, 12);
    const starved = { ...aiSettingsFrom(balance), targetsCap: 0 };
    const r = playTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], starved, undefined, eager);
    expect(r.log.some((c) => c.type === 'DeclareWar' && c.factionId === 'alpha')).toBe(true);
  });
});

describe('ambitions draw armies and wars (Phase 15a)', () => {
  /** alpha at war with beta; an alpha army halfway between beta's cc (col 120) and dd (col 130). */
  function between(): GameState {
    const s = border(1, 0, 0);
    return {
      ...s,
      wars: ['alpha|beta'],
      armies: {
        a1: {
          id: 'a1',
          owner: 'alpha',
          tile: T(125),
          units: levies('lw_levy', 6),
          captain: { command: 1 },
          general: null,
          landed: false,
          movement: 1200,
        },
      },
    };
  }
  const wants = (place: string) =>
    ({
      ...world,
      ambitions: {
        take: {
          id: 'take',
          factions: ['alpha'],
          era: 'early',
          title: 'Take it',
          text: 'A test ambition.',
          steps: [{ title: 'Hold it', needs: [{ kind: 'holds', settlement: place }] }],
          reward: { incomeTurns: 1 },
          provenance: { status: 'estimated', sourceIds: [], note: 'test' },
        },
      },
    }) as unknown as typeof world;
  const firstOrder = (w: typeof world) => {
    const plan = planMilitary(
      w,
      between(),
      'alpha',
      { ...base, armyActionsPerTurn: [1, 1, 1, 1] },
      budgets(),
    );
    return plan.commands.find((c) => 'armyId' in c && c.armyId === 'a1');
  };

  it('an army at equal distance goes for the place its realm’s ambition names', () => {
    // Toward cc (west) by itself; toward dd (east) when its ambition names dd.
    const heading = (w: typeof world) => {
      const o = firstOrder(w) as { path?: number[] } | undefined;
      return ((o?.path ?? []).at(-1) ?? T(125)) % MAP_COLS;
    };
    expect(heading(world)).toBeLessThan(125);
    expect(heading(wants('dd'))).toBeGreaterThan(125);
  });
});
