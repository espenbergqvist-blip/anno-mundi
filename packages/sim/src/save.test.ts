import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { CommandSchema, type Command } from './commands.ts';
import {
  GameStateSchema,
  LEDGER_TURNS,
  makeSave,
  readSave,
  readSaveSteps,
  SaveFileSchema,
  SCAR_TURNS,
  trimScars,
  type MigrationContext,
} from './save.ts';
import { SAVE_VERSION, type GameState } from './state.ts';
import { hashState } from './hash.ts';
import { monumentWorld, testGame, testMonument, testWorld } from './testing/fixtures.ts';
import { processTurn } from './turn.ts';

const world = testWorld();
const ctx: MigrationContext = {
  world,
  scenarioId: 'test',
  startingTreasury: { alpha: 5000, beta: 3000 },
};
const fixture = (n: number) =>
  JSON.parse(
    readFileSync(new URL(`../../../tests/fixtures/save_v${n}.json`, import.meta.url), 'utf8'),
  );

describe('saves', () => {
  it('round-trips through JSON with a matching hash', () => {
    let s = testGame(world);
    for (let i = 0; i < 25; i++)
      s = processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng).state;
    const save = makeSave(s, 'test');
    const loaded = readSave(JSON.parse(JSON.stringify(save)));
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.save.state).toEqual(s);
      expect(loaded.migratedFrom).toBeNull();
    }
  });

  it('detects tampering through the hash', () => {
    const save = JSON.parse(JSON.stringify(makeSave(testGame(world), 'test')));
    save.state.factions.alpha.treasury = 999999;
    const r = readSave(save);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/hash mismatch/);
  });

  it('rejects junk, future versions and broken state with a reason', () => {
    expect(readSave(null).ok).toBe(false);
    expect(readSave({}).ok).toBe(false);
    expect(readSave({ saveVersion: 999 }).ok).toBe(false);
    expect(readSave({ saveVersion: 0 }).ok).toBe(false);
    const save = JSON.parse(JSON.stringify(makeSave(testGame(world), 'test')));
    save.state.rng = 'x';
    expect(readSave(save).ok).toBe(false);
    const bad = JSON.parse(JSON.stringify(makeSave(testGame(world), 'test')));
    delete bad.gameVersion;
    expect(readSave(bad).ok).toBe(false);
  });
});

describe('save migrations', () => {
  it('format 10 → 11 (Phase 9): settlements new to the world are added as in 1000', () => {
    const raw = fixture(10) as {
      state: { settlements: Record<string, unknown>; factions: Record<string, unknown> };
    };
    const { cc, dd, ...rest } = raw.state.settlements;
    void cc;
    void dd;
    const { beta, ...otherFactions } = raw.state.factions;
    void beta;
    // A save from before cc and dd existed, in which beta (dd's realm of 1000) is gone.
    const older = { ...raw, state: { ...raw.state, settlements: rest, factions: otherFactions } };
    (older as unknown as { stateHash: string }).stateHash = hashState(older.state as never);
    const r = readSave(older, ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(Object.keys(r.save.state.settlements).sort()).toEqual(['aa', 'bb', 'cc', 'dd']);
    expect(r.save.state.settlements['cc']!.owner).toBe('independent');
    // dd's realm is not in the game: it starts independent under its own name.
    expect(r.save.state.settlements['dd']!.owner).toBe('independent');
    expect(r.save.state.settlements['dd']!.garrison.length).toBeGreaterThan(0);
  });

  for (const version of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]) {
    it(`upgrades the format ${version} fixture save to an observer game that keeps its calendar and plays on`, () => {
      const raw = fixture(version);
      const r = readSave(raw, ctx);
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.migratedFrom).toBe(version);
      expect(r.save.saveVersion).toBe(SAVE_VERSION);
      expect(r.save.state.meta.turn).toBe(3);
      expect(r.save.state.meta.seed).toBe(5);
      expect(r.save.state.players).toEqual([{ id: 'p1', factionId: null }]);
      expect(Object.keys(r.save.state.settlements)).toEqual(['aa', 'bb', 'cc', 'dd']);
      const next = processTurn(
        world,
        r.save.state,
        [{ type: 'EndTurn', playerId: 'p1' }],
        r.save.state.rng,
      ).state;
      expect(next.meta.turn).toBe(4);
      // Format 5: every faction has a court with a living ruler.
      for (const f of Object.keys(r.save.state.factions).sort()) {
        const ruler = r.save.state.courts[f]?.ruler;
        expect(ruler, f).toBeTruthy();
        expect(r.save.state.characters[ruler!]!.deathYear).toBeNull();
      }
      if (version === 4) expect(Object.keys(r.save.state.armies)).toEqual(['army_1']);
    });
  }

  it('needs the game data to upgrade format 2, and refuses a damaged old save', () => {
    expect(readSave(fixture(2))).toMatchObject({ ok: false });
    const raw = fixture(1);
    raw.state.meta.turn = 50;
    expect(readSave(raw, ctx).ok).toBe(false);
  });
});

