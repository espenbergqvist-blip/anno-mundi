import { describe, expect, it } from 'vitest';
import { MAP_COLS } from '../data/mapFormat.ts';
import { seedRng } from '../rng.ts';
import type { GameState } from '../state.ts';
import { SETTLEMENT_ROW, balance, testGame, testWorld } from '../testing/fixtures.ts';
import { applyCommands, processTurn } from '../turn.ts';
import { refreshFaith } from '../religion/faith.ts';
import { calmBpOf, faithRulesFrom } from '../religion/faithRules.ts';
import { resolveAgents, type AgentState, type ClericTask } from './agents.ts';
import { clericTaskChance, clericTasks } from './clericTasks.ts';
import { clericBpYear, clericWork } from './clerics.ts';

const world = testWorld();
const T = (col: number, row = SETTLEMENT_ROW) => row * MAP_COLS + col;
const cleric = (id: string, tile: number, task?: ClericTask, skill = 2): AgentState => ({
  id,
  owner: 'alpha',
  kind: 'cleric',
  name: id,
  skill,
  tile,
  movement: 0,
  birthYear: 970,
  lifespan: 70,
  ...(task ? { task } : {}),
});
const home = world.settlementTile['aa']!;
const game = (...agents: AgentState[]): GameState => ({
  ...testGame(world),
  agents: Object.fromEntries(agents.map((a) => [a.id, a])),
});
const end = (s: GameState) => processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng);
const withOrder = (s: GameState, id: string, order: number): GameState => ({
  ...s,
  settlements: { ...s.settlements, [id]: { ...s.settlements[id]!, order } },
});
/** Dice with which the first task of the turn succeeds, or fails. */
const dice = (s: GameState, success: boolean): GameState => {
  for (let i = 0; i < 200; i++) {
    const at = { ...s, rng: seedRng(i) };
    const e = clericTasks(world, at, at.rng).events[0];
    if (e?.type === 'AgentResult' && e.success === success) return at;
  }
  throw new Error('no such roll');
};

