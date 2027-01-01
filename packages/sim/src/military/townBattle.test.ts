/**
 * Owner request (January 2027): when a besieged town is stormed, or its defenders sally, every
 * army next to the town fights, on both sides, allies at war with the enemy included.
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { MAP_COLS } from '../data/mapFormat.ts';
import { pairKey, relationOf } from '../diplomacy/relations.ts';
import type { GameState, SettlementState } from '../state.ts';
import { SETTLEMENT_ROW, testGame, testWorld } from '../testing/fixtures.ts';
import { applyCommands, processTurn } from '../turn.ts';
import { warKey } from './armyCommands.ts';
import {
  battleInputs,
  besiegerOf,
  canSally,
  resolveSieges,
  stormNeeds,
  townBattleArmies,
  validateCombatCommand,
  type BattleRecord,
  type CombatCommand,
} from './combat.ts';
import type { ArmyState } from './state.ts';

const world = testWorld();
/** A square `dc`, `dr` from the town dd (beta's capital). */
const at = (dc: number, dr = 0) => (SETTLEMENT_ROW + dr) * MAP_COLS + 130 + dc;
const spears = (n: number, men = 120) =>
  Array.from({ length: n }, () => ({ unit: 'lw_spear', men, exp: 0 }));
const levies = (n: number, men = 120) =>
  Array.from({ length: n }, () => ({ unit: 'aa_levy', men }));
const AT_WAR = [warKey('alpha', 'beta')];

interface Town extends Partial<SettlementState> {
  walls?: number;
}

/** dd is walled and besieged by alpha's army `a1`, with siege works enough to storm. */
function setup(
  armies: Partial<ArmyState>[],
  town: Town = {},
  wars = AT_WAR,
  alliances: [string, string][] = [],
): GameState {
  const s = testGame(world);
  const out: Record<string, ArmyState> = {};
  for (const a of armies)
    out[a.id!] = {
      id: a.id!,
      owner: 'alpha',
      tile: at(-1),
      units: spears(4),
      captain: { command: 1 },
      general: null,
      landed: false,
      movement: 1200,
      ...a,
    };
  const relations = { ...s.relations };
  for (const [x, y] of alliances)
    relations[pairKey(x, y)] = { ...relationOf(s, x, y), stance: 'alliance' as const };
  const dd = s.settlements['dd']!;
  const { walls = 3, ...rest } = town;
  return {
    ...s,
    armies: out,
    wars,
    relations,
    settlements: {
      ...s.settlements,
      dd: {
        ...dd,
        buildings: { ...dd.buildings, walls },
        garrison: levies(2),
        siege: { armyId: 'a1', by: 'alpha', suppliesLeft: 4, equipment: 5 },
        ...rest,
      },
    },
  };
}

const storm = (armyId = 'a1', over: Partial<CombatCommand> = {}): CombatCommand =>
  ({
    type: 'AttackSettlement',
    factionId: 'alpha',
    armyId,
    settlementId: 'dd',
    stance: 'balanced',
    assault: true,
    onCapture: 'occupy',
    ...over,
  }) as CombatCommand;
const sally: CombatCommand = {
  type: 'Sally',
  factionId: 'beta',
  settlementId: 'dd',
  stance: 'balanced',
};
const ids = (list: readonly ArmyState[]) => list.map((a) => a.id);

function fight(s: GameState, cmd: CombatCommand) {
  const r = applyCommands(world, s, [cmd]);
  expect(r.events.find((e) => e.type === 'CommandRejected')).toBeUndefined();
  const b = r.events.find((e) => e.type === 'Battle') as BattleRecord;
  return { ...r, b, dd: r.state.settlements['dd']! };
}
const men = (units: readonly { men: number }[]) => units.reduce((n, u) => n + u.men, 0);
const lost = (units: readonly { lost: number }[]) => units.reduce((n, u) => n + u.lost, 0);

