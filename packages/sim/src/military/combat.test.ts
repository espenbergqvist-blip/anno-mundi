import { describe, expect, it } from 'vitest';
import type { Command } from '../commands.ts';
import { MAP_COLS } from '../data/mapFormat.ts';
import { orderBreakdown } from '../economy/formulas.ts';
import type { GameState } from '../state.ts';
import { SETTLEMENT_ROW, testGame, testWorld } from '../testing/fixtures.ts';
import { applyCommands, processTurn } from '../turn.ts';
import { memoriesOf } from '../diplomacy/memory.ts';
import { warKey } from './armyCommands.ts';
import { afterDefeat, validateCombatCommand, wallPctOf } from './combat.ts';
import type { ArmyState } from './state.ts';

const world = testWorld();
const T = (col: number, row = SETTLEMENT_ROW) => row * MAP_COLS + col;
const heavy = (n: number) =>
  Array.from({ length: n }, () => ({ unit: 'lw_spear', men: 120, exp: 0 }));

function setup(armies: Partial<ArmyState>[], wars = [warKey('alpha', 'beta')]): GameState {
  const s = testGame(world);
  const out: Record<string, ArmyState> = {};
  armies.forEach((a, i) => {
    const id = a.id ?? `a${i}`;
    out[id] = {
      id,
      owner: 'alpha',
      tile: T(100, 195),
      units: heavy(4),
      captain: { command: 1 },
      general: null,
      landed: false,
      movement: 1200,
      ...a,
    };
  });
  return { ...s, armies: out, wars };
}

describe('field battles', () => {
  it('a much stronger army wins, the loser retreats away, survivors gain experience, a quarter of the movement is spent', () => {
    const s = setup([
      { id: 'big', units: heavy(10) },
      { id: 'small', owner: 'beta', tile: T(101, 195), units: heavy(1) },
    ]);
    const r = applyCommands(world, s, [
      {
        type: 'AttackArmy',
        factionId: 'alpha',
        armyId: 'big',
        targetArmyId: 'small',
        stance: 'aggressive',
      },
    ]);
    const battle = r.events.find((e) => e.type === 'Battle');
    expect(battle).toMatchObject({ winner: 'attacker', attacker: 'alpha', defender: 'beta' });
    // Owner request (Phase 12b): the winner (which had 12 movement) spends a quarter of a full turn's
    // 10 and keeps 9.5 to march on or attack again.
    expect(r.state.armies['big']!.movement).toBe(950);
    expect(r.state.armies['big']!.units[0]!.exp).toBe(1);
    const small = r.state.armies['small'];
    if (small) expect(small.tile).not.toBe(T(101, 195));
    expect(r.state.rng).not.toEqual(s.rng);
  });

  it('a victorious army marches on and attacks again in the same turn (owner request)', () => {
    const s = setup([
      { id: 'big', units: heavy(10) },
      { id: 'one', owner: 'beta', tile: T(99, 195), units: heavy(1) },
      { id: 'two', owner: 'beta', tile: T(103, 195), units: heavy(1) },
    ]);
    const attack = (target: string): Command => ({
      type: 'AttackArmy',
      factionId: 'alpha',
      armyId: 'big',
      targetArmyId: target,
      stance: 'aggressive',
    });
    const r = applyCommands(world, s, [
      attack('one'),
      { type: 'MoveArmy', factionId: 'alpha', armyId: 'big', path: [T(101, 195), T(102, 195)] },
      attack('two'),
    ]);
    const battles = r.events.filter((e) => e.type === 'Battle');
    expect(battles).toHaveLength(2);
    expect(battles.every((b) => b.type === 'Battle' && b.winner === 'attacker')).toBe(true);
    expect(r.state.armies['big']!.tile).toBe(T(102, 195));
  });

  it('a beaten attacker still loses the rest of its turn', () => {
    const s = setup([
      { id: 'weak', units: heavy(1) },
      { id: 'strong', owner: 'beta', tile: T(101, 195), units: heavy(10) },
    ]);
    const r = applyCommands(world, s, [
      {
        type: 'AttackArmy',
        factionId: 'alpha',
        armyId: 'weak',
        targetArmyId: 'strong',
        stance: 'aggressive',
      },
    ]);
    expect(r.events.find((e) => e.type === 'Battle')).toMatchObject({ winner: 'defender' });
    const weak = r.state.armies['weak'];
    if (weak) expect(weak.movement).toBe(0);
  });

  it('cannot attack without a war, from afar, or without movement', () => {
    const s = setup(
      [
        { id: 'mine' },
        { id: 'theirs', owner: 'beta', tile: T(101, 195) },
        { id: 'far', owner: 'beta', tile: T(110, 195) },
        { id: 'tired', tile: T(102, 196), movement: 0 },
      ],
      [],
    );
    const cmds: Command[] = [
      {
        type: 'AttackArmy',
        factionId: 'alpha',
        armyId: 'mine',
        targetArmyId: 'theirs',
        stance: 'balanced',
      },
      {
        type: 'AttackArmy',
        factionId: 'alpha',
        armyId: 'mine',
        targetArmyId: 'far',
        stance: 'balanced',
      },
      {
        type: 'AttackArmy',
        factionId: 'alpha',
        armyId: 'tired',
        targetArmyId: 'theirs',
        stance: 'balanced',
      },
    ];
    expect(applyCommands(world, s, cmds).events.map((e) => e.type)).toEqual([
      'CommandRejected',
      'CommandRejected',
      'CommandRejected',
    ]);
  });

  it('the same seed and commands give the same battle', () => {
    const s = setup([
      { id: 'x', units: heavy(4) },
      { id: 'y', owner: 'beta', tile: T(101, 195), units: heavy(4) },
    ]);
    const cmd: Command = {
      type: 'AttackArmy',
      factionId: 'alpha',
      armyId: 'x',
      targetArmyId: 'y',
      stance: 'balanced',
    };
    expect(applyCommands(world, s, [cmd]).state).toEqual(applyCommands(world, s, [cmd]).state);
  });
});

