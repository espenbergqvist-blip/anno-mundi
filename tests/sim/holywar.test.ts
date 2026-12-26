import { beforeAll, describe, expect, it } from 'vitest';
import {
  applyCommands,
  attitude,
  beginMovement,
  callPrice,
  changeStanding,
  convertCrown,
  counterTarget,
  declareSanctionedWar,
  faithOf,
  faithPressure,
  GameStateSchema,
  isSanctionedTarget,
  leaderOf,
  mayEnter,
  movementCauses,
  movementOrder,
  newGame,
  newRealmFor,
  orderBreakdown,
  realmFaith,
  realmShares,
  refreshFaith,
  religionOf,
  resolveSanctionedWars,
  rulingBonus,
  rulingOrder,
  rulingReady,
  settlementsOf,
  shiftPrestige,
  sortedIds,
  stanceOf,
  startWar,
  turnsForYears,
  upheavalBp,
  validateCommand,
  volunteersOf,
  warKeyOf,
  yearlyRulings,
  type FaithRuling,
  type FaithState,
  type GameEvent,
  type GameState,
  type SanctionedWar,
} from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

const LATIN = 'latin_christianity';
const SUNNI = 'sunni_islam';

/** Phase 18d (R8–R11): holy wars, movements, the schism, claimants, policies and conversion. */
describe('what divides the faithful (Phase 18d)', { timeout: 60_000 }, () => {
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
  const rule = (
    s: GameState,
    factionId: string,
    ruling: FaithRuling['ruling'],
    target: string,
    choice?: string,
    other?: string,
  ) => {
    const cmd: FaithRuling = {
      type: 'FaithRuling',
      factionId,
      ruling,
      target,
      ...(choice ? { choice } : {}),
      ...(other ? { other } : {}),
    };
    return { reason: validateCommand(world, s, cmd), ...applyCommands(world, s, [cmd]) };
  };
  const at = (s: GameState, year: number): GameState => ({
    ...s,
    meta: { ...s.meta, turn: turnsForYears(year - 1000, 2) },
  });
  const withFaith = (s: GameState, change: Partial<FaithState>): GameState => ({
    ...s,
    faith: { ...faithOf(s), ...change },
  });
  const owned = (s: GameState, town: string, owner: string): GameState => ({
    ...s,
    settlements: { ...s.settlements, [town]: { ...s.settlements[town]!, owner } },
  });
  const war = (s: GameState) => s.sanctionedWars.at(-1)!;
  const withWar = (s: GameState, c: Partial<SanctionedWar>): GameState => ({
    ...s,
    sanctionedWars: [...s.sanctionedWars.slice(0, -1), { ...war(s), ...c }],
  });
  /** A call by the Pope against a Sunni town, on the first turn. */
  const called = (target = 'zaragoza', call: string | null = null) =>
    declareSanctionedWar(world, base, 'papacy_office', LATIN, target, undefined, call).state;
  const latins = () =>
    sortedIds(base.factions).filter(
      (f) =>
        religionOf(world, base, f) === LATIN &&
        f !== 'papacy' &&
        settlementsOf(base.settlements, f).length > 1,
    );

  describe('holy wars (R8)', () => {
    it('only a lawful target can be called against', () => {
      expect(isSanctionedTarget(world, base, LATIN, 'rome')).toBe(false);
      expect(isSanctionedTarget(world, base, LATIN, 'zaragoza')).toBe(true);
      const [a] = latins();
      const own = settlementsOf(base.settlements, a!)[0]!;
      expect(rule(rich(base, a!, 50), a!, 'petition', own).reason).toBe('that is yours');
      expect(rule(rich(base, a!, 50), a!, 'petition', 'rome').reason).toBe('not a lawful target');
    });

    it('marching brings volunteers, war with the holder and standing', () => {
      const s = called();
      const [a] = latins();
      const men = (x: GameState) =>
        settlementsOf(x.settlements, a!).reduce(
          (n, id) => n + x.settlements[id]!.garrison.length,
          0,
        );
      const r = applyCommands(world, s, [
        { type: 'JoinSanctionedWar', factionId: a!, warId: war(s).id },
      ]);
      expect(war(r.state).answers[a!]).toBe('join');
      expect(stanceOf(r.state, a!, war(s).targetOwner)).toBe('war');
      expect(r.state.factions[a!]!.standing).toBeGreaterThan(s.factions[a!]!.standing ?? 0);
      expect(men(r.state)).toBe(men(s) + volunteersOf(world, s, a!));
      expect(volunteersOf(world, s, 'papacy')).toBe(0);
    });

    it('paying costs coin, counts towards the spoils and reaches those who march', () => {
      const [a, b] = latins();
      let s = rich(called(), a!);
      s = applyCommands(world, s, [
        { type: 'JoinSanctionedWar', factionId: b!, warId: war(s).id },
      ]).state;
      const before = s.factions[b!]!.treasury;
      const price = callPrice(world, s, a!);
      const r = rule(s, a!, 'answerCall', war(s).id, 'pay');
      expect(r.reason).toBeNull();
      expect(r.state.factions[a!]!.treasury).toBe(100_000 - price);
      expect(r.state.factions[b!]!.treasury).toBe(before + price);
      expect(war(r.state).score[a!]).toBe(world.faith.scorePoints[3]);
    });

    it('refusing, silence and a broken promise cost standing', () => {
      const [a, b, c] = latins();
      let s = called();
      s = rule(s, a!, 'answerCall', war(s).id, 'refuse').state;
      expect(s.factions[a!]!.standing).toBe(
        (base.factions[a!]!.standing ?? 0) - world.faith.refuseStanding,
      );
      s = rule(s, b!, 'answerCall', war(s).id, 'promise').state;
      expect(s.factions[b!]!.standing).toBe(
        (base.factions[b!]!.standing ?? 0) + world.faith.promiseStanding[0]!,
      );
      const later = resolveSanctionedWars(
        world,
        { ...s, meta: { ...s.meta, turn: turnsForYears(world.faith.promiseYears, 2) } },
        true,
        s.rng,
      ).state;
      expect(later.factions[b!]!.standing).toBe(
        s.factions[b!]!.standing! - world.faith.promiseStanding[1]!,
      );
      expect(later.factions[c!]!.standing).toBe(
        (s.factions[c!]!.standing ?? 0) - world.faith.refuseStanding,
      );
      const w = later.sanctionedWars.find((x) => x.id === war(s).id)!;
      expect(w.answers[c!]).toBe('silent');
      expect(w.answers[b!]).toBe('refuse');
    });

    it('realms that march, pay or promise let its armies pass', () => {
      const [a, b] = latins();
      let s = called();
      s = applyCommands(world, s, [
        { type: 'JoinSanctionedWar', factionId: a!, warId: war(s).id },
      ]).state;
      const relations = { ...s.relations };
      delete relations[warKeyOf(a!, b!)];
      s = { ...s, relations, wars: s.wars.filter((w) => w !== warKeyOf(a!, b!)) };
      expect(mayEnter(s, a!, b!)).toBe(false);
      s = rule(s, b!, 'answerCall', war(s).id, 'promise').state;
      expect(mayEnter(s, a!, b!)).toBe(true);
      expect(mayEnter(s, b!, a!)).toBe(false);
    });

    /** Two realms march; the first takes the goal. */
    const won = () => {
      const [a, b] = latins();
      let s = called();
      const old = war(s).targetOwner;
      s = applyCommands(world, s, [
        { type: 'JoinSanctionedWar', factionId: a!, warId: war(s).id },
        { type: 'JoinSanctionedWar', factionId: b!, warId: war(s).id },
      ]).state;
      const battle = {
        type: 'Battle',
        attacker: b!,
        defender: old,
        winner: 'attacker',
      } as unknown as GameEvent;
      const taken = {
        type: 'SettlementCaptured',
        settlementId: 'zaragoza',
        from: old,
        to: a!,
      } as unknown as GameEvent;
      s = owned(s, 'zaragoza', a!);
      const r = resolveSanctionedWars(world, s, false, s.rng, [battle, battle, taken]);
      return { a: a!, b: b!, old, before: s, ...r };
    };

    it('success shares the spoils by what each did, and raises the caller', () => {
      const r = won();
      const end = r.events.find((e) => e.type === 'SanctionedWarEnded')!;
      expect(end).toMatchObject({ success: true, winner: r.a, target: 'zaragoza' });
      const shares = (end as { shares: Record<string, number> }).shares;
      expect(shares[r.a]).toBe(4000);
      expect(shares[r.b]).toBe(2000);
      expect(r.state.factions[r.a]!.treasury).toBe(r.before.factions[r.a]!.treasury + 4000);
      expect(faithOf(r.state).prestige['papacy_office']).toBe(80);
      expect(faithOf(r.state).callReady[LATIN]).toBeGreaterThan(r.state.meta.turn);
      expect(GameStateSchema.safeParse(r.state).success).toBe(true);
    });

    it('the victor may keep the town, give it, or return it for a ransom', () => {
      const r = won();
      const id = war(r.state).id;
      const keep = rule(r.state, r.a, 'spoils', id, 'keep');
      expect(keep.state.settlements['zaragoza']!.owner).toBe(r.a);
      expect(keep.state.sanctionedWars).toHaveLength(0);
      const give = rule(r.state, r.a, 'spoils', id, 'give', r.b);
      expect(give.state.settlements['zaragoza']!.owner).toBe(r.b);
      expect(give.state.factions[r.a]!.standing).toBeGreaterThan(r.state.factions[r.a]!.standing!);
      const back = rule(rich(r.state, r.old), r.a, 'spoils', id, 'return');
      expect(back.state.settlements['zaragoza']!.owner).toBe(r.old);
      expect(back.state.factions[r.old]!.treasury).toBeLessThan(100_000);
      expect(back.state.wars).not.toContain(warKeyOf(r.a, r.old));
      expect(rule(r.state, r.b, 'spoils', id, 'keep').reason).toBe('there is nothing to settle');
      expect(rule(r.state, r.a, 'spoils', id, 'give', r.old).reason).toBe(
        'choose a realm of your faith',
      );
    });

    it('the victor may set a new realm over the town, at peace with him', () => {
      const [a] = latins();
      let s = owned(called('jerusalem', 'crusade_first'), 'jerusalem', a!);
      s = withWar(s, { spoils: { winner: a!, formerOwner: 'fatimids', untilTurn: 9 } });
      expect(newRealmFor(world, s, war(s))).toBe('latin_jerusalem');
      const r = rule(s, a!, 'spoils', war(s).id, 'newRealm');
      expect(r.reason).toBeNull();
      expect(r.state.settlements['jerusalem']!.owner).toBe('latin_jerusalem');
      expect(stanceOf(r.state, a!, 'latin_jerusalem')).toBe('alliance');
      expect(r.state.courts['latin_jerusalem']?.ruler).toBeTruthy();
      expect(GameStateSchema.safeParse(r.state).success).toBe(true);
    });

    it('left unsettled, the town stays with the victor', () => {
      const r = won();
      const due = war(r.state).spoils!.untilTurn;
      const s = { ...r.state, meta: { ...r.state.meta, turn: due } };
      const end = resolveSanctionedWars(world, s, false, s.rng);
      expect(end.events).toContainEqual(
        expect.objectContaining({ type: 'SpoilsSettled', choice: 'keep' }),
      );
      expect(end.state.settlements['zaragoza']!.owner).toBe(r.a);
    });

    it('failure costs the one who called, and the people grow weary', () => {
      const s = called();
      const over = { ...s, meta: { ...s.meta, turn: war(s).endsTurn + 1 } };
      const r = resolveSanctionedWars(world, over, false, s.rng);
      expect(r.events).toContainEqual(
        expect.objectContaining({ type: 'SanctionedWarEnded', success: false, agreed: false }),
      );
      expect(faithOf(r.state).prestige['papacy_office']).toBe(35);
      const [a] = latins();
      expect(rule(rich(r.state, a!, 80), a!, 'petition', 'zaragoza').reason).toBe(
        'the people are weary of holy wars',
      );
    });

    it('a petition is heard more readily from a ruler in good standing', () => {
      const [a] = latins();
      const heard = (standing: number) => {
        let n = 0;
        for (let i = 0; i < 60; i++) {
          const s = { ...rich(base, a!, standing), rng: { ...base.rng, s0: 1000 + i * 7919 } };
          const seeded = { ...s, rng: typeof base.rng === 'number' ? 1000 + i * 7919 : s.rng };
          const r = rule(seeded as GameState, a!, 'petition', 'zaragoza');
          if (r.state.sanctionedWars.length) n++;
        }
        return n;
      };
      expect(heard(90)).toBeGreaterThan(heard(-10));
    });

    it('the defender may fortify, seek a truce, open the roads and call his own faith', () => {
      const s0 = called();
      const f = war(s0).targetOwner;
      const s = rich(s0, f, 20);
      const men = (x: GameState) => x.settlements['zaragoza']!.garrison.length;
      const fort = rule(s, f, 'defend', war(s).id, 'fortify');
      expect(fort.reason).toBeNull();
      expect(men(fort.state)).toBe(men(s) + world.faith.fortifyUnits);
      expect(rule(fort.state, f, 'defend', war(s).id, 'fortify').reason).toBe('already done');
      expect(rule(s, f, 'defend', war(s).id, 'negotiate').reason).toBe(
        'there is no holy place to open',
      );
      const rival = sortedIds(s.factions).find(
        (g) =>
          g !== f &&
          religionOf(world, s, g) === SUNNI &&
          settlementsOf(s.settlements, g).length > 0,
      )!;
      const fought = startWar(s, f, rival);
      const truce = rule(fought, f, 'defend', war(s).id, 'truce', rival);
      expect(truce.reason).toBeNull();
      const good = truce.events.find((e) => e.type === 'HolyDefence') as { good: boolean };
      expect(truce.state.wars.includes(warKeyOf(f, rival))).toBe(!good.good);
      const goal = counterTarget(world, s, f, war(s));
      if (goal) {
        const counter = rule(s, f, 'defend', war(s).id, 'counter');
        const w = war(counter.state);
        expect(w).toMatchObject({ religion: SUNNI, target: goal, joiners: [f] });
      } else expect(rule(s, f, 'defend', war(s).id, 'counter').reason).not.toBeNull();
    });

    it('opening the roads may end a holy war over a holy place, but not once a host marches', () => {
      let ended = 0;
      for (let turn = 0; turn < 40; turn++) {
        const s0 = called('jerusalem');
        const s = { ...s0, meta: { ...s0.meta, turn: turn % 10 } };
        const seeded = { ...s, rng: base.rng };
        const r = rule(seeded, war(s).targetOwner, 'defend', war(s).id, 'negotiate');
        expect(r.reason).toBeNull();
        if (!r.state.sanctionedWars.length) ended++;
        expect(realmFaith(r.state, war(s).targetOwner).access).toBe('open');
      }
      expect(ended).toBeLessThan(40);
      const host = called('jerusalem', 'crusade_first');
      expect(rule(host, war(host).targetOwner, 'defend', war(host).id, 'negotiate').reason).toBe(
        'a great host is already on the road',
      );
    });

    it("history's first call comes for certain where its goal is not held, brings the host, and never twice", () => {
      let s = at(base, 1100);
      const r = resolveSanctionedWars(world, s, true, s.rng);
      const d = r.events.find((e) => e.type === 'SanctionedWarDeclared' && e.call !== null);
      expect(d).toMatchObject({ call: 'crusade_first', target: 'jerusalem', reason: 'history' });
      s = r.state;
      const w = s.sanctionedWars.find((x) => x.call === 'crusade_first')!;
      s = { ...s, meta: { ...s.meta, turn: w.hostTurn! } };
      const h = resolveSanctionedWars(world, s, false, r.rng);
      expect(h.state.factions['latin_jerusalem']).toBeDefined();
      expect(
        h.state.sanctionedWars.find((x) => x.call === 'crusade_first')?.joiners ?? [
          'latin_jerusalem',
        ],
      ).toContain('latin_jerusalem');
      const again = resolveSanctionedWars(world, { ...h.state, sanctionedWars: [] }, true, h.rng);
      expect(
        again.events.some((e) => e.type === 'SanctionedWarDeclared' && e.call === 'crusade_first'),
      ).toBe(false);
      // Held by the faith already, there is nothing to call for.
      let held = at(base, 1100);
      for (const t of ['jerusalem', 'antioch', 'edessa']) held = owned(held, t, 'papacy');
      const none = resolveSanctionedWars(world, held, true, held.rng);
      expect(
        none.events.some((e) => e.type === 'SanctionedWarDeclared' && e.call === 'crusade_first'),
      ).toBe(false);
    });

    it('a player is never carried into a new war when a holy war turns aside', () => {
      // Two realms with neighbours of another faith besides the goal.
      const [a, b] = latins().filter((f) =>
        settlementsOf(base.settlements, f).some((id) =>
          (world.neighbours[id] ?? []).some(
            (n) =>
              n !== 'zaragoza' &&
              isSanctionedTarget(world, base, LATIN, n) &&
              religionOf(world, base, base.settlements[n]!.owner) !== LATIN,
          ),
        ),
      );
      const sure = { ...world, faith: { ...world.faith, turnAsideBp: 10000, quarrelBp: 10000 } };
      let s: GameState = { ...called(), players: [{ ...base.players[0]!, factionId: a! }] };
      s = applyCommands(world, s, [
        { type: 'JoinSanctionedWar', factionId: a!, warId: war(s).id },
        { type: 'JoinSanctionedWar', factionId: b!, warId: war(s).id },
      ]).state;
      const wars = s.wars.filter((w) => w.split('|').includes(a!)).length;
      const r = resolveSanctionedWars(sure, s, true, s.rng);
      const turned = r.events.find((e) => e.type === 'HolyWarTurned');
      expect(r.events.some((e) => e.type === 'HolyWarQuarrel')).toBe(true);
      expect(turned).toBeDefined();
      const w = r.state.sanctionedWars.find((x) => x.id === war(s).id)!;
      expect(w.aside).toBe('zaragoza');
      expect(w.joiners).not.toContain(a!);
      expect(r.state.wars.filter((x) => x.split('|').includes(a!)).length).toBe(wars);
    });
  });

  describe('movements (R9)', () => {
    const town = 'prague';
    const f = () => base.settlements[town]!.owner;
    const stirred = (support = 50, id = 'chalice_movement') =>
      refreshFaith(world, beginMovement(base, id, town, support));

    it('names its causes, and heavy tax and disfavour are among them', () => {
      const s = {
        ...changeStanding(base, f(), -60),
        settlements: {
          ...base.settlements,
          [town]: { ...base.settlements[town]!, taxRate: 3 as const, rioting: true },
        },
      };
      expect(movementCauses(world, s, town)).toEqual(
        expect.arrayContaining(['outOfFavour', 'tax', 'disaster']),
      );
    });

    it('unsettles a town until it is answered; reform calms it; force makes it worse', () => {
      const s = rich(stirred(), f());
      const m = faithOf(s).movements[0]!;
      const plain = movementOrder(world, s, m, town);
      expect(plain).toBeLessThan(0);
      expect(orderBreakdown(world, s.settlements, s.factions, town).holy).toBeLessThan(
        orderBreakdown(world, base.settlements, base.factions, town).holy,
      );
      const order = (answer: string) => {
        const r = rule(s, f(), 'movement', m.id, answer);
        expect(r.reason).toBeNull();
        return movementOrder(world, r.state, faithOf(r.state).movements[0]!, town);
      };
      expect(order('reform')).toBeGreaterThan(0);
      expect(order('suppress')).toBeLessThan(plain);
      expect(order('adopt')).toBeGreaterThan(plain);
      expect(rule(base, f(), 'movement', m.id, 'reform').reason).toBe(
        'it has not reached your lands',
      );
    });

    it('suppression wins it fewer followers and a worse name', () => {
      const s = rich(stirred(), f());
      const id = faithOf(s).movements[0]!.id;
      const next = (answer: string) => {
        const r = rule(s, f(), 'movement', id, answer).state;
        const y = yearlyRulings(world, r, 1410, r.rng).state;
        return {
          support: faithOf(y).movements[0]!.towns[town] ?? 0,
          name: r.reputation[f()] ?? 0,
        };
      };
      expect(next('suppress').support).toBeLessThan(next('tolerate').support);
      expect(next('adopt').support).toBeGreaterThan(next('tolerate').support);
      expect(next('suppress').name).toBeLessThan(next('tolerate').name);
    });

    it('begins only in its time, and only once', () => {
      const early = yearlyRulings(world, base, 1001, base.rng).events;
      expect(early.some((e) => e.type === 'MovementBegan' && e.movement === 'lollards')).toBe(
        false,
      );
      const sure = {
        ...world,
        movementDefs: world.movementDefs.map((d) => ({ ...d, chancePerYearBp: 10000 })),
      };
      const s = at(base, 1405);
      const first = yearlyRulings(sure, yearlyRulings(sure, s, 1405, s.rng).state, 1406, s.rng);
      const ids = faithOf(first.state).movements.map((m) => m.id);
      expect(ids).toContain('chalice_movement');
      expect(new Set(ids).size).toBe(ids.length);
    });

    it('becomes a church of its own only from its time, and only with many towns behind it', () => {
      const sure = { ...world, faith: { ...world.faith, breakBp: 10000 } };
      const near = sortedIds(base.settlements)
        .filter((t) => (base.settlements[t]!.religion[LATIN] ?? 0) > 6000)
        .slice(0, 5);
      const towns = Object.fromEntries(near.map((t) => [t, 80]));
      const with80 = (s: GameState) =>
        withFaith(s, {
          movements: [
            { id: 'chalice_movement', sinceYear: 1340, towns, answers: {}, broken: false },
          ],
        });
      expect(near.length).toBeGreaterThanOrEqual(world.faith.breakTowns);
      const before = yearlyRulings(sure, with80(at(base, 1350)), 1350, base.rng);
      expect(before.events.some((e) => e.type === 'MovementBroke')).toBe(false);
      const after = yearlyRulings(sure, with80(at(base, 1410)), 1410, base.rng);
      expect(after.events).toContainEqual(
        expect.objectContaining({ type: 'MovementBroke', to: 'reformed_church' }),
      );
      const st = after.state.settlements[near[0]!]!;
      expect(st.religion['reformed_church']).toBeGreaterThan(0);
      expect(sortedIds(st.religion).reduce((n, r) => n + st.religion[r]!, 0)).toBe(10000);
    });
  });

  describe('the schism and rival claimants (R10)', () => {
    it('does not break in 1000; strain grows by the year and faster at war', () => {
      expect(faithOf(base).schism).toEqual({ tension: world.faith.schismStart, broken: false });
      const s = { ...base, wars: [] };
      const calm = faithOf(yearlyRulings(world, s, 1001, s.rng).state).schism.tension;
      const w = startWar(s, 'byzantium', 'papacy');
      const hot = faithOf(yearlyRulings(world, w, 1001, s.rng).state).schism.tension;
      expect(calm).toBe(world.faith.schismStart + 1);
      expect(hot).toBe(calm + 1);
    });

    it('rulers may soften or worsen it; it can break and be healed by a council', () => {
      const s = rich(base, 'byzantium', 50);
      expect(
        faithOf(rule(s, 'byzantium', 'schism', 'churches', 'soften').state).schism.tension,
      ).toBe(world.faith.schismStart - world.faith.schismShift);
      const worse = rule(s, 'byzantium', 'schism', 'churches', 'worsen');
      expect(rule(worse.state, 'byzantium', 'schism', 'churches', 'worsen').reason).toBe(
        'too soon to do this again',
      );
      const sure = {
        ...world,
        faith: { ...world.faith, schismBreakBp: 10000, unionBp: [10000, 0] },
      };
      const tense = withFaith(s, { schism: { tension: 99, broken: false } });
      const broke = yearlyRulings(sure, tense, 1054, s.rng);
      expect(faithOf(broke.state).schism.broken).toBe(true);
      expect(broke.state.history.flags).toContain('schism');
      expect(attitude(world, broke.state, 'byzantium', 'papacy').parts.map((p) => p.key)).toContain(
        'schism',
      );
      let healed = false;
      for (let turn = 100; turn < 130 && !healed; turn++) {
        const t = { ...broke.state, meta: { ...s.meta, turn } };
        const cmd: FaithRuling = {
          type: 'FaithRuling',
          factionId: 'byzantium',
          ruling: 'schism',
          target: 'churches',
          choice: 'union',
        };
        const r = applyCommands(sure, t, [cmd]);
        healed = !faithOf(r.state).schism.broken;
        if (healed) {
          expect(r.state.history.flags).not.toContain('schism');
          expect(r.events.some((e) => e.type === 'SchismHealed')).toBe(true);
        }
      }
      expect(healed).toBe(true);
    });

    it('Córdoba’s caliph is one of two from the start, and each realm holds to at most one', () => {
      expect(faithOf(base).rivals['abbasid_caliphate']?.map((r) => r.id)).toEqual([
        'cordoba_caliph',
      ]);
      expect(realmFaith(base, 'cordoba').recognises).toBe('cordoba_caliph');
      expect(leaderOf(world, base, 'cordoba')!.leader.name).toBe('Hishām II');
      for (const f of sortedIds(faithOf(base).realms)) {
        const claim = realmFaith(base, f).recognises;
        if (claim)
          expect(
            sortedIds(faithOf(base).rivals)
              .flatMap((o) => faithOf(base).rivals[o]!)
              .filter((r) => r.id === claim),
          ).toHaveLength(1);
      }
      // The claim falls with the city.
      const lost = yearlyRulings(world, owned(base, 'cordoba', 'fatimids'), 1010, base.rng);
      expect(faithOf(lost.state).rivals['abbasid_caliphate']).toBeUndefined();
      expect(realmFaith(lost.state, 'cordoba').recognises).toBeNull();
    });

    it('a realm may change whom it recognises, and a council may end the matter', () => {
      let s = rich(base, 'cordoba', 60);
      s = rule(s, 'cordoba', 'recognise', 'abbasid_caliphate', 'seat').state;
      expect(realmFaith(s, 'cordoba').recognises).toBeNull();
      expect(s.factions['cordoba']!.standing).toBe(30);
      const sure = { ...world, faith: { ...world.faith, councilBp: [9000, 0] } };
      let ended = false;
      for (let turn = 0; turn < 20 && !ended; turn++) {
        const t = { ...rich(base, 'cordoba', 60), meta: { ...base.meta, turn } };
        const cmd: FaithRuling = {
          type: 'FaithRuling',
          factionId: 'cordoba',
          ruling: 'council',
          target: 'abbasid_caliphate',
        };
        ended = !faithOf(applyCommands(sure, t, [cmd]).state).rivals['abbasid_caliphate'];
      }
      expect(ended).toBe(true);
    });

    it('when Baghdad is lost to the faith, a caliph is raised at Cairo', () => {
      const sure = {
        ...world,
        claimants: world.claimants.map((c) => ({ ...c, chancePerYearBp: 10000 })),
      };
      let s = at(owned(base, 'baghdad', 'papacy'), 1260);
      s = withFaith(owned(s, 'cairo', 'ghaznavids'), {
        rivals: {},
        prestige: { abbasid_caliphate: 10 },
      });
      const r = yearlyRulings(sure, s, 1260, s.rng);
      expect(faithOf(r.state).rivals['abbasid_caliphate']?.[0]?.id).toBe('cairo_abbasids');
      expect(realmFaith(r.state, 'ghaznavids').recognises).toBe('cairo_abbasids');
    });

    it('an office in poor repute draws claimants', () => {
      const sure = { ...world, faith: { ...world.faith, rivalBp: 10000 }, claimants: [] };
      const low = shiftPrestige(world, base, 'papacy_office', -50);
      const r = yearlyRulings(sure, low, 1080, low.rng);
      expect(r.events.some((e) => e.type === 'RivalAppeared' && e.office === 'papacy_office')).toBe(
        true,
      );
    });
  });

  describe('other faiths, and a ruler who changes his own (R11)', () => {
    /** A realm with a large minority. */
    const mixed = () => {
      for (const f of sortedIds(base.factions)) {
        const own = religionOf(world, base, f);
        const other = realmShares(base, f).find((x) => x.faith !== own && x.share >= 2000);
        if (other && !world.authorities.some((a) => a.holder === f))
          return { f, own: own!, other: other.faith };
      }
      throw new Error('no mixed realm');
    };
    const townOf = (s: GameState, f: string, faith: string) =>
      [...settlementsOf(s.settlements, f)].sort(
        (a, b) =>
          (s.settlements[b]!.religion[faith] ?? 0) - (s.settlements[a]!.religion[faith] ?? 0),
      )[0]!;

    it('a kinder policy brings order and learning, a harsher one costs both', () => {
      const { f, other } = mixed();
      const s = rich(base, f);
      const town = townOf(s, f, other);
      const under = (p: string) => {
        const r = p === 'tolerated' ? s : rule(s, f, 'policy', other, p).state;
        return {
          order: rulingOrder(world, r, town).reduce((n, x) => n + x.value, 0),
          bonus: rulingBonus(world, r).get(town) ?? {},
          pull: faithPressure(world, r, town).filter((x) => x.source === 'policy'),
        };
      };
      expect(under('protected').order).toBeGreaterThan(0);
      expect(under('tolerated').order).toBe(0);
      expect(under('taxed').bonus['taxBp']).toBeGreaterThan(0);
      expect(under('restricted').order).toBeLessThan(under('taxed').order);
      expect(under('pressed').order).toBeLessThan(under('restricted').order);
      expect(under('pressed').bonus['techDiffusionBp']).toBeLessThan(0);
      expect(under('pressed').pull).toHaveLength(1);
      const r = rule(s, f, 'policy', other, 'protected').state;
      expect(rule(r, f, 'policy', other, 'taxed').reason).toBe('too soon to do this again');
      expect(rule(s, f, 'policy', religionOf(world, s, f)!, 'taxed').reason).toBe(
        'that is the faith of the crown',
      );
    });

    it('people once pressed remember it for a generation, less each year', () => {
      const { f, other } = mixed();
      const town = townOf(base, f, other);
      const harsh = rule(base, f, 'policy', other, 'pressed').state;
      const later = { ...harsh, meta: { ...harsh.meta, turn: turnsForYears(6, 2) } };
      const eased = rule(later, f, 'policy', other, 'tolerated');
      expect(eased.reason).toBeNull();
      const after = (years: number) =>
        rulingOrder(
          world,
          {
            ...eased.state,
            meta: { ...eased.state.meta, turn: later.meta.turn + turnsForYears(years, 2) },
          },
          town,
        ).reduce((n, x) => n + x.value, 0);
      expect(after(1)).toBeLessThan(0);
      expect(after(15)).toBeGreaterThan(after(1));
      expect(after(30)).toBe(0);
    });

    it('a ruler may take a faith many of his people hold; the change has its price', () => {
      const { f, own, other } = mixed();
      expect(rule(base, f, 'convert', 'polynesian_oceanic').reason).toMatch(/of your people/);
      expect(rule(base, 'papacy', 'convert', other).reason).not.toBeNull();
      let s = base;
      for (const t of settlementsOf(s.settlements, f))
        s = {
          ...s,
          settlements: {
            ...s.settlements,
            [t]: { ...s.settlements[t]!, religion: { [own]: 4000, [other]: 6000 } },
          },
        };
      const r = rule(s, f, 'convert', other);
      expect(r.reason).toBeNull();
      expect(religionOf(world, r.state, f)).toBe(other);
      expect(r.state.factions[f]!.standing).toBe(0);
      expect(upheavalBp(world, r.state, f)).toBe(-world.faith.convertOrderBp);
      const years = turnsForYears(world.faith.convertYears, 2);
      expect(
        upheavalBp(world, { ...r.state, meta: { ...r.state.meta, turn: s.meta.turn + years } }, f),
      ).toBe(0);
      expect(r.state.reputation[f] ?? 0).toBeLessThan(s.reputation[f] ?? 0);
      expect(rule(r.state, f, 'convert', own).reason).toBe('too soon to do this again');
      expect(GameStateSchema.safeParse(r.state).success).toBe(true);
      // Back to the first faith, the realm carries no mark of another.
      expect(convertCrown(world, r.state, f, own).factions[f]!.religion).toBeUndefined();
    });

    it('cooldowns are kept per matter', () => {
      const s = rule(rich(base, 'byzantium'), 'byzantium', 'schism', 'churches', 'soften').state;
      expect(rulingReady(world, s, 'byzantium', 'schism')).toBe(
        s.meta.turn + turnsForYears(world.faith.policyYears, 2),
      );
      expect(rulingReady(world, s, 'byzantium', 'council')).toBe(0);
    });
  });
});