describe('who fights at a town', () => {
  it('armies of both sides within one tile, each once: the main one first, then by id', () => {
    const s = setup([
      { id: 'a1' },
      { id: 'a3', tile: at(-1, 1) },
      { id: 'a2', tile: at(1, -1) },
      { id: 'afar', tile: at(-2) },
      { id: 'b2', owner: 'beta', tile: at(1, 1) },
      { id: 'b1', owner: 'beta', tile: at(1) },
      { id: 'b9', owner: 'beta', tile: at(0) },
      { id: 'bfar', owner: 'beta', tile: at(2) },
      { id: 'empty', owner: 'beta', tile: at(0, 1), units: [] },
    ]);
    const t = townBattleArmies(world, s, 'dd', 'a1');
    expect(ids(t.besiegers)).toEqual(['a1', 'a2', 'a3']);
    expect(ids(t.defenders)).toEqual(['b9', 'b1', 'b2']);
    expect(t.inside).toBe(1);
    expect(t.lead!.id).toBe('b9');
    expect(ids(townBattleArmies(world, s, 'dd', 'a3').besiegers)).toEqual(['a3', 'a1', 'a2']);
  });

  it('allies at war with the enemy join on either side; an ally not at war stays out', () => {
    const armies = [
      { id: 'a1' },
      { id: 'g1', owner: 'gamma', tile: at(1) },
      { id: 'x1', owner: 'delta', tile: at(0, 1) },
    ];
    const peace = setup(armies, {}, AT_WAR, [
      ['alpha', 'gamma'],
      ['beta', 'delta'],
    ]);
    let t = townBattleArmies(world, peace, 'dd', 'a1');
    expect([ids(t.besiegers), ids(t.defenders)]).toEqual([['a1'], []]);
    const war = {
      ...peace,
      wars: [...AT_WAR, warKey('beta', 'gamma'), warKey('alpha', 'delta')].sort(),
    };
    t = townBattleArmies(world, war, 'dd', 'a1');
    expect([ids(t.besiegers), ids(t.defenders)]).toEqual([['a1', 'g1'], ['x1']]);
    // No alliance: at war with the town's owner, but nobody's friend here.
    const alone = townBattleArmies(world, { ...war, relations: {} }, 'dd', 'a1');
    expect([ids(alone.besiegers), ids(alone.defenders)]).toEqual([['a1'], []]);
  });

  it('an army that fits both sides stays out', () => {
    const s = setup(
      [{ id: 'a1' }, { id: 'g1', owner: 'gamma', tile: at(1) }],
      {},
      [...AT_WAR, warKey('alpha', 'gamma'), warKey('beta', 'gamma')].sort(),
      [
        ['alpha', 'gamma'],
        ['beta', 'gamma'],
      ],
    );
    const t = townBattleArmies(world, s, 'dd', 'a1');
    expect([ids(t.besiegers), ids(t.defenders)]).toEqual([['a1'], []]);
  });

  it('there is no limit on their number', () => {
    const around = [
      [-1, -1],
      [0, -1],
      [1, -1],
      [1, 0],
      [-1, 1],
      [0, 1],
      [1, 1],
    ].map(([c, r], i) => ({ id: `n${i}`, tile: at(c!, r), units: spears(2) }));
    const s = setup([{ id: 'a1' }, ...around]);
    expect(world.siege.reinforceMaxArmies).toBeLessThan(7);
    expect(townBattleArmies(world, s, 'dd', 'a1').besiegers).toHaveLength(8);
    expect(fight(s, storm()).b.attackerUnits).toHaveLength(4 + 14);
  });
});

