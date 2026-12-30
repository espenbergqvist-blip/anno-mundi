/**
 * Speed pass 5 (December 2026): the rules do less work for the same answers. Each test compares the
 * short way with the long one it replaced. (The test suite runs with `setVerifyCaches`, so every
 * remembered answer used on the way is worked out afresh and compared as well.)
 */
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import {
  aiSettingsFrom,
  courtSettingsFrom,
  diplomacySettingsFrom,
  militarySettingsFrom,
  playTurn,
} from '@anno/ai';
import {
  AGENT_ACTIONS,
  AGENT_KINDS,
  agentsOf,
  ambitionBonus,
  applyCommands,
  applyCommandsStep,
  applyFaithCommand,
  applyFaithRuling,
  armiesByTile,
  armiesOf,
  beginMovement,
  calmBpOf,
  clericTaskChance,
  clericTasks,
  clericWork,
  CommandSchema,
  contactsOf,
  convert,
  crisisBonus,
  effect,
  effectiveAttrs,
  enrolAgent,
  enrolAgents,
  FAITH_POLICIES,
  faithBonus,
  faithOf,
  faithPressure,
  faithsUnderPolicy,
  figureEffect,
  findPath,
  hashState,
  hostileZoc,
  hostileZocLazy,
  isAlive,
  majorityReligion,
  merchantTiles,
  moveArmy,
  movementOrder,
  neighbourPullBp,
  newCommandBatch,
  newGame,
  orderBreakdown,
  orderTotal,
  PATH_MAX,
  pilgrimPull,
  plainForm,
  realmFaith,
  realmShares,
  refreshFaith,
  refreshTechBonus,
  religionOf,
  resolveSieges,
  rollBp,
  rulingBonus,
  rulingPull,
  sameEntries,
  sameNumbers,
  seedRng,
  settlementsOf,
  setVerifyCaches,
  sitesAt,
  stableIds,
  STANCES,
  townFaithBonus,
  townSqualorBp,
  turnsForYears,
  warKey,
  worshipOrderBp,
  yearlyConversion,
  type AgentKind,
  type AgentState,
  type ArmyState,
  type Command,
  type GameState,
  type RngState,
  type SettlementState,
} from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

// (Whole registers are compared again and again: a busy computer needs more than five seconds.)
vi.setConfig({ testTimeout: 60_000 });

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

describe('the yearly change of faith with each main faith worked out once', () => {
  /** The pulls on a town as they were listed before: every neighbour and partner asked anew. */
  function pullsReference(s: GameState, id: string): { faith: string; bp: number }[] {
    const r = world.religion;
    const st = s.settlements[id]!;
    const out: { faith: string; bp: number }[] = [];
    for (const chain of Object.keys(st.buildings).sort()) {
      const b = world.buildings[chain];
      if (b?.category === 'religion' && b.requiresReligion)
        out.push({ faith: b.requiresReligion, bp: st.buildings[chain]! * r.worshipPerLevelBp });
    }
    const crown = religionOf(world, s, st.owner);
    const built = Math.trunc((effect(world, st, 'conversionBp') * r.buildingConversionPct) / 100);
    if (crown) out.push({ faith: crown, bp: built });
    for (const n of world.neighbours[id] ?? []) {
      const ns = s.settlements[n];
      if (!ns) continue;
      const faith = majorityReligion(ns.religion);
      const share = ns.religion[faith] ?? 0;
      out.push({ faith, bp: Math.trunc((neighbourPullBp(r, ns) * share) / 10000) });
    }
    const gov = st.governor ? s.characters[st.governor] : undefined;
    if (gov && crown && gov.deathYear === null)
      out.push({ faith: crown, bp: effectiveAttrs(world, gov).piety * r.governorPietyBp });
    for (const link of world.tradeLinks[id] ?? []) {
      const other = s.settlements[link.to];
      if (other && majorityReligion(other.religion) !== majorityReligion(st.religion))
        out.push({ faith: majorityReligion(other.religion), bp: r.tradeBp });
    }
    out.push(...pilgrimPull(world, s, id));
    for (const x of faithOf(s).figures)
      if (x.place === id && x.kind === 'preacher')
        out.push({ faith: x.faith, bp: figureEffect(world, x).value });
    out.push(...rulingPull(world, s, id).map(({ faith, bp }) => ({ faith, bp })));
    return out.filter((p) => p.bp > 0);
  }

  /** The new shares as they were found before: sums by faith, sorted, the first less the second. */
  function yearReference(s: GameState): Record<string, Record<string, number>> {
    const out: Record<string, Record<string, number>> = {};
    for (const id of stableIds(s.settlements)) {
      const by: Record<string, number> = {};
      for (const p of pullsReference(s, id)) by[p.faith] = (by[p.faith] ?? 0) + p.bp;
      const faiths = Object.keys(by)
        .sort()
        .sort((a, b) => by[b]! - by[a]! || (a < b ? -1 : 1));
      const top = faiths[0];
      const net = top
        ? Math.min(world.religion.maxYearBp, by[top]! - (by[faiths[1] ?? ''] ?? 0))
        : 0;
      const shares = s.settlements[id]!.religion;
      out[id] = top && net > 0 ? convert(shares, top, net) : { ...shares };
    }
    return out;
  }

  /** Mixed towns: two faiths exactly even, three faiths, one town with nobody's faith on record. */
  function mixed(seed: number): GameState {
    const s = startOf(seed);
    const faiths = [
      ...new Set(stableIds(world.factions).map((f) => world.factions[f]!.religion)),
      'judaism',
      'zz_faith',
    ].slice(0, 5);
    expect(faiths.length).toBe(5);
    const chains = stableIds(world.buildings).filter((c) => world.buildings[c]!.requiresReligion);
    const settlements = { ...s.settlements };
    stableIds(settlements).forEach((id, i) => {
      const [a, b, c] = [0, 1, 2].map((k) => faiths[(i * (seed + 1) + k * 2) % faiths.length]!);
      const religion: Record<string, number> =
        i === 5
          ? {}
          : i % 3 === 0
            ? { [b!]: 5000, [a!]: 5000 }
            : i % 3 === 1
              ? { [c!]: 1000, [a!]: 7500, [b!]: 1500 }
              : { [a!]: 10000 };
      const temple = chains[(i * 5) % chains.length]!;
      settlements[id] = {
        ...settlements[id]!,
        religion,
        ...(i % 4 === 0 ? { buildings: { ...settlements[id]!.buildings, [temple]: 2 } } : {}),
        ...(i % 6 === 0 ? { pilgrimCoin: 100 } : {}),
      };
    });
    const towns = stableIds(settlements);
    const figures: GameState['faith']['figures'] = [3, 4].map((k) => ({
      id: `fig_${k}`,
      kind: 'preacher' as const,
      name: 'Test',
      faith: faiths[k]!,
      place: towns[k * 3]!,
      stance: 'support' as const,
      sinceTurn: 0,
      untilTurn: 99,
    }));
    return { ...s, settlements, faith: { ...s.faith, figures } };
  }

  it('gives every town the same pulls, in the same order, and the same new shares', () => {
    let moved = 0;
    for (const seed of [1, 2, 3]) {
      let s = mixed(seed);
      for (let year = 0; year < 4; year++) {
        for (const id of stableIds(s.settlements))
          expect(faithPressure(world, s, id).map(({ faith, bp }) => ({ faith, bp }))).toEqual(
            pullsReference(s, id),
          );
        freeze(s.settlements);
        const want = yearReference(s);
        const next = yearlyConversion(world, s);
        for (const id of stableIds(s.settlements)) {
          expect(next.settlements[id]!.religion).toEqual(want[id]);
          if (next.settlements[id] !== s.settlements[id]) moved++;
        }
        // A new record each year, as before (what realms can reach is remembered by it).
        expect(next.settlements).not.toBe(s.settlements);
        s = next;
      }
    }
    expect(moved).toBeGreaterThan(200);
  });
});

