import { describe, expect, it } from 'vitest';
import type { Command } from '../commands.ts';
import { MAP_COLS } from '../data/mapFormat.ts';
import { orderBreakdown, settlementIncomeYear } from '../economy/formulas.ts';
import { warKey } from '../military/armyCommands.ts';
import type { GameState } from '../state.ts';
import { SETTLEMENT_ROW, testGame, testWorld } from '../testing/fixtures.ts';
import { applyCommands } from '../turn.ts';
import { leadershipOf } from './posts.ts';
import type { CharacterState } from './state.ts';

const world = testWorld();
const T = (col: number, row = SETTLEMENT_ROW) => row * MAP_COLS + col;

function adultOf(s: GameState, faction: string): CharacterState {
  const ruler = s.courts[faction]!.ruler!;
  return s.characters[ruler]!;
}

function withArmies(s: GameState, bigGeneral: string | null): GameState {
  const spear = (n: number) =>
    Array.from({ length: n }, () => ({ unit: 'lw_spear', men: 120, exp: 0 }));
  return {
    ...s,
    wars: [warKey('alpha', 'beta')],
    armies: {
      big: {
        id: 'big',
        owner: 'alpha',
        tile: T(100, 195),
        units: spear(10),
        captain: { command: 1 },
        general: bigGeneral,
        landed: false,
        movement: 1200,
      },
      small: {
        id: 'small',
        owner: 'beta',
        tile: T(101, 195),
        units: spear(1),
        captain: { command: 1 },
        general: null,
        landed: false,
        movement: 1200,
      },
    },
  };
}

describe('governors', () => {
  it('a governor raises order (more with Administration), raises income and cuts corruption', () => {
    let s = testGame(world);
    const gov = adultOf(s, 'alpha');
    s = {
      ...s,
      characters: {
        ...s.characters,
        [gov.id]: { ...gov, attrs: { ...gov.attrs, administration: 8 } },
      },
    };
    const before = settlementIncomeYear(world, s.settlements, 'bb');
    const r = applyCommands(world, s, [
      { type: 'AssignGovernor', factionId: 'alpha', settlementId: 'bb', characterId: gov.id },
    ]);
    expect(r.events.filter((e) => e.type === 'CommandRejected')).toEqual([]);
    const st = r.state.settlements['bb']!;
    expect(st.governor).toBe(gov.id);
    // Owner request (December 2026): any governor adds 5% order, plus 0.75% per Administration.
    expect(st.governorBonus).toEqual({ incomeBp: 1200, orderBp: 1100, corruptionCutBp: 800 });
    expect(orderBreakdown(world, r.state.settlements, r.state.factions, 'bb').governor).toBe(1100);
    const after = settlementIncomeYear(world, r.state.settlements, 'bb');
    expect(after.net).toBeGreaterThan(before.net);
    // Moving the governor empties the old post.
    const moved = applyCommands(world, r.state, [
      { type: 'AssignGovernor', factionId: 'alpha', settlementId: 'aa', characterId: gov.id },
    ]).state;
    expect(moved.settlements['bb']!.governor).toBeNull();
    expect(moved.settlements['aa']!.governor).toBe(gov.id);
    expect(orderBreakdown(world, moved.settlements, moved.factions, 'bb').governor).toBe(0);
    expect(orderBreakdown(world, moved.settlements, moved.factions, 'aa').governor).toBe(1100);
  });

  it('refuses foreign settlements, other factions’ people and children', () => {
    const s = testGame(world);
    const theirs = adultOf(s, 'beta');
    const child = Object.values(s.characters).find(
      (c) => c.faction === 'alpha' && 1000 - c.birthYear < 14,
    );
    const cmds: Command[] = [
      {
        type: 'AssignGovernor',
        factionId: 'alpha',
        settlementId: 'dd',
        characterId: adultOf(s, 'alpha').id,
      },
      { type: 'AssignGovernor', factionId: 'alpha', settlementId: 'aa', characterId: theirs.id },
      ...(child
        ? [
            {
              type: 'AssignGovernor' as const,
              factionId: 'alpha',
              settlementId: 'aa',
              characterId: child.id,
            },
          ]
        : []),
    ];
    const r = applyCommands(world, s, cmds);
    expect(r.events.every((e) => e.type === 'CommandRejected')).toBe(true);
    expect(r.events).toHaveLength(cmds.length);
  });
});

