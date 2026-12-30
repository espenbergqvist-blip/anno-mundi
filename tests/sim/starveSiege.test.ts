import { describe, expect, it } from 'vitest';
import { MAP_COLS } from '../../packages/sim/src/data/mapFormat.ts';
import { checkRecruit } from '../../packages/sim/src/economy/eligibility.ts';
import { warKey } from '../../packages/sim/src/military/armyCommands.ts';
import {
  battleInputs,
  resolveSieges,
  siegeStores,
  stormNeeds,
  validateCombatCommand,
} from '../../packages/sim/src/military/combat.ts';
import type { ArmyState } from '../../packages/sim/src/military/state.ts';
import type { GameState, SettlementState } from '../../packages/sim/src/state.ts';
import { SETTLEMENT_ROW, testGame, testWorld } from '../../packages/sim/src/testing/fixtures.ts';
import type { World } from '../../packages/sim/src/economy/world.ts';

/** Phase 17b (owner requests N4 and N5): starving a town out, and siege works before storming. */
const world = testWorld();
const T = (col: number, row = SETTLEMENT_ROW) => row * MAP_COLS + col;
const men = (n: number, unit = 'lw_spear') =>
  Array.from({ length: n }, () => ({ unit, men: 120, exp: 0 }));

function army(id: string, a: Partial<ArmyState>): ArmyState {
  return {
    id,
    owner: 'alpha',
    tile: T(129),
    units: men(10),
    captain: { command: 1 },
    general: null,
    landed: false,
    movement: 1200,
    ...a,
  };
}

/** dd (beta) with stone walls (level 3), a garrison, besieged by alpha's army beside it. */
function besieged(siege: Partial<NonNullable<SettlementState['siege']>> = {}): GameState {
  const s = testGame(world);
  const dd = s.settlements['dd']!;
  return {
    ...s,
    wars: [warKey('alpha', 'beta')],
    armies: { siege: army('siege', {}) },
    settlements: {
      ...s.settlements,
      dd: {
        ...dd,
        owner: 'beta',
        buildings: { ...dd.buildings, walls: 3 },
        garrison: [
          { unit: 'aa_levy', men: 200 },
          { unit: 'aa_levy', men: 200 },
        ],
        siege: { armyId: 'siege', by: 'alpha', suppliesLeft: 4, equipment: 0, ...siege },
      },
    },
  };
}

const storm = {
  type: 'AttackSettlement' as const,
  factionId: 'alpha',
  armyId: 'siege',
  settlementId: 'dd',
  stance: 'balanced' as const,
  assault: true,
  onCapture: 'occupy' as const,
};

