import { describe, expect, it } from 'vitest';
import { attitude } from '../diplomacy/attitude.ts';
import { buildOptions, checkBuild } from '../economy/eligibility.ts';
import { effect, orderBreakdown, settlementIncomeYear } from '../economy/formulas.ts';
import type { MonumentState, SettlementState } from '../economy/state.ts';
import { needProgress } from '../events/ambitions.ts';
import { enrolAgent } from '../agents/agents.ts';
import { settlementsOf } from '../indexes.ts';
import { applyCombatCommand } from '../military/combat.ts';
import type { GameState } from '../state.ts';
import { processTurn } from '../turn.ts';
import { applyCommands } from '../turn.ts';
import { recruitCost, shipCutBp, type Command } from '../commands.ts';
import { monumentWorld, rules, testGame, testMonument, testWorld } from '../testing/fixtures.ts';
import {
  advanceMonuments,
  checkMonument,
  landmarkCredit,
  monumentCap,
  monumentCost,
  monumentEffects,
  monumentFromYear,
  monumentPrestige,
  monumentReach,
  monumentShares,
  monumentUpkeepYear,
  refreshMonuments,
  repairCost,
  stageCost,
  takenMonument,
} from './monuments.ts';

const END: Command = { type: 'EndTurn', playerId: 'p1' };
const work = (settlementId: string, action: 'build' | 'repair' | 'undo'): Command => ({
  type: 'WorkOnMonument',
  factionId: 'alpha',
  settlementId,
  action,
});
const rich = (s: GameState, coin = 1_000_000): GameState => ({
  ...s,
  factions: { ...s.factions, alpha: { ...s.factions['alpha']!, treasury: coin } },
});
const town = (s: GameState, id: string, o: Partial<SettlementState>): GameState => ({
  ...s,
  settlements: { ...s.settlements, [id]: { ...s.settlements[id]!, ...o } },
});
const standing = (s: GameState, id: string, monument: MonumentState) => town(s, id, { monument });

describe('monuments: price and time', () => {
  const m = testMonument('aa');
  const world = monumentWorld([
    m,
    testMonument('bb', { rank: 'local' }),
    testMonument('dd', { rank: 'realm' }),
  ]);
  it('has fixed prices by rank; a local one costs less in a town that was small in 1000', () => {
    expect(monumentCost(world, m)).toBe(105_000); // size 3: 70% of 150,000
    expect(monumentCost(world, world.monumentAt['bb']!)).toBe(67_500); // size 2: 45%
    expect(monumentCost(world, world.monumentAt['dd']!)).toBe(1_000_000);
  });
  it('is paid stage by stage: 25, 45 and 30 percent, and a repair costs a quarter', () => {
    expect([1, 2, 3].map((i) => stageCost(world, m, i))).toEqual([26_250, 47_250, 31_500]);
    expect(repairCost(world, m, 1)).toBe(6_562);
    expect(repairCost(world, m, 3)).toBe(26_250);
  });
  it('can be begun 25 years early, or 45 before a lone finishing year; an old one at any time', () => {
    expect(monumentFromYear(world, testMonument('aa', { begun: 1163 }))).toBe(1138);
    expect(monumentFromYear(world, testMonument('aa', { begun: null, finished: 1157 }))).toBe(1112);
    expect(monumentFromYear(world, testMonument('aa', { standing: true }))).toBeNull();
  });
});

