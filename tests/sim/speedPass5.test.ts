/**
 * Speed pass 5 (December 2026): the rules do less work for the same answers. Each test compares the
 * short way with the long one it replaced. (The test suite runs with `setVerifyCaches`, so every
 * remembered answer used on the way is worked out afresh and compared as well.)
 */
import { describe, expect, it } from 'vitest';
import {
  hashState,
  newGame,
  orderBreakdown,
  orderTotal,
  resolveSieges,
  stableIds,
  townSqualorBp,
  warKey,
  worshipOrderBp,
  type ArmyState,
  type GameState,
  type SettlementState,
} from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

const { world, data } = loadWorld();
const scenario = data.scenarios.find((s) => s.id === 'regional_slice')!;

const startOf = (seed: number): GameState =>
  newGame(world, {
    scenarioId: scenario.id,
    seed,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: data.balance['climate.winterSeverityBp']!.value as number[],
    players: [{ id: 'p1', factionId: null }],
    startingTreasury: scenario.startingTreasury,
  });

/** Freezes a value through and through: whoever changes anything in it now throws. */
function freeze(value: unknown): void {
  if (typeof value !== 'object' || value === null || Object.isFrozen(value)) return;
  Object.freeze(value);
  for (const v of Object.values(value)) freeze(v);
}

describe('one working copy of the towns for all sieges', () => {
  /**
   * Eight free towns besieged at once: one whose besiegers are gone, one led on by the army that
   * joined, one that opens its gates in the middle of the round, hungry ones and well stocked ones,
   * some with an army inside.
   */
  function manySieges(): GameState {
    const s = startOf(3);
    const [f] = stableIds(s.factions).filter((x) => x !== 'independent');
    const cols = world.map!.cols;
    const towns = stableIds(s.settlements)
      .filter((id) => s.settlements[id]!.owner === 'independent' && world.settlementTile[id])
      .slice(0, 8);
    expect(towns.length).toBe(8);
    const armies: Record<string, ArmyState> = { ...s.armies };
    const settlements = { ...s.settlements };
    const army = (id: string, owner: string, tile: number, men: number): void => {
      armies[id] = {
        id,
        owner,
        tile,
        units: [{ unit: stableIds(world.units)[0]!, men, exp: 0 }],
        captain: { command: 1 },
        general: null,
        landed: false,
        movement: 0,
      };
    };
    towns.forEach((sid, i) => {
      const tile = world.settlementTile[sid]!;
      if (i !== 1 && i !== 2) army(`a_lead${i}`, f!, tile + 1, 200 + i);
      if (i === 2 || i === 5) army(`a_more${i}`, f!, tile + cols, 90 + i);
      if (i >= 3) army(`a_inside${i}`, 'independent', tile, 60 + i);
      settlements[sid] = {
        ...settlements[sid]!,
        garrison: [{ unit: stableIds(world.units)[0]!, men: 100 + i }],
        siege: {
          armyId: `a_lead${i}`,
          by: f!,
          suppliesLeft: i === 0 ? 5 : i === 6 ? 1 : 0,
          equipment: i,
          ...(i === 2 || i === 5 ? { joined: [`a_more${i}`, 'a_gone'] } : {}),
          ...(i === 4 ? { hunger: world.siege.surrenderAfterTurns - 1 } : {}),
        },
      };
    });
    return { ...s, armies, settlements };
  }

  /** The same round with each siege in a state of its own, the others put aside meanwhile. */
  function oneByOne(s: GameState): ReturnType<typeof resolveSieges> {
    const events: ReturnType<typeof resolveSieges>['events'] = [];
    let now = s;
    for (const sid of stableIds(s.settlements)) {
      if (!now.settlements[sid]!.siege) continue;
      const alone = { ...now.settlements };
      for (const id of stableIds(now.settlements))
        if (id !== sid && alone[id]!.siege) alone[id] = { ...alone[id]!, siege: null };
      const r = resolveSieges(world, world.siege, { ...now, settlements: alone });
      const back = { ...r.state.settlements };
      for (const id of stableIds(now.settlements))
        if (id !== sid && now.settlements[id]!.siege)
          back[id] = { ...back[id]!, siege: now.settlements[id]!.siege };
      now = { ...r.state, settlements: back };
      events.push(...r.events);
    }
    return { state: now, events };
  }

  it('ends as when every siege is settled by itself, and leaves the old state alone', () => {
    const s = manySieges();
    const before = hashState(s);
    freeze(s);
    const all = resolveSieges(world, world.siege, s);
    const single = oneByOne(s);
    expect(all.events).toEqual(single.events);
    expect(hashState(all.state)).toBe(hashState(single.state));
    expect(all.state.armies).toEqual(single.state.armies);
    expect(hashState(s)).toBe(before);
    const types = all.events.map((e) => e.type);
    expect(types).toEqual(
      expect.arrayContaining(['SiegeLifted', 'Starvation', 'Surrendered', 'SettlementCaptured']),
    );
    // The gates open in the middle of the round: sieges after it still go on.
    expect(types.lastIndexOf('Starvation')).toBeGreaterThan(types.indexOf('Surrendered'));
  });

  it('hands back the records it was given when no town is besieged', () => {
    const s = startOf(3);
    const settlements = Object.fromEntries(
      stableIds(s.settlements).map((id) => [id, { ...s.settlements[id]!, siege: null }]),
    );
    const r = resolveSieges(world, world.siege, { ...s, settlements });
    expect(r.state.settlements).toBe(settlements);
    expect(r.state.armies).toBe(s.armies);
    expect(r.events).toEqual([]);
  });

  it('keeps the list of armies when nobody inside went hungry', () => {
    const s = manySieges();
    const stocked = { ...s.settlements };
    for (const id of stableIds(s.settlements))
      if (stocked[id]!.siege)
        stocked[id] = { ...stocked[id]!, siege: { ...stocked[id]!.siege!, suppliesLeft: 9 } };
    expect(resolveSieges(world, world.siege, { ...s, settlements: stocked }).state.armies).toBe(
      s.armies,
    );
  });

  it('a war that ended lifts the siege', () => {
    const s = manySieges();
    const [f, g] = stableIds(s.factions).filter((x) => x !== 'independent');
    const sid = stableIds(s.settlements).find((id) => s.settlements[id]!.siege)!;
    const settlements = { ...s.settlements, [sid]: { ...s.settlements[sid]!, owner: g! } };
    const war = { ...s, settlements, wars: [warKey(f!, g!)] };
    expect(resolveSieges(world, world.siege, war).state.settlements[sid]!.siege).not.toBeNull();
    const peace = { ...s, settlements: { ...settlements }, wars: [] };
    expect(resolveSieges(world, world.siege, peace).state.settlements[sid]!.siege).toBeNull();
  });
});

