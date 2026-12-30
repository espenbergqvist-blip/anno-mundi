/**
 * Owner request (December 2026): armies next to a field battle join it, on both sides, including
 * allies at war with the enemy.
 */
import { describe, expect, it } from 'vitest';
import { MAP_COLS } from '../data/mapFormat.ts';
import { pairKey, relationOf } from '../diplomacy/relations.ts';
import type { GameState } from '../state.ts';
import { SETTLEMENT_ROW, testGame, testWorld } from '../testing/fixtures.ts';
import { applyCommands, processTurn } from '../turn.ts';
import { warKey } from './armyCommands.ts';
import { battleInputs, fieldBattleArmies, type BattleRecord } from './combat.ts';
import type { ArmyState } from './state.ts';

const world = testWorld();
const T = (col: number, row = SETTLEMENT_ROW) => row * MAP_COLS + col;
const spears = (n: number) =>
  Array.from({ length: n }, () => ({ unit: 'lw_spear', men: 120, exp: 0 }));

function setup(
  armies: Partial<ArmyState>[],
  wars = [warKey('alpha', 'beta')],
  alliances: [string, string][] = [],
): GameState {
  const s = testGame(world);
  const out: Record<string, ArmyState> = {};
  for (const a of armies) {
    out[a.id!] = {
      id: a.id!,
      owner: 'alpha',
      tile: T(100, 195),
      units: spears(4),
      captain: { command: 1 },
      general: null,
      landed: false,
      movement: 1200,
      ...a,
    };
  }
  const relations = { ...s.relations };
  for (const [x, y] of alliances)
    relations[pairKey(x, y)] = { ...relationOf(s, x, y), stance: 'alliance' as const };
  return { ...s, armies: out, wars, relations };
}

const attack = (s: GameState, armyId: string, targetArmyId: string) =>
  applyCommands(world, s, [
    { type: 'AttackArmy', factionId: 'alpha', armyId, targetArmyId, stance: 'balanced' },
  ]);

const battleOf = (events: readonly { type: string }[]) =>
  events.find((e) => e.type === 'Battle') as BattleRecord;