describe('monuments: building', () => {
  const world = monumentWorld([testMonument('aa'), testMonument('bb')]);
  it('pays for a stage at once, builds it over its years and tells of it', () => {
    let s = rich(testGame(world));
    const r = applyCommands(world, s, [work('aa', 'build')]);
    s = r.state;
    expect(r.events).toEqual([]);
    expect(s.factions['alpha']!.treasury).toBe(1_000_000 - 26_250);
    // Three years at two turns a year.
    expect(s.settlements['aa']!.monument).toMatchObject({ stage: 0, works: { turnsLeft: 6 } });
    const seen: string[] = [];
    for (let i = 0; i < 6; i++) {
      const t = processTurn(world, s, [END], s.rng);
      s = t.state;
      for (const e of t.events) if (e.type.startsWith('Monument')) seen.push(e.type);
    }
    expect(seen).toEqual(['MonumentBegun', 'MonumentStage']);
    expect(s.settlements['aa']!.monument).toEqual({ stage: 1 });
    // 15% of 1,000 bp of order.
    expect(s.settlements['aa']!.wonderBonus).toEqual({ orderBp: 150 });
  });
  it('leaves the ordinary building queue alone', () => {
    const s = applyCommands(world, rich(testGame(world)), [
      work('aa', 'build'),
      { type: 'QueueBuilding', factionId: 'alpha', settlementId: 'aa', chain: 'barracks' },
    ]).state;
    const after = processTurn(world, s, [END], s.rng).state;
    expect(after.settlements['aa']!.buildQueue[0]?.turnsLeft ?? 0).toBeLessThan(
      s.settlements['aa']!.buildQueue[0]!.turnsLeft,
    );
    expect(after.settlements['aa']!.monument!.works!.turnsLeft).toBe(5);
  });
  it('lets a realm work on several at once, each paid for and each moving on', () => {
    const start = rich(testGame(world));
    const a = checkMonument(world, start, 'aa', 'build');
    const b = checkMonument(world, start, 'bb', 'build');
    const r = applyCommands(world, start, [work('aa', 'build'), work('bb', 'build')]);
    expect(r.events.filter((e) => e.type === 'CommandRejected')).toEqual([]);
    expect(start.factions['alpha']!.treasury - r.state.factions['alpha']!.treasury).toBe(
      a.cost + b.cost,
    );
    const before = ['aa', 'bb'].map((id) => r.state.settlements[id]!.monument!.works!.turnsLeft);
    const after = processTurn(world, r.state, [END], r.state.rng).state;
    expect(['aa', 'bb'].map((id) => after.settlements[id]!.monument!.works!.turnsLeft)).toEqual(
      before.map((n) => n - 1),
    );
    // One order for the same town is still enough.
    expect(checkMonument(world, r.state, 'aa', 'build')).toMatchObject({ reason: 'working' });
  });
  it('gives the coin back only in the turn the order was given', () => {
    const start = rich(testGame(world));
    const begun = applyCommands(world, start, [work('aa', 'build')]).state;
    const undone = applyCommands(world, begun, [work('aa', 'undo')]).state;
    expect(undone.factions['alpha']!.treasury).toBe(1_000_000);
    expect(undone.settlements['aa']!.monument).toBeUndefined();
    const later = processTurn(world, begun, [END], begun.rng).state;
    expect(applyCommands(world, later, [work('aa', 'undo')]).events[0]).toMatchObject({
      type: 'CommandRejected',
    });
  });
  it('stops for a siege and a riot, and goes on afterwards', () => {
    const s = applyCommands(world, rich(testGame(world)), [work('aa', 'build')]).state;
    const copy = () => ({ ...s.settlements, aa: { ...s.settlements['aa']! } });
    const left = (x: Record<string, SettlementState>) => x['aa']!.monument!.works!.turnsLeft;
    const rioting = copy();
    rioting['aa']!.rioting = true;
    advanceMonuments(world, rioting, 5);
    expect(left(rioting)).toBe(6);
    const besieged = copy();
    besieged['aa']!.siege = { armyId: 'x', by: 'beta', suppliesLeft: 3, equipment: 0 };
    advanceMonuments(world, besieged, 5);
    expect(left(besieged)).toBe(6);
    besieged['aa']!.siege = null;
    advanceMonuments(world, besieged, 6);
    expect(left(besieged)).toBe(5);
  });
  it('says what is missing: the year, a technology, coin, a fitting faith or culture', () => {
    const w = monumentWorld([
      testMonument('aa', { begun: 1300 }),
      testMonument('bb', { requiresTech: 'cannon' }),
      testMonument('dd', { faiths: ['buddhism'] }),
    ]);
    const s = rich(testGame(w));
    expect(checkMonument(w, s, 'aa', 'build')).toMatchObject({ ok: false, reason: 'year' });
    expect(checkMonument(w, s, 'bb', 'build')).toMatchObject({ ok: false, reason: 'tech' });
    expect(checkMonument(w, s, 'cc', 'build')).toMatchObject({ ok: false, reason: 'none' });
    // The town's own culture fits its holder's (beta), so its people may build it all the same…
    expect(checkMonument(w, s, 'dd', 'build')).toMatchObject({ ok: true });
    // …but a holder of another culture and faith may not.
    const taken = town(s, 'dd', { owner: 'alpha' });
    expect(checkMonument(w, taken, 'dd', 'build')).toMatchObject({ ok: false, reason: 'fit' });
    const poor = rich(testGame(world), 26_249);
    expect(applyCommands(world, poor, [work('aa', 'build')]).events[0]).toMatchObject({
      reason: 'not enough coin',
    });
  });
});

