import { turnsForYears } from '../calendar.ts';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Command } from '../commands.ts';
import { MAP_COLS } from '../data/mapFormat.ts';
import { tradeLinks } from '../economy/formulas.ts';
import { visibleTiles } from '../fog.ts';
import { startWar } from '../military/war.ts';
import { convert } from '../agents/agents.ts';
import type { GameState } from '../state.ts';
import { SETTLEMENT_ROW, testGame, testWorld } from '../testing/fixtures.ts';
import { applyCommands, processTurn } from '../turn.ts';
import { sortedIds } from '../util/sortedIds.ts';
import { attitude } from './attitude.ts';
import { itemProblem, valueDeal, type DealItem } from './deals.ts';
import {
  alliesOf,
  mayEnter,
  overlordOf,
  pairKey,
  relationOf,
  stanceOf,
  tradeAllowed,
} from './relations.ts';
import { yearlyConversion, neighbourPullBp } from '../religion/religion.ts';
import { chooseTarget } from '../religion/holyWar.ts';
import type { SanctionedWar } from '../religion/state.ts';
import { worshipOrderBp } from '../economy/formulas.ts';

const base = testWorld();
// The tests make beta (the AI) agreeable or not by setting the acceptance threshold.
const world = { ...base };
const easy = { ...base, diplomacy: { ...base.diplomacy, acceptThreshold: -1_000_000 } };
const T = (col: number, row = SETTLEMENT_ROW) => row * MAP_COLS + col;

/** alpha is the human player; beta an AI realm. */
function game(): GameState {
  const s = testGame(world);
  return {
    ...s,
    factions: {
      ...s.factions,
      alpha: { ...s.factions['alpha']!, treasury: 50000 },
      beta: { ...s.factions['beta']!, treasury: 50000 },
    },
  };
}

const propose = (w: typeof world, s: GameState, items: DealItem[], from = 'alpha', to = 'beta') =>
  applyCommands(w, s, [{ type: 'ProposeDeal', factionId: from, target: to, items }]);

