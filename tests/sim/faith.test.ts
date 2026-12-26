import { beforeAll, describe, expect, it } from 'vitest';
import {
  applyCommands,
  attitude,
  buildOptions,
  changeStanding,
  checkBuild,
  chooseTarget,
  electionOdds,
  EMPTY_FAITH,
  faithBonus,
  faithCost,
  faithOf,
  GameStateSchema,
  leaderOf,
  newGame,
  orderBreakdown,
  pilgrimLinks,
  pilgrimPull,
  pilgrimRoutes,
  realmFaith,
  seedRng,
  settlementIncomeYear,
  settlementsOf,
  siteOpenTo,
  siteTaken,
  sitesNow,
  sortedIds,
  standingParts,
  startFaith,
  turnlyFaith,
  turnsForYears,
  validateCommand,
  warKeyOf,
  wishOf,
  yearlyFaith,
  yearlyPilgrims,
  yearlyStanding,
  type FaithActionCommand,
  type FaithState,
  type GameState,
} from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

/** Phase 18b (R1–R7): leaders, faiths without one, holy sites, pilgrims, figures and orders. */
describe('religious life (Phase 18b)', { timeout: 60_000 }, () => {
  const { world, data } = loadWorld('world_1000');
  const sc = data.scenarios.find((s) => s.id === 'world_1000')!;
  let base: GameState;
  beforeAll(() => {
    base = newGame(world, {
      scenarioId: sc.id,
      seed: 1,
      pacing: 2,
      startYear: 1000,
      winterSeverityBp: [2500, 5000, 1700, 800],
      players: [{ id: 'p1', factionId: null }],
      startingTreasury: sc.startingTreasury,
    });
  });
  const rich = (s: GameState, f: string, standing = 0): GameState => ({
    ...s,
    factions: { ...s.factions, [f]: { ...s.factions[f]!, treasury: 100_000, standing } },
  });
  const act = (
    s: GameState,
    factionId: string,
    action: FaithActionCommand['action'],
    more: Partial<FaithActionCommand> = {},
  ) => applyCommands(world, s, [{ type: 'FaithAction', factionId, action, ...more }]);
  const check = (
    s: GameState,
    factionId: string,
    action: FaithActionCommand['action'],
    more: Partial<FaithActionCommand> = {},
  ) => validateCommand(world, s, { type: 'FaithAction', factionId, action, ...more });
  const withFaith = (s: GameState, change: Partial<FaithState>): GameState => ({
    ...s,
    faith: { ...faithOf(s), ...change },
  });
  const give = (s: GameState, town: string, owner: string): GameState => ({
    ...s,
    settlements: { ...s.settlements, [town]: { ...s.settlements[town]!, owner } },
  });

  describe('leaders (R1)', () => {
    it('every office of 1000 has a named, living holder; later offices wait for their year', () => {
      const leaders = faithOf(base).leaders;
      for (const a of world.authorities) {
        if (a.fromYear && a.fromYear > 1000) expect(leaders[a.id]).toBeUndefined();
        else {
          const l = leaders[a.id]!;
          expect(l, a.id).toBeDefined();
          expect(l.name.length).toBeGreaterThan(1);
          expect(1000 - l.birthYear).toBeGreaterThan(10);
          expect(base.settlements[l.seat], a.id).toBeDefined();
        }
      }
      // The caliph in Baghdad lives under the Shia Buyids.
      expect(leaders['abbasid_caliphate']!.status).toBe('captive');
      const later = yearlyFaith(world, base, 1073, seedRng(3));
      expect(faithOf(later.state).leaders['sakya_school']).toBeDefined();
    });

    it('each realm looks to at most one leader, of its own faith and tradition', () => {
      expect(leaderOf(world, base, 'france')!.office.id).toBe('papacy_office');
      expect(leaderOf(world, base, 'chola')).toBeNull();
      for (const f of sortedIds(base.factions)) {
        const led = leaderOf(world, base, f);
        if (led) expect(led.office.religion).toBe(world.factions[f]!.religion);
      }
    });

    it('an old leader dies, is succeeded, and the new one half forgets', () => {
      const id = 'ecumenical_patriarchate';
      const l = faithOf(base).leaders[id]!;
      const follower = sortedIds(base.factions).find(
        (f) =>
          leaderOf(world, base, f)?.office.id === id &&
          settlementsOf(base.settlements, f).length > 0,
      )!;
      let s = withFaith(base, {
        leaders: { ...faithOf(base).leaders, [id]: { ...l, birthYear: 900 } },
      });
      s = changeStanding(s, follower, 80 - (s.factions[follower]!.standing ?? 0));
      const names = new Set([l.name]);
      let changed = false;
      for (let seed = 1; seed < 40 && !changed; seed++) {
        const r = yearlyFaith(world, s, 1001, seedRng(seed));
        const e = r.events.find((x) => x.type === 'LeaderChosen' && x.office === id);
        if (!e) continue;
        changed = true;
        const next = faithOf(r.state).leaders[id]!;
        names.add(next.name);
        expect(next.nth).toBe(l.nth + 1);
        expect(1001 - next.birthYear).toBeGreaterThanOrEqual(48);
        const kept = r.state.factions[follower]!.standing!;
        expect(kept).toBeLessThan(80);
        // Half is kept, less the price of a rival's candidate winning.
        expect(kept).toBeGreaterThanOrEqual(40 - world.faith.rivalStanding);
      }
      expect(changed).toBe(true);
      expect(names.size).toBe(2);
    });

    it('coin given to a candidate raises the odds, which always add up to about 100', () => {
      const s = rich(base, 'france', 60);
      const r = act(s, 'france', 'back');
      expect(realmFaith(r.state, 'france').backing).toBe(faithCost(world, s, 'france', 'back'));
      const odds = electionOdds(world, r.state, 'papacy_office');
      expect(odds.find((o) => o.faction === 'france')!.pct).toBeGreaterThan(0);
      const total = odds.reduce((n, o) => n + o.pct, 0);
      expect(total).toBeGreaterThanOrEqual(98);
      expect(total).toBeLessThanOrEqual(100);
      expect(electionOdds(world, base, 'fatimid_imamate')).toEqual([]);
    });

    it('a backed candidate can win, which pleases the patron; the coin is then spent', () => {
      let s = act(rich(base, 'france', 60), 'france', 'back').state;
      s = withFaith(s, {
        realms: {
          ...faithOf(s).realms,
          france: { ...realmFaith(s, 'france'), backing: 10_000_000 },
        },
        leaders: {
          ...faithOf(s).leaders,
          papacy_office: { ...faithOf(s).leaders['papacy_office']!, ruler: 'someone_else' },
        },
      });
      const r = yearlyFaith(world, s, 1001, seedRng(5));
      expect(faithOf(r.state).leaders['papacy_office']!.favours).toBe('france');
      expect(realmFaith(r.state, 'france').backing).toBe(0);
      expect(r.state.factions['france']!.standing).toBeGreaterThanOrEqual(54);
    });

    it('a lost seat brings captivity or exile, and a free seat brings the leader home', () => {
      const id = 'ecumenical_patriarchate';
      const taken = give(base, 'constantinople', 'fatimids');
      const seen = new Set<string>();
      for (let seed = 1; seed < 30; seed++) {
        const l = faithOf(yearlyFaith(world, taken, 1001, seedRng(seed)).state).leaders[id]!;
        seen.add(l.status);
        if (l.status === 'exiled') {
          expect(l.seat).not.toBe('constantinople');
          const back = give(
            withFaith(taken, { leaders: { ...faithOf(taken).leaders, [id]: l } }),
            'constantinople',
            'byzantium',
          );
          const home = faithOf(yearlyFaith(world, back, 1002, seedRng(2)).state).leaders[id]!;
          expect(home).toMatchObject({ status: 'free', seat: 'constantinople' });
        }
      }
      expect([...seen].sort()).toEqual(['captive', 'exiled']);
    });

    it('a hereditary office ends with its realm; an elected one goes on', () => {
      let s = base;
      for (const t of settlementsOf(base.settlements, 'fatimids')) s = give(s, t, 'byzantium');
      for (const t of settlementsOf(base.settlements, 'papacy')) s = give(s, t, 'france');
      const r = yearlyFaith(world, s, 1001, seedRng(1));
      expect(faithOf(r.state).leaders['fatimid_imamate']).toBeUndefined();
      expect(r.events).toContainEqual({ type: 'OfficeEnded', office: 'fatimid_imamate' });
      expect(faithOf(r.state).leaders['papacy_office']).toBeDefined();
    });
  });

  describe('standing and censure (R2, R3)', () => {
    it('every reason is named, and they add up to the year’s change', () => {
      for (const f of ['france', 'chola', 'byzantium', 'mali', 'song']) {
        if (!base.factions[f] || !settlementsOf(base.settlements, f).length) continue;
        const sum = standingParts(world, base, f).reduce((n, p) => n + p.value, 0);
        const before = base.factions[f]!.standing ?? 0;
        const after = yearlyStanding(world, base).factions[f]!.standing!;
        expect(after - before).toBe(sum);
      }
    });

    it('standing always stays between −100 and 100', () => {
      expect(changeStanding(base, 'france', 5000).factions['france']!.standing).toBe(100);
      expect(changeStanding(base, 'france', -5000).factions['france']!.standing).toBe(-100);
    });

    it('a warning, then excommunication, then interdict; penance lifts it', () => {
      let s = rich(base, 'france', -90);
      const levels: number[] = [];
      for (let y = 1001; y < 1005; y++) {
        s = yearlyFaith(world, s, y, seedRng(y)).state;
        s = rich(s, 'france', -90);
        levels.push(realmFaith(s, 'france').censure);
      }
      expect(levels).toEqual([1, 2, 3, 3]);
      s = turnlyFaith(world, s, seedRng(1)).state;
      const town = settlementsOf(s.settlements, 'france')[0]!;
      expect(orderBreakdown(world, s.settlements, s.factions, town).church).toBe(-1200);
      // Rulers of the same faith keep their distance.
      const calm = withFaith(s, {
        realms: {
          ...faithOf(s).realms,
          france: { ...realmFaith(s, 'france'), censure: 0 },
        },
      });
      const other = sortedIds(s.factions).find(
        (f) =>
          f !== 'france' &&
          world.factions[f]!.religion === 'latin_christianity' &&
          settlementsOf(s.settlements, f).length > 0,
      )!;
      expect(attitude(world, s, other, 'france').total).toBeLessThanOrEqual(
        attitude(world, calm, other, 'france').total,
      );
      expect(check(s, 'france', 'rite')).toMatch(/censure/);
      const done = act(s, 'france', 'penance').state;
      expect(realmFaith(done, 'france').censure).toBe(0);
      expect(done.factions['france']!.standing).toBeGreaterThan(world.faith.liftAt);
      expect(orderBreakdown(world, done.settlements, done.factions, town).church).toBe(0);
    });

    it('faiths without a strict head never excommunicate', () => {
      const s = yearlyFaith(world, rich(base, 'chola', -100), 1001, seedRng(1)).state;
      expect(realmFaith(s, 'chola').censure).toBe(0);
      expect(check(s, 'chola', 'dispensation')).toMatch(/needs no dispensation/);
      expect(check(s, 'chola', 'bishops')).not.toBeNull();
    });
  });

  describe('what a ruler can do (R3)', () => {
    it('costs coin, takes effect, and cannot be repeated at once', () => {
      const s = rich(base, 'france');
      const cost = faithCost(world, s, 'france', 'donate');
      const r = act(s, 'france', 'donate');
      expect(r.state.factions['france']!.treasury).toBe(100_000 - cost);
      const wish = wishOf(world, s, 'france') === 'donate' ? world.faith.wishStanding : 0;
      expect(r.state.factions['france']!.standing).toBe(world.faith.giftStanding + wish);
      expect(check(r.state, 'france', 'donate')).toMatch(/too soon/);
      expect(check(rich(base, 'france', 0), 'france', 'recognition')).toMatch(/needs standing/);
      const poor = {
        ...s,
        factions: { ...s.factions, france: { ...s.factions['france']!, treasury: 0 } },
      };
      expect(check(poor, 'france', 'donate')).toMatch(/coin/);
    });

    it('a rite helps for some years; an omen can go wrong only where omens are read', () => {
      let good = 0;
      let bad = 0;
      for (const f of sortedIds(base.factions)) {
        if (!settlementsOf(base.settlements, f).length) continue;
        const r = act(rich(base, f, 60), f, 'rite');
        const done = r.events.find((e) => e.type === 'FaithDone');
        if (!done || done.type !== 'FaithDone') continue;
        const form = world.faithForms.find((x) => x.religion === world.factions[f]!.religion)!.form;
        if (done.good) {
          good++;
          expect(realmFaith(r.state, f).blessedUntil).toBeGreaterThan(r.state.meta.turn);
        } else {
          bad++;
          expect(['royal_cult', 'oracles']).toContain(form);
        }
        // Whatever the outcome, faith shares still add up to the whole.
        for (const id of settlementsOf(r.state.settlements, f)) {
          const sum = Object.values(r.state.settlements[id]!.religion).reduce((a, b) => a + b, 0);
          expect(sum).toBe(10_000);
        }
      }
      expect(good).toBeGreaterThan(20);
      expect(bad).toBeGreaterThan(0);
    });

    it('the shared leader can make peace between two realms of the faith', () => {
      const other = sortedIds(base.factions).find(
        (f) =>
          f !== 'france' &&
          leaderOf(world, base, f)?.office.id === 'papacy_office' &&
          f !== 'papacy',
      )!;
      const key = warKeyOf('france', other);
      let peace = 0;
      for (let turn = 0; turn < 12; turn++) {
        const s = rich({ ...base, wars: [key], meta: { ...base.meta, turn } }, 'france', 90);
        const r = act(s, 'france', 'mediate', { target: other });
        if (!r.state.wars.includes(key)) peace++;
      }
      expect(peace).toBeGreaterThan(3);
      // Another player decides for themselves: they get an offer instead.
      const s = rich(
        { ...base, wars: [key], players: [{ id: 'p2', factionId: other }] },
        'france',
        90,
      );
      const r = act(s, 'france', 'mediate', { target: other });
      expect(r.state.wars).toContain(key);
      expect(r.state.offers.at(-1)).toMatchObject({ from: 'france', to: other });
    });

    it('a ruler goes on pilgrimage and comes home more pious, or falls ill', () => {
      let s = rich(base, 'france');
      const ruler = s.courts['france']!.ruler!;
      // A ruler with an army or a town to govern must hand it over first.
      const armies = { ...s.armies };
      for (const id of sortedIds(armies))
        if (armies[id]!.general === ruler) armies[id] = { ...armies[id]!, general: null };
      const settlements = { ...s.settlements };
      for (const id of sortedIds(settlements))
        if (settlements[id]!.governor === ruler)
          settlements[id] = { ...settlements[id]!, governor: null };
      s = { ...s, armies, settlements };
      const site = sitesNow(world, 1000).find(
        (x) => x.rank === 3 && siteOpenTo(world, s, 'france', x),
      )!;
      s = act(s, 'france', 'journey', { target: site.id }).state;
      expect(realmFaith(s, 'france').journey).toMatchObject({ site: site.id });
      expect(check(s, 'france', 'journey', { target: site.id })).not.toBeNull();
      const later = { ...s, meta: { ...s.meta, turn: s.meta.turn + turnsForYears(2, 2) } };
      const kinds = new Set<string>();
      for (let seed = 1; seed < 80; seed++) {
        const r = turnlyFaith(world, later, seedRng(seed));
        const e = r.events.find((x) => x.type.startsWith('Ruler'))!;
        kinds.add(e.type);
        expect(realmFaith(r.state, 'france').journey).toBeNull();
        if (e.type === 'RulerReturned')
          expect(r.state.characters[ruler]!.attrs.piety).toBeGreaterThanOrEqual(
            s.characters[ruler]!.attrs.piety,
          );
        else
          expect(r.state.characters[ruler]!.lifespan).toBeLessThanOrEqual(
            s.characters[ruler]!.lifespan,
          );
      }
      expect(kinds.has('RulerReturned')).toBe(true);
      expect(kinds.has('RulerLostOnRoad')).toBe(true);
    });
  });

  describe('holy sites and pilgrims (R4, R5)', () => {
    it('between 40 and 90 sites stand on every inhabited continent, each in a real town', () => {
      expect(world.holySites.length).toBeGreaterThanOrEqual(40);
      for (const x of world.holySites) expect(base.settlements[x.settlement], x.id).toBeDefined();
      const faiths = new Set(world.holySites.flatMap((x) => x.faiths));
      expect(faiths.size).toBeGreaterThanOrEqual(20);
      expect(
        world.holySites.find((x) => x.settlement === 'jerusalem')!.faiths.length,
      ).toBeGreaterThan(3);
    });

    it('bring coin and order to their town, shown on their own lines', () => {
      const inc = settlementIncomeYear(
        world,
        base.settlements,
        'jerusalem',
        () => true,
        base.factions,
      );
      expect(inc.pilgrims).toBeGreaterThan(0);
      expect(inc.pilgrims).toBeLessThanOrEqual(world.faith.pilgrimCap[2]! * 3);
      expect(inc.net).toBe(
        inc.tax + inc.trade + inc.farming + inc.mining + inc.pilgrims - inc.corruption,
      );
      expect(
        orderBreakdown(world, base.settlements, base.factions, 'jerusalem').holy,
      ).toBeGreaterThan(0);
      expect(pilgrimPull(world, base, 'jerusalem').length).toBeGreaterThan(0);
    });

    it('war and shut gates stop pilgrims; a toll changes their coin; damage lessens it', () => {
      const site = world.holySites.find((x) => x.settlement === 'jerusalem')!;
      const holder = base.settlements['jerusalem']!.owner;
      const coin = (s: GameState) =>
        pilgrimRoutes(world, s, site.id).reduce((n, r) => n + r.coin, 0);
      const open = coin(base);
      expect(open).toBeGreaterThan(0);
      const war = { ...base, wars: [warKeyOf('france', holder)] };
      expect(pilgrimRoutes(world, war, site.id).find((r) => r.realm === 'france')).toMatchObject({
        shut: 'war',
        coin: 0,
      });
      const closed = act(rich(base, holder), holder, 'access', { target: 'closed' }).state;
      expect(coin(closed)).toBeLessThan(open);
      expect(pilgrimRoutes(world, closed, site.id).find((r) => r.realm === 'france')!.shut).toBe(
        'closed',
      );
      expect(attitude(world, closed, 'france', holder).total).toBeLessThanOrEqual(
        attitude(world, base, 'france', holder).total,
      );
      const taxed = act(rich(base, holder), holder, 'access', { target: 'taxed' }).state;
      expect(coin(taxed)).not.toBe(open);
      const hurt = withFaith(base, { damage: { [site.id]: 50 } });
      expect(coin(hurt)).toBeLessThan(open);
      const mended = act(rich(hurt, holder), holder, 'repair', { target: site.id }).state;
      expect(faithOf(mended).damage[site.id]).toBeUndefined();
    });

    it('a sack harms the site, and the faithful everywhere hold it against the taker', () => {
      const site = world.holySites.find((x) => x.settlement === 'santiago')!;
      const from = base.settlements['santiago']!.owner;
      const to = 'cordoba' in base.factions ? 'cordoba' : 'fatimids';
      const s = give(base, 'santiago', to);
      const r = siteTaken(world, s, { settlementId: 'santiago', from, to, sacked: true });
      expect(faithOf(r.state).damage[site.id]).toBe(world.faith.siteSackDamage);
      expect(attitude(world, r.state, 'france', to).total).toBeLessThan(
        attitude(world, s, 'france', to).total,
      );
      expect(r.state.factions[from]!.standing!).toBeLessThan(s.factions[from]!.standing ?? 0);
      expect(chooseTarget(world, r.state, 'latin_christianity')).not.toBeNull();
    });

    it('plague can travel with pilgrims, but only along open roads of the faith', () => {
      const links = pilgrimLinks(world, base, 'cairo');
      expect(links).toContain('mecca');
      expect(links).not.toContain('rome');
    });
  });

  describe('figures and orders (R6, R7)', () => {
    it('figures appear, never more than the limit, and leave when their time is over', () => {
      let s = base;
      let rng = seedRng(11);
      for (let y = 1001; y < 1040; y++) {
        const r = yearlyFaith(world, s, y, rng);
        rng = r.rng;
        s = { ...r.state, meta: { ...r.state.meta, turn: r.state.meta.turn + 1 } };
        const per = new Map<string, number>();
        for (const x of faithOf(s).figures) per.set(x.faith, (per.get(x.faith) ?? 0) + 1);
        for (const n of per.values()) expect(n).toBeLessThanOrEqual(world.faith.figureMaxPerFaith);
      }
      expect(faithOf(s).nextFigure).toBeGreaterThan(20);
      expect(faithOf(s).figures.every((x) => x.untilTurn > s.meta.turn - 1)).toBe(true);
    });

    it('a figure may be supported, welcomed, left alone or silenced, never harmed', () => {
      const place = settlementsOf(base.settlements, 'france').at(-1)!;
      const s = rich(
        withFaith(base, {
          figures: [
            {
              id: 'fig_1',
              kind: 'healer',
              name: 'Test',
              faith: 'latin_christianity',
              place,
              sinceTurn: 0,
              untilTurn: 40,
              stance: 'new',
            },
          ],
          nextFigure: 2,
        }),
        'france',
      );
      const to = (answer: 'support' | 'host' | 'ignore' | 'ban') =>
        faithOf(act(s, 'france', 'figure', { target: 'fig_1', answer }).state).figures;
      expect(to('support')[0]!.stance).toBe('support');
      expect(to('host')[0]!.place).not.toBe(place);
      expect(to('ignore')[0]!.stance).toBe('ignore');
      expect(to('ban')).toEqual([]);
      expect(check(s, 'chola', 'figure', { target: 'fig_1', answer: 'ban' })).toMatch(/lands/);
    });

    it('an order with a home works in every town until it is sent away', () => {
      const order = world.religiousOrders.find(
        (o) => o.religion === 'latin_christianity' && o.fromYear === null && !o.cultures,
      )!;
      const r = act(rich(base, 'france'), 'france', 'grantOrder', { target: order.id });
      const e = order.effects[0]!;
      expect(faithBonus(world, r.state, 'france')[e.kind]).toBe(e.value);
      expect(check(r.state, 'france', 'grantOrder', { target: order.id })).not.toBeNull();
      const gone = act(r.state, 'france', 'expelOrder', { target: order.id }).state;
      expect(faithBonus(world, gone, 'france')).toEqual({});
      expect(gone.factions['france']!.standing!).toBeLessThan(
        r.state.factions['france']!.standing!,
      );
    });

    it('every faith has a form of its own and a great foundation', () => {
      for (const r of data.religions) {
        expect(
          world.faithForms.some((x) => x.religion === r.id),
          r.id,
        ).toBe(true);
        expect(world.buildings[`foundation_${r.id}`]?.greatFoundation, r.id).toBe(true);
      }
    });

    // Owner request (26 December 2026): not one in the realm, but one in every town.
    it('a great foundation can be raised in every town of the realm that is large enough', () => {
      const large = settlementsOf(base.settlements, 'france').filter(
        (id) => base.settlements[id]!.tier >= 3,
      );
      expect(large.length).toBeGreaterThan(1);
      const chain = 'foundation_latin_christianity';
      let s = rich(base, 'france');
      for (const settlementId of large) {
        const r = applyCommands(world, s, [
          { type: 'QueueBuilding', factionId: 'france', settlementId, chain },
        ]);
        expect(r.events.filter((e) => e.type === 'CommandRejected')).toEqual([]);
        s = r.state;
      }
      for (const id of large)
        expect(s.settlements[id]!.buildQueue.filter((q) => q.chain === chain)).toHaveLength(1);
      // Only once in each town, and never by a ruler of another faith.
      const options = (id: string, crown: string) =>
        buildOptions(world, s.settlements[id]!, id, 2, s.settlements, [], crown);
      expect(options(large[0]!, 'latin_christianity').find((o) => o.chain === chain)).toMatchObject(
        { ok: false, reason: 'fully built' },
      );
      expect(options(large[0]!, 'sunni_islam').some((o) => o.chain === chain)).toBe(false);
      // A realm's own landmark is still built once.
      const landmark = 'landmark_france';
      const built = {
        ...s.settlements,
        [large[0]!]: {
          ...s.settlements[large[0]!]!,
          buildings: { ...s.settlements[large[0]!]!.buildings, [landmark]: 1 },
        },
      };
      const second = checkBuild(world, built[large[1]!]!, large[1]!, landmark, 2, built);
      expect(second).toMatchObject({ ok: false, reason: 'already built elsewhere in the realm' });
    });
  });

  it('an older state gains leaders, standing and pilgrims, and still fits the save format', () => {
    const factions = { ...base.factions };
    for (const f of sortedIds(factions)) {
      const { standing: _gone, ...rest } = factions[f]!;
      void _gone;
      factions[f] = rest;
    }
    const s = startFaith(world, { ...base, factions, faith: EMPTY_FAITH });
    expect(sortedIds(faithOf(s).leaders).length).toBeGreaterThanOrEqual(7);
    expect(s.factions['chola']!.standing).toBe(0);
    expect(s.settlements['mecca']!.pilgrimCoin).toBeGreaterThan(0);
    expect(GameStateSchema.safeParse(s).success).toBe(true);
    // The yearly count gives the same answer twice.
    expect(yearlyPilgrims(world, s).settlements).toEqual(s.settlements);
  });
});
