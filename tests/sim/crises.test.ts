import { describe, expect, it } from 'vitest';
import {
  applyPrepareForCrisis,
  choicesFor,
  crisisBonus,
  crisisRealms,
  newGame,
  pairKey,
  plagueCare,
  prepareProblem,
  processTurn,
  resolveCrises,
  resolveWorldEvents,
  seedRng,
  severityOf,
  sortedIds,
  type GameState,
  turnsForYears,
} from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

/** Phase 15a: era crises come with warning, choice and aftermath (Build Prompt v3, Pillar F item 2). */
describe('era crises (Phase 15a)', { timeout: 60_000 }, () => {
  const { world, data } = loadWorld('world_1000');
  const sc = data.scenarios.find((s) => s.id === 'world_1000')!;
  const game = (factionId: string | null = null): GameState =>
    newGame(world, {
      scenarioId: sc.id,
      seed: 1,
      pacing: 2,
      startYear: 1000,
      winterSeverityBp: [2500, 5000, 1700, 800],
      players: [{ id: 'p1', factionId }],
      startingTreasury: sc.startingTreasury,
    });
  /** The state moved to the start of a year (crisis windows are by year). */
  const atYear = (s: GameState, year: number): GameState => ({
    ...s,
    meta: { ...s.meta, turn: turnsForYears(year - 1000, s.meta.pacing) },
  });
  /** Moves to a crisis's last window year, where the warning comes for certain. */
  const warned = (s: GameState, id: string) => {
    const c = world.crises[id]!;
    return resolveCrises(world, atYear(s, c.yearTo), seedRng(3));
  };
  /** Runs the crisis machinery until the outbreak. */
  const brokenOut = (s: GameState, id: string) => {
    const w = warned(s, id);
    const at = w.state.crises[id]!.nextTurn;
    return resolveCrises(world, { ...w.state, meta: { ...w.state.meta, turn: at } }, w.rng);
  };

  it('the data holds the five crises, each wrapping a world event', () => {
    expect(sortedIds(world.crises)).toEqual([
      'cold_crisis',
      'crusade_crisis',
      'mongol_crisis',
      'plague_crisis',
      'seljuk_crisis',
    ]);
    for (const id of sortedIds(world.crises))
      expect(world.worldEvents[world.crises[id]!.worldEvent]).toBeDefined();
  });

  it('a wrapped world event no longer fires by itself', () => {
    const s = atYear(game(), 1206);
    let fired = false;
    let rng = seedRng(1);
    for (let i = 0; i < 40; i++) {
      const r = resolveWorldEvents(
        world,
        { ...s, meta: { ...s.meta, turn: s.meta.turn + i } },
        rng,
      );
      rng = r.rng;
      if (r.events.some((e) => e.type === 'WorldEvent' && e.event === 'rise_of_mongols'))
        fired = true;
    }
    expect(fired).toBe(false);
  });

  it('nothing is announced outside the window', () => {
    const r = resolveCrises(world, atYear(game(), 1010), seedRng(1));
    expect(r.events).toEqual([]);
    expect(r.state.crises).toEqual({});
  });

  it('the warning names the realms in its path, and computer realms choose at once', () => {
    const r = warned(game(), 'mongol_crisis');
    const warning = r.events.find((e) => e.type === 'CrisisWarning');
    expect(warning).toMatchObject({ crisis: 'mongol_crisis', outbreakYear: 1225 + 4 });
    const run = r.state.crises['mongol_crisis']!;
    expect(run.stage).toBe('warned');
    expect(run.threatened.length).toBeGreaterThan(2);
    for (const f of run.threatened) expect(run.prepared[f]).toBeDefined();
  });

  it('realms in debt can still take the free choice (found in a long run)', () => {
    const base = game();
    const inDebt: GameState = {
      ...base,
      factions: Object.fromEntries(
        sortedIds(base.factions).map((f) => [f, { ...base.factions[f]!, treasury: -500 }]),
      ),
    };
    const r = warned(inDebt, 'mongol_crisis');
    const run = r.state.crises['mongol_crisis']!;
    expect(run.threatened.length).toBeGreaterThan(2);
    for (const f of run.threatened) expect(run.prepared[f]).toBeDefined();
  });

  it('a player is asked, pays for the choice, and cannot choose twice', () => {
    const base = game();
    const target = crisisRealms(world, atYear(base, 1225), world.crises['mongol_crisis']!)
      .threatened[0]!;
    const r = warned(game(target), 'mongol_crisis');
    const run = r.state.crises['mongol_crisis']!;
    expect(run.prepared[target]).toBeUndefined();
    expect(choicesFor(world, r.state, 'mongol_crisis', target).map((c) => c.id)).toEqual([
      'wait',
      'fortify',
      'submit',
    ]);
    const s = {
      ...r.state,
      factions: {
        ...r.state.factions,
        [target]: { ...r.state.factions[target]!, treasury: 100_000, lastIncome: 1000 },
      },
    };
    const cmd = {
      type: 'PrepareForCrisis' as const,
      factionId: target,
      crisis: 'mongol_crisis',
      choice: 'fortify',
    };
    expect(prepareProblem(world, s, cmd)).toBeNull();
    const garrisonBefore = sortedIds(s.settlements)
      .filter((id) => s.settlements[id]!.owner === target)
      .reduce((n, id) => n + s.settlements[id]!.garrison.length, 0);
    const done = applyPrepareForCrisis(world, s, cmd);
    expect(done.state.factions[target]!.treasury).toBe(100_000 - 4 * 1000);
    const garrisonAfter = sortedIds(done.state.settlements)
      .filter((id) => done.state.settlements[id]!.owner === target)
      .reduce((n, id) => n + done.state.settlements[id]!.garrison.length, 0);
    expect(garrisonAfter).toBeGreaterThan(garrisonBefore);
    expect(prepareProblem(world, done.state, cmd)).toBe('the realm has already chosen');
    expect(prepareProblem(world, s, { ...cmd, choice: 'answer' })).toBe(
      'not a choice open to the realm',
    );
    const poor = {
      ...s,
      factions: { ...s.factions, [target]: { ...s.factions[target]!, treasury: 0 } },
    };
    expect(prepareProblem(world, poor, cmd)).toBe('not enough coin');
  });

  it('a realm that never chose takes the free choice at the outbreak', () => {
    const target = crisisRealms(world, atYear(game(), 1225), world.crises['mongol_crisis']!)
      .threatened[0]!;
    const r = brokenOut(game(target), 'mongol_crisis');
    expect(r.events).toContainEqual({
      type: 'CrisisPrepared',
      crisis: 'mongol_crisis',
      faction: target,
      choice: 'wait',
      byDefault: true,
    });
  });

  it('the outbreak raises the power: those who submitted pay tribute in peace, the rest are at war', () => {
    const r = brokenOut(game(), 'mongol_crisis');
    const run = r.state.crises['mongol_crisis']!;
    expect(run.stage).toBe('raging');
    expect(run.power).toBe('mongols');
    expect(r.state.factions['mongols']).toBeDefined();
    expect(r.events).toContainEqual({
      type: 'CrisisOutbreak',
      crisis: 'mongol_crisis',
      power: 'mongols',
    });
    for (const f of run.threatened) {
      if (!r.state.factions[f]) continue;
      const atWar = r.state.wars.includes(pairKey(f, 'mongols'));
      if (run.prepared[f] === 'submit') {
        expect(atWar).toBe(false);
        expect(r.state.relations[pairKey(f, 'mongols')]!.payments[0]).toMatchObject({
          from: f,
          to: 'mongols',
        });
      } else expect(atWar).toBe(true);
    }
  });

  it('a horde is reinforced each year while it rages, then the crisis ends', () => {
    const r = brokenOut(game(), 'mongol_crisis');
    const men = (s: GameState) =>
      sortedIds(s.settlements)
        .filter((id) => s.settlements[id]!.owner === 'mongols')
        .reduce((n, id) => n + s.settlements[id]!.garrison.length, 0);
    const year = (r.state.meta.turn / 2 + 1) * 2;
    const next = resolveCrises(world, { ...r.state, meta: { ...r.state.meta, turn: year } }, r.rng);
    expect(men(next.state)).toBeGreaterThan(men(r.state));
    const end = r.state.crises['mongol_crisis']!.nextTurn;
    const over = resolveCrises(world, { ...r.state, meta: { ...r.state.meta, turn: end } }, r.rng);
    expect(over.events).toContainEqual({ type: 'CrisisEnded', crisis: 'mongol_crisis' });
    expect(over.state.crises['mongol_crisis']!.stage).toBe('over');
  });

  it('the crusade spares Latin and Orthodox realms, calls the Latin ones, and pays standing', () => {
    const w = warned(game(), 'crusade_crisis');
    const run = w.state.crises['crusade_crisis']!;
    for (const f of run.threatened)
      expect(['latin_christianity', 'eastern_orthodox']).not.toContain(world.factions[f]!.religion);
    expect(run.called.length).toBeGreaterThan(3);
    for (const f of run.called) expect(world.factions[f]!.religion).toBe('latin_christianity');
    const out = brokenOut(game(), 'crusade_crisis');
    expect(out.state.factions['latin_jerusalem']).toBeDefined();
    const after = out.state.crises['crusade_crisis']!;
    for (const f of after.called) {
      const before = w.state.factions[f]!.standing ?? 0;
      const now = out.state.factions[f]!.standing ?? 0;
      if (after.prepared[f] === 'answer') expect(now).toBeGreaterThan(before);
      else expect(now).toBeLessThan(before);
    }
  });

  it('plague: care lessens the losses and quarantine slows the spread', () => {
    const w = warned(game(), 'plague_crisis');
    const run = w.state.crises['plague_crisis']!;
    const set = (f: string, choice: string): GameState => ({
      ...w.state,
      crises: {
        ...w.state.crises,
        plague_crisis: { ...run, prepared: { ...run.prepared, [f]: choice } },
      },
    });
    const f = run.threatened[0]!;
    const none = plagueCare(world, set(f, 'wait'), f);
    const care = plagueCare(world, set(f, 'care'), f);
    const quarantine = plagueCare(world, set(f, 'quarantine'), f);
    expect(none.basePct).toBe(15);
    expect(care.lossPct).toBeLessThan(none.lossPct);
    expect(quarantine.spreadPct).toBeLessThan(none.spreadPct);
  });

  it('a realm that prepared loses clearly fewer people to the plague than one that did not', () => {
    const out = brokenOut(game(), 'plague_crisis');
    const run = out.state.crises['plague_crisis']!;
    const everyone = (choice: string): GameState => ({
      ...out.state,
      crises: {
        ...out.state.crises,
        plague_crisis: {
          ...run,
          prepared: Object.fromEntries(run.threatened.map((f) => [f, choice])),
        },
      },
    });
    const people = (s: GameState) =>
      sortedIds(s.settlements)
        .filter((id) => run.threatened.includes(s.settlements[id]!.owner))
        .reduce((n, id) => n + s.settlements[id]!.population, 0);
    const play = (start: GameState) => {
      let s = start;
      let rng = out.rng;
      for (let i = 0; i < 6; i++) {
        s = { ...s, meta: { ...s.meta, turn: s.meta.turn + 1 } };
        const r = resolveWorldEvents(world, s, rng);
        s = r.state;
        rng = r.rng;
      }
      return people(start) - people(s);
    };
    const lostWaiting = play(everyone('wait'));
    const lostCaring = play(everyone('care'));
    const lostQuarantined = play(everyone('quarantine'));
    expect(lostWaiting).toBeGreaterThan(0);
    // Care: 60% of the losses in each stricken town (fewer, and the same towns struck).
    expect(lostCaring * 100).toBeLessThan(lostWaiting * 75);
    // Quarantine: fewer towns struck.
    expect(lostQuarantined).toBeLessThan(lostWaiting);
  });

  it('cold: granaries feed the realm while the cold lasts', () => {
    const w = brokenOut(game(), 'cold_crisis');
    const run = w.state.crises['cold_crisis']!;
    for (const f of run.threatened) {
      const bonus = crisisBonus(world, w.state, f);
      if (run.prepared[f] === 'granaries') expect(bonus['farmBp']).toBe(1500);
      else expect(bonus['farmBp']).toBeUndefined();
    }
  });

  it('severity follows the difficulty (softened on Easy)', () => {
    const s = game();
    const at = (difficulty: GameState['rules']['difficulty']) =>
      severityOf(world, { ...s, rules: { ...s.rules, difficulty } });
    expect(at('easy')).toBeLessThan(at('normal'));
    expect(at('hard')).toBeGreaterThan(at('normal'));
  });

  it('a whole turn with a crisis warning plays on', () => {
    const s = atYear(game(), 1225);
    const r = processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng);
    expect(r.events.some((e) => e.type === 'CrisisWarning')).toBe(true);
  });
});