describe('storming a town', () => {
  it('a neighbour outside the siege storms too, gains experience, and keeps place and movement', () => {
    const s = setup([
      { id: 'a1', units: spears(6) },
      { id: 'a2', tile: at(-1, 1), units: spears(6) },
      { id: 'a3', tile: at(0, 1), units: spears(6) },
    ]);
    const siege = { ...s.settlements['dd']!.siege!, joined: ['a2'] };
    const joint = {
      ...s,
      settlements: { ...s.settlements, dd: { ...s.settlements['dd']!, siege } },
    };
    const { b, dd, state } = fight(joint, storm());
    expect(b).toMatchObject({
      kind: 'assault',
      winner: 'attacker',
      outcome: 'captured-settlement',
    });
    expect(b.joined).toEqual([
      { armyId: 'a2', owner: 'alpha', side: 'attacker' },
      { armyId: 'a3', owner: 'alpha', side: 'attacker' },
    ]);
    expect(dd.owner).toBe('alpha');
    expect(state.armies['a1']!.tile).toBe(at(0));
    expect(state.armies['a3']).toMatchObject({ tile: at(0, 1), movement: 1200 });
    expect(state.armies['a3']!.units[0]!.exp).toBe(1);
    // Storming was the turn's work of an army of the siege, as before.
    expect(state.armies['a2']).toMatchObject({ tile: at(-1, 1), movement: 0 });
  });

  it('losses are split exactly: what each army lacks is what the record says its units lost', () => {
    const s = setup(
      [
        { id: 'a1', units: spears(5) },
        { id: 'a2', tile: at(-1, 1), units: spears(3) },
        { id: 'b1', owner: 'beta', tile: at(1), units: spears(4) },
        { id: 'b0', owner: 'beta', tile: at(0), units: spears(3) },
      ],
      { garrison: levies(6) },
    );
    const { b, state, dd } = fight(s, storm());
    expect(b.winner).toBe('defender');
    expect(b.attackerUnits).toHaveLength(8);
    expect(b.defenderUnits).toHaveLength(13);
    const part = (units: BattleRecord['attackerUnits'], from: number, n: number) =>
      lost(units.slice(from, from + n));
    expect(men(dd.garrison)).toBe(720 - part(b.defenderUnits, 0, 6));
    expect(men(state.armies['b0']!.units)).toBe(360 - part(b.defenderUnits, 6, 3));
    expect(men(state.armies['b1']!.units)).toBe(480 - part(b.defenderUnits, 9, 4));
    // A first defeat costs no stragglers, so the beaten are as exact.
    expect(men(state.armies['a1']?.units ?? [])).toBe(600 - part(b.attackerUnits, 0, 5));
    expect(men(state.armies['a2']?.units ?? [])).toBe(360 - part(b.attackerUnits, 5, 3));
  });

  it("the town's own and allied armies beside it defend it, and stay when they win", () => {
    const s = setup(
      [
        { id: 'a1', units: spears(3) },
        { id: 'b1', owner: 'beta', tile: at(1), units: spears(8) },
        { id: 'g1', owner: 'gamma', tile: at(0, 1), units: spears(8) },
      ],
      {},
      [...AT_WAR, warKey('alpha', 'gamma')],
      [['beta', 'gamma']],
    );
    const { b, state, dd } = fight(s, storm());
    expect(b).toMatchObject({ winner: 'defender', outcome: 'held', defenderArmy: null });
    expect(b.joined).toEqual([
      { armyId: 'b1', owner: 'beta', side: 'defender' },
      { armyId: 'g1', owner: 'gamma', side: 'defender' },
    ]);
    for (const id of ['b1', 'g1']) {
      expect(state.armies[id]!.tile).toBe(s.armies[id]!.tile);
      expect(state.armies[id]!.movement).toBe(1200);
      expect(state.armies[id]!.units[0]!.exp).toBe(1);
    }
    expect(dd.owner).toBe('beta');
  });

  it('when the town falls, the army inside is lost; those outside fall back, beaten', () => {
    const s = setup(
      [
        { id: 'a1', units: spears(20) },
        { id: 'a2', tile: at(-1, 1), units: spears(20) },
        { id: 'b0', owner: 'beta', tile: at(0), units: spears(1) },
        { id: 'b1', owner: 'beta', tile: at(1), units: spears(3), plan: [at(2)] },
      ],
      { garrison: levies(1) },
    );
    const { b, state, dd } = fight(s, storm());
    expect(b).toMatchObject({ outcome: 'captured-settlement', defenderArmy: 'b0' });
    expect(dd).toMatchObject({ owner: 'alpha', siege: null });
    expect(state.armies['b0']).toBeUndefined();
    const b1 = state.armies['b1']!;
    expect(b1.movement).toBe(0);
    expect(b1.plan).toBeUndefined();
    expect(b1.defeats).toEqual([s.meta.turn]);
    expect(Math.abs((b1.tile % MAP_COLS) - 130)).toBe(2);
  });

  it('a beaten defender outside with nowhere to go is destroyed', () => {
    const ring = [
      { id: 'c1', tile: at(2, -1) },
      { id: 'c2', tile: at(3) },
      { id: 'c3', tile: at(2, 1) },
    ];
    const s = setup(
      [
        { id: 'a1', units: spears(20) },
        { id: 'b1', owner: 'beta', tile: at(1), units: spears(2) },
        ...ring,
      ],
      { garrison: levies(1) },
    );
    const { b, state } = fight(s, storm());
    expect(b.winner).toBe('attacker');
    expect(state.armies['b1']).toBeUndefined();
  });

  it('if the commander falls in a won storm, a surviving army goes in', () => {
    const s = setup(
      [
        { id: 'a1', units: spears(1, 1) },
        { id: 'a2', tile: at(-1, 1), units: spears(20), plan: [at(-2)] },
      ],
      { garrison: levies(4) },
    );
    // Whichever seed kills the one man of the commander; the town must fall in every one.
    let fell = 0;
    for (let k = 1; k <= 30; k++) {
      const { b, dd, state } = fight({ ...s, rng: testGame(world, k).rng }, storm());
      expect(b.winner).toBe('attacker');
      expect(dd.owner).toBe('alpha');
      if (state.armies['a1']) continue;
      fell++;
      expect(state.armies['a2']).toMatchObject({ tile: at(0), movement: 0 });
      expect(state.armies['a2']!.plan).toBeUndefined();
    }
    expect(fell).toBeGreaterThan(0);
  });

  it('a lost storm: all the besiegers fall back, and the siege lifts at the end of the turn', () => {
    const s = setup(
      [
        { id: 'a1', units: spears(4) },
        { id: 'a2', tile: at(-1, 1), units: spears(4) },
      ],
      { garrison: levies(20, 200) },
    );
    const { b, state } = fight(s, storm());
    expect(b.winner).toBe('defender');
    for (const id of ['a1', 'a2']) {
      const a = state.armies[id];
      if (a) expect(a.movement).toBe(0);
      if (a) expect(Math.abs((a.tile % MAP_COLS) - 130)).toBeGreaterThan(1);
    }
    const end = processTurn(world, state, [{ type: 'EndTurn', playerId: 'p1' }], state.rng);
    expect(end.state.settlements['dd']!.siege).toBeNull();
  });

  it('an unwalled or unbesieged town follows the same rule', () => {
    const s = setup(
      [
        { id: 'a1', units: spears(12) },
        { id: 'a2', tile: at(-1, 1) },
        { id: 'b1', owner: 'beta', tile: at(1), units: spears(2) },
      ],
      { walls: 0, siege: null },
    );
    const { b } = fight(s, storm('a1', { assault: false }));
    expect(b.kind).toBe('field');
    expect(b.attackerUnits).toHaveLength(16);
    expect(b.defenderUnits).toHaveLength(4);
    expect(b.joined!.map((j) => j.armyId)).toEqual(['a2', 'b1']);
  });

  it('an empty town with its army outside is fought for in the open; with nobody near it just falls', () => {
    const outside = setup(
      [
        { id: 'a1', units: spears(12) },
        { id: 'b1', owner: 'beta', tile: at(1), units: spears(2) },
      ],
      { garrison: [], siege: null },
    );
    expect(stormNeeds(world, outside, 'a1', 'dd')).toBeNull();
    expect(battleInputs(world, world.siege, outside, storm())!.field.wallPct).toBe(100);
    const { b, dd } = fight(outside, storm());
    expect(b).toMatchObject({ kind: 'field', defenderArmy: 'b1', settlement: 'dd' });
    expect(b.joined).toBeUndefined();
    expect(dd.owner).toBe('alpha');
    const empty = setup([{ id: 'a1' }], { garrison: [], siege: null });
    const r = applyCommands(world, empty, [storm()]);
    expect(r.events.some((e) => e.type === 'Battle')).toBe(false);
    expect(r.state.settlements['dd']!.owner).toBe('alpha');
  });

  it('walls help only the share of the defenders who stand behind them', () => {
    const pct = (armies: Partial<ArmyState>[]) =>
      battleInputs(
        world,
        world.siege,
        setup([{ id: 'a1' }, ...armies], { garrison: levies(2) }),
        storm(),
      )!.field.wallPct;
    const full = pct([]);
    expect(full).toBeGreaterThan(100);
    expect(pct([{ id: 'b0', owner: 'beta', tile: at(0) }])).toBe(full);
    // 240 men inside and 240 outside: half the bonus.
    expect(pct([{ id: 'b1', owner: 'beta', tile: at(1), units: spears(2) }])).toBe(
      100 + Math.trunc((full - 100) / 2),
    );
  });
});