describe('monuments: effects', () => {
  it('grow with the stages: 15, 40 and 100 percent; a second effect is weaker', () => {
    const m = testMonument('aa', { effects: { main: 'orderBp', minor: 'tradeBp' } });
    const w = monumentWorld([m]);
    const at = (stage: number) => monumentEffects(w, m, stage).map((e) => e.home);
    expect(at(0)).toEqual([]);
    expect(at(1)).toEqual([150, 360]);
    expect(at(2)).toEqual([400, 960]);
    expect(at(3)).toEqual([1000, 2400]);
  });
  it('reach the town, the towns around, or the whole realm', () => {
    for (const [rank, expected] of [
      ['local', { aa: { orderBp: 1000 } }],
      ['regional', { aa: { orderBp: 1000 }, bb: { orderBp: 300 } }],
      ['realm', { aa: { orderBp: 1000 }, bb: { orderBp: 200 } }],
    ] as const) {
      const w = monumentWorld([testMonument('aa', { rank })]);
      const s = refreshMonuments(w, standing(testGame(w), 'aa', { stage: 3 }));
      const got: Record<string, unknown> = {};
      for (const id of w.settlementIds)
        if (s.settlements[id]!.wonderBonus) got[id] = s.settlements[id]!.wonderBonus;
      expect(got).toEqual(expected);
    }
  });
  it('do not stack without limit', () => {
    const w = monumentWorld([
      testMonument('aa', { rank: 'realm' }),
      testMonument('bb', { rank: 'realm' }),
    ]);
    const cap = monumentCap(w, 'orderBp');
    expect(cap).toBe(1500);
    let s = standing(testGame(w), 'aa', { stage: 3 });
    s = refreshMonuments(w, standing(s, 'bb', { stage: 3 }));
    expect(s.settlements['aa']!.wonderBonus).toEqual({ orderBp: 1200 });
    const strong = {
      ...w,
      monumentRules: { ...w.monumentRules!, effects: { orderBp: [1400, 0, 0, 1000] as const } },
    };
    expect(refreshMonuments(strong, s).settlements['aa']!.wonderBonus).toEqual({ orderBp: 2100 });
  });
  it('show as a line of their own in public order, and count in the total', () => {
    const w = monumentWorld([testMonument('aa')]);
    const bare = testGame(w);
    const s = refreshMonuments(w, standing(bare, 'aa', { stage: 3 }));
    const before = orderBreakdown(w, bare.settlements, bare.factions, 'aa');
    const after = orderBreakdown(w, s.settlements, s.factions, 'aa');
    expect(after.wonders).toBe(1000);
    expect(after.buildings).toBe(before.buildings);
    expect(after.total - before.total).toBe(1000);
  });
  it('bring coin from visitors, skilled agents, cheaper buildings, ships and soldiers', () => {
    const kinds = [
      'pilgrimCoin',
      'agentSkill',
      'buildCostBp',
      'shipCostBp',
      'armyUpkeepBp',
    ] as const;
    for (const main of kinds) {
      const w = monumentWorld([testMonument('aa', { effects: { main, minor: null } })]);
      const bare = testGame(w);
      const s = refreshMonuments(w, standing(bare, 'aa', { stage: 3 }));
      const a = bare.settlements['aa']!;
      const b = s.settlements['aa']!;
      if (main === 'pilgrimCoin') {
        const net = (x: GameState) => settlementIncomeYear(w, x.settlements, 'aa').net;
        expect(net(s) - net(bare)).toBe(6000);
      } else if (main === 'agentSkill') {
        const skill = (x: GameState) =>
          enrolAgent(w, x, 'alpha', 'aa', 'merchant').state.agents['agent_1']!.skill;
        expect(skill(s) - skill(bare)).toBe(2);
      } else if (main === 'buildCostBp') {
        const cost = (st: SettlementState) => {
          const c = checkBuild(w, st, 'aa', 'barracks', 2);
          return c.ok ? c.cost : 0;
        };
        expect(cost(b)).toBe(cost(a) - Math.trunc((cost(a) * 2000) / 10000));
      } else if (main === 'shipCostBp') {
        const ship = w.units['lw_ship']!;
        expect(shipCutBp(w, b, ship)).toBe(3000);
        expect(shipCutBp(w, b, w.units['lw_levy']!)).toBe(0);
        expect(recruitCost(w, s, 'alpha', 500, 3000)).toBe(350);
      } else expect(effect(w, b, 'armyUpkeepBp')).toBe(4000);
    }
  });
  it('win goodwill among the other realms, up to a ceiling', () => {
    const effects = { main: 'prestige', minor: null } as const;
    const w = monumentWorld([
      testMonument('aa', { rank: 'realm', effects }),
      testMonument('bb', { rank: 'realm', effects }),
    ]);
    const bare = testGame(w);
    const one = refreshMonuments(w, standing(bare, 'aa', { stage: 3 }));
    expect(monumentPrestige(w, one.settlements, 'alpha')).toBe(10);
    expect(attitude(w, one, 'beta', 'alpha').parts).toContainEqual({ key: 'monuments', value: 10 });
    expect(attitude(w, bare, 'beta', 'alpha').parts.some((p) => p.key === 'monuments')).toBe(false);
    const two = refreshMonuments(w, standing(one, 'bb', { stage: 3 }));
    expect(monumentPrestige(w, two.settlements, 'alpha')).toBe(15);
  });
  it('cost a yearly upkeep that grows with the stages', () => {
    const w = monumentWorld([testMonument('aa', { rank: 'realm' })]);
    const st = testGame(w).settlements['aa']!;
    const at = (monument: MonumentState) => monumentUpkeepYear(w, 'aa', { ...st, monument });
    expect([1, 2, 3].map((stage) => at({ stage: stage as 1 }))).toEqual([600, 1600, 4000]);
    expect(at({ stage: 3, damaged: true })).toBe(0);
  });
  it('lend walls only to towns that have walls', () => {
    const w = monumentWorld([
      testMonument('aa', { rank: 'regional', effects: { main: 'wallLevel', minor: null } }),
    ]);
    const s = standing(testGame(w), 'aa', { stage: 3 });
    expect(refreshMonuments(w, s).settlements['bb']!.wonderBonus).toBeUndefined();
    const b = s.settlements['bb']!;
    const walled = town(s, 'bb', { buildings: { ...b.buildings, walls: 1 } });
    expect(refreshMonuments(w, walled).settlements['bb']!.wonderBonus).toEqual({ wallLevel: 1 });
  });
});