describe('sieges and capture', () => {
  // dd (beta's capital, col 130) gets walls; alpha's army stands next to it.
  function walled(): GameState {
    const s = setup([{ id: 'siege', tile: T(129), units: heavy(10) }]);
    const dd = s.settlements['dd']!;
    return {
      ...s,
      settlements: { ...s.settlements, dd: { ...dd, buildings: { ...dd.buildings, walls: 3 } } },
    };
  }

  it('walls give the defender a multiplier that equipment lowers to a floor of ×1.1', () => {
    const s = walled();
    const dd = s.settlements['dd']!;
    expect(wallPctOf(world, world.siege, dd)).toBe(170);
    expect(
      wallPctOf(world, world.siege, {
        ...dd,
        siege: { armyId: 'x', by: 'alpha', suppliesLeft: 1, equipment: 3 },
      }),
    ).toBe(140);
    expect(
      wallPctOf(world, world.siege, {
        ...dd,
        siege: { armyId: 'x', by: 'alpha', suppliesLeft: 1, equipment: 99 },
      }),
    ).toBe(110);
    expect(wallPctOf(world, world.siege, s.settlements['bb']!)).toBe(100);
  });

  it('attacking a walled settlement without assaulting starts a siege; supplies run out on schedule, then the garrison starves', () => {
    let s = walled();
    s = applyCommands(world, s, [
      {
        type: 'AttackSettlement',
        factionId: 'alpha',
        armyId: 'siege',
        settlementId: 'dd',
        stance: 'balanced',
        assault: false,
        onCapture: 'occupy',
      },
    ]).state;
    const siege = s.settlements['dd']!.siege!;
    expect(siege).toMatchObject({ armyId: 'siege', by: 'alpha', equipment: 0 });
    // 2 years × 2 turns + no farms = 4 turns of supplies.
    expect(siege.suppliesLeft).toBe(4);
    const men = () => s.settlements['dd']!.garrison.reduce((t, g) => t + g.men, 0);
    const start = men();
    let starvedAt = -1;
    for (let t = 1; t <= 6 && starvedAt < 0; t++) {
      const r = processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng);
      s = r.state;
      if (r.events.some((e) => e.type === 'Starvation')) starvedAt = t;
    }
    expect(starvedAt).toBe(5);
    expect(men()).toBeLessThan(start);
    expect(s.settlements['dd']!.siege!.equipment).toBeGreaterThanOrEqual(5);
  });

  it('an army that began a siege this turn may still storm it, once (Phase 17a, M6)', () => {
    const besiege = {
      type: 'AttackSettlement' as const,
      factionId: 'alpha',
      armyId: 'siege',
      settlementId: 'dd',
      stance: 'balanced' as const,
      assault: false,
      onCapture: 'occupy' as const,
    };
    const storm = { ...besiege, assault: true };
    // A big garrison, so the storm fails and the siege goes on.
    const strong = walled();
    const dd = strong.settlements['dd']!;
    let s: GameState = {
      ...strong,
      settlements: {
        ...strong.settlements,
        dd: { ...dd, garrison: Array.from({ length: 12 }, () => ({ unit: 'aa_levy', men: 400 })) },
      },
    };
    s = applyCommands(world, s, [besiege]).state;
    expect(s.armies['siege']!.movement).toBe(0);
    // Phase 17b (N5): stone walls need siege works first; here the camp already has them.
    expect(validateCombatCommand(world, s, storm)).toMatch(/the walls need \d siege works/);
    const sd = s.settlements['dd']!;
    s = {
      ...s,
      settlements: { ...s.settlements, dd: { ...sd, siege: { ...sd.siege!, equipment: 5 } } },
    };
    expect(validateCombatCommand(world, s, storm)).toBeNull();
    // Besieging again is still refused: only storming is a change of mind.
    expect(validateCombatCommand(world, s, besiege)).toBe('no movement left this turn');
    const r = applyCommands(world, s, [storm]);
    expect(r.events.some((e) => e.type === 'Battle')).toBe(true);
    s = r.state;
    expect(s.settlements['dd']!.owner).toBe('beta');
    // The storm used it up: no second storm this turn.
    if (s.armies['siege']) expect(validateCombatCommand(world, s, storm)).not.toBeNull();
    expect(s.settlements['dd']!.siege?.fresh).toBeUndefined();
  });

  it('the change of mind lasts only for the turn the siege began (Phase 17a, M6)', () => {
    let s = walled();
    s = applyCommands(world, s, [
      {
        type: 'AttackSettlement',
        factionId: 'alpha',
        armyId: 'siege',
        settlementId: 'dd',
        stance: 'balanced',
        assault: false,
        onCapture: 'occupy',
      },
    ]).state;
    s = processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng).state;
    const spent = { ...s, armies: { ...s.armies, siege: { ...s.armies['siege']!, movement: 0 } } };
    expect(
      validateCombatCommand(world, spent, {
        type: 'AttackSettlement',
        factionId: 'alpha',
        armyId: 'siege',
        settlementId: 'dd',
        stance: 'balanced',
        assault: true,
        onCapture: 'occupy',
      }),
    ).toBe('no movement left this turn');
  });

  it('a siege lifts when the besieging army leaves', () => {
    let s = walled();
    s = applyCommands(world, s, [
      {
        type: 'AttackSettlement',
        factionId: 'alpha',
        armyId: 'siege',
        settlementId: 'dd',
        stance: 'balanced',
        assault: false,
        onCapture: 'occupy',
      },
    ]).state;
    s = { ...s, armies: { ...s.armies, siege: { ...s.armies['siege']!, tile: T(120, 195) } } };
    const r = processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng);
    expect(r.state.settlements['dd']!.siege).toBeNull();
    expect(r.events.some((e) => e.type === 'SiegeLifted')).toBe(true);
  });

  it('a successful assault captures the settlement; Sack yields coin, costs 20% population and a big order penalty', () => {
    let s = walled();
    const dd = s.settlements['dd']!;
    s = {
      ...s,
      settlements: {
        ...s.settlements,
        dd: {
          ...dd,
          garrison: [{ unit: 'aa_levy', men: 20 }],
          // Phase 17b (N5): the walls need siege works; a siege has built them.
          siege: { armyId: 'siege', by: 'alpha', suppliesLeft: 4, equipment: 5 },
        },
      },
    };
    const popBefore = s.settlements['dd']!.population;
    const coinBefore = s.factions['alpha']!.treasury;
    const r = applyCommands(world, s, [
      {
        type: 'AttackSettlement',
        factionId: 'alpha',
        armyId: 'siege',
        settlementId: 'dd',
        stance: 'aggressive',
        assault: true,
        onCapture: 'sack',
      },
    ]);
    const after = r.state.settlements['dd']!;
    expect(after.owner).toBe('alpha');
    expect(after.population).toBe(popBefore - Math.trunc((popBefore * 2000) / 10000));
    expect(r.state.factions['alpha']!.treasury).toBeGreaterThan(coinBefore);
    expect(r.state.sackMemory).toEqual([
      { culture: 'arab_andalusi', by: 'alpha', untilYear: 1020 },
    ]);
    expect(r.state.armies['siege']!.tile).toBe(T(130));
    expect(r.state.armies['siege']!.movement).toBe(950);
    expect(orderBreakdown(world, r.state.settlements, r.state.factions, 'dd').conquest).toBe(4000);
    expect(r.events.some((e) => e.type === 'SettlementCaptured' && e.sacked)).toBe(true);
  });

  // Owner request (23 December 2026).
  it('Massacre sacks the town, kills nine in ten of its people, and is remembered long and bitterly', () => {
    let s = walled();
    const dd = s.settlements['dd']!;
    s = {
      ...s,
      settlements: {
        ...s.settlements,
        dd: {
          ...dd,
          garrison: [{ unit: 'aa_levy', men: 20 }],
          siege: { armyId: 'siege', by: 'alpha', suppliesLeft: 4, equipment: 5 },
        },
      },
    };
    const popBefore = s.settlements['dd']!.population;
    const coinBefore = s.factions['alpha']!.treasury;
    const repBefore = s.reputation['alpha'] ?? 0;
    const attack = (onCapture: 'sack' | 'massacre') =>
      applyCommands(world, s, [
        {
          type: 'AttackSettlement',
          factionId: 'alpha',
          armyId: 'siege',
          settlementId: 'dd',
          stance: 'aggressive',
          assault: true,
          onCapture,
        },
      ]);
    const r = attack('massacre');
    const sacked = attack('sack');
    const after = r.state.settlements['dd']!;
    expect(after.owner).toBe('alpha');
    expect(after.population).toBe(popBefore - Math.trunc((popBefore * 9000) / 10000));
    // The same coin as a sack; a small order penalty (few are left to rise).
    expect(r.state.factions['alpha']!.treasury - coinBefore).toBe(
      sacked.state.factions['alpha']!.treasury - coinBefore,
    );
    expect(orderBreakdown(world, r.state.settlements, r.state.factions, 'dd').conquest).toBe(1000);
    // Owner request (26 December 2026): the survivors are petrified for 8 years: +10% order.
    expect(after.petrified).toEqual({ turnsLeft: 8 * (s.meta.pacing as number), orderBp: 1000 });
    const order = orderBreakdown(world, r.state.settlements, r.state.factions, 'dd');
    expect(order.petrified).toBe(1000);
    const { petrified: _, ...calm } = after;
    void _;
    const without = orderBreakdown(
      world,
      { ...r.state.settlements, dd: calm },
      r.state.factions,
      'dd',
    );
    expect(without.petrified).toBe(0);
    expect(order.total - without.total).toBe(1000);
    expect(sacked.state.settlements['dd']!.petrified).toBeUndefined();
    expect(r.state.sackMemory).toEqual([
      { culture: 'arab_andalusi', by: 'alpha', untilYear: 1060 },
    ]);
    expect(r.events.some((e) => e.type === 'SettlementCaptured' && e.sacked && e.massacred)).toBe(
      true,
    );
    // Far more reputation lost than for a sack, and a deeper grudge in the victim.
    expect(r.state.reputation['alpha']).toBe(repBefore - 20);
    expect(sacked.state.reputation['alpha']).toBe(repBefore - 5);
    const grudge = (st: GameState) =>
      memoriesOf(st, dd.owner, 'alpha').reduce((n, m) => n + Math.abs(m.amount), 0);
    expect(grudge(r.state)).toBeGreaterThan(grudge(sacked.state));
  });

  it('Occupy keeps the population and has a smaller, fading order penalty', () => {
    let s = setup([{ id: 'army', tile: T(119), units: heavy(10) }], [warKey('alpha', 'beta')]);
    // cc is Independent and unwalled: attacked directly.
    const r = applyCommands(world, s, [
      {
        type: 'AttackSettlement',
        factionId: 'alpha',
        armyId: 'army',
        settlementId: 'cc',
        stance: 'balanced',
        assault: false,
        onCapture: 'occupy',
      },
    ]);
    s = r.state;
    expect(s.settlements['cc']!.owner).toBe('alpha');
    expect(s.settlements['cc']!.population).toBe(3000);
    const first = orderBreakdown(world, s.settlements, s.factions, 'cc').conquest;
    expect(first).toBe(1500);
    s = processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng).state;
    expect(orderBreakdown(world, s.settlements, s.factions, 'cc').conquest).toBeLessThan(first);
  });

  it('a garrison can sally against its besiegers', () => {
    let s = walled();
    s = applyCommands(world, s, [
      {
        type: 'AttackSettlement',
        factionId: 'alpha',
        armyId: 'siege',
        settlementId: 'dd',
        stance: 'balanced',
        assault: false,
        onCapture: 'occupy',
      },
    ]).state;
    const r = applyCommands(world, s, [
      { type: 'Sally', factionId: 'beta', settlementId: 'dd', stance: 'aggressive' },
    ]);
    expect(r.events.find((e) => e.type === 'Battle')).toMatchObject({
      kind: 'sally',
      attacker: 'beta',
    });
  });
});