describe('the message ledger (Phase 12b)', () => {
  it('a format 11 save gains an empty ledger', () => {
    const r = readSave(fixture(11), ctx);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.save.ledger).toEqual([]);
  });
  it('keeps only the last LEDGER_TURNS turns and does not touch the state hash', () => {
    const s = testGame(world);
    const turn = s.meta.turn;
    const ledger = [
      { turn: turn - LEDGER_TURNS, faction: 'alpha', kind: 'war', text: 'old', mine: true },
      { turn, faction: 'alpha', kind: 'war', text: 'new', mine: true, realms: ['beta'] },
    ];
    const save = makeSave(s, 'test', undefined, ledger);
    expect(save.ledger.map((e) => e.text)).toEqual(['new']);
    expect(save.stateHash).toBe(makeSave(s, 'test').stateHash);
    const r = readSave(JSON.parse(JSON.stringify(save)));
    expect(r.ok && r.save.ledger).toEqual([ledger[1]]);
  });
});

describe('the Chronicle (Phase 13b)', () => {
  it('a format 12 save gains an empty Chronicle and keeps its ledger', () => {
    const r = readSave(fixture(12), ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe(12);
    expect(r.save.chronicle).toEqual([]);
    expect(r.save.ledger).toEqual([]);
  });
  it('keeps every entry of the whole campaign and does not touch the state hash', () => {
    const s = testGame(world);
    const chronicle = [
      { turn: 0, kind: 'reign', realm: 'alpha', character: 'c1', name: 'Ada', a: 'start' },
      { turn: s.meta.turn + 500, kind: 'war', realm: 'alpha', a: 'alpha', b: 'beta' },
      { turn: 3, kind: 'world', a: 'schism_1054' },
    ];
    const save = makeSave(s, 'test', undefined, [], chronicle);
    expect(save.chronicle).toEqual(chronicle);
    expect(save.stateHash).toBe(makeSave(s, 'test').stateHash);
    const r = readSave(JSON.parse(JSON.stringify(save)));
    expect(r.ok && r.save.chronicle).toEqual(chronicle);
  });
  it('refuses an entry with text in it', () => {
    const save = JSON.parse(JSON.stringify(makeSave(testGame(world), 'test')));
    save.chronicle = [{ turn: 1, kind: 'war', text: 'In the year…' }];
    expect(readSave(save).ok).toBe(false);
  });
});

describe('rulers with memory (Phase 15a)', () => {
  it('a format 14 grievance becomes an old quarrel remembered by the same realm', () => {
    const r = readSave(fixture(14), ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe(14);
    const rel = r.save.state.relations['alpha|beta']!;
    expect(rel).not.toHaveProperty('grievance');
    expect(rel.memories['beta']).toEqual([{ kind: 'old', amount: -40, turn: 3 }]);
  });
});

describe('scars of sacked towns (Phase 14a)', () => {
  it('a format 13 save gains no scars and keeps its Chronicle', () => {
    const r = readSave(fixture(13), ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe(13);
    expect(r.save.scars).toEqual({});
    expect(r.save.chronicle).toEqual([]);
  });
  it('forgets sacks older than SCAR_TURNS and does not touch the state hash', () => {
    const s = testGame(world);
    const t = s.meta.turn + SCAR_TURNS + 5;
    expect(trimScars({ bb: t - SCAR_TURNS - 1, aa: t - 2 }, t)).toEqual({ aa: t - 2 });
    const scars = { aa: s.meta.turn };
    const save = makeSave(s, 'test', undefined, [], [], scars);
    expect(save.scars).toEqual(scars);
    expect(save.stateHash).toBe(makeSave(s, 'test').stateHash);
    const r = readSave(JSON.parse(JSON.stringify(save)));
    expect(r.ok && r.save.scars).toEqual(scars);
  });
});

describe('town policies (Phase 15b)', () => {
  it('a format 15 save starts with no policies', () => {
    const r = readSave(fixture(15), ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe(15);
    expect(r.save.state.policies).toEqual({});
  });
});

describe('storming after besieging (Phase 17a)', () => {
  it('a format 16 save loads as format 17 with its sieges unchanged', () => {
    const raw = fixture(16);
    const r = readSave(raw, ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe(16);
    expect(r.save.saveVersion).toBe(SAVE_VERSION);
    expect(r.save.state.settlements).toEqual(raw.state.settlements);
  });
});

describe('defeats and hunger (Phase 17b-1)', () => {
  it('a format 17 save loads as format 18 with its armies and towns unchanged', () => {
    const raw = fixture(17);
    const r = readSave(raw, ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe(17);
    expect(r.save.saveVersion).toBe(SAVE_VERSION);
    expect(r.save.state.settlements).toEqual(raw.state.settlements);
    expect(r.save.state.armies).toEqual(raw.state.armies);
  });
});

describe('winters in the snow (Phase 17b-2)', () => {
  it('a format 18 save loads as format 19 with its armies unchanged', () => {
    const raw = fixture(18);
    const r = readSave(raw, ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe(18);
    expect(r.save.saveVersion).toBe(SAVE_VERSION);
    expect(r.save.state.armies).toEqual(raw.state.armies);
  });
});

describe('floods of a changing river (Phase 17c-1)', () => {
  it('a format 19 save loads as format 20 with its towns unchanged', () => {
    const raw = fixture(19);
    const r = readSave(raw, ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe(19);
    expect(r.save.saveVersion).toBe(SAVE_VERSION);
    expect(r.save.state.settlements).toEqual(raw.state.settlements);
  });
});

describe('starting maps of the known world (Phase 17c-3)', () => {
  it('a format 20 save loads as format 21, everyone still knowing everything', () => {
    const raw = fixture(20);
    const r = readSave(raw, ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe(20);
    expect(r.save.saveVersion).toBe(SAVE_VERSION);
    expect(r.save.state.knowledge).toBeUndefined();
    expect(r.save.state.settlements).toEqual(raw.state.settlements);
  });

  it('a format 21 save loads as format 22 with its calendar unchanged', () => {
    const raw = fixture(21);
    const r = readSave(raw, ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe(21);
    expect(r.save.saveVersion).toBe(SAVE_VERSION);
    expect(r.save.pacing).toBe(2);
    expect(r.save.state.meta.pacing).toBe(2);
    expect(r.save.state.settlements).toEqual(raw.state.settlements);
  });

  it('a format 22 save loads as format 23, with no session and unnamed players', () => {
    const raw = fixture(22);
    const r = readSave(raw, ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe(22);
    expect(r.save.saveVersion).toBe(SAVE_VERSION);
    expect(r.save.state.meta.session).toBeUndefined();
    expect(r.save.state.players).toEqual(raw.state.players);
    expect(r.save.state.settlements).toEqual(raw.state.settlements);
  });

  it('a format 23 save loads as format 24, with religious life begun', () => {
    const raw = fixture(23);
    const r = readSave(raw, ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe(23);
    expect(r.save.saveVersion).toBe(SAVE_VERSION);
    const faith = r.save.state.faith;
    expect(faith.figures).toEqual([]);
    expect(faith.realms).toEqual({});
    // The test world has no religious offices; realms still have a standing with their faith.
    for (const f of Object.keys(r.save.state.factions))
      if (world.factions[f]) expect(r.save.state.factions[f]!.standing).toBeTypeOf('number');
    expect(r.save.state.wars).toEqual(raw.state.wars);
    expect(r.save.state.meta.turn).toBe(raw.state.meta.turn);
  });

  it('a format 27 save loads as format 28: a town calmed by a cleric stays calm for its years', () => {
    const raw = fixture(27);
    expect(raw.state.faith.calm).toEqual({ aa: 11 });
    const r = readSave(raw, ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe(27);
    expect(r.save.saveVersion).toBe(SAVE_VERSION);
    expect(r.save.state.faith.calm).toEqual({ aa: [11] });
    expect(r.save.state.agents).toEqual(raw.state.agents);
    expect(r.save.state.settlements).toEqual(raw.state.settlements);
    let s = r.save.state;
    const felt: number[] = [];
    for (let i = 0; i < 5; i++) {
      s = processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng).state;
      felt.push(s.settlements['aa']!.holyOrderBp ?? 0);
    }
    // Saved in turn 6, felt until turn 11 (2% of order each: balance `faith.calmOrderBp`).
    expect(felt).toEqual([200, 200, 200, 200, 0]);
  });

  it('a format 28 save loads as format 29; agents can then make long journeys', () => {
    const raw = fixture(28);
    expect(raw.recentLog.flat().map((c: Command) => c.type)).toEqual([
      'SetAgentTask',
      'MoveAgent',
      'EndTurn',
    ]);
    const r = readSave(raw, ctx);
    expect(r).toMatchObject({ ok: true, migratedFrom: 28 });
    if (!r.ok) return;
    expect(r.save.state).toEqual({
      ...raw.state,
      meta: { ...raw.state.meta, saveVersion: SAVE_VERSION },
    });
    // A journey under way is saved too.
    const a = r.save.state.agents['agent_2']!;
    const plan = [a.tile + 1, a.tile + 2];
    const going = { ...r.save.state, agents: { ...r.save.state.agents, agent_2: { ...a, plan } } };
    const again = readSave(JSON.parse(JSON.stringify(makeSave(going, 'test'))), ctx);
    expect(again.ok && again.save.state.agents['agent_2']!.plan).toEqual(plan);
  });

  it('a format 29 save loads as format 30: the monuments of 1000 stand, nothing else changes', () => {
    const raw = fixture(29);
    const world = monumentWorld([
      testMonument('aa', { standing: true, effects: { main: 'orderBp', minor: null } }),
      testMonument('bb'),
    ]);
    const r = readSave(raw, { ...ctx, world });
    expect(r).toMatchObject({ ok: true, migratedFrom: 29 });
    if (!r.ok) return;
    const aa = r.save.state.settlements['aa']!;
    expect(aa.monument).toEqual({ stage: 1 });
    expect(aa.wonderBonus).toEqual({ orderBp: 150 });
    // The other one can be begun when its time comes; no coin was taken or given.
    expect(r.save.state.settlements['bb']!.monument).toBeUndefined();
    const { monument: _m, wonderBonus: _w, ...rest } = aa;
    void [_m, _w];
    expect({ ...r.save.state, settlements: { ...r.save.state.settlements, aa: rest } }).toEqual({
      ...raw.state,
      meta: { ...raw.state.meta, saveVersion: SAVE_VERSION },
    });
    // Works under way and damage are saved too.
    const works = {
      kind: 'build',
      by: 'alpha',
      turnsLeft: 2,
      total: 6,
      cost: 9,
      since: 1,
    } as const;
    const busy = {
      ...r.save.state,
      settlements: {
        ...r.save.state.settlements,
        aa: { ...aa, monument: { stage: 1 as const, damaged: true as const, works, credited: 4 } },
      },
    };
    const again = readSave(JSON.parse(JSON.stringify(makeSave(busy, 'test'))), ctx);
    expect(again.ok && again.save.state.settlements['aa']!.monument).toEqual(
      busy.settlements.aa.monument,
    );
  });

  it('the orders older saves remember are dropped unread, whatever stands there (speed pass 5)', () => {
    const raw = fixture(27);
    const end = { type: 'EndTurn', playerId: 'p1' };
    const order = { type: 'AgentAction', factionId: 'alpha', agentId: 'a', targetId: 'aa' };
    raw.recentLog = [
      [{ ...order, action: 'calm' }, end],
      [{ ...order, action: 'debate' }, { type: 'NoSuchOrder' }, null, end],
      'damaged',
    ];
    const r = readSave(raw, ctx);
    expect(r).toMatchObject({ ok: true, migratedFrom: 27 });
    if (!r.ok) return;
    expect(r.save.recentLog).toEqual([]);
    expect(r.save.state.settlements).toEqual(raw.state.settlements);
    // The same for a save of this version.
    const now = makeSave(r.save.state, 'test');
    const again = readSave({ ...now, recentLog: raw.recentLog }, ctx);
    expect(again).toMatchObject({ ok: true, migratedFrom: null });
    expect(again.ok && again.save).toEqual(now);
  });

  it('a save carries an empty list of orders, which earlier versions of the game can read', () => {
    const save = JSON.parse(JSON.stringify(makeSave(testGame(world), 'test')));
    // Yesterday's version refuses a save without the field, or with anything else but lists of
    // orders in it: this is its rule, word for word.
    expect(save).toHaveProperty('recentLog');
    expect(z.array(z.array(CommandSchema)).safeParse(save.recentLog).success).toBe(true);
    expect(save.recentLog).toEqual([]);
  });

  it('a save keeps agents in training and clerics’ tasks', () => {
    const s = testGame(world);
    const aa = s.settlements['aa']!;
    const state: GameState = {
      ...s,
      agents: {
        a: {
          id: 'a',
          owner: 'alpha',
          kind: 'cleric',
          name: 'A',
          skill: 2,
          tile: world.settlementTile['aa']!,
          movement: 0,
          birthYear: 970,
          lifespan: 70,
          task: 'spread',
        },
      },
      settlements: {
        ...s.settlements,
        aa: { ...aa, recruitQueue: [{ unit: 'spy', agent: 'spy', turnsLeft: 1, cost: 500 }] },
      },
    };
    const r = readSave(JSON.parse(JSON.stringify(makeSave(state, 'test'))));
    expect(r.ok && r.save.state).toEqual(state);
  });

  it('a format 26 save loads as format 27: agents in service have an age, and years left', () => {
    const raw = fixture(26);
    const r = readSave(raw, ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe(26);
    expect(r.save.saveVersion).toBe(SAVE_VERSION);
    const agents = r.save.state.agents;
    expect(Object.keys(agents)).toEqual(['agent_1', 'agent_2', 'agent_3']);
    // Saved after five half-years: the summer of 1002 has passed.
    expect(Object.values(agents).map((a) => 1002 - a.birthYear)).toEqual([30, 34, 38]);
    expect(Object.values(agents).map((a) => a.lifespan)).toEqual([55, 68, 60]);
    for (const id of Object.keys(agents)) expect(agents[id]).toMatchObject(raw.state.agents[id]);
    const next = processTurn(
      world,
      r.save.state,
      [{ type: 'EndTurn', playerId: 'p1' }],
      r.save.state.rng,
    ).state;
    expect(Object.keys(next.agents)).toHaveLength(3);
  });

  it('a format 25 save loads as format 26: a town massacred lately is petrified for the rest of 8 years', () => {
    const raw = fixture(25);
    const r = readSave(raw, ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe(25);
    expect(r.save.saveVersion).toBe(SAVE_VERSION);
    const { dd, ...others } = r.save.state.settlements;
    // Taken three turns ago: 13 of the 16 half-years are left. The occupied town is unchanged.
    const { dd: ddBefore, ...othersBefore } = raw.state.settlements;
    expect(dd).toEqual({ ...ddBefore, petrified: { turnsLeft: 13, orderBp: 1000 } });
    expect(others).toEqual(othersBefore);
    expect(others['cc']!.conquest!.orderBp).toBe(1500);
    const next = processTurn(
      world,
      r.save.state,
      [{ type: 'EndTurn', playerId: 'p1' }],
      r.save.state.rng,
    ).state;
    expect(next.settlements['dd']!.petrified!.turnsLeft).toBe(12);
  });

  it('a format 30 save loads as format 31: every garrison has all its movement', () => {
    const raw = fixture(30);
    const r = readSave(raw, ctx);
    if (!r.ok) throw new Error(r.reason);
    expect(r.migratedFrom).toBe(30);
    expect(r.save.saveVersion).toBe(SAVE_VERSION);
    expect(r.save.state).toEqual({
      ...raw.state,
      meta: { ...raw.state.meta, saveVersion: SAVE_VERSION },
    });
    // What is left to troops that marched is kept in a save.
    const s = r.save.state;
    const aa = { ...s.settlements['aa']!, garrison: [{ unit: 'lw_levy', men: 9, movement: 7 }] };
    const again = readSave(
      JSON.parse(JSON.stringify(makeSave({ ...s, settlements: { ...s.settlements, aa } }, 'test'))),
      ctx,
    );
    if (!again.ok) throw new Error(again.reason);
    expect(again.save.state.settlements['aa']!.garrison).toEqual(aa.garrison);
  });

  it('a format 24 save loads as format 25: holy wars under way go on, the scripted crusade is gone', () => {
    const raw = fixture(24);
    const r = readSave(raw, ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe(24);
    expect(r.save.saveVersion).toBe(SAVE_VERSION);
    const s = r.save.state;
    expect(s.sanctionedWars).toHaveLength(1);
    expect(s.sanctionedWars[0]).toMatchObject({
      ...raw.state.sanctionedWars[0],
      answers: { alpha: 'join' },
      score: {},
      defences: [],
      spoils: null,
    });
    // The churches had broken, and the First Crusade had been: neither happens again.
    expect(s.faith.schism).toEqual({ tension: 100, broken: true });
    expect(s.faith.called).toEqual(['crusade_first']);
    expect(s.crises['crusade_crisis']).toBeUndefined();
    expect(s.settlements).toEqual(raw.state.settlements);
    expect(s.wars).toEqual(raw.state.wars);
    // And the game goes on from there.
    const next = processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng).state;
    expect(next.meta.turn).toBe(s.meta.turn + 1);
    expect(GameStateSchema.safeParse(next).success).toBe(true);
  });
});

describe('a save read in pieces (speed pass 5)', () => {
  type Raw = Record<string, unknown> & { state: Record<string, Record<string, unknown>> };
  const copy = (raw: unknown) => JSON.parse(JSON.stringify(raw)) as Raw;

  /** A save with long records and lists of every kind, their entries not in sorted order. */
  const long = (): Raw => {
    const s = testGame(world);
    const person = {
      faction: 'alpha',
      female: false,
      birthYear: 980,
      deathYear: null,
      lifespan: 60,
      father: null,
      mother: null,
      spouse: null,
      dynasty: null,
      family: true,
      attrs: { command: 1, administration: 2, piety: 3, influence: 4, renown: 0 },
      traits: { able: 1 },
      retinue: [],
      adoptable: false,
    };
    const army = {
      owner: 'alpha',
      tile: world.settlementTile['aa']!,
      units: [{ unit: 'spear', men: 100, exp: 0 }],
      captain: { command: 1 },
      general: null,
      landed: false,
      movement: 0,
    };
    const ids = (n: number, name: string) =>
      Array.from({ length: n }, (_, i) => `${name}_${(i * 37) % n}`);
    const state: GameState = {
      ...s,
      characters: {
        ...Object.fromEntries(ids(150, 'ch').map((id) => [id, { ...person, id, name: `“${id}”` }])),
        ...s.characters,
      },
      armies: {
        ...s.armies,
        ...Object.fromEntries(ids(70, 'army').map((id) => [id, { ...army, id }])),
      },
      sackMemory: ids(200, 'sack').map((by) => ({ culture: 'c', by, untilYear: 1200 })),
    };
    const { turn } = state.meta;
    return copy(
      makeSave(
        state,
        'test',
        undefined,
        ids(130, 'line').map((text) => ({ turn, faction: 'a', kind: 'war', text, mine: true })),
        ids(129, 'c').map((a, i) => ({ turn: i, kind: 'war', a })),
        // (Ids that are numbers come first in a record, however they were added.)
        Object.fromEntries([...ids(80, 'town'), '12', '7'].map((id) => [id, turn])),
      ),
    );
  };

  it('is the very save that the rules read in one go, everything in the same order', () => {
    const raw = long();
    const r = readSave(raw);
    expect(r).toMatchObject({ ok: true, migratedFrom: null });
    if (!r.ok) return;
    const whole = { ...SaveFileSchema.parse(raw), state: GameStateSchema.parse(raw.state) };
    expect(JSON.stringify(r.save)).toBe(JSON.stringify(whole));
    expect(r.save).toEqual(whole);
    expect(r.save.stateHash).toBe(hashState(r.save.state));
  });

  it('gives the same in many small pieces, whatever else is read in between', () => {
    for (const raw of [long(), fixture(1), fixture(15), fixture(27), fixture(29), null, 7, {}]) {
      const expected = readSave(copy(raw), ctx);
      const steps = readSaveSteps(raw, ctx);
      let pieces = 0;
      let r = steps.next();
      while (!r.done) {
        if (++pieces % 9 === 0) readSave(fixture(3), ctx);
        r = steps.next();
      }
      expect(r.value).toEqual(expected);
      if (expected.ok) expect(pieces).toBeGreaterThan(9);
    }
  });

  it('says the same about a damaged save, wherever the damage is', () => {
    const raw = long();
    const damages: ((s: Raw) => void)[] = [
      (s) =>
        ((s.state['characters']!['ch_140'] as Record<string, unknown>)['birthYear'] = 'long ago'),
      (s) => ((s.state['armies']!['army_69'] as Record<string, unknown>)['odd'] = 1),
      (s) => ((s.state['sackMemory'] as unknown as unknown[])[180] = { culture: 'c' }),
      (s) => (s.state['odd'] = {}),
      (s) => delete s.state['wars'],
      (s) => (s.state['characters'] = null as never),
      (s) => (s.state['characters'] = [] as never),
      (s) => (s['state'] = 'gone' as never),
    ];
    for (const damage of damages) {
      const broken = copy(raw);
      damage(broken);
      const whole = GameStateSchema.safeParse(broken.state);
      expect(whole.success).toBe(false);
      expect(readSave(broken)).toEqual({
        ok: false,
        reason: `invalid state: ${whole.error!.issues[0]!.message}`,
      });
    }
    const outside: ((s: Raw) => void)[] = [
      (s) => ((s['ledger'] as unknown[])[100] = { turn: 1 }),
      (s) => ((s['chronicle'] as unknown[])[128] = 'war'),
      (s) => ((s['scars'] as Record<string, unknown>)['town_3'] = -1),
      (s) => (s['ledger'] = {}),
      (s) => delete s['scars'],
      (s) => (s['odd'] = 1),
    ];
    for (const damage of outside) {
      const broken = copy(raw);
      damage(broken);
      const whole = SaveFileSchema.safeParse(broken);
      expect(whole.success).toBe(false);
      expect(readSave(broken)).toEqual({ ok: false, reason: whole.error!.issues[0]!.message });
    }
    const changed = copy(raw);
    (changed.state['characters']!['ch_3'] as Record<string, unknown>)['birthYear'] = 900;
    const r = readSave(changed);
    expect(!r.ok && r.reason).toMatch(/state hash mismatch/);
  });
});