describe('monuments: whom they reach', () => {
  const m = testMonument('aa', { rank: 'regional' });
  const w = monumentWorld([m]);
  const s = standing(testGame(w), 'aa', { stage: 3 });
  const reach = (x: GameState, world = w) => monumentReach(world, x.settlements, m);

  it('the towns the holder has near by; a town won or lost counts at once', () => {
    expect(reach(s)).toEqual(['bb']);
    const won = town(s, 'cc', { owner: 'alpha' });
    expect(reach(won)).toEqual(['bb', 'cc']);
    expect(refreshMonuments(w, won).settlements['cc']!.wonderBonus).toEqual({ orderBp: 300 });
    const lost = town(won, 'bb', { owner: 'beta' });
    expect(reach(lost)).toEqual(['cc']);
    expect(refreshMonuments(w, lost).settlements['bb']!.wonderBonus).toBeUndefined();
    // The old states still have their own answers.
    expect(reach(won)).toEqual(['bb', 'cc']);
    expect(reach(s)).toEqual(['bb']);
  });
  it('the town of the monument itself changes hands: the new holder’s towns', () => {
    const taken = town(s, 'aa', { owner: 'beta' });
    expect(reach(taken)).toEqual(['dd']);
    const near = town(taken, 'bb', { owner: 'beta' });
    expect(reach(near)).toEqual(['bb', 'dd']);
    expect(reach(town(s, 'aa', { owner: 'independent' }))).toEqual([]);
  });
  it('what one gives is kept until something it depends on changes (speed pass 5)', () => {
    const both = monumentWorld([
      testMonument('aa', {
        rank: 'regional',
        faiths: ['latin_christianity'],
        effects: { main: 'conversionBp', minor: 'orderBp' },
      }),
      testMonument('dd', { rank: 'regional' }),
    ]);
    const start = standing(standing(testGame(both), 'aa', { stage: 3 }), 'dd', { stage: 3 });
    const of = (x: GameState, id: string, world = both) =>
      monumentShares(world, x).filter((e) => e.monument === both.monumentAt[id]!.id);
    const same = (x: readonly object[], y: readonly object[]) =>
      x.length === y.length && x.every((e, i) => e === y[i]);
    const text = (x: readonly { settlement: string; kind: string; value: number }[]) =>
      x.map((e) => `${e.settlement} ${e.kind} ${e.value}`);
    const [aa, dd] = [of(start, 'aa'), of(start, 'dd')];
    expect(aa.map((e) => e.settlement)).toEqual(['aa', 'bb', 'aa', 'bb']);
    // Nobody's towns changed: the very same shares.
    expect(same(of(town(start, 'bb', { population: 9999 }), 'aa'), aa)).toBe(true);
    // A town won: only the monuments of the realm that has it now, and of the one that lost it.
    const won = town(start, 'cc', { owner: 'alpha' });
    const more = of(won, 'aa');
    expect(more.map((e) => e.settlement)).toEqual(['aa', 'bb', 'cc', 'aa', 'bb', 'cc']);
    expect(text(of(won, 'dd'))).toEqual(text(dd));
    expect(text(of(start, 'aa'))).toEqual(text(aa));
    // Another stage, another faith, harm, and other rules.
    const less = of(standing(start, 'aa', { stage: 1 }), 'aa');
    expect(less.every((e, i) => e.value < aa[i]!.value)).toBe(true);
    const other = {
      ...start,
      factions: {
        ...start.factions,
        alpha: { ...start.factions['alpha']!, religion: 'sunni_islam' },
      },
    };
    expect(of(other, 'aa').map((e) => e.kind)).toEqual(['orderBp', 'orderBp']);
    expect(of(standing(start, 'aa', { stage: 3, damaged: true }), 'aa')).toEqual([]);
    const near = { ...both, monumentRules: { ...both.monumentRules!, reachSteps: [0, 0, 0] } };
    expect(of(start, 'aa', near).map((e) => e.settlement)).toEqual(['aa', 'aa']);
    expect(text(of(start, 'aa'))).toEqual(text(aa));
  });
  it('a town taken by storm: at once for both realms, and the others keep theirs', () => {
    const effects = { main: 'orderBp', minor: null } as const;
    const both = monumentWorld([
      testMonument('aa', { rank: 'realm', effects }),
      testMonument('bb', { rank: 'realm', effects }),
    ]);
    let x = standing(standing(testGame(both), 'aa', { stage: 3 }), 'bb', { stage: 3 });
    x = refreshMonuments(both, x);
    expect(x.settlements['aa']!.wonderBonus).toEqual({ orderBp: 1200 });
    // An army of the neighbours beside an empty town with a monument.
    const spot = both.settlementTile['bb']! + 1;
    x = {
      ...town(x, 'bb', { garrison: [], buildings: {} }),
      wars: ['alpha|beta'],
      armies: {
        army_1: {
          id: 'army_1',
          owner: 'beta',
          tile: spot,
          units: [{ unit: 'lw_levy', men: 500, exp: 0 }],
          captain: { command: 5 },
          general: null,
          landed: false,
          movement: 5000,
        },
      },
    };
    const lists = settlementsOf(x.settlements, 'independent');
    const done = applyCombatCommand(both, both.siege, x, {
      type: 'AttackSettlement',
      factionId: 'beta',
      armyId: 'army_1',
      settlementId: 'bb',
      stance: 'balanced',
      onCapture: 'occupy',
      assault: true,
    });
    expect(done.events.map((e) => e.type)).toEqual(['SettlementCaptured', 'MonumentTaken']);
    const now = done.state.settlements;
    expect(now['bb']!.owner).toBe('beta');
    expect(now['aa']!.wonderBonus).toEqual({ orderBp: 1000 });
    expect(now['bb']!.wonderBonus).toEqual({ orderBp: 1000 });
    expect(now['dd']!.wonderBonus).toEqual({ orderBp: 200 });
    expect(settlementsOf(now, 'independent')).toBe(lists);
    expect(refreshMonuments(both, done.state)).toBe(done.state);
  });
  it('a refresh that changes nothing hands back the state it was given', () => {
    const done = refreshMonuments(w, s);
    expect(done).not.toBe(s);
    expect(refreshMonuments(w, done)).toBe(done);
    // A bonus kept in another order is the same bonus.
    const two = monumentWorld([
      testMonument('aa', { effects: { main: 'orderBp', minor: 'healthBp' } }),
    ]);
    const full = refreshMonuments(two, s);
    const kept = full.settlements['aa']!.wonderBonus!;
    expect(Object.keys(kept)).toEqual(['healthBp', 'orderBp']);
    const turned = town(full, 'aa', {
      wonderBonus: Object.fromEntries(Object.entries(kept).reverse()),
    });
    expect(refreshMonuments(two, turned)).toBe(turned);
  });
});