describe('every diplomatic item can be proposed and executed (brief §10 Phase 5)', () => {
  const adults = (s: GameState, f: string, female: boolean) =>
    sortedIds(s.characters)
      .map((id) => s.characters[id]!)
      .find(
        (c) =>
          c.faction === f &&
          c.female === female &&
          !c.spouse &&
          c.family &&
          c.deathYear === null &&
          1000 - c.birthYear >= 16,
      );

  it('peace and ceasefire end a war', () => {
    const atWar = startWar(game(), 'alpha', 'beta');
    const p = propose(easy, atWar, [{ kind: 'peace' }]).state;
    expect(stanceOf(p, 'alpha', 'beta')).toBe('peace');
    const c = propose(easy, atWar, [{ kind: 'ceasefire' }]).state;
    expect(stanceOf(c, 'alpha', 'beta')).toBe('ceasefire');
    expect(relationOf(c, 'alpha', 'beta').ceasefireUntil).toBe(
      atWar.meta.turn + turnsForYears(4, atWar.meta.pacing),
    );
  });

  it('alliance, trade rights, military access and map information', () => {
    let s = game();
    s = { ...s, relations: {} }; // start with nothing
    s = propose(easy, s, [
      { kind: 'alliance' },
      { kind: 'tradeRights' },
      { kind: 'access', grantor: 'beta' },
      { kind: 'mapInfo' },
    ]).state;
    const r = relationOf(s, 'alpha', 'beta');
    expect(r).toMatchObject({
      stance: 'alliance',
      tradeRights: true,
      access: ['beta'],
      mapInfo: true,
    });
    expect(alliesOf(s, 'alpha')).toEqual(['beta']);
    expect(mayEnter(s, 'alpha', 'beta')).toBe(true);
    // Shared sight: alpha now sees around beta's capital dd.
    expect(visibleTiles(world, s, 'alpha')[T(130)]).toBe(1);
  });

  it('a one-time payment moves coin now; an annual one is paid each year', () => {
    let s = game();
    s = propose(easy, s, [{ kind: 'payment', from: 'alpha', amount: 1000, years: 0 }]).state;
    expect(s.factions['alpha']!.treasury).toBe(49000);
    s = propose(easy, s, [{ kind: 'payment', from: 'alpha', amount: 500, years: 3 }]).state;
    const before = s.factions['beta']!.treasury;
    const events = [];
    for (let t = 0; t < 2; t++) {
      const r = processTurn(easy, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng);
      s = r.state;
      events.push(...r.events);
    }
    expect(events).toContainEqual({
      type: 'PaymentMade',
      from: 'alpha',
      to: 'beta',
      amount: 500,
      tribute: false,
    });
    expect(s.factions['beta']!.treasury).toBeGreaterThan(before);
  });

  it('a Chanyuan-style annual payment creates no vassal link (brief §10 Phase 5)', () => {
    let s = game();
    s = propose(
      easy,
      s,
      [{ kind: 'peace' }].length
        ? [{ kind: 'payment', from: 'alpha', amount: 800, years: 10 }]
        : [],
    ).state;
    expect(overlordOf(s, 'alpha')).toBeNull();
    expect(overlordOf(s, 'beta')).toBeNull();
    expect(relationOf(s, 'alpha', 'beta').stance).not.toBe('overlordship');
  });

  it('overlordship: the vassal pays tribute each year and is protected by its overlord', () => {
    let s = game();
    s = propose(easy, s, [{ kind: 'overlordship', overlord: 'alpha' }]).state;
    expect(overlordOf(s, 'beta')).toBe('alpha');
    s = { ...s, factions: { ...s.factions, beta: { ...s.factions['beta']!, lastIncome: 1000 } } };
    const r = processTurn(easy, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng);
    const r2 = processTurn(easy, r.state, [{ type: 'EndTurn', playerId: 'p1' }], r.state.rng);
    expect(
      [...r.events, ...r2.events].some(
        (e) => e.type === 'PaymentMade' && e.tribute && e.to === 'alpha',
      ),
    ).toBe(true);
  });

  it('marriage between the houses: the bride joins her husband’s court', () => {
    const g0 = game();
    const person = (id: string, faction: string, female: boolean) => ({
      id,
      name: id,
      faction,
      female,
      birthYear: 975,
      deathYear: null,
      lifespan: 70,
      father: null,
      mother: null,
      spouse: null,
      dynasty: faction,
      family: true,
      attrs: { command: 3, administration: 3, piety: 3, influence: 3, renown: 0 },
      traits: {},
      retinue: [],
      adoptable: false,
    });
    const s = {
      ...g0,
      characters: {
        ...g0.characters,
        groom: person('groom', 'alpha', false),
        bride: person('bride', 'beta', true),
      },
    };
    const groom = s.characters['groom']!;
    const bride = s.characters['bride']!;
    void adults;
    const after = propose(easy, s, [{ kind: 'marriage', a: groom.id, b: bride.id }]).state;
    expect(after.characters[groom.id]!.spouse).toBe(bride.id);
    expect(after.characters[bride.id]!.faction).toBe('alpha');
    expect(relationOf(after, 'alpha', 'beta').marriages).toBe(1);
  });

  it('settlement exchange, joining a war, breaking an alliance', () => {
    let s = game();
    // cc (Independent) is given to alpha first, then traded to beta.
    s = {
      ...s,
      settlements: { ...s.settlements, cc: { ...s.settlements['cc']!, owner: 'alpha' } },
    };
    s = propose(easy, s, [{ kind: 'settlement', from: 'alpha', settlementId: 'cc' }]).state;
    expect(s.settlements['cc']!.owner).toBe('beta');
    // A third realm to war against: give 'cc' to a new faction id present in data? Use an existing state faction.
    const others = sortedIds(s.factions).filter((f) => f !== 'alpha' && f !== 'beta');
    expect(others.length).toBe(0); // the test world has two realms: joinWar/breakAlliance need three
    const fake = {
      ...s,
      factions: { ...s.factions, gamma: { ...s.factions['beta']!, treasury: 0 } },
    };
    const warred = startWar(fake, 'alpha', 'gamma');
    const joined = propose(easy, warred, [
      { kind: 'joinWar', who: 'beta', against: 'gamma' },
    ]).state;
    expect(stanceOf(joined, 'beta', 'gamma')).toBe('war');
    const allied = {
      ...fake,
      relations: {
        ...fake.relations,
        [pairKey('beta', 'gamma')]: {
          ...relationOf(fake, 'beta', 'gamma'),
          stance: 'alliance' as const,
        },
      },
    };
    const broken = propose(easy, allied, [
      { kind: 'breakAlliance', who: 'beta', with: 'gamma' },
    ]).state;
    expect(relationOf(broken, 'beta', 'gamma').stance).toBe('neutral');
    expect(broken.reputation['beta']).toBeLessThan(0);
  });

  it('refuses impossible items with a reason', () => {
    const s = game();
    expect(itemProblem(world, s, 'alpha', 'beta', { kind: 'peace' })).toBe('not at war');
    expect(
      itemProblem(world, s, 'alpha', 'beta', {
        kind: 'payment',
        from: 'alpha',
        amount: 999999,
        years: 0,
      }),
    ).toBe('not enough coin');
    const r = applyCommands(world, s, [
      { type: 'ProposeDeal', factionId: 'alpha', target: 'beta', items: [{ kind: 'peace' }] },
    ]);
    expect(r.events[0]).toMatchObject({ type: 'CommandRejected', reason: 'not at war' });
  });
});