describe('starving a town out (N4)', () => {
  it('stores: two years, more with farms, fewer for a big town; never below one turn', () => {
    const dd = testGame(world).settlements['dd']!;
    const plain = { ...dd, tier: 3, buildings: {} };
    expect(siegeStores(world, world.siege, plain, 2)).toBe(4);
    expect(siegeStores(world, world.siege, plain, 1)).toBe(2);
    // Farms level 1 (+20% farming) adds half a year: one turn at two turns a year.
    expect(siegeStores(world, world.siege, { ...plain, buildings: { farms: 1 } }, 2)).toBe(5);
    expect(siegeStores(world, world.siege, { ...plain, tier: 5 }, 2)).toBe(3);
    expect(siegeStores(world, world.siege, { ...plain, tier: 6 }, 2)).toBe(2);
    const hungry = { ...world.siege, supplyYears: 0 };
    expect(siegeStores(world, hungry, { ...plain, tier: 6 }, 2)).toBe(1);
  });

  it('food runs down a turn at a time, faster with an army inside, which starves too', () => {
    let s = besieged({ suppliesLeft: 3 });
    let r = resolveSieges(world, world.siege, s);
    expect(r.state.settlements['dd']!.siege!.suppliesLeft).toBe(2);
    // One of beta's armies shelters inside: two turns of food a turn.
    s = {
      ...s,
      armies: { ...s.armies, inner: army('inner', { owner: 'beta', tile: T(130), units: men(2) }) },
    };
    r = resolveSieges(world, world.siege, s);
    expect(r.state.settlements['dd']!.siege!.suppliesLeft).toBe(1);
    // Out of food: garrison and army inside both lose 10%, and the hunger count starts.
    s = {
      ...s,
      settlements: {
        ...s.settlements,
        dd: { ...s.settlements['dd']!, siege: { ...s.settlements['dd']!.siege!, suppliesLeft: 0 } },
      },
    };
    r = resolveSieges(world, world.siege, s);
    const after = r.state.settlements['dd']!;
    expect(after.siege!.hunger).toBe(1);
    expect(after.garrison.map((g) => g.men)).toEqual([180, 180]);
    expect(r.state.armies['inner']!.units.map((u) => u.men)).toEqual([108, 108]);
    const starved = r.events.find((e) => e.type === 'Starvation');
    expect(starved).toMatchObject({ settlementId: 'dd', owner: 'beta', lost: 64, hunger: 1 });
  });

  it('a town hungry for long enough surrenders: occupied, not sacked; armies inside march out', () => {
    const s0 = besieged({ suppliesLeft: 0, hunger: world.siege.surrenderAfterTurns - 1 });
    const s: GameState = {
      ...s0,
      armies: {
        ...s0.armies,
        inner: army('inner', { owner: 'beta', tile: T(130), units: men(2) }),
      },
    };
    const r = resolveSieges(world, world.siege, s);
    const dd = r.state.settlements['dd']!;
    expect(dd.owner).toBe('alpha');
    expect(dd.siege).toBeNull();
    expect(dd.garrison).toEqual([]);
    expect(dd.population).toBe(s.settlements['dd']!.population);
    expect(r.events.map((e) => e.type)).toEqual(
      expect.arrayContaining(['Starvation', 'Surrendered', 'SettlementCaptured']),
    );
    expect(r.events.find((e) => e.type === 'SettlementCaptured')).toMatchObject({ sacked: false });
    expect(r.state.armies['siege']!.tile).toBe(T(130));
    // beta's army inside is not harmed: it marches out to free ground.
    const inner = r.state.armies['inner']!;
    expect(inner.tile).not.toBe(T(130));
    expect(inner.units.length).toBe(2);
    const tiles = Object.values(r.state.armies).map((a) => a.tile);
    expect(new Set(tiles).size).toBe(tiles.length);
  });

  it('a besieger whose realm has died out takes no town: an ally in the siege does, or it ends', () => {
    // (When a dynasty ends its armies belong to nobody, and so do its sieges.)
    const s0 = besieged({
      by: 'independent',
      suppliesLeft: 0,
      hunger: world.siege.surrenderAfterTurns - 1,
    });
    const lost: GameState = {
      ...s0,
      armies: { siege: army('siege', { owner: 'independent' }) },
    };
    const r = resolveSieges(world, world.siege, lost);
    const dd = r.state.settlements['dd']!;
    expect(dd.owner).toBe('beta');
    expect(dd.siege).toBeNull();
    expect(dd.garrison.map((g) => g.men)).toEqual([180, 180]);
    expect(r.state.armies['siege']!.tile).toBe(T(129));
    expect(r.events.map((e) => e.type)).toEqual(['Starvation', 'SiegeLifted']);

    const allied: GameState = {
      ...lost,
      armies: { ...lost.armies, friend: army('friend', { tile: T(131) }) },
      settlements: {
        ...lost.settlements,
        dd: {
          ...lost.settlements['dd']!,
          siege: { ...lost.settlements['dd']!.siege!, joined: ['friend'] },
        },
      },
    };
    const taken = resolveSieges(world, world.siege, allied);
    expect(taken.state.settlements['dd']!.owner).toBe('alpha');
    expect(taken.state.armies['friend']!.tile).toBe(T(130));
    expect(taken.state.armies['siege']!.tile).toBe(T(129));
  });

  it('what later sieges change in the same turn is kept when an earlier one ends like that', () => {
    const s0 = besieged({ suppliesLeft: 3, equipment: 0 });
    const at = world.settlementTile['cc']!;
    const cc = s0.settlements['cc']!;
    const s: GameState = {
      ...s0,
      armies: { ...s0.armies, lost: army('lost', { owner: 'independent', tile: at - 1 }) },
      settlements: {
        ...s0.settlements,
        cc: {
          ...cc,
          owner: 'beta',
          siege: {
            armyId: 'lost',
            by: 'independent',
            suppliesLeft: 0,
            equipment: 0,
            hunger: world.siege.surrenderAfterTurns - 1,
          },
        },
      },
    };
    const r = resolveSieges(world, world.siege, s);
    expect(r.state.settlements['cc']!.siege).toBeNull();
    expect(r.state.settlements['cc']!.owner).toBe('beta');
    expect(r.state.settlements['dd']!.siege).toMatchObject({ suppliesLeft: 2, equipment: 2 });
  });

  it('hungry defenders fight with less heart', () => {
    const fed = battleInputs(world, world.siege, besieged({ equipment: 5 }), storm)!;
    const hungry = battleInputs(world, world.siege, besieged({ equipment: 5, hunger: 3 }), storm)!;
    expect((fed.defender.moraleBonus ?? 0) - (hungry.defender.moraleBonus ?? 0)).toBe(
      3 * world.siege.hungerMorale,
    );
  });

  it('a besieged town cannot recruit, and its training waits', () => {
    const s = besieged();
    const dd = {
      ...s.settlements['dd']!,
      buildings: { ...s.settlements['dd']!.buildings, barracks: 1 },
    };
    expect(checkRecruit(world, { ...dd, owner: 'alpha', siege: null }, 'lw_levy').ok).toBe(true);
    expect(checkRecruit(world, { ...dd, owner: 'alpha' }, 'lw_levy')).toEqual({
      ok: false,
      reason: 'the town is besieged',
    });
  });
});

