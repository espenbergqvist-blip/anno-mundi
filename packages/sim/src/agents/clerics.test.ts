import { describe, expect, it } from 'vitest';
import { MAP_COLS } from '../data/mapFormat.ts';
import { seedRng } from '../rng.ts';
import type { GameState } from '../state.ts';
import { SETTLEMENT_ROW, balance, testGame, testWorld } from '../testing/fixtures.ts';
import { applyCommands, processTurn } from '../turn.ts';
import {
  DEFAULT_AGENT_RULES,
  agentCap,
  agentRulesFrom,
  clericsFull,
  recruitCap,
  type AgentKind,
  type AgentState,
} from './agents.ts';
import {
  agentAge,
  agentDeaths,
  agentYears,
  clericBpYear,
  clericPlaces,
  clericTown,
  clericWork,
} from './clerics.ts';

const world = testWorld();
const T = (col: number, row = SETTLEMENT_ROW) => row * MAP_COLS + col;
const cleric = (id: string, tile: number, skill = 2, kind: AgentKind = 'cleric'): AgentState => ({
  id,
  owner: 'alpha',
  kind,
  name: id,
  skill,
  tile,
  movement: 0,
  birthYear: 970,
  lifespan: 70,
});
const game = (agents: AgentState[], churches = 0): GameState => {
  const s = testGame(world);
  const dd = s.settlements['dd']!;
  return {
    ...s,
    agents: Object.fromEntries(agents.map((a) => [a.id, a])),
    settlements: {
      ...s.settlements,
      dd: churches ? { ...dd, buildings: { ...dd.buildings, worship_latin: churches } } : dd,
    },
  };
};
const end = (s: GameState) => processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng);

describe('clerics at work (owner request, 26 December 2026)', () => {
  it('the numbers in balance.json are the rules’ defaults', () => {
    const r = agentRulesFrom(balance, []);
    for (const k of [
      'clericConversionBp',
      'clericSkillStep',
      'clericSpreadPct',
      'clericsPerTownMax',
      'recruitAge',
      'lifespan',
    ] as const)
      expect(r[k]).toEqual(DEFAULT_AGENT_RULES[k]);
  });

  it('0.1% of the people a year for every 2 points of skill', () => {
    const bp = [0, 1, 2, 3, 4, 10].map((skill) => clericBpYear(world.agents, { skill }));
    expect(bp).toEqual([0, 0, 10, 10, 20, 50]);
    const calming = clericBpYear(world.agents, { skill: 2, task: 'calm' });
    expect(calming).toBe(10);
  });

  it('works anywhere on the town’s land, not only on its own square', () => {
    const s = game([]);
    expect(clericTown(world, s, T(130))).toBe('dd');
    const land = world.map!.region.findIndex(
      (r, t) => world.map!.regionSettlement[r] === 'dd' && t !== world.settlementTile['dd'],
    );
    expect(clericTown(world, s, land)).toBe('dd');
    expect(clericTown(world, s, 0)).toBeNull();
    const latin = (g: GameState) => g.settlements['dd']!.religion['latin_christianity']!;
    const with4 = end(game([cleric('c', land, 4)])).state;
    expect(latin(with4) - latin(end(s).state)).toBe(10); // 0.2% a year: half of it in half a year
  });

  it('room for one, one more per level of the faith’s place of worship, 3 at most', () => {
    const places = [0, 1, 2, 3].map((n) =>
      clericPlaces(world, game([], n).settlements['dd']!, 'latin_christianity'),
    );
    expect(places).toEqual([1, 2, 3, 3]);
    // Another faith's place of worship makes no room.
    expect(clericPlaces(world, game([], 3).settlements['dd']!, 'sunni_islam')).toBe(1);
  });

  it('a small realm may keep as many clerics as its towns with a church have room for', () => {
    // Its towns are aa and bb; only the churches given here stand.
    const at = (aaLevel: number, bbLevel = 0): GameState => {
      const s = game([]);
      const settlements = { ...s.settlements };
      for (const [id, level] of [
        ['aa', aaLevel],
        ['bb', bbLevel],
      ] as const) {
        const st = settlements[id]!;
        settlements[id] = { ...st, buildings: { ...st.buildings, worship_latin: level } };
      }
      const alpha = { ...s.factions['alpha']!, treasury: 99999 };
      return { ...s, settlements, factions: { ...s.factions, alpha } };
    };
    const cap = (s: GameState, kind: AgentKind = 'cleric') => recruitCap(world, s, 'alpha', kind);
    expect(agentCap(world, at(0), 'alpha')).toBe(1);
    expect([cap(at(0)), cap(at(1)), cap(at(3)), cap(at(3, 1))]).toEqual([1, 2, 3, 5]);
    expect(cap(at(3), 'spy')).toBe(1);
    let s = at(3);
    let recruited = 0;
    for (let i = 0; i < 9; i++) {
      const r = applyCommands(world, s, [
        { type: 'RecruitAgent', factionId: 'alpha', settlementId: 'aa', kind: 'cleric' },
      ]);
      if (r.events.some((e) => e.type === 'CommandRejected')) break;
      s = r.state;
      recruited++;
    }
    expect(recruited).toBe(3);
  });

  it('a town with all its places taken raises no more until one leaves its land', () => {
    const s = game([]);
    const church = (id: string, level: number) => {
      const st = s.settlements[id]!;
      return { ...st, buildings: { ...st.buildings, worship_latin: level } };
    };
    const at = (agents: AgentState[]): GameState => ({
      ...s,
      agents: Object.fromEntries(agents.map((a) => [a.id, a])),
      factions: { ...s.factions, alpha: { ...s.factions['alpha']!, treasury: 99999 } },
      settlements: { ...s.settlements, aa: church('aa', 1), bb: church('bb', 1) },
    });
    const rejected = (g: GameState) =>
      applyCommands(world, g, [
        { type: 'RecruitAgent', factionId: 'alpha', settlementId: 'aa', kind: 'cleric' },
      ]).events.some((e) => e.type === 'CommandRejected');
    const home = world.settlementTile['aa']!;
    const [a, b] = [cleric('a', home), cleric('b', home)];
    // A spy, or another realm's cleric, takes no place of ours.
    const others = [cleric('spy', home, 2, 'spy'), { ...cleric('x', home), owner: 'beta' }];
    expect(clericsFull(world, at([a, ...others]), 'aa')).toBeNull();
    expect(clericsFull(world, at([a, b]), 'aa')).toBe('the town has room for 2');
    expect(rejected(at([a, b]))).toBe(true);
    // One goes to work in dd: there is room again.
    expect(clericsFull(world, at([a, { ...b, tile: T(130) }]), 'aa')).toBeNull();
    expect(rejected(at([a, { ...b, tile: T(130) }]))).toBe(false);
    // The realm has all four it may keep, wherever they are.
    const four = [a, ...['p', 'q', 'r'].map((id) => cleric(id, T(130)))];
    expect(clericsFull(world, at(four), 'aa')).toBe('at most 4 of this kind');
  });

  it('the most skilled work first; the rest are idle, and a town’s work is the sum', () => {
    const four = [
      cleric('a', T(130), 2),
      cleric('b', T(130), 6),
      cleric('c', T(130), 4),
      cleric('d', T(130), 6),
      cleric('spy', T(130), 9, 'spy'),
    ];
    expect(clericWork(world, game(four))).toEqual([
      { town: 'dd', faith: 'latin_christianity', bp: 30, working: ['b'], idle: ['d', 'c', 'a'] },
    ]);
    expect(clericWork(world, game(four, 3))[0]).toMatchObject({
      bp: 80,
      working: ['b', 'd', 'c'],
      idle: ['a'],
    });
    expect(clericWork(world, game(four, 3), 'aa')).toEqual([]);
  });
});