describe('siege works and engines', () => {
  it('engines of every army that would storm count; the camp builds no faster for neighbours', () => {
    const unit = { ...world.units['lw_spear']!, id: 'engine', tags: ['siege' as const] };
    const w = { ...world, units: { ...world.units, engine: unit } };
    const siege = { armyId: 'a1', by: 'alpha', suppliesLeft: 4, equipment: 0 };
    const engines = [{ unit: 'engine', men: 40, exp: 0 }];
    const alone = setup([{ id: 'a1' }], { siege });
    const near = setup([{ id: 'a1' }, { id: 'a2', tile: at(-1, 1), units: engines }], { siege });
    const before = stormNeeds(w, alone, 'a1', 'dd')!;
    const after = stormNeeds(w, near, 'a1', 'dd')!;
    expect(after.have).toBe(before.have + w.siege.equipmentPerSiegeUnit);
    expect(after.perTurn).toBe(before.perTurn);
    const works = (s: GameState) =>
      resolveSieges(w, w.siege, s).state.settlements['dd']!.siege!.equipment;
    expect(works(near)).toBe(works(alone));
    expect(resolveSieges(w, w.siege, near).state.settlements['dd']!.siege!.joined ?? []).toEqual(
      [],
    );
  });
});

describe('a sally', () => {
  it('meets every besieger, and brings out the army inside and those beside the town', () => {
    const s = setup([
      { id: 'a1' },
      { id: 'a2', tile: at(-1, 1) },
      { id: 'b0', owner: 'beta', tile: at(0), units: spears(3) },
      { id: 'b1', owner: 'beta', tile: at(1), units: spears(5) },
    ]);
    const { b } = fight(s, sally);
    expect(b).toMatchObject({ kind: 'sally', attackerArmy: 'b0', defenderArmy: 'a1' });
    expect(b.attackerUnits).toHaveLength(2 + 3 + 5);
    expect(b.defenderUnits).toHaveLength(8);
    expect(b.joined).toEqual([
      { armyId: 'b1', owner: 'beta', side: 'attacker' },
      { armyId: 'a2', owner: 'alpha', side: 'defender' },
    ]);
  });

  it('won: every besieger falls back and the siege is over', () => {
    const s = setup([
      { id: 'a1', units: spears(1) },
      { id: 'a2', tile: at(-1, 1), units: spears(1) },
      { id: 'b0', owner: 'beta', tile: at(0), units: spears(12) },
      { id: 'b1', owner: 'beta', tile: at(1), units: spears(12) },
    ]);
    const { b, state, dd } = fight(s, sally);
    expect(b.winner).toBe('attacker');
    expect(dd.siege).toBeNull();
    for (const id of ['a1', 'a2'])
      if (state.armies[id]) {
        expect(state.armies[id]!.movement).toBe(0);
        expect(state.armies[id]!.tile).not.toBe(s.armies[id]!.tile);
      }
    expect(state.armies['b0']).toMatchObject({ tile: at(0), movement: 1200 });
    expect(state.armies['b1']).toMatchObject({ tile: at(1), movement: 1200 });
    expect(state.armies['b1']!.units[0]!.exp).toBe(1);
  });

  it('lost: the army of the town goes back inside, the one beside it falls back, the siege goes on', () => {
    const s = setup([
      { id: 'a1', units: spears(15) },
      { id: 'a2', tile: at(-1, 1), units: spears(15) },
      { id: 'b0', owner: 'beta', tile: at(0), units: spears(4) },
      { id: 'b1', owner: 'beta', tile: at(1), units: spears(4) },
    ]);
    const { b, state, dd } = fight(s, sally);
    expect(b).toMatchObject({ winner: 'defender', outcome: 'held' });
    expect(dd.siege).toMatchObject({ armyId: 'a1', by: 'alpha' });
    expect(state.armies['b0']).toMatchObject({
      tile: at(0),
      movement: 0,
      defeats: [s.meta.turn],
    });
    if (state.armies['b1']) expect(state.armies['b1']!.tile).not.toBe(at(1));
    for (const id of ['a1', 'a2']) {
      expect(state.armies[id]!.tile).toBe(s.armies[id]!.tile);
      expect(state.armies[id]!.units[0]!.exp).toBe(1);
    }
  });

  it('a besieger that took no part carries the siege on when the others are beaten', () => {
    // g1 is at war with beta and sits in the siege, but is no longer alpha's ally.
    const s = setup(
      [
        { id: 'a1', units: spears(1) },
        { id: 'g1', owner: 'gamma', tile: at(-1, 1), units: spears(1) },
        { id: 'b0', owner: 'beta', tile: at(0), units: spears(15) },
      ],
      {
        siege: { armyId: 'a1', by: 'alpha', suppliesLeft: 2, equipment: 3, joined: ['g1'] },
      },
      [...AT_WAR, warKey('beta', 'gamma')],
    );
    const { b, dd } = fight(s, sally);
    expect(b.winner).toBe('attacker');
    expect(b.joined).toBeUndefined();
    expect(dd.siege).toEqual({
      armyId: 'g1',
      by: 'gamma',
      suppliesLeft: 2,
      equipment: 3,
      joined: [],
    });
  });

  it('an army inside may sally without a garrison; an empty town may not', () => {
    const army = setup([{ id: 'a1' }, { id: 'b0', owner: 'beta', tile: at(0) }], { garrison: [] });
    expect(canSally(world, army, 'dd')).toBe(true);
    expect(validateCombatCommand(world, army, sally)).toBeNull();
    expect(fight(army, sally).b.attackerUnits).toHaveLength(4);
    const empty = setup([{ id: 'a1' }, { id: 'b1', owner: 'beta', tile: at(1) }], { garrison: [] });
    expect(canSally(world, empty, 'dd')).toBe(false);
    expect(validateCombatCommand(world, empty, sally)).toBe('no garrison to sally with');
  });
});