describe('a town’s order without its twenty lines', () => {
  /** The order a town's places of worship give, as it was added up before: ids sorted, one by one. */
  function worshipReference(st: SettlementState): { listed: number; order: number } {
    const r = world.religion;
    let listed = 0;
    let order = 0;
    for (const chain of Object.keys(st.buildings).sort()) {
      const b = world.buildings[chain];
      if (b?.category !== 'religion' || !b.requiresReligion) continue;
      const lv = b.levels[st.buildings[chain]! - 1];
      if (!lv) continue;
      let value = 0;
      for (const e of lv.effects) if (e.kind === 'orderBp') value += e.value;
      const share = st.religion[b.requiresReligion] ?? 0;
      listed += value;
      order += Math.trunc(
        (value * (r.worshipFollowerOrderPct * share - r.worshipOtherOrderPct * (10000 - share))) /
          (100 * 10000),
      );
    }
    return { listed, order };
  }

  /** The state with things that touch order: a conquest, a flood, a governor, a relic, a blessing. */
  function troubled(): GameState {
    const s = startOf(4);
    const settlements = { ...s.settlements };
    const chains = stableIds(world.buildings).filter((c) => world.buildings[c]!.requiresReligion);
    stableIds(settlements).forEach((id, i) => {
      const st = settlements[id]!;
      const temple = chains[i % chains.length]!;
      const second = chains[(i * 7 + 3) % chains.length]!;
      settlements[id] = {
        ...st,
        population: st.population * (1 + (i % 9)),
        taxRate: (i % 4) as 0 | 1 | 2 | 3,
        buildings: {
          ...st.buildings,
          ...(i % 2 ? { [temple]: 1 + (i % world.buildings[temple]!.levels.length) } : {}),
          ...(i % 3 ? { [second]: 1 } : {}),
        },
        ...(i % 5 === 0 ? { conquest: { turnsLeft: 3, totalTurns: 7, orderBp: 4001 } } : {}),
        ...(i % 7 === 0
          ? { flood: { turnsLeft: 2, totalTurns: 5, orderBp: 1003, growthBp: 501 } }
          : {}),
        ...(i % 6 === 0 ? { petrified: { turnsLeft: 4, orderBp: 5000 } } : {}),
        ...(i % 4 === 0
          ? { governorBonus: { orderBp: 700, incomeBp: 0, corruptionCutBp: 0 } }
          : {}),
        ...(i % 8 === 0 ? { holyOrderBp: -350 } : {}),
        ...(i % 9 === 0 ? { techBonus: { orderBp: 250, healthBp: 1200, distanceCutBp: 900 } } : {}),
        ...(i % 10 === 0 ? { wonderBonus: { orderBp: 600, healthBp: 300 } } : {}),
      };
    });
    const factions = { ...s.factions };
    stableIds(factions).forEach((f, i) => {
      factions[f] = {
        ...factions[f]!,
        standing: (i % 5) * 17 - 30,
        faithOrderBp: (i % 3) * 250 - 250,
        bankrupt: i % 4 === 0,
      };
    });
    return { ...s, settlements, factions };
  }

  it('is the total of the breakdown, and the sum of its lines', () => {
    const totals = new Set<number>();
    for (const s of [startOf(4), troubled()])
      for (const id of stableIds(s.settlements)) {
        const b = orderBreakdown(world, s.settlements, s.factions, id);
        const sum =
          b.base +
          b.garrison +
          b.buildings +
          b.worship +
          b.faith +
          b.tax +
          b.governor +
          b.standing +
          b.holy +
          b.church +
          b.wonders +
          b.petrified -
          (b.squalor + b.distance + b.culture + b.bankruptcy + b.conquest + b.flood);
        expect(b.total).toBe(Math.max(0, Math.min(20000, sum)));
        expect(orderTotal(world, s.settlements, s.factions, id)).toBe(b.total);
        expect(worshipOrderBp(world, s.settlements[id]!)).toEqual(
          worshipReference(s.settlements[id]!),
        );
        expect(b.worship).toBe(worshipReference(s.settlements[id]!).order);
        expect(b.squalor).toBe(townSqualorBp(world, s.settlements[id]!));
        totals.add(b.total);
      }
    expect(totals.size).toBeGreaterThan(50);
  });

  it('a breakdown belongs to whoever asked for it (the game window writes into it)', () => {
    const s = startOf(4);
    const id = stableIds(s.settlements)[0]!;
    const first = orderBreakdown(world, s.settlements, s.factions, id);
    first.holy = 123456;
    expect(orderBreakdown(world, s.settlements, s.factions, id).holy).not.toBe(123456);
  });

  it('a new place of worship counts at once', () => {
    const s = startOf(4);
    const chain = stableIds(world.buildings).find(
      (c) =>
        world.buildings[c]!.category === 'religion' &&
        world.buildings[c]!.levels[0]!.effects.some((e) => e.kind === 'orderBp'),
    )!;
    const id = stableIds(s.settlements).find((x) => !s.settlements[x]!.buildings[chain])!;
    const st = s.settlements[id]!;
    const before = worshipOrderBp(world, st);
    const built = { ...st, buildings: { ...st.buildings, [chain]: 1 } };
    expect(worshipOrderBp(world, built).listed).toBeGreaterThan(before.listed);
    expect(worshipOrderBp(world, built)).toEqual(worshipReference(built));
    expect(worshipOrderBp(world, st)).toEqual(before);
  });
});