describe('agents grow old and die (owner request, 26 December 2026)', () => {
  it('a new agent is 25 to 40 and lives to between 50 and 75, without touching the game’s dice', () => {
    const spans = new Set<number>();
    for (let n = 1; n <= 300; n++) {
      const y = agentYears(world.agents, seedRng(n), n, 1100);
      expect(1100 - y.birthYear).toBeGreaterThanOrEqual(25);
      expect(1100 - y.birthYear).toBeLessThanOrEqual(40);
      expect(y.lifespan).toBeGreaterThanOrEqual(50);
      expect(y.lifespan).toBeLessThanOrEqual(75);
      spans.add(y.lifespan);
    }
    expect(spans.size).toBeGreaterThan(20);
    const s = testGame(world);
    const rich = {
      ...s,
      factions: { ...s.factions, alpha: { ...s.factions['alpha']!, treasury: 9999 } },
    };
    const r = applyCommands(world, rich, [
      { type: 'RecruitAgent', factionId: 'alpha', settlementId: 'aa', kind: 'merchant' },
    ]);
    expect(r.state.rng).toEqual(rich.rng);
    // The dice of an end of turn are the same with and without an agent in training.
    const trained = end(r.state).state;
    expect(trained.rng).toEqual(end(rich).state.rng);
    const [a] = Object.values(trained.agents);
    expect(agentAge(trained, a!)).toBeGreaterThanOrEqual(25);
  });

  it('every kind of agent dies in the year its lifespan ends, and the turn says so', () => {
    const old = (['cleric', 'spy', 'merchant', 'diplomat', 'assassin'] as const).map((k, i) => ({
      ...cleric(`a${i}`, T(110), 2, k),
      birthYear: 1002 - 60,
      lifespan: 60,
    }));
    let s = game([...old, cleric('young', T(110))]);
    expect(agentDeaths(s, 1001).events).toEqual([]);
    const died: string[] = [];
    for (let i = 0; i < 4; i++) {
      expect(Object.keys(s.agents)).toHaveLength(6);
      const r = end(s);
      s = r.state;
      for (const e of r.events) if (e.type === 'AgentDied') died.push(`${e.kind} ${e.age}`);
    }
    // Two turns a year: 1002 begins after the fourth.
    expect(died).toEqual(['cleric 60', 'spy 60', 'merchant 60', 'diplomat 60', 'assassin 60']);
    expect(Object.keys(s.agents)).toEqual(['young']);
  });
});