describe('armies next to a battle join it', () => {
  it("the attacker's own neighbouring army fights alongside, shares losses and experience", () => {
    const s = setup([
      { id: 'a1', units: spears(4) },
      { id: 'a2', tile: T(99, 195), units: spears(4) },
      { id: 'd1', owner: 'beta', tile: T(101, 195), units: spears(3) },
    ]);
    const r = attack(s, 'a1', 'd1');
    const b = battleOf(r.events);
    expect(b.attackerUnits).toHaveLength(8);
    expect(b.joined).toEqual([{ armyId: 'a2', owner: 'alpha', side: 'attacker' }]);
    expect(b.winner).toBe('attacker');
    // The joining army keeps its place and its move; it gains experience as a winner.
    expect(r.state.armies['a2']!.tile).toBe(T(99, 195));
    expect(r.state.armies['a2']!.movement).toBe(1200);
    expect(r.state.armies['a2']!.units[0]!.exp).toBe(1);
  });

  it("the enemy's two armies side by side must both be fought, and both fall back when beaten", () => {
    const s = setup([
      { id: 'a1', units: spears(14) },
      { id: 'd1', owner: 'beta', tile: T(101, 195), units: spears(2) },
      { id: 'd2', owner: 'beta', tile: T(102, 195), units: spears(2) },
    ]);
    const inp = battleInputs(world, world.siege, s, {
      type: 'AttackArmy',
      factionId: 'alpha',
      armyId: 'a1',
      targetArmyId: 'd1',
      stance: 'balanced',
    })!;
    expect(inp.defender.units).toHaveLength(4);
    const r = attack(s, 'a1', 'd1');
    const b = battleOf(r.events);
    expect(b.defenderUnits).toHaveLength(4);
    expect(b.joined).toEqual([{ armyId: 'd2', owner: 'beta', side: 'defender' }]);
    expect(b.winner).toBe('attacker');
    for (const id of ['d1', 'd2']) {
      const d = r.state.armies[id];
      if (d) expect(d.movement).toBe(0);
    }
  });

  it('a beaten army forgets the march it was on, and is still there next turn', () => {
    const at = { owner: 'beta', units: spears(3) };
    const s = setup([
      { id: 'a1', units: spears(14) },
      { ...at, id: 'd1', tile: T(101, 195), plan: [T(102, 194)] },
      { ...at, id: 'd2', tile: T(102, 195), plan: [T(103, 195)] },
    ]);
    const after = attack(s, 'a1', 'd1').state;
    for (const id of ['d1', 'd2']) {
      expect(after.armies[id]).toBeDefined();
      expect(after.armies[id]!.plan).toBeUndefined();
    }
    const end = [{ type: 'EndTurn' as const, playerId: 'p1' }];
    const next = processTurn(world, after, end, after.rng).state;
    expect(Object.keys(next.armies).sort()).toEqual(['a1', 'd1', 'd2']);
  });

  it('allies at war with the enemy join on both sides; an ally not at war stays out', () => {
    const s = setup(
      [
        { id: 'a1' },
        { id: 'g1', owner: 'gamma', tile: T(99, 196) },
        { id: 'd1', owner: 'beta', tile: T(101, 195) },
      ],
      [warKey('alpha', 'beta')],
      [['alpha', 'gamma']],
    );
    expect(fieldBattleArmies(world, s, 'a1', 'd1', 4).attackers.map((a) => a.id)).toEqual(['a1']);
    const atWar = { ...s, wars: [...s.wars, warKey('gamma', 'beta')] };
    expect(fieldBattleArmies(world, atWar, 'a1', 'd1', 4).attackers.map((a) => a.id)).toEqual([
      'a1',
      'g1',
    ]);
    // The defender's ally, at war with the attacker, comes to its aid.
    const s2 = setup(
      [
        { id: 'a1' },
        { id: 'd1', owner: 'beta', tile: T(101, 195) },
        { id: 'g1', owner: 'gamma', tile: T(102, 196) },
      ],
      [warKey('alpha', 'beta'), warKey('alpha', 'gamma')],
      [['beta', 'gamma']],
    );
    expect(fieldBattleArmies(world, s2, 'a1', 'd1', 4).defenders.map((a) => a.id)).toEqual([
      'd1',
      'g1',
    ]);
  });

  it('armies farther away, and neutral realms, do not join; joiners are capped, nearest first', () => {
    const s = setup([
      { id: 'a1' },
      { id: 'd1', owner: 'beta', tile: T(101, 195) },
      { id: 'far', tile: T(97, 195) },
      { id: 'neutral', owner: 'gamma', tile: T(100, 196) },
      { id: 'n1', tile: T(99, 194) },
      { id: 'n2', tile: T(100, 194) },
      { id: 'n3', tile: T(101, 194) },
    ]);
    const all = fieldBattleArmies(world, s, 'a1', 'd1', 4);
    expect(all.attackers.map((a) => a.id)).toEqual(['a1', 'n2', 'n3', 'n1']);
    expect(all.defenders.map((a) => a.id)).toEqual(['d1']);
    expect(fieldBattleArmies(world, s, 'a1', 'd1', 1).attackers.map((a) => a.id)).toEqual([
      'a1',
      'n2',
    ]);
  });

  it('is deterministic', () => {
    const s = setup([
      { id: 'a1' },
      { id: 'a2', tile: T(99, 195) },
      { id: 'd1', owner: 'beta', tile: T(101, 195) },
      { id: 'd2', owner: 'beta', tile: T(102, 196) },
    ]);
    expect(attack(s, 'a1', 'd1')).toEqual(attack(s, 'a1', 'd1'));
  });
});