describe('a siege whose leader is no longer there (until the turn ends and settles it)', () => {
  const siege = { armyId: 'a1', by: 'alpha', suppliesLeft: 4, equipment: 5, joined: ['a2'] };

  it('a sally meets the armies still at the walls, not the leader that marched off', () => {
    const s = setup(
      [
        { id: 'a1', tile: at(-9) },
        { id: 'a2', tile: at(1), units: spears(1) },
        { id: 'b0', owner: 'beta', tile: at(0), units: spears(12) },
      ],
      { siege },
    );
    expect(besiegerOf(world, s, 'dd')!.id).toBe('a2');
    const { b, dd, state } = fight(s, sally);
    expect([b.defenderArmy, b.winner, b.joined]).toEqual(['a2', 'attacker', undefined]);
    expect(state.armies['a1']).toEqual(s.armies['a1']);
    expect(dd.siege).toBeNull();
  });

  it('nor one that made peace; with no besieger left there is nobody to sally against', () => {
    const s = setup(
      [
        { id: 'a1', owner: 'gamma' },
        { id: 'a2', tile: at(1) },
      ],
      { siege: { ...siege, by: 'gamma' } },
    );
    expect(fight(s, sally).b.defenderArmy).toBe('a2');
    const gone = setup([{ id: 'a1', tile: at(-9) }], { siege: { ...siege, joined: [] } });
    expect(canSally(world, gone, 'dd')).toBe(false);
    expect(validateCombatCommand(world, gone, sally)).toBe('the besiegers are gone');
    expect(battleInputs(world, world.siege, gone, sally)).toBeNull();
  });
});