describe('siege works before storming (N5)', () => {
  it('stone walls need 3 works: refused with the turns it takes, allowed once built', () => {
    let s = besieged({ equipment: 0 });
    const need = stormNeeds(world, s, 'siege', 'dd')!;
    // 10 units make a big camp: 2 works a turn.
    expect(need).toEqual({ wallLevel: 3, needed: 3, have: 0, perTurn: 2, turns: 2 });
    expect(validateCombatCommand(world, s, storm)).toBe(
      'the walls need 3 siege works and you have 0: besiege for 2 more turns, or bring siege engines',
    );
    s = besieged({ equipment: 3 });
    expect(stormNeeds(world, s, 'siege', 'dd')!.turns).toBe(0);
    expect(validateCombatCommand(world, s, storm)).toBeNull();
  });

  it('siege units count as works; an empty town or one without walls needs none', () => {
    const w: World = {
      ...world,
      units: {
        ...world.units,
        lw_ram: { ...world.units['lw_levy']!, id: 'lw_ram', tags: ['siege'] },
      },
    };
    let s = besieged({ equipment: 1 });
    s = { ...s, armies: { siege: army('siege', { units: [...men(2), ...men(1, 'lw_ram')] }) } };
    expect(stormNeeds(w, s, 'siege', 'dd')).toMatchObject({ have: 3, turns: 0 });
    const dd = s.settlements['dd']!;
    const empty = { ...s, settlements: { ...s.settlements, dd: { ...dd, garrison: [] } } };
    expect(stormNeeds(world, empty, 'siege', 'dd')).toBeNull();
    const open = {
      ...s,
      settlements: { ...s.settlements, dd: { ...dd, buildings: { ...dd.buildings, walls: 0 } } },
    };
    expect(stormNeeds(world, open, 'siege', 'dd')).toBeNull();
  });

  it('a small army builds one work a turn', () => {
    const s = besieged();
    const small = { ...s, armies: { siege: army('siege', { units: men(3) }) } };
    expect(stormNeeds(world, small, 'siege', 'dd')).toMatchObject({ perTurn: 1, turns: 3 });
  });
});

describe('who may storm at once (owner request, Phase 17b-2)', () => {
  const w: World = {
    ...world,
    units: {
      ...world.units,
      lw_elephant: { ...world.units['lw_levy']!, id: 'lw_elephant', tags: ['elephant', 'heavy'] },
      lw_trebuchet: { ...world.units['lw_levy']!, id: 'lw_trebuchet', tags: ['siege'] },
    },
  };
  const palisade = (units: ArmyState['units']): GameState => {
    const s = besieged({ equipment: 0 });
    const dd = s.settlements['dd']!;
    return {
      ...s,
      armies: { siege: army('siege', { units }) },
      settlements: { ...s.settlements, dd: { ...dd, buildings: { ...dd.buildings, walls: 1 } } },
    };
  };

  it('infantry and horse alone must besiege a walled, defended town for a turn first', () => {
    const need = stormNeeds(w, palisade(men(20)), 'siege', 'dd')!;
    expect(need.have).toBe(0);
    expect(need.turns).toBeGreaterThanOrEqual(1);
    expect(validateCombatCommand(w, palisade(men(20)), storm)).not.toBeNull();
  });

  it('war elephants or siege engines may storm it at once', () => {
    for (const unit of ['lw_elephant', 'lw_trebuchet']) {
      const s = palisade([...men(3), ...men(1, unit)]);
      expect(stormNeeds(w, s, 'siege', 'dd')!.turns).toBe(0);
      expect(validateCombatCommand(w, s, storm)).toBeNull();
    }
  });
});