describe('monuments: conquest and faith', () => {
  it('a sack damages what stands and stops the work; an occupation leaves it whole', () => {
    const w = monumentWorld([testMonument('aa')]);
    const st = {
      ...testGame(w).settlements['aa']!,
      monument: {
        stage: 2 as const,
        works: { kind: 'build' as const, by: 'alpha', turnsLeft: 3, total: 8, cost: 5, since: 0 },
      },
    };
    expect(takenMonument(st, false)).toEqual({ stage: 2 });
    expect(takenMonument(st, true)).toEqual({ stage: 2, damaged: true });
    expect(takenMonument({ ...st, monument: { ...st.monument, stage: 0 } }, true)).toBeUndefined();
  });
  it('a damaged monument does nothing until it is repaired for a quarter of its price', () => {
    const w = monumentWorld([testMonument('aa')]);
    let s = rich(standing(testGame(w), 'aa', { stage: 3, damaged: true }));
    expect(refreshMonuments(w, s).settlements['aa']!.wonderBonus).toBeUndefined();
    expect(checkMonument(w, s, 'aa', 'build')).toMatchObject({ ok: false, reason: 'damaged' });
    s = applyCommands(w, s, [work('aa', 'repair')]).state;
    expect(s.factions['alpha']!.treasury).toBe(1_000_000 - 26_250);
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      const t = processTurn(w, s, [END], s.rng);
      s = t.state;
      for (const e of t.events) if (e.type === 'MonumentRepaired') seen.push(e.type);
    }
    expect(seen).toEqual(['MonumentRepaired']);
    expect(s.settlements['aa']!.monument).toEqual({ stage: 3 });
    expect(s.settlements['aa']!.wonderBonus).toEqual({ orderBp: 1000 });
  });
  it('work paid by the former holder is lost when the town changes hands, its stages are not', () => {
    const w = monumentWorld([testMonument('aa')]);
    let s = rich(standing(testGame(w), 'aa', { stage: 1 }));
    s = applyCommands(w, s, [work('aa', 'build')]).state;
    s = processTurn(w, town(s, 'aa', { owner: 'beta' }), [END], s.rng).state;
    expect(s.settlements['aa']!.monument).toEqual({ stage: 1 });
  });
  it('rests its religious part under another faith; the rest still works', () => {
    const w = monumentWorld([
      testMonument('aa', {
        faiths: ['latin_christianity'],
        effects: { main: 'conversionBp', minor: 'orderBp' },
      }),
    ]);
    const s = standing(testGame(w), 'aa', { stage: 3 });
    const kinds = (x: GameState) => monumentShares(w, x).map((e) => e.kind);
    expect(kinds(s)).toEqual(['conversionBp', 'orderBp']);
    expect(kinds(town(s, 'aa', { owner: 'beta' }))).toEqual(['orderBp']);
  });
});