it('an army lost inside a fallen town no longer leads a siege elsewhere', () => {
  const s = setup([
    { id: 'a1', units: spears(15) },
    { id: 'b0', owner: 'beta', tile: at(0), units: spears(1) },
  ]);
  const cc = { ...s.settlements['cc']! };
  cc.siege = { armyId: 'b0', by: 'beta', suppliesLeft: 4, equipment: 0 };
  const r = fight({ ...s, settlements: { ...s.settlements, cc } }, storm());
  expect(r.dd.owner).toBe('alpha');
  expect(r.state.armies['b0']).toBeUndefined();
  expect(r.state.settlements['cc']!.siege).toBeNull();
});

describe('the preview and the battle agree', () => {
  const s = setup(
    [
      { id: 'a1', units: spears(6) },
      { id: 'a2', tile: at(-1, 1), units: spears(5) },
      { id: 'g1', owner: 'gamma', tile: at(0, -1), units: spears(3) },
      { id: 'b0', owner: 'beta', tile: at(0), units: spears(4) },
      { id: 'b1', owner: 'beta', tile: at(1), units: spears(5) },
    ],
    {},
    [...AT_WAR, warKey('beta', 'gamma')],
    [['alpha', 'gamma']],
  );
  for (const [name, cmd] of [
    ['storm', storm()],
    ['sally', sally],
  ] as const) {
    it(`${name}: the same units, men and leaders on both sides`, () => {
      const inp = battleInputs(world, world.siege, s, cmd)!;
      const { b } = fight(s, cmd);
      const rows = (list: readonly { unit: { id: string }; men: number }[]) =>
        list.map((u) => [u.unit.id, u.men]);
      expect(b.attackerUnits.map((u) => [u.unit, u.men])).toEqual(rows(inp.attacker.units));
      expect(b.defenderUnits.map((u) => [u.unit, u.men])).toEqual(rows(inp.defender.units));
      expect([b.attackerArmy, b.defenderArmy]).toEqual([inp.attackerArmy, inp.defenderArmy]);
    });

    it(`${name}: the same whatever order the armies are stored in, and every time`, () => {
      const turned = {
        ...s,
        armies: Object.fromEntries(Object.entries(s.armies).reverse()),
      };
      const first = applyCommands(world, s, [cmd]);
      expect(applyCommands(world, s, [cmd])).toEqual(first);
      expect(applyCommands(world, turned, [cmd])).toEqual(first);
    });
  }
});