describe('clerics\u2019 standing tasks (owner request, 27 December 2026)', () => {
  it('the ruler gives a cleric a task, changes it or takes it back; no other agent has one', () => {
    const spy: AgentState = { ...cleric('spy', home), kind: 'spy' };
    const s = game(cleric('a', home), spy, { ...cleric('x', home), owner: 'beta' });
    const set = (g: GameState, agentId: string, task: ClericTask | null) =>
      applyCommands(world, g, [{ type: 'SetAgentTask', factionId: 'alpha', agentId, task }]);
    const calm = set(s, 'a', 'calm');
    expect(calm.events).toEqual([]);
    expect(calm.state.agents['a']!.task).toBe('calm');
    // It costs no movement and no coin.
    expect(calm.state.agents['a']).toEqual({ ...s.agents['a'], task: 'calm' });
    expect(calm.state.factions).toEqual(s.factions);
    expect(set(calm.state, 'a', 'spread').state.agents['a']!.task).toBe('spread');
    expect(set(calm.state, 'a', null).state.agents['a']).toEqual(s.agents['a']);
    for (const id of ['spy', 'x', 'nobody'])
      expect(set(s, id, 'calm').events[0]).toMatchObject({ type: 'CommandRejected' });
  });

  it('calming: 65%, 5% more per skill, 2% less for every 5% of missing order, times the followers', () => {
    const at = (order: number, skill: number, followers = 10000) => {
      const s = withOrder(game(), 'aa', order);
      const religion = { latin_christianity: followers, sunni_islam: 10000 - followers };
      const aa = { ...s.settlements['aa']!, religion };
      const r = clericTaskChance(
        world,
        { ...s, settlements: { ...s.settlements, aa } },
        cleric('a', home, 'calm', skill),
        'aa',
        'calm',
      );
      return 'chance' in r ? r.chance : r.reason;
    };
    expect([at(10000, 2), at(6000, 2), at(3000, 2), at(6000, 6)]).toEqual([7500, 5900, 4700, 7900]);
    // Owner request (27 December 2026): in proportion to the people of its own faith.
    expect([at(6000, 2, 7500), at(6000, 2, 5000), at(6000, 2, 2500)]).toEqual([4425, 2950, 1475]);
    // Never quite hopeless, never quite sure.
    expect([at(6000, 2, 0), at(10000, 10)]).toEqual([500, 9500]);
    expect(clericTaskChance(world, game(), cleric('a', T(130)), 'dd', 'calm')).toEqual({
      reason: 'only a town of your own',
    });
  });

  it('spreading the faith: 35%, 5% more per skill, less for other faiths\u2019 places of worship', () => {
    const s = game();
    const dd = {
      ...s.settlements['dd']!,
      religion: { latin_christianity: 5000, sunni_islam: 5000 },
    };
    const at = (
      buildings: Record<string, number>,
      religion = dd.religion as Record<string, number>,
    ) =>
      clericTaskChance(
        world,
        { ...s, settlements: { ...s.settlements, dd: { ...dd, buildings, religion } } },
        cleric('a', T(130)),
        'dd',
        'spread',
      );
    expect(at({})).toEqual({ chance: 4500 });
    const other = Object.keys(world.buildings).find(
      (b) =>
        (world.buildings[b]!.requiresReligion ?? 'latin_christianity') !== 'latin_christianity',
    );
    if (other) expect(at({ [other]: 2 })).toEqual({ chance: 3700 });
  });

  it('a success shows in the town\u2019s order at the same end of turn and is felt for three years', () => {
    for (const [pacing, turns] of [
      [1, 3],
      [2, 6],
      ['18m', 2],
    ] as const) {
      const base = game(cleric('a', home, 'calm'));
      const s = dice({ ...base, meta: { ...base.meta, pacing } }, true);
      const gain: number[] = [];
      let on = s;
      let off: GameState = { ...s, agents: {} };
      for (let t = 0; t <= turns; t++) {
        on = end(on).state;
        off = end(off).state;
        // One success only: from then on it has no task.
        on = { ...on, agents: { a: cleric('a', home) } };
        gain.push(on.settlements['aa']!.order - off.settlements['aa']!.order);
      }
      expect(gain, String(pacing)).toEqual([...Array(turns).fill(200), 0]);
    }
  });

  it('goes on every turn by itself, and a town never has more than 20% from it at any one time', () => {
    let s = game(
      cleric('a', home, 'calm', 10),
      cleric('b', home, 'calm', 10),
      cleric('c', home, 'calm', 10),
    );
    const aa = s.settlements['aa']!;
    s = {
      ...s,
      settlements: {
        ...s.settlements,
        aa: { ...aa, buildings: { ...aa.buildings, worship_latin: 3 } },
      },
    };
    const seen: number[] = [];
    let results = 0;
    for (let t = 0; t < 12; t++) {
      const r = end(s);
      results += r.events.filter((e) => e.type === 'AgentResult' && e.standing).length;
      s = r.state;
      // (Holy people and sites may bring the town order too: the rest is the same without the calm.)
      const rest = refreshFaith(world, { ...s, faith: { ...s.faith, calm: {} } });
      seen.push(
        (s.settlements['aa']!.holyOrderBp ?? 0) - (rest.settlements['aa']!.holyOrderBp ?? 0),
      );
      expect(s.faith.calm['aa']!.length).toBeLessThanOrEqual(3 * 6);
    }
    expect(results).toBe(36);
    expect(Math.max(...seen)).toBe(2000);
    expect(seen.at(-1)).toBe(2000);
    // When they stop, it all wears off.
    s = { ...s, agents: {} };
    for (let t = 0; t < 6; t++) s = end(s).state;
    expect(s.faith.calm).toEqual({});
  });

  it('successes add up to the limit in balance.json; those that have run out do not count', () => {
    const q = faithRulesFrom(balance);
    expect([q.calmOrderBp, q.calmMaxBp, q.calmYears]).toEqual([200, 2000, 3]);
    expect(calmBpOf(q, undefined, 5)).toBe(0);
    expect(calmBpOf(q, [5, 6, 7], 5)).toBe(400);
    expect(calmBpOf(q, Array<number>(10).fill(9), 5)).toBe(2000);
    expect(calmBpOf(q, Array<number>(15).fill(9), 5)).toBe(2000);
  });

  it('spreading the faith doubles what a cleric wins over: at skill 2, 0.2% a year, not 0.1%', () => {
    expect(clericBpYear(world.agents, { skill: 2 })).toBe(10);
    expect(
      [2, 3, 4, 10].map((skill) => clericBpYear(world.agents, { skill, task: 'spread' })),
    ).toEqual([20, 20, 40, 100]);
    // In a town of another realm, over a year of two turns.
    const won = (task?: ClericTask) => {
      const start = game(cleric('a', T(130), task));
      const dd = {
        ...start.settlements['dd']!,
        religion: { latin_christianity: 5000, sunni_islam: 5000 },
      };
      let s: GameState = { ...start, settlements: { ...start.settlements, dd } };
      expect(clericWork(world, s)[0]!.bp).toBe(task === 'spread' ? 20 : 10);
      for (let i = 0; i < 2; i++) {
        // (Only the clerics' own work: a turn has other pulls too.)
        s = resolveAgents(world, clericTasks(world, s, s.rng).state).state;
        s = { ...s, meta: { ...s.meta, turn: s.meta.turn + 1 } };
      }
      return s.settlements['dd']!.religion['latin_christianity']! - 5000;
    };
    expect([won(), won('calm'), won('spread')]).toEqual([10, 10, 20]);
  });

  it('an argument won costs a religious movement support, one lost nothing; the cleric lives', () => {
    const start = game(cleric('a', T(130), 'spread'));
    const m = { id: 'm', sinceYear: 1000, towns: { dd: 40, aa: 40 }, answers: {}, broken: false };
    const s: GameState = { ...start, faith: { ...start.faith, movements: [m] } };
    const won = dice(s, true);
    expect(clericTasks(world, won, won.rng).state.faith.movements[0]!.towns).toEqual({
      aa: 40,
      dd: 40 - world.faith.clericDebate,
    });
    const lost = dice(s, false);
    const r = clericTasks(world, lost, lost.rng);
    expect(r.state).toEqual(lost);
    expect(r.events).toMatchObject([{ action: 'debate', success: false, agentLost: false }]);
  });

  it('without a task, without room or in another realm\u2019s town nothing is rolled', () => {
    const none = game(cleric('a', home), cleric('b', T(130), 'calm'));
    expect(clericTasks(world, none, none.rng)).toEqual({ state: none, events: [], rng: none.rng });
    // dd has room for one: the more skilled.
    const two = game(cleric('a', T(130), 'spread', 2), cleric('b', T(130), 'spread', 6));
    const dd = { ...two.settlements['dd']!, religion: { sunni_islam: 10000 } };
    const s = { ...two, settlements: { ...two.settlements, dd } };
    expect(clericTasks(world, s, s.rng).events).toMatchObject([{ agentId: 'b' }]);
  });
});