describe('monuments and the old realm landmarks', () => {
  const landmark = Object.values(testWorld().buildings).find((b) => b.requiresFaction)!;
  // The landmark of a real realm, given to the test realm.
  const mine = { ...landmark, requiresFaction: 'alpha' };
  const base = testWorld();
  const buildings = Object.values(base.buildings).map((b) => (b.id === mine.id ? mine : b));
  const with_ = (monuments: ReturnType<typeof testMonument>[]) =>
    testWorld(rules, {
      buildings,
      monuments,
      monumentRules: monumentWorld([]).monumentRules!,
    });
  it('the monument takes the landmark’s place in the building list', () => {
    const lists = (w: ReturnType<typeof testWorld>) =>
      buildOptions(w, testGame(w).settlements['aa']!, 'aa', 2).some((o) => o.chain === mine.id);
    expect(lists(with_([]))).toBe(true);
    expect(lists(with_([testMonument('aa', { replaces: mine.id })]))).toBe(false);
  });
  it('a landmark already built stays and is taken off the price once', () => {
    const w = with_([testMonument('aa', { replaces: mine.id })]);
    const m = w.monuments[0]!;
    const s0 = testGame(w);
    const b = s0.settlements['bb']!;
    let s = rich(town(s0, 'bb', { buildings: { ...b.buildings, [mine.id]: 1 } }));
    const credit = landmarkCredit(w, s.settlements, m, 'alpha');
    expect(credit).toBeGreaterThan(0);
    s = applyCommands(w, s, [work('aa', 'build')]).state;
    expect(s.factions['alpha']!.treasury).toBe(1_000_000 - (26_250 - credit));
    expect(s.settlements['bb']!.buildings[mine.id]).toBe(1);
    expect(landmarkCredit(w, s.settlements, m, 'alpha')).toBe(0);
    // Taking the order back gives the credit back too.
    s = applyCommands(w, s, [work('aa', 'undo')]).state;
    expect(landmarkCredit(w, s.settlements, m, 'alpha')).toBe(credit);
  });
  it('one new stage counts as the landmark for the realm’s ambitions', () => {
    const w = with_([testMonument('aa', { replaces: mine.id, standing: true })]);
    const need = { kind: 'building', chain: mine.id, level: 1, count: 1 } as const;
    const s = testGame(w);
    expect(s.settlements['aa']!.monument).toEqual({ stage: 1 });
    expect(needProgress(w, s, 'alpha', need).have).toBe(0);
    expect(needProgress(w, standing(s, 'aa', { stage: 2 }), 'alpha', need).have).toBe(1);
  });
});