describe('joint sieges (owner request, Phase 7)', () => {
  function twoArmies(): GameState {
    const s = setup([
      { id: 'first', tile: T(129), units: heavy(4) },
      { id: 'second', tile: T(129, SETTLEMENT_ROW + 1), units: heavy(4) },
    ]);
    const dd = s.settlements['dd']!;
    return {
      ...s,
      settlements: { ...s.settlements, dd: { ...dd, buildings: { ...dd.buildings, walls: 3 } } },
    };
  }
  const besiege = (armyId: string): Command => ({
    type: 'AttackSettlement',
    factionId: 'alpha',
    armyId,
    settlementId: 'dd',
    stance: 'balanced',
    assault: false,
    onCapture: 'occupy',
  });

  it('a second army joins a siege under way', () => {
    const s = applyCommands(world, twoArmies(), [besiege('first'), besiege('second')]);
    expect(s.events.find((e) => e.type === 'CommandRejected')).toBeUndefined();
    expect(s.state.settlements['dd']!.siege).toMatchObject({ armyId: 'first', joined: ['second'] });
    expect(s.events).toContainEqual({
      type: 'SiegeJoined',
      settlementId: 'dd',
      by: 'alpha',
      armyId: 'second',
    });
  });

  it('storming the walls brings every army beside them into the battle, in the siege or not', async () => {
    const { battleInputs } = await import('./combat.ts');
    const joined = applyCommands(world, twoArmies(), [besiege('first'), besiege('second')]).state;
    const storm = {
      type: 'AttackSettlement' as const,
      factionId: 'alpha',
      armyId: 'first',
      settlementId: 'dd',
      stance: 'balanced' as const,
      assault: true,
      onCapture: 'occupy' as const,
    };
    const together = battleInputs(world, world.siege, joined, storm)!;
    expect(together.attacker.units.length).toBe(8);
    // Owner request (January 2027): an army that only stands beside the town fights too.
    const s = twoArmies();
    expect(battleInputs(world, world.siege, s, storm)!.attacker.units.length).toBe(8);
    const away = { ...s.armies['second']!, tile: T(128, SETTLEMENT_ROW + 1) };
    const alone = { ...s, armies: { ...s.armies, second: away } };
    expect(battleInputs(world, world.siege, alone, storm)!.attacker.units.length).toBe(4);
  });

  it('if the leading army leaves, the joined army keeps the siege going', () => {
    let s = applyCommands(world, twoArmies(), [besiege('first'), besiege('second')]).state;
    const armies = { ...s.armies };
    delete armies['first'];
    s = { ...s, armies };
    const r = processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng);
    expect(r.state.settlements['dd']!.siege?.armyId).toBe('second');
  });
});