describe('the lasting bonuses of a realm added up once', () => {
  it('two lists of numbers are the same when their texts were', () => {
    const list = fc.array(
      fc.tuple(fc.constantFrom('a', 'b', 'c', 'taxBp', 'orderBp'), fc.integer({ min: -3, max: 3 })),
      { maxLength: 4 },
    );
    fc.assert(
      fc.property(list, list, (x, y) => {
        const a = Object.fromEntries(x);
        const b = Object.fromEntries(y);
        expect(sameEntries(a, b)).toBe(JSON.stringify(a) === JSON.stringify(b));
        const sorted = (r: Record<string, number>) => Object.entries(r).sort();
        expect(sameNumbers(a, b)).toBe(JSON.stringify(sorted(a)) === JSON.stringify(sorted(b)));
      }),
      { numRuns: 500 },
    );
    expect(sameEntries({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(false);
    expect(sameNumbers({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(true);
  });

  /** Every town's bonus as it was added up before: all the owner's technologies for each town. */
  function bonusReference(s: GameState): Record<string, string | undefined> {
    const towns = townFaithBonus(world, s);
    const ruled = rulingBonus(world, s);
    const out: Record<string, string | undefined> = {};
    for (const id of stableIds(s.settlements)) {
      const owner = s.settlements[id]!.owner;
      const bonus: Record<string, number> = {};
      const add = (to: Record<string, number>, more: Record<string, number> = {}) => {
        for (const k of Object.keys(more).sort()) to[k] = (to[k] ?? 0) + more[k]!;
      };
      for (const t of s.factions[owner]?.techs ?? [])
        for (const e of world.technologies[t]?.effects ?? [])
          bonus[e.kind] = (bonus[e.kind] ?? 0) + e.value;
      const realm = ambitionBonus(world, s, owner);
      add(realm, crisisBonus(world, s, owner));
      add(realm, faithBonus(world, s, owner));
      add(bonus, realm);
      add(bonus, towns.get(id));
      add(bonus, ruled.get(id));
      out[id] = Object.keys(bonus).length ? JSON.stringify(bonus) : undefined;
    }
    return out;
  }

  /** Realms with technologies in different orders, orders of monks, church lands and policies. */
  function learned(): GameState {
    const s = startOf(6);
    const techs = stableIds(world.technologies);
    const factions = { ...s.factions };
    const realms: GameState['faith']['realms'] = { ...s.faith.realms };
    const ids = stableIds(s.factions);
    ids.forEach((f, i) => {
      const list = [0, 1, 2, 3, 4].map((k) => techs[(i * 3 + k * 5) % techs.length]!);
      factions[f] = { ...factions[f]!, techs: i % 4 === 3 ? [] : [...new Set(list)] };
      if (f === 'independent') return;
      realms[f] = {
        ...realmFaith(s, f),
        orders: i % 2 ? [world.religiousOrders[i % world.religiousOrders.length]!.id] : [],
        bishops: i % 3 === 0,
        policies: i % 2 ? { [world.factions[ids[(i + 1) % ids.length]!]!.religion]: 'taxed' } : {},
      };
    });
    const towns = stableIds(s.settlements);
    const figures = [2, 9].map((k) => ({
      id: `fig_${k}`,
      kind: k === 2 ? ('scholar' as const) : ('healer' as const),
      name: 'Test',
      faith: 'latin_christianity',
      place: towns[k]!,
      stance: 'support' as const,
      sinceTurn: 0,
      untilTurn: 99,
    }));
    return { ...s, factions, faith: { ...s.faith, realms, figures } };
  }

  it('every town gets what it got before, written in the same order', () => {
    const s = learned();
    freeze(s.settlements);
    const want = bonusReference(s);
    const next = refreshTechBonus(world, s);
    const kinds = new Set<string>();
    for (const id of stableIds(s.settlements)) {
      const got = next.settlements[id]!.techBonus;
      expect(got && JSON.stringify(got)).toBe(want[id]);
      if (want[id]) kinds.add(want[id]);
    }
    expect(kinds.size).toBeGreaterThan(4);
    // Nothing left to do: the very same state comes back, and no town is copied.
    expect(refreshTechBonus(world, next)).toBe(next);
    // (No two towns share one list: whoever changed one in place would change the other.)
    const lists = stableIds(next.settlements).flatMap((id) => {
      const list = next.settlements[id]!.techBonus;
      return list ? [list] : [];
    });
    expect(new Set(lists).size).toBe(lists.length);
  });

  it('a town that changes hands or a new technology rewrites those towns only', () => {
    const s = refreshTechBonus(world, learned());
    const [f, g] = stableIds(s.factions).filter(
      (x) => x !== 'independent' && settlementsOf(s.settlements, x).length > 1,
    );
    const town = settlementsOf(s.settlements, f!)[0]!;
    const taken = {
      ...s,
      settlements: { ...s.settlements, [town]: { ...s.settlements[town]!, owner: g! } },
    };
    const after = refreshTechBonus(world, taken);
    for (const id of stableIds(s.settlements))
      if (id !== town) expect(after.settlements[id]).toBe(s.settlements[id]);
    expect(JSON.stringify(after.settlements[town]!.techBonus)).toBe(bonusReference(taken)[town]);
    const extra = stableIds(world.technologies).find(
      (t) => world.technologies[t]!.effects?.length && !(s.factions[g!]!.techs ?? []).includes(t),
    )!;
    const wiser = {
      ...s,
      factions: {
        ...s.factions,
        [g!]: { ...s.factions[g!]!, techs: [...(s.factions[g!]!.techs ?? []), extra] },
      },
    };
    const spread = refreshTechBonus(world, wiser);
    const held = new Set(settlementsOf(s.settlements, g!));
    for (const id of stableIds(s.settlements)) {
      expect(spread.settlements[id] === s.settlements[id]).toBe(!held.has(id));
      const got = spread.settlements[id]!.techBonus;
      expect(got && JSON.stringify(got)).toBe(bonusReference(wiser)[id]);
    }
  });

  it('a list kept in another order is written anew, as before', () => {
    const s = refreshTechBonus(world, learned());
    const id = stableIds(s.settlements).find(
      (x) => Object.keys(s.settlements[x]!.techBonus ?? {}).length > 1,
    )!;
    const st = s.settlements[id]!;
    const turned = {
      ...s,
      settlements: {
        ...s.settlements,
        [id]: { ...st, techBonus: Object.fromEntries(Object.entries(st.techBonus!).reverse()) },
      },
    };
    const next = refreshTechBonus(world, turned);
    expect(JSON.stringify(next.settlements[id])).toBe(JSON.stringify(st));
  });
});

describe('what a religious order refreshes', () => {
  const q = world.faith;

  /** Every town's order from religious life as it was added up before, town by town. */
  function orderReference(s: GameState): Record<string, number | undefined> {
    const year = 1000 + Math.trunc(s.meta.turn / 2);
    const out: Record<string, number | undefined> = {};
    for (const id of stableIds(s.settlements)) {
      const st = s.settlements[id]!;
      let sum = 0;
      for (const site of sitesAt(world, id, year)) {
        const faith = religionOf(world, s, st.owner) ?? majorityReligion(st.religion);
        const whole = 100 - (s.faith.damage[site.id] ?? 0);
        if (site.faiths.includes(faith))
          sum += Math.trunc((site.rank * q.siteOrderBp * whole) / 100);
      }
      for (const x of s.faith.figures) {
        const e = figureEffect(world, x);
        if (x.place === id && e.kind === 'orderBp') sum += e.value;
      }
      for (const f of Object.keys(s.faith.realms))
        if (s.faith.realms[f]!.relicAt === id) sum += q.relicOrderBp;
      sum += calmBpOf(q, s.faith.calm[id], s.meta.turn);
      for (const m of s.faith.movements)
        if (m.towns[id]) sum += movementOrder(world, s, m, id) || 0;
      // Policy towards other faiths, and what is left of an old wrong (25 years; two turns each).
      const rf = s.faith.realms[st.owner];
      for (const faith of Object.keys({ ...rf?.policies, ...rf?.wronged })) {
        const share = st.religion[faith] ?? 0;
        if (!rf || !share || faith === religionOf(world, s, st.owner)) continue;
        const policy = rf.policies[faith] ?? 'tolerated';
        sum += Math.trunc((share * q.policyOrderBp[FAITH_POLICIES.indexOf(policy)]!) / 10000);
        const left = Math.max(0, (rf.wronged[faith] ?? 0) - s.meta.turn);
        const felt = Math.min(100, Math.trunc((left * 100) / (q.wrongYears * 2)));
        if (policy !== 'pressed') sum -= Math.trunc((share * q.wrongOrderBp * felt) / 1000000);
      }
      out[id] = sum || undefined;
    }
    return out;
  }

  /** Mixed towns under every kind of policy, a movement, figures, a relic, calm, a harmed site. */
  function divided(): GameState {
    const s = startOf(4);
    const ids = stableIds(s.settlements);
    const faiths = [...new Set(stableIds(world.factions).map((f) => world.factions[f]!.religion))];
    const settlements = { ...s.settlements };
    ids.forEach((id, i) => {
      const [a, b] = [faiths[i % faiths.length]!, faiths[(i * 3 + 1) % faiths.length]!];
      settlements[id] = {
        ...settlements[id]!,
        religion: a === b ? { [a]: 10000 } : { [a]: 6100, [b]: 3900 },
      };
    });
    const realms: GameState['faith']['realms'] = {};
    stableIds(s.factions).forEach((f, i) => {
      if (f === 'independent' || i % 3 === 2) return;
      const [x, y] = [faiths[i % faiths.length]!, faiths[(i + 2) % faiths.length]!];
      realms[f] = {
        ...realmFaith(s, f),
        policies: i % 2 ? { [y]: FAITH_POLICIES[i % 5]!, [x]: FAITH_POLICIES[(i * 3) % 5]! } : {},
        wronged: i % 4 ? { [faiths[(i + 1) % faiths.length]!]: s.meta.turn + 7 * i } : {},
        relicAt: i === 1 ? ids[4]! : null,
      };
    });
    const site = world.holySites.find((x) => settlements[x.settlement])!;
    const movement = world.movementDefs[0]!.id;
    const figures = [6, 7].map((k) => ({
      id: `fig_${k}`,
      kind: k === 6 ? ('mystic' as const) : ('reformer' as const),
      name: 'Test',
      faith: faiths[0]!,
      place: ids[k]!,
      stance: 'ignore' as const,
      sinceTurn: 0,
      untilTurn: 99,
    }));
    const faith = {
      ...s.faith,
      realms,
      figures,
      calm: { [ids[9]!]: [3, 4, 5] },
      damage: { [site.id]: 40 },
    };
    return beginMovement(
      beginMovement({ ...s, settlements, faith } as GameState, movement, ids[2]!, 60),
      world.movementDefs[1]!.id,
      ids[2]!,
      30,
    );
  }
  const orders = (s: GameState) =>
    Object.fromEntries(stableIds(s.settlements).map((id) => [id, s.settlements[id]!.holyOrderBp]));

  it('gives every town what it got before, and nothing twice', () => {
    const s = divided();
    freeze(s);
    const want = orderReference(s);
    expect(new Set(Object.values(want)).size).toBeGreaterThan(8);
    const next = refreshFaith(world, s);
    expect(orders(next)).toEqual(want);
    // Nothing left to do: the very same state, no copy.
    expect(refreshFaith(world, next)).toBe(next);
    // Who holds what is known without asking all the towns again.
    for (const f of stableIds(s.factions))
      expect(settlementsOf(next.settlements, f)).toBe(settlementsOf(s.settlements, f));
  });

  it('a new policy counts at once, and is forgotten at once when it is taken back', () => {
    let s = refreshFaith(world, divided());
    const f = stableIds(s.factions).find(
      (x) => s.faith.realms[x] && settlementsOf(s.settlements, x).length > 1,
    )!;
    const crown = religionOf(world, s, f)!;
    const other = realmShares(s, f).find((x) => x.faith !== crown)!.faith;
    const seen = new Set<string>();
    for (const choice of [
      'pressed',
      'tolerated',
      FAITH_POLICIES[0],
      FAITH_POLICIES[3],
      'tolerated',
    ]) {
      s = applyFaithRuling(world, s, {
        type: 'FaithRuling',
        factionId: f,
        ruling: 'policy',
        target: other,
        choice,
      }).state;
      expect(orders(s)).toEqual(orderReference(s));
      expect(faithsUnderPolicy(s.faith.realms[f]!)).toContain(other);
      seen.add(JSON.stringify(orders(s)));
    }
    expect(seen.size).toBeGreaterThan(3);
  });

  it('a rite of the monasteries wins every town as much as town by town', () => {
    const faith = world.faithForms.find((x) => x.form === 'monasteries')!.religion;
    const s0 = divided();
    const f = stableIds(s0.factions).find((x) => settlementsOf(s0.settlements, x).length > 2)!;
    const s: GameState = {
      ...s0,
      factions: { ...s0.factions, [f]: { ...s0.factions[f]!, religion: faith, treasury: 9999 } },
    };
    freeze(s.settlements);
    const held = settlementsOf(s.settlements, f);
    const done = applyFaithCommand(world, s, { type: 'FaithAction', factionId: f, action: 'rite' });
    expect(done.events).toContainEqual(expect.objectContaining({ type: 'FaithDone', good: true }));
    for (const id of stableIds(s.settlements)) {
      const was = s.settlements[id]!.religion;
      expect(done.state.settlements[id]!.religion).toEqual(
        held.includes(id) ? convert(was, faith, Math.trunc(q.endowConversionBp / 5)) : was,
      );
    }
    expect(settlementsOf(done.state.settlements, f)).toBe(held);
  });
});

describe('the agents’ orders in the batch’s own copies', () => {
  const YEARS = { birthYear: 970, lifespan: 70 };

  /**
   * A rich realm at war, with two agents for every action and one on the road of every kind; two
   * towns of the enemy's (one to be bribed, one with its governor in it), an army of his and agents;
   * and every order they can be given, mixed with those of a third realm that trains agents.
   */
  function busy(): { s: GameState; f: string; e: string; orders: Command[] } {
    const s = startOf(5);
    const onMap = (f: string): string[] =>
      [...settlementsOf(s.settlements, f)].filter((id) => world.settlementTile[id] !== undefined);
    const [f, e, g] = stableIds(s.factions).filter(
      (x) =>
        x !== 'independent' &&
        onMap(x).length > 2 &&
        stableIds(s.characters).some(
          (c) => s.characters[c]!.faction === x && isAlive(s.characters[c]!),
        ),
    ) as [string, string, string];
    const tileOf = (id: string): number => world.settlementTile[id]!;
    const home = onMap(f);
    const [bribed, watched] = onMap(e) as [string, string];
    const governor = stableIds(s.characters).find(
      (c) => s.characters[c]!.faction === e && isAlive(s.characters[c]!),
    )!;
    const agents: Record<string, AgentState> = { ...s.agents };
    const put = (id: string, kind: AgentKind, owner: string, at: number, skill: number): void => {
      agents[id] = { id, owner, kind, name: id, skill, tile: at, movement: 1800, ...YEARS };
    };
    const aim = (action: string, n: number): string => {
      if (action === 'bribeArmy') return 'army_before';
      if (action === 'bribeSettlement') return bribed;
      if (action === 'assassinate') return governor;
      return action === 'counter' || action === 'buyOut' ? `foe_${action}_${n}` : watched;
    };
    const orders: Command[] = [];
    for (const kind of AGENT_KINDS) {
      for (const action of AGENT_ACTIONS[kind])
        for (const n of [1, 2]) {
          const id = `${kind}_${action}_${n}`;
          put(id, kind, f, tileOf(action === 'bribeSettlement' ? bribed : watched) + 1, 4 * n);
          put(`foe_${action}_${n}`, kind, e, tileOf(watched), n);
          orders.push({
            type: 'AgentAction',
            factionId: f,
            agentId: id,
            action,
            targetId: aim(action, n),
            ...(action === 'sabotage' ? { chain: 'walls' } : {}),
          } as Command);
        }
      put(`${kind}_walks`, kind, f, tileOf(home[0]!), 2);
      const path = findPath(world, s, f, tileOf(home[0]!), tileOf(home[1]!), 20000, 100, false)!;
      orders.push({
        type: 'MoveAgent',
        factionId: f,
        agentId: `${kind}_walks`,
        path: path.tiles,
        onward: true,
      });
      for (const settlementId of [...home.slice(0, 2), ...onMap(g).slice(0, 2)])
        orders.push({
          type: 'RecruitAgent',
          factionId: s.settlements[settlementId]!.owner,
          settlementId,
          kind,
        });
    }
    for (const task of ['calm', 'spread', null, 'calm'] as const)
      orders.push({ type: 'SetAgentTask', factionId: f, agentId: 'cleric_walks', task });
    const schools = Object.fromEntries(
      AGENT_KINDS.map((k) => world.agents.recruitFrom[k])
        .filter(([chain]) => chain !== 'worship')
        .map(([chain, level]) => [chain, Math.max(2, level)]),
    );
    const built = (id: string, chains: Record<string, number>): SettlementState => {
      const st = s.settlements[id]!;
      return { ...st, buildings: { ...st.buildings, ...chains } };
    };
    const rich = (x: string) => ({ ...s.factions[x]!, treasury: 900000 });
    return {
      s: {
        ...s,
        wars: [...s.wars, warKey(f, e)].sort(),
        factions: { ...s.factions, [f]: rich(f), [g]: rich(g) },
        settlements: {
          ...s.settlements,
          ...Object.fromEntries([...home, ...onMap(g)].map((id) => [id, built(id, schools)])),
          [watched]: { ...built(watched, { walls: 2 }), governor },
        },
        armies: {
          ...s.armies,
          army_before: {
            id: 'army_before',
            owner: e,
            tile: tileOf(watched) + 1,
            units: [{ unit: stableIds(world.units)[0]!, men: 60, exp: 0 }],
            captain: { command: 1 },
            general: null,
            landed: false,
            movement: 0,
          },
        },
        agents,
      },
      f,
      e,
      // (Every kind of order after every other: a step of 7 through the list.)
      orders: orders.map((_, i) => orders[(i * 7) % orders.length]!),
    };
  }

  it('end as each order on a copy of its own, and leave what they began from alone', () => {
    const { s, f, e, orders } = busy();
    expect(orders.length % 7).not.toBe(0);
    freeze(s);
    const seen = new Set<string>();
    for (let seed = 1; seed <= 8; seed++) {
      const start: GameState = { ...s, rng: seedRng(seed) };
      const batch = newCommandBatch();
      let one = start;
      let each = start;
      const copies = { settlements: new Set(), factions: new Set(), agents: new Set() };
      let gone = 0;
      for (const cmd of orders) {
        const a = applyCommandsStep(world, one, [cmd], batch);
        const b = applyCommands(world, each, [cmd]);
        expect(a.events).toEqual(b.events);
        one = a.state;
        each = b.state;
        expect(JSON.stringify([one.rng, one.meta, one.factions, one.agents])).toBe(
          JSON.stringify([each.rng, each.meta, each.factions, each.agents]),
        );
        // Everything looked up on the way is worked out afresh and compared (verify mode).
        for (const x of [f, e]) {
          expect(agentsOf(one.agents, x)).toEqual(agentsOf(each.agents, x));
          expect(settlementsOf(one.settlements, x)).toEqual(settlementsOf(each.settlements, x));
        }
        merchantTiles(one.agents);
        expect(contactsOf(world, one, f)).toEqual(contactsOf(world, each, f));
        copies.settlements.add(one.settlements);
        copies.factions.add(one.factions);
        copies.agents.add(one.agents);
        const [done] = a.events;
        if (!done) seen.add(cmd.type);
        else if (done.type === 'AgentResult') {
          seen.add(`${done.action} ${done.success}`);
          if (done.agentLost) gone++;
          if (done.success && (done.action === 'counter' || done.action === 'buyOut')) gone++;
          if (done.agentLost) seen.add('an agent lost');
        } else seen.add('refused');
      }
      expect(hashState(one)).toBe(hashState(each));
      // One copy of each register for all of them, and one more for each agent who is gone.
      expect(copies.settlements.size).toBeLessThanOrEqual(2);
      expect(copies.factions.size).toBeLessThanOrEqual(2);
      expect(copies.agents.size).toBeLessThanOrEqual(2 + gone);
    }
    // Nothing was left untried: every order, both outcomes of the actions, and refusals.
    for (const what of [
      'RecruitAgent',
      'SetAgentTask',
      'MoveAgent',
      'refused',
      'an agent lost',
      ...AGENT_KINDS.flatMap((k) => AGENT_ACTIONS[k]).flatMap((x) => [`${x} true`, `${x} false`]),
    ])
      expect([...seen]).toContain(what);
  });

  it('those who finish their training together enter service as one after another', () => {
    const { s, f, e } = busy();
    freeze(s);
    const trained = [f, e].flatMap((owner) =>
      settlementsOf(s.settlements, owner)
        .filter((id) => world.settlementTile[id] !== undefined)
        .flatMap((settlementId, i) =>
          AGENT_KINDS.slice(i % 4).map((kind) => ({ owner, settlementId, kind })),
        ),
    );
    expect(trained.length).toBeGreaterThan(9);
    let one: GameState = s;
    const events = [];
    for (const t of trained) {
      const r = enrolAgent(world, one, t.owner, t.settlementId, t.kind);
      one = r.state;
      events.push(...r.events);
    }
    const all = enrolAgents(world, s, trained);
    expect(all.events).toEqual(events);
    expect(JSON.stringify(all.state)).toBe(JSON.stringify(one));
    expect(all.state.meta.nextAgentId).toBe(s.meta.nextAgentId + trained.length);
    expect(stableIds(all.state.agents)).toEqual(Object.keys(all.state.agents).sort());
    // Nobody trained: the very same state.
    expect(enrolAgents(world, s, []).state).toBe(s);
  });

  /** The clerics' step as it was: a copy of the agents, or of the towns, for every success. */
  function tasksReference(start: GameState, rngIn: RngState): { state: GameState; copies: number } {
    let s = start;
    let rng = rngIn;
    let copies = 0;
    for (const w of clericWork(world, start))
      for (const id of w.working) {
        const agent = s.agents[id]!;
        if (!agent.task) continue;
        const est = clericTaskChance(world, s, agent, w.town, agent.task);
        if ('reason' in est) continue;
        let success: boolean;
        [success, rng] = rollBp(rng, est.chance);
        if (!success) continue;
        if (agent.task === 'calm') {
          const turn = s.meta.turn;
          const before = s.faith.calm[w.town] ?? [];
          const after = [...before, turn + turnsForYears(world.faith.calmYears, s.meta.pacing)];
          const st = s.settlements[w.town]!;
          const more = calmBpOf(world.faith, after, turn) - calmBpOf(world.faith, before, turn);
          const eased = { ...st, holyOrderBp: (st.holyOrderBp ?? 0) + more };
          s = {
            ...s,
            settlements: { ...s.settlements, [w.town]: eased },
            faith: { ...s.faith, calm: { ...s.faith.calm, [w.town]: after } },
          };
          copies++;
        } else if (s.faith.movements.some((m) => m.towns[w.town] !== undefined)) {
          const movements = s.faith.movements.map((m) => {
            const { [w.town]: support, ...rest } = m.towns;
            if (support === undefined) return m;
            const left = support - world.faith.clericDebate;
            return { ...m, towns: left > 0 ? { ...rest, [w.town]: left } : rest };
          });
          s = { ...s, faith: { ...s.faith, movements } };
        }
        let gain: boolean;
        [gain, rng] = rollBp(rng, world.agents.skillGainBp);
        if (gain && agent.skill < 10) {
          s = { ...s, agents: { ...s.agents, [id]: { ...agent, skill: agent.skill + 1 } } };
          copies++;
        }
      }
    return { state: s, copies };
  }

  it('the clerics’ standing tasks share one copy of the towns and one of the agents', () => {
    const s0 = startOf(6);
    const agents: Record<string, AgentState> = { ...s0.agents };
    const settlements = { ...s0.settlements };
    let n = 0;
    for (const id of stableIds(s0.settlements)) {
      const st = s0.settlements[id]!;
      const at = world.settlementTile[id];
      const faith = religionOf(world, s0, st.owner);
      if (at === undefined || !faith || st.owner === 'independent') continue;
      const chain = stableIds(world.buildings).find(
        (b) =>
          world.buildings[b]!.category === 'religion' &&
          world.buildings[b]!.requiresReligion === faith,
      );
      settlements[id] = {
        ...st,
        religion: { [faith]: 10000 },
        buildings: { ...st.buildings, ...(chain ? { [chain]: 2 } : {}) },
      };
      for (let k = 0; k < 3; k++) {
        const cid = `cleric_${String(++n).padStart(4, '0')}`;
        agents[cid] = {
          id: cid,
          owner: st.owner,
          kind: 'cleric',
          name: cid,
          skill: 4 + k,
          tile: at,
          movement: 0,
          task: (n + k) % 3 ? 'calm' : 'spread',
          ...YEARS,
        };
      }
    }
    const town = clericWork(world, { ...s0, settlements, agents })[0]!.town;
    let s = { ...s0, settlements, agents } as GameState;
    s = beginMovement(s, world.movementDefs[0]!.id, town, 60);
    freeze(s);
    let most = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const want = tasksReference(s, seedRng(seed));
      const got = clericTasks(world, s, seedRng(seed));
      expect(JSON.stringify(got.state)).toBe(JSON.stringify(want.state));
      most = Math.max(most, want.copies);
      for (const f of stableIds(s.factions)) {
        expect(agentsOf(got.state.agents, f)).toEqual(agentsOf(s.agents, f));
        expect(settlementsOf(got.state.settlements, f)).toEqual(settlementsOf(s.settlements, f));
      }
    }
    expect(most).toBeGreaterThan(20);
    // Nobody has a task: the very same state.
    const idle = Object.fromEntries(
      stableIds(s.agents).map((id) => {
        const { task: _none, ...rest } = s.agents[id]!;
        void _none;
        return [id, rest];
      }),
    );
    const quiet: GameState = { ...s, agents: idle };
    expect(clericTasks(world, quiet, seedRng(1)).state).toBe(quiet);
  });
});

describe('a march with one copy of the armies', () => {
  /**
   * Every realm at war with the next one, and armies wherever they matter: beside and inside its
   * own towns and the enemy's, on the road, two on one square; some with an old order still in
   * force (a plan, or the wish to join a garrison).
   */
  function campaign(): GameState {
    const s = startOf(8);
    const armies: Record<string, ArmyState> = { ...s.armies };
    const settlements = { ...s.settlements };
    const wars = [...s.wars];
    const realms = stableIds(s.factions).filter(
      (f) => f !== 'independent' && settlementsOf(s.settlements, f).length > 1,
    );
    let n = 0;
    const put = (owner: string, tile: number, more: Partial<ArmyState> = {}): void => {
      const id = `army_t${String(++n).padStart(4, '0')}`;
      const general = null;
      const units = [{ unit: stableIds(world.units)[n % 3]!, men: 40 + n, exp: n % 4 }];
      const captain = { command: 1 + (n % 3) };
      armies[id] = {
        id,
        owner,
        tile,
        units,
        captain,
        general,
        landed: false,
        movement: 700 + 400 * (n % 5),
        ...more,
      };
    };
    realms.forEach((f, i) => {
      const next = realms[(i + 1) % realms.length]!;
      if (i % 2 === 0) wars.push(warKey(f, next));
      const own = settlementsOf(s.settlements, f).filter((id) => world.settlementTile[id]);
      own.slice(0, 5).forEach((id, k) => {
        const t = world.settlementTile[id]!;
        put(f, t + (k % 3), k % 2 ? { garrisonAt: own[0]! } : { plan: [t + 1, t + 2] });
        if (k === 1) put(f, t + 1);
        if (k === 2) put(next, t - 1);
        if (k === 3) put('independent', t + world.map!.cols);
        // Some towns hold no soldiers: no zone of control around them.
        if (k === 4) settlements[id] = { ...settlements[id]!, garrison: [] };
      });
    });
    return { ...s, settlements, armies, wars: [...new Set(wars)].sort() };
  }

  it('the zone of control asked square by square is the one marked around every enemy', () => {
    const s = campaign();
    const cols = world.map!.cols;
    let inside = 0;
    let outside = 0;
    for (const f of [...stableIds(s.factions), 'independent']) {
      const all = hostileZoc(world, s, f);
      const ways = [hostileZocLazy(world, s, f, true), hostileZocLazy(world, s, f)];
      const tiles = new Set<number>();
      for (const id of stableIds(s.armies))
        for (const dr of [-2, -1, 0, 1, 2])
          for (const dc of [-2, 0, 1]) tiles.add(s.armies[id]!.tile + dr * cols + dc);
      for (const t of tiles) {
        for (const zone of ways) expect(zone.has(t)).toBe(all.has(t));
        if (all.has(t)) inside++;
        else outside++;
      }
    }
    expect(inside).toBeGreaterThan(500);
    expect(outside).toBeGreaterThan(500);
  });

  it('ends as when the new order was first written into the state', () => {
    const s = campaign();
    freeze(s);
    /** What a march left different, as text: who is gone, and every army and town rewritten. */
    const changed = (after: GameState): string => {
      const out: unknown[] = [Object.keys(after)];
      for (const k of ['armies', 'settlements'] as const) {
        const now: Record<string, unknown> = after[k];
        out.push(Object.keys(s[k]).filter((id) => !(id in now)));
        for (const id of Object.keys(now)) if (now[id] !== s[k][id]) out.push(id, now[id]);
      }
      return JSON.stringify(out);
    };
    const ends: Record<string, number> = {};
    const spots = [...new Set(stableIds(s.armies).map((id) => s.armies[id]!.tile))];
    for (const f of stableIds(s.factions)) {
      const towns = settlementsOf(s.settlements, f).filter((id) => world.settlementTile[id]);
      const places = [...towns.slice(0, 3).map((id) => world.settlementTile[id]!), ...spots];
      for (const armyId of armiesOf(s.armies, f).slice(0, 6)) {
        const from = s.armies[armyId]!.tile;
        const near = places
          .filter((t) => t !== from)
          .sort((a, b) => Math.abs(a - from) - Math.abs(b - from) || a - b)
          .slice(0, 3);
        for (const goal of near) {
          const path = findPath(world, s, f, from, goal, 4000)?.tiles;
          if (!path) continue;
          for (const garrison of [false, true]) {
            const cmd: Command = {
              type: 'MoveArmy',
              factionId: f,
              armyId,
              path,
              ...(garrison ? { garrison } : {}),
            };
            const done = applyCommands(world, s, [cmd]);
            if (done.events.length) continue;
            const { garrisonAt: _old, ...army } = s.armies[armyId]!;
            void _old;
            const town = towns.find((id) => world.settlementTile[id] === goal);
            const ordered = garrison && town ? { ...army, garrisonAt: town } : army;
            const armies = { ...s.armies, [armyId]: ordered };
            const want = moveArmy(world, { ...s, armies }, armyId, path);
            expect(changed(done.state)).toBe(changed(want.state));
            expect({ ...done.state, armies: 0, settlements: 0 }).toEqual({
              ...s,
              armies: 0,
              settlements: 0,
            });
            // (Worked out afresh and compared as well: verify mode.)
            const at = done.state.armies[armyId]?.tile;
            if (at !== undefined) expect(armiesByTile(done.state.armies).get(at)).toContain(armyId);
            ends[want.stop] = (ends[want.stop] ?? 0) + 1;
          }
        }
      }
    }
    // Every way a march can end was tried.
    for (const stop of ['arrived', 'movement', 'zoc', 'contact', 'merged', 'garrisoned'])
      expect(ends[stop], stop).toBeGreaterThan(0);
  });
});

describe('a whole turn’s orders in one batch', () => {
  const settings = [
    aiSettingsFrom(data.balance),
    undefined,
    militarySettingsFrom(data.balance),
    courtSettingsFrom(data.balance),
    diplomacySettingsFrom(data.balance),
  ] as const;

  /**
   * The computer realms' own orders of six turns, from a state in which most realms are at war
   * and besiege each other, given once in one batch (each writes into the registers those before it
   * made) and once one at a time (each on copies of its own, as all orders used to be).
   */
  it('end where they end one at a time, and leave what they began from alone', () => {
    let s = startOf(9);
    const realms = stableIds(s.factions).filter((f) => f !== 'independent');
    const near = new Set<string>();
    for (const id of stableIds(s.settlements))
      for (const n of world.neighbours[id] ?? []) {
        const [a, b] = [s.settlements[id]!.owner, s.settlements[n]?.owner];
        if (b && a !== b && realms.includes(a) && realms.includes(b)) near.add(warKey(a, b));
      }
    s = { ...s, wars: [...near].sort().filter((_, i) => i % 3 !== 1) };
    expect(s.wars.length).toBeGreaterThan(10);
    const given: Record<string, number> = {};
    for (let turn = 0; turn < 6; turn++) {
      freeze(s);
      const before = hashState(s);
      const { log, state } = playTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], ...settings);
      const orders = log.filter((c) => c.type !== 'EndTurn');
      const batch = newCommandBatch();
      let one = s;
      let each = s;
      let copies = 0;
      for (const cmd of orders) {
        const was = one.settlements;
        const a = applyCommandsStep(world, one, [cmd], batch);
        const b = applyCommands(world, each, [cmd]);
        expect(a.events).toEqual(b.events);
        one = a.state;
        each = b.state;
        given[cmd.type] = (given[cmd.type] ?? 0) + 1;
        if (one.settlements !== was) copies++;
        // The one town or realm the order was about, and what is looked up by owner.
        const at = cmd as { settlementId?: string; factionId: string };
        if (at.settlementId)
          expect(one.settlements[at.settlementId]).toEqual(each.settlements[at.settlementId]);
        expect(one.factions[at.factionId]).toEqual(each.factions[at.factionId]);
        expect(settlementsOf(one.settlements, at.factionId)).toEqual(
          settlementsOf(each.settlements, at.factionId),
        );
      }
      expect(hashState(one)).toBe(hashState(each));
      expect(hashState(s)).toBe(before);
      // Far fewer copies of the towns than orders (only what takes a town or a faith's rites).
      expect(copies).toBeLessThan(10 + orders.length / 4);
      s = state;
    }
    for (const type of ['AttackSettlement', 'AttackArmy', 'MoveArmy', 'FormArmy', 'AssignGovernor'])
      expect(given[type], type).toBeGreaterThan(5);
    for (const type of ['QueueBuilding', 'RecruitUnit', 'RecruitAgent', 'MoveAgent', 'Sally'])
      expect(given[type], type).toBeGreaterThan(0);
  }, 240_000);
});

describe('the computer’s own orders without the form check', () => {
  const settings = [
    aiSettingsFrom(data.balance),
    undefined,
    militarySettingsFrom(data.balance),
    courtSettingsFrom(data.balance),
    diplomacySettingsFrom(data.balance),
  ] as const;
  const wayOf = (length: number) => Array.from({ length }, (_, i) => i);
  const id = fc.string({ minLength: 1, maxLength: 12 });
  const way = fc
    .oneof(fc.integer({ min: 0, max: 40 }), fc.constantFrom(PATH_MAX - 1, PATH_MAX, PATH_MAX + 1))
    .map(wayOf);

  /** Every kind of order that may go without, made of the parts the compiler asks for. */
  const order: fc.Arbitrary<Command> = fc.oneof(
    fc.record({
      type: fc.constant('QueueBuilding' as const),
      factionId: id,
      settlementId: id,
      chain: id,
    }),
    fc.record({
      type: fc.constant('RecruitUnit' as const),
      factionId: id,
      settlementId: id,
      unit: id,
    }),
    fc.record({
      type: fc.constant('RecruitAgent' as const),
      factionId: id,
      settlementId: id,
      kind: fc.constantFrom(...AGENT_KINDS),
    }),
    fc.record({
      type: fc.constant('AssignGovernor' as const),
      factionId: id,
      settlementId: id,
      characterId: fc.option(id, { nil: null }),
    }),
    fc.record({
      type: fc.constant('AttackSettlement' as const),
      factionId: id,
      armyId: id,
      settlementId: id,
      stance: fc.constantFrom(...STANCES),
      assault: fc.boolean(),
      onCapture: fc.constantFrom('occupy' as const, 'sack' as const, 'massacre' as const),
    }),
    fc.record({
      type: fc.constant('MoveArmy' as const),
      factionId: id,
      armyId: id,
      path: way,
    }),
    fc.record({
      type: fc.constant('MoveAgent' as const),
      factionId: id,
      agentId: id,
      path: way,
    }),
  );

  it('what goes without has the right form, whatever its parts are', () => {
    fc.assert(
      fc.property(order, (cmd) => {
        const right = CommandSchema.safeParse(cmd).success;
        if (plainForm(cmd)) expect(right).toBe(true);
        // Only the length of a way sends one of these orders to the check.
        else expect('path' in cmd && [0, PATH_MAX + 1].includes(cmd.path?.length ?? 1)).toBe(true);
      }),
      { numRuns: 600 },
    );
    const s = startOf(2);
    expect(plainForm({ type: 'EndTurn', playerId: 'p1' })).toBe(false);
    expect(
      plainForm({
        type: 'SetTaxRate',
        factionId: s.settlements[stableIds(s.settlements)[0]!]!.owner,
        settlementId: stableIds(s.settlements)[0]!,
        rate: 1,
      }),
    ).toBe(false);
  });

  it('a player’s orders are checked as ever, and a planner’s when they might be wrong', () => {
    const s = startOf(2);
    const faction = stableIds(s.factions).find((f) => f !== 'independent')!;
    const noTown = { type: 'QueueBuilding', factionId: faction, settlementId: '', chain: 'x' };
    const tooFar = { type: 'MoveArmy', factionId: faction, armyId: 'a', path: wayOf(PATH_MAX + 1) };
    const nowhere = { type: 'MoveArmy', factionId: faction, armyId: 'a', path: [] };
    const run = (cmd: object, made: boolean) =>
      applyCommandsStep(world, s, [cmd as Command], newCommandBatch(), made);
    const refused = (type: string) => [
      { type: 'CommandRejected', commandType: type, reason: 'malformed' },
    ];
    // While remembered answers are checked, a planner's malformed order is a fault of ours.
    expect(() => run(noTown, true)).toThrow('a planner made a malformed order');
    setVerifyCaches(false);
    try {
      expect(run(noTown, false).events).toEqual(refused('QueueBuilding'));
      for (const made of [false, true]) {
        expect(run(tooFar, made).events).toEqual(refused('MoveArmy'));
        expect(run(nowhere, made).events).toEqual(refused('MoveArmy'));
        expect(run({ type: 'Nonsense' }, made).events).toEqual(refused('Nonsense'));
      }
    } finally {
      setVerifyCaches(true);
    }
  });

  it('a turn of the computer realms comes out the same, with few orders left to check', () => {
    const s = startOf(6);
    const check = vi.spyOn(CommandSchema, 'safeParse');
    try {
      const all = playTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], ...settings);
      const checked = check.mock.calls.length;
      expect(checked).toBeGreaterThanOrEqual(all.log.length);
      check.mockClear();
      setVerifyCaches(false);
      const few = playTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], ...settings);
      expect(few.log).toEqual(all.log);
      expect(few.events).toEqual(all.events);
      expect(hashState(few.state)).toBe(hashState(all.state));
      // Those left are of the kinds that are always checked.
      expect(check.mock.calls.every(([cmd]) => !plainForm(cmd as Command))).toBe(true);
      expect(check.mock.calls.length).toBeLessThan(checked / 2);
    } finally {
      setVerifyCaches(true);
      check.mockRestore();
    }
  });
});