describe('the AI follows its acceptance threshold (brief §10 Phase 5)', () => {
  it('accepts exactly when value + attitude beats the threshold; the preview says so first', () => {
    const s = game();
    for (const amount of [1, 100, 1000, 5000, 20000]) {
      const items: DealItem[] = [{ kind: 'payment', from: 'beta', amount, years: 0 }];
      const v = valueDeal(world, s, 'alpha', 'beta', items);
      const r = propose(world, s, items);
      expect(v.accepts).toBe(v.total > world.diplomacy.acceptThreshold);
      expect(r.events.some((e) => e.type === 'DealAccepted')).toBe(v.accepts);
      expect(v.likelihood).toBe(
        !v.accepts ? 'unlikely' : v.total >= world.diplomacy.likelyMargin ? 'likely' : 'possible',
      );
    }
  });

  it('gifts are welcome and big demands refused', () => {
    const s = game();
    expect(
      valueDeal(world, s, 'alpha', 'beta', [
        { kind: 'payment', from: 'alpha', amount: 3000, years: 0 },
      ]).accepts,
    ).toBe(true);
    expect(
      valueDeal(world, s, 'alpha', 'beta', [
        { kind: 'settlement', from: 'beta', settlementId: 'dd' },
      ]).accepts,
    ).toBe(false);
  });

  it('fear of a far stronger proposer helps a demand but cannot buy an alliance', () => {
    const s0 = { ...game(), relations: {} };
    const big = Array.from({ length: 20 }, () => ({ unit: 'lw_knights', men: 60, exp: 0 }));
    const s = {
      ...s0,
      armies: {
        host: {
          id: 'host',
          owner: 'alpha',
          tile: T(100, 190),
          units: big,
          captain: { command: 1 },
          general: null,
          landed: false,
          movement: 0,
        },
      },
    };
    const alliance = valueDeal(world, s, 'alpha', 'beta', [{ kind: 'alliance' }]);
    expect(alliance.fear).toBe(0);
    expect(alliance.accepts).toBe(false);
    const demand = valueDeal(world, s, 'alpha', 'beta', [
      { kind: 'payment', from: 'beta', amount: 500, years: 0 },
    ]);
    expect(demand.fear).toBeGreaterThan(0);
    expect(demand.fear).toBeLessThanOrEqual(600);
  });

  it('a human receiver gets an offer to answer; accepting carries it out', () => {
    const s = game();
    const r = applyCommands(world, s, [
      {
        type: 'ProposeDeal',
        factionId: 'beta',
        target: 'alpha',
        items: [{ kind: 'payment', from: 'beta', amount: 100, years: 0 }],
      },
    ]);
    expect(r.state.offers).toHaveLength(1);
    const o = r.state.offers[0]!;
    const a = applyCommands(world, r.state, [
      { type: 'AnswerOffer', factionId: 'alpha', offerId: o.id, accept: true },
    ]);
    expect(a.state.offers).toHaveLength(0);
    expect(a.state.factions['alpha']!.treasury).toBe(50100);
  });
});