describe('beaten armies break (Phase 17b, owner request N9)', () => {
  const army = (defeats: number[], units = heavy(4)): ArmyState => ({
    id: 'x',
    owner: 'beta',
    tile: T(101, 195),
    units,
    captain: { command: 1 },
    general: null,
    landed: false,
    movement: 0,
    defeats,
  });
  const turnOf = (s: GameState) => s.meta.turn;

  it('the first defeat only records it; the survivors stay whole', () => {
    const s = setup([]);
    const r = afterDefeat(world, s, army([]), heavy(4));
    expect(r!.units).toEqual(heavy(4));
    expect(r!.defeats).toEqual([turnOf(s)]);
  });

  it('a second recent defeat scatters 10% of the survivors', () => {
    const s = setup([]);
    const r = afterDefeat(world, s, army([turnOf(s)]), heavy(4));
    expect(r!.units.every((u) => u.men === 108)).toBe(true);
  });

  it('a third defeat in one turn breaks the army, unless it is huge', () => {
    const s = setup([]);
    const t = turnOf(s);
    expect(afterDefeat(world, s, army([t, t]), heavy(4))).toBeNull();
    // 25 units of 120 men = 3,000 men, more than battle.hugeArmyMen: it falls back instead.
    expect(afterDefeat(world, s, army([t, t]), heavy(25))).not.toBeNull();
  });

  it('defeats older than battle.wearinessTurns no longer count', () => {
    const s = { ...setup([]), meta: { ...setup([]).meta, turn: 20 } };
    const r = afterDefeat(world, s, army([10, 12]), heavy(4));
    expect(r!.units).toEqual(heavy(4));
    expect(r!.defeats).toEqual([20]);
  });

  it('an army beaten three times in one turn is gone (a field battle)', () => {
    const s0 = setup([
      { id: 'big', units: heavy(12) },
      { id: 'small', owner: 'beta', tile: T(101, 195), units: heavy(3) },
    ]);
    const t = s0.meta.turn;
    const s = {
      ...s0,
      armies: { ...s0.armies, small: { ...s0.armies['small']!, defeats: [t, t] } },
    };
    const r = applyCommands(world, s, [
      {
        type: 'AttackArmy',
        factionId: 'alpha',
        armyId: 'big',
        targetArmyId: 'small',
        stance: 'aggressive',
      },
    ]);
    expect(r.events.find((e) => e.type === 'Battle')).toMatchObject({ winner: 'attacker' });
    expect(r.state.armies['small']).toBeUndefined();
  });
});