describe('whatever stands round the town', () => {
  const places = [-2, -1, 0, 1, 2].flatMap((r) => [-2, -1, 0, 1, 2].map((c) => at(c, r)));
  const army = fc.record({
    owner: fc.constantFrom('alpha', 'beta', 'gamma', 'delta'),
    units: fc.integer({ min: 1, max: 12 }),
    men: fc.integer({ min: 1, max: 150 }),
  });
  it('no one is lost but by the record, no square holds two armies, and bystanders are untouched', () => {
    fc.assert(
      fc.property(
        fc.array(fc.option(army, { freq: 1 }), { minLength: 25, maxLength: 25 }),
        fc.integer({ min: 0, max: 12 }),
        fc.boolean(),
        fc.integer({ min: 1, max: 1e6 }),
        (squares, garrison, storming, seed) => {
          const list: Partial<ArmyState>[] = [{ id: 'a1', units: spears(5) }];
          squares.forEach((x, i) => {
            if (x && places[i] !== at(-1))
              list.push({
                id: `n${i}`,
                owner: x.owner,
                tile: places[i]!,
                units: spears(x.units, x.men),
              });
          });
          const s = {
            ...setup(
              list,
              { garrison: levies(garrison) },
              [...AT_WAR, warKey('beta', 'gamma'), warKey('alpha', 'delta')].sort(),
              [
                ['alpha', 'gamma'],
                ['beta', 'delta'],
              ],
            ),
            rng: testGame(world, seed).rng,
          };
          const cmd = storming ? storm() : sally;
          if (validateCombatCommand(world, s, cmd) !== null) return;
          const r = applyCommands(world, s, [cmd]);
          const b = r.events.find((e) => e.type === 'Battle') as BattleRecord | undefined;
          const t = townBattleArmies(world, s, 'dd', 'a1');
          const fought = new Set([...t.besiegers, ...t.defenders].map((a) => a.id));
          const tiles = Object.values(r.state.armies).map((a) => a.tile);
          expect(new Set(tiles).size).toBe(tiles.length);
          for (const a of Object.values(s.armies))
            if (!fought.has(a.id)) expect(r.state.armies[a.id]).toEqual(a);
          if (!b) return;
          const before = [...t.besiegers, ...t.defenders].reduce((n, a) => n + men(a.units), 0);
          expect(men(b.attackerUnits) + men(b.defenderUnits)).toBe(before + garrison * 120);
          expect(1 + (b.joined?.length ?? 0)).toBeLessThanOrEqual(fought.size);
          // The winners' side lacks exactly what the record says (a captured town has no garrison).
          const won = (b.winner === 'attacker') === storming ? t.besiegers : t.defenders;
          const town = won === t.defenders ? men(r.state.settlements['dd']!.garrison) : 0;
          const left = won.reduce((n, a) => n + men(r.state.armies[a.id]?.units ?? []), 0) + town;
          const row = b.winner === 'attacker' ? b.attackerUnits : b.defenderUnits;
          expect(left).toBe(men(row) - lost(row));
          for (const a of Object.values(r.state.armies))
            expect(a.units.length > 0 && a.units.every((u) => u.men > 0)).toBe(true);
          for (const id of fought) {
            const after = r.state.armies[id];
            if (after) expect(after.owner).toBe(s.armies[id]!.owner);
          }
        },
      ),
      { numRuns: 150 },
    );
  }, 60_000);
});