describe('war, treaties and reputation', () => {
  it('declaring war on an ally breaks the treaty and costs reputation; trade stops', () => {
    let s = propose(easy, game(), [{ kind: 'alliance' }]).state;
    expect(tradeAllowed(s, 'alpha', 'beta')).toBe(true);
    s = applyCommands(world, s, [
      { type: 'DeclareWar', factionId: 'alpha', target: 'beta' } as Command,
    ]).state;
    expect(stanceOf(s, 'alpha', 'beta')).toBe('war');
    expect(s.reputation['alpha']).toBe(-40);
    expect(tradeAllowed(s, 'alpha', 'beta')).toBe(false);
    expect(
      tradeLinks(world, s.settlements, 'aa', (a, b) => tradeAllowed(s, a, b)).some(
        (l) => s.settlements[l.to]!.owner === 'beta',
      ),
    ).toBe(false);
    // Phase 15a: beta remembers the war declared on it, and the broken alliance.
    expect(relationOf(s, 'alpha', 'beta').memories['beta']?.map((m) => m.kind)).toEqual([
      'warDeclared',
      'treatyBroken',
    ]);
  });

  it('attitude is the sum of listed modifiers, clamped to −100…100', () => {
    const s = game();
    const a = attitude(world, s, 'beta', 'alpha');
    expect(a.total).toBe(
      Math.max(
        -100,
        Math.min(
          100,
          a.parts.reduce((t, p) => t + p.value, 0),
        ),
      ),
    );
    const atWar = startWar(s, 'alpha', 'beta');
    expect(attitude(world, atWar, 'beta', 'alpha').total).toBeLessThan(a.total);
  });

  it('neutral land is closed without access; open at war', () => {
    const s = { ...game(), relations: {} };
    expect(mayEnter(s, 'alpha', 'beta')).toBe(false);
    expect(mayEnter(startWar(s, 'alpha', 'beta'), 'alpha', 'beta')).toBe(true);
  });
});

describe('religion', () => {
  it('conversion keeps every settlement’s shares at exactly 100% (property)', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 3 }), { minLength: 4, maxLength: 4 }),
        (levels) => {
          let s = game();
          const ids = ['aa', 'bb', 'cc', 'dd'];
          ids.forEach((id, i) => {
            const st = s.settlements[id]!;
            s = {
              ...s,
              settlements: {
                ...s.settlements,
                [id]: {
                  ...st,
                  buildings: {
                    ...st.buildings,
                    ...(levels[i] ? { worship_latin: levels[i]! } : {}),
                  },
                },
              },
            };
          });
          for (let y = 0; y < 5; y++) s = yearlyConversion(world, s);
          for (const id of ids) {
            const shares = Object.values(s.settlements[id]!.religion);
            expect(shares.reduce((a, b) => a + b, 0)).toBe(10000);
            for (const v of shares) expect(Number.isInteger(v) && v >= 0).toBe(true);
          }
        },
      ),
      { numRuns: 25 },
    );
    void convert;
  });

  it('a place of worship draws people to its faith over the years', () => {
    let s = game();
    const dd = s.settlements['dd']!;
    s = {
      ...s,
      settlements: {
        ...s.settlements,
        dd: { ...dd, buildings: { ...dd.buildings, worship_latin: 3 } },
      },
    };
    const before = s.settlements['dd']!.religion['latin_christianity'] ?? 0;
    for (let y = 0; y < 5; y++) s = yearlyConversion(world, s);
    expect(s.settlements['dd']!.religion['latin_christianity'] ?? 0).toBeGreaterThan(before);
  });
});

// Owner requests (23 December 2026).
describe('neighbours by size and places of worship by faith', () => {
  it('a great city pulls three times as hard as a village, a city twice', () => {
    const r = world.religion;
    const pull = (type: string, tier: number) => neighbourPullBp(r, { type, tier });
    expect([1, 2, 3, 4, 5, 6].map((t) => pull('city', t))).toEqual([10, 10, 20, 20, 30, 30]);
    expect(pull('castle', 5)).toBe(10);
  });

  it('a church pleases its faithful three times over and angers the rest', () => {
    const dd = game().settlements['dd']!;
    const town = (latin: number) => ({
      ...dd,
      buildings: { worship_latin: 3 }, // a cathedral, listed +5% order
      religion: { latin_christianity: latin, sunni_islam: 10000 - latin },
    });
    expect(worshipOrderBp(world, town(10000))).toEqual({ listed: 500, order: 1500 });
    expect(worshipOrderBp(world, town(0))).toEqual({ listed: 500, order: -500 });
    // The owner's example: 90% of another faith, 10% of the church's: worse than the old +5%.
    expect(worshipOrderBp(world, town(1000)).order).toBe(150 - 450);
    expect(worshipOrderBp(world, { ...dd, buildings: {} })).toEqual({ listed: 0, order: 0 });
  });
});