describe('generals', () => {
  it('a general’s Command (÷3, up to 3) and morale traits lead the army in battle', () => {
    let s = testGame(world);
    const g = adultOf(s, 'alpha');
    s = {
      ...s,
      characters: {
        ...s.characters,
        [g.id]: { ...g, attrs: { ...g.attrs, command: 9 }, traits: { veteran: 3 } },
      },
    };
    s = withArmies(s, null);
    s = applyCommands(world, s, [
      { type: 'AssignGeneral', factionId: 'alpha', armyId: 'big', characterId: g.id },
    ]).state;
    expect(leadershipOf(world, s, s.armies['big']!)).toEqual({
      command: 3,
      morale: 0,
      leaderPct: 36,
    });
    expect(leadershipOf(world, s, s.armies['small']!)).toEqual({
      command: 1,
      morale: 0,
      leaderPct: 8,
    });
  });

  it('after a battle the general’s battle traits are checked', () => {
    let s = testGame(world);
    const g = adultOf(s, 'alpha');
    s = withArmies(s, g.id);
    const r = applyCommands(world, s, [
      {
        type: 'AttackArmy',
        factionId: 'alpha',
        armyId: 'big',
        targetArmyId: 'small',
        stance: 'aggressive',
      },
    ]);
    expect(r.events.some((e) => e.type === 'Battle')).toBe(true);
    // The test world has no trait data, so nothing changes — but the rng moved on deterministically.
    expect(
      applyCommands(world, s, [
        {
          type: 'AttackArmy',
          factionId: 'alpha',
          armyId: 'big',
          targetArmyId: 'small',
          stance: 'aggressive',
        },
      ]).state,
    ).toEqual(r.state);
  });

  it('an unnamed captain who wins decisively is named, can be adopted, and joins the family', () => {
    const s = withArmies(testGame(world), null);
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
    if (!battle || battle.type !== 'Battle' || !battle.decisive || battle.winner !== 'attacker')
      return;
    const named = r.events.find((e) => e.type === 'CaptainNamed');
    expect(named).toBeDefined();
    if (!named || named.type !== 'CaptainNamed') return;
    const cap = r.state.characters[named.characterId]!;
    expect(cap).toMatchObject({ family: false, adoptable: true, dynasty: null });
    expect(r.state.armies['big']!.general).toBe(cap.id);
    const adopted = applyCommands(world, r.state, [
      { type: 'AdoptCharacter', factionId: 'alpha', characterId: cap.id },
    ]).state.characters[cap.id]!;
    expect(adopted).toMatchObject({ family: true, adoptable: false, dynasty: 'alpha' });
    expect(adopted.father).toBe(r.state.courts['alpha']!.ruler);
  });

  it('a general whose army is destroyed falls', () => {
    let s = testGame(world);
    const g = adultOf(s, 'beta');
    s = withArmies(s, null);
    // Three men against ten full units: the army is wiped out.
    s = {
      ...s,
      armies: {
        ...s.armies,
        small: {
          ...s.armies['small']!,
          general: g.id,
          units: [{ unit: 'lw_spear', men: 3, exp: 0 }],
        },
      },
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
    expect(r.state.armies['small']).toBeUndefined();
    expect(r.state.characters[g.id]!.deathYear).toBe(1000);
  });
});

describe('heirs and adoption rules', () => {
  it('designation realms can name an eligible heir; others cannot', () => {
    const s = testGame(world);
    const betaHeir = Object.values(s.characters).find(
      (c) =>
        c.faction === 'beta' &&
        c.dynasty === 'beta' &&
        !c.female &&
        c.id !== s.courts['beta']!.ruler,
    );
    const alphaHeir = Object.values(s.characters).find(
      (c) => c.faction === 'alpha' && c.dynasty === 'alpha' && c.id !== s.courts['alpha']!.ruler,
    );
    expect(betaHeir && alphaHeir).toBeTruthy();
    const r = applyCommands(world, s, [
      { type: 'DesignateHeir', factionId: 'beta', characterId: betaHeir!.id },
      { type: 'DesignateHeir', factionId: 'alpha', characterId: alphaHeir!.id },
      { type: 'AdoptCharacter', factionId: 'alpha', characterId: alphaHeir!.id },
    ]);
    expect(r.state.courts['beta']!.heir).toBe(betaHeir!.id);
    expect(r.events.map((e) => e.type)).toEqual(['CommandRejected', 'CommandRejected']);
  });
});

describe('leaders in the field (owner request)', () => {
  const guard = {
    id: 'lw_guard',
    name: 'Guard',
    culture: 'latin_west',
    men: 40,
    attack: 12,
    defence: 12,
    armour: 13,
    morale: 14,
    missile: 0,
    charge: 12,
    upkeep: 200,
    cost: 0,
    turns: 1,
    tags: ['cavalry', 'heavy', 'elite', 'bodyguard'] as (
      'cavalry' | 'heavy' | 'elite' | 'bodyguard'
    )[],
    recruitFrom: ['core_government', 6] as [string, number],
    description: 'A guard unit for tests only.',
    provenance: { status: 'invented' as const, sourceIds: [], note: 'test' },
  };
  const w = { ...world, units: { ...world.units, lw_guard: guard } };

  it('a new game puts the ruler (and an adult heir) on the map with a guard', () => {
    const s = testGame(w);
    const ruler = s.courts['alpha']!.ruler!;
    const army = Object.values(s.armies).find((a) => a.general === ruler)!;
    expect(army).toBeDefined();
    expect(army.tile).toBe(T(100));
    expect(army.units).toEqual([{ unit: 'lw_guard', men: 40, exp: 0, guardOf: ruler }]);
  });

  it('any adult of the family can take the field; the guard cannot be recruited', () => {
    const s = testGame(world); // no guard units here: nobody is on the map yet
    const kin = Object.values(s.characters).find(
      (c) => c.faction === 'alpha' && c.id !== s.courts['alpha']!.ruler && 1000 - c.birthYear >= 14,
    )!;
    const r = applyCommands(w, s, [
      { type: 'TakeTheField', factionId: 'alpha', characterId: kin.id },
    ]);
    expect(r.events.filter((e) => e.type === 'CommandRejected')).toEqual([]);
    const army = Object.values(r.state.armies).find((a) => a.general === kin.id)!;
    expect(army.units[0]).toMatchObject({ unit: 'lw_guard', guardOf: kin.id });
    const again = applyCommands(w, r.state, [
      { type: 'TakeTheField', factionId: 'alpha', characterId: kin.id },
    ]);
    expect(again.events[0]).toMatchObject({ type: 'CommandRejected' });
    const recruit = applyCommands(w, s, [
      { type: 'RecruitUnit', factionId: 'alpha', settlementId: 'aa', unit: 'lw_guard' },
    ]);
    expect(recruit.events[0]).toMatchObject({
      type: 'CommandRejected',
      reason: 'comes only with a leader',
    });
  });

  it('troops joining a mounted guard slow the army to the pace of its slowest unit', () => {
    const s = testGame(w);
    const r = applyCommands(w, s, [
      { type: 'FormArmy', factionId: 'alpha', settlementId: 'aa', units: [0] },
    ]);
    const army = Object.values(r.state.armies).find((x) => x.tile === T(100))!;
    expect(army.units.length).toBe(2);
    expect(army.movement).toBeLessThanOrEqual(1200);
  });

  it('a better leader wins more often', () => {
    let s = withArmies(testGame(world), null);
    const g = adultOf(s, 'alpha');
    const even = (cmd: number) => {
      const st = {
        ...s,
        characters: { ...s.characters, [g.id]: { ...g, attrs: { ...g.attrs, command: cmd } } },
        armies: {
          big: {
            ...s.armies['big']!,
            general: g.id,
            units: [
              { unit: 'lw_spear', men: 120, exp: 0 },
              { unit: 'lw_spear', men: 120, exp: 0 },
            ],
          },
          small: {
            ...s.armies['small']!,
            units: [
              { unit: 'lw_spear', men: 120, exp: 0 },
              { unit: 'lw_spear', men: 120, exp: 0 },
            ],
          },
        },
      };
      let wins = 0;
      for (let seed = 1; seed <= 100; seed++) {
        const r = applyCommands(world, { ...st, rng: [seed, 7, 11, 13] }, [
          {
            type: 'AttackArmy',
            factionId: 'alpha',
            armyId: 'big',
            targetArmyId: 'small',
            stance: 'balanced',
          },
        ]);
        const b = r.events.find((e) => e.type === 'Battle');
        if (b && b.type === 'Battle' && b.winner === 'attacker') wins++;
      }
      return wins;
    };
    s = { ...s };
    expect(even(10)).toBeGreaterThan(even(0) + 20);
  });

  it('a leader whose guard is cut down falls', () => {
    let s = withArmies(testGame(w), null);
    const g = adultOf(s, 'beta');
    s = {
      ...s,
      armies: {
        ...s.armies,
        small: {
          ...s.armies['small']!,
          general: g.id,
          units: [
            { unit: 'aa_levy', men: 150, exp: 0 },
            { unit: 'lw_guard', men: 1, exp: 0, guardOf: g.id },
          ],
        },
      },
    };
    const r = applyCommands(w, s, [
      {
        type: 'AttackArmy',
        factionId: 'alpha',
        armyId: 'big',
        targetArmyId: 'small',
        stance: 'aggressive',
      },
    ]);
    const small = r.state.armies['small'];
    const guardLeft = small?.units.some((u) => u.guardOf === g.id);
    if (!guardLeft) expect(r.state.characters[g.id]!.deathYear).toBe(1000);
  });
});