describe('Sanctioned War (brief §10 Phase 5)', () => {
  const w = {
    ...base,
    authorities: [
      {
        id: 'see',
        name: 'the See',
        religion: 'latin_christianity',
        seat: 'aa',
        holder: null,
        callTerm: 'a call to arms',
        provenance: { status: 'invented' as const, sourceIds: [], note: 'test' },
      },
    ],
  };

  const call = (target: string, targetOwner: string, joiners: string[]): SanctionedWar => ({
    id: 'sw_x',
    by: 'see',
    religion: 'latin_christianity',
    target,
    targetOwner,
    declaredTurn: 0,
    endsTurn: 12,
    joiners,
    left: [],
    reason: 'border',
    call: null,
    answers: Object.fromEntries(joiners.map((j) => [j, 'join' as const])),
    score: {},
    hostTurn: null,
    aside: null,
    defences: [],
    spoils: null,
  });

  it('can be declared, joined and resolved, with rewards', () => {
    let s = game();
    // cc next door (Independent) is mostly of another faith: a lawful target.
    const cc = s.settlements['cc']!;
    const withCc = {
      ...s,
      settlements: { ...s.settlements, cc: { ...cc, religion: { sunni_islam: 10000 } } },
    };
    expect(chooseTarget(w, withCc, 'latin_christianity')).toBe('cc');
    expect(chooseTarget(w, s, 'latin_christianity')).toBeNull();
    // Force a declaration: the authority's yearly roll is random, so declare directly.
    s = {
      ...s,
      sanctionedWars: [call('dd', 'beta', [])],
    };
    const coin = s.factions['alpha']!.treasury;
    s = applyCommands(w, s, [
      { type: 'JoinSanctionedWar', factionId: 'alpha', warId: 'sw_x' },
    ]).state;
    expect(stanceOf(s, 'alpha', 'beta')).toBe('war');
    expect(s.factions['alpha']!.standing).toBeGreaterThan(0);
    // alpha takes dd: the war ends in success at the end of the turn.
    s = {
      ...s,
      settlements: { ...s.settlements, dd: { ...s.settlements['dd']!, owner: 'alpha' } },
    };
    const r = processTurn(w, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng);
    expect(r.events).toContainEqual(
      expect.objectContaining({
        type: 'SanctionedWarEnded',
        warId: 'sw_x',
        success: true,
        winner: 'alpha',
      }),
    );
    // Phase 18d: it stays until the victor has settled what becomes of the town.
    expect(r.state.sanctionedWars[0]!.spoils).toMatchObject({
      winner: 'alpha',
      formerOwner: 'beta',
    });
    expect(r.state.factions['alpha']!.treasury).toBeGreaterThan(coin);
  });

  it('a joiner who turns back loses men to desertion and standing', () => {
    let s = game();
    s = {
      ...s,
      sanctionedWars: [call('dd', 'beta', ['alpha'])],
    };
    s = {
      ...s,
      armies: {
        a: {
          id: 'a',
          owner: 'alpha',
          tile: T(100, 195),
          units: [{ unit: 'lw_spear', men: 120, exp: 0 }],
          captain: { command: 1 },
          general: null,
          landed: false,
          movement: 0,
        },
      },
    };
    const r = applyCommands(w, s, [
      { type: 'LeaveSanctionedWar', factionId: 'alpha', warId: 'sw_x' },
    ]);
    expect(r.state.armies['a']!.units[0]!.men).toBe(102);
    expect(r.state.sanctionedWars[0]!.left).toEqual(['alpha']);
  });

  it('only realms of the faith may join', () => {
    const s = {
      ...game(),
      sanctionedWars: [call('cc', 'independent', [])],
    };
    const r = applyCommands(w, s, [
      { type: 'JoinSanctionedWar', factionId: 'beta', warId: 'sw_x' },
    ]);
    expect(r.events[0]).toMatchObject({
      type: 'CommandRejected',
      reason: 'only realms of that faith may join',
    });
  });
});
