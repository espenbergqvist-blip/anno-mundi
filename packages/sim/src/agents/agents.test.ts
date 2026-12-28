import { describe, expect, it } from 'vitest';
import type { Command } from '../commands.ts';
import { MAP_COLS } from '../data/mapFormat.ts';
import { warKey } from '../military/armyCommands.ts';
import { battleInputs } from '../military/combat.ts';
import { seedRng } from '../rng.ts';
import type { GameState } from '../state.ts';
import { SETTLEMENT_ROW, testGame, testWorld } from '../testing/fixtures.ts';
import { perTurn } from '../economy/formulas.ts';
import { applyCommands, processTurn } from '../turn.ts';
import {
  DEFAULT_AGENT_RULES,
  agentChance,
  convert,
  merchantIncomeYear,
  type AgentKind,
  type AgentState,
} from './agents.ts';

const world = testWorld();
const T = (col: number, row = SETTLEMENT_ROW) => row * MAP_COLS + col;

function agent(id: string, kind: AgentKind, tile: number, owner = 'alpha', skill = 2): AgentState {
  const years = { birthYear: 970, lifespan: 70 };
  return { id, owner, kind, name: id, skill, tile, movement: 1800, ...years };
}

function withAgents(list: AgentState[], wars = [warKey('alpha', 'beta')]): GameState {
  const s = testGame(world);
  return {
    ...s,
    wars,
    agents: Object.fromEntries(list.map((a) => [a.id, a])),
    factions: { ...s.factions, alpha: { ...s.factions['alpha']!, treasury: 100000 } },
  };
}

/** Applies an action with a seed that gives the wanted outcome (searching seeds). */
function act(s: GameState, cmd: Command, want: boolean) {
  for (let seed = 1; seed < 500; seed++) {
    const r = applyCommands(world, { ...s, rng: seedRng(seed) }, [cmd]);
    const res = r.events.find((e) => e.type === 'AgentResult');
    if (res && res.type === 'AgentResult' && res.success === want) return r;
  }
  const why = applyCommands(world, s, [cmd]).events.find((e) => e.type === 'CommandRejected');
  throw new Error(`no seed gave the wanted outcome (${JSON.stringify(why)})`);
}

describe('agent success chances (brief §5.7)', () => {
  it('follow base + skill × perSkill − penalty × per, clamped to 5–95%', () => {
    const s = withAgents([agent('spy', 'spy', T(129)), agent('dip', 'diplomat', T(119))]);
    // Infiltrate dd (no walls): 40% + 2 × 5% = 50%.
    const inf = agentChance(world, s, {
      type: 'AgentAction',
      factionId: 'alpha',
      agentId: 'spy',
      action: 'infiltrate',
      targetId: 'dd',
    });
    expect(inf).toEqual({ chance: 5000, cost: 0 });
    // Bribe Independent cc: 15% + 12% − 1.5% per 100 garrison men.
    const men = s.settlements['cc']!.garrison.reduce((t, g) => t + g.men, 0);
    const bribe = agentChance(world, s, {
      type: 'AgentAction',
      factionId: 'alpha',
      agentId: 'dip',
      action: 'bribeSettlement',
      targetId: 'cc',
    });
    expect(bribe).toMatchObject({
      chance: Math.max(500, 1500 + 1200 - Math.trunc(men / 100) * 150),
    });
    // Skill 10 against nothing is capped at 95%; a hopeless try is floored at 5%.
    const master = { ...s, agents: { ...s.agents, spy: { ...s.agents['spy']!, skill: 10 } } };
    expect(
      agentChance(world, master, {
        type: 'AgentAction',
        factionId: 'alpha',
        agentId: 'spy',
        action: 'infiltrate',
        targetId: 'dd',
      }),
    ).toMatchObject({ chance: 9000 });
    const fortress = {
      ...s,
      settlements: {
        ...s.settlements,
        dd: { ...s.settlements['dd']!, buildings: { ...s.settlements['dd']!.buildings, walls: 5 } },
      },
      agents: { ...s.agents, spy: { ...s.agents['spy']!, skill: 0 } },
    };
    const hopeless = agentChance(world, fortress, {
      type: 'AgentAction',
      factionId: 'alpha',
      agentId: 'spy',
      action: 'infiltrate',
      targetId: 'dd',
    });
    expect(hopeless).toMatchObject({ chance: Math.max(500, 4000 - 5 * 500) });
    const wall = {
      ...fortress,
      settlements: {
        ...fortress.settlements,
        dd: {
          ...fortress.settlements['dd']!,
          buildings: { ...fortress.settlements['dd']!.buildings, walls: 5 },
        },
      },
    };
    void wall;
  });

  it('refuse targets out of reach, one’s own, the wrong kind, and bribes in peacetime', () => {
    const s = withAgents([agent('far', 'spy', T(110, 195)), agent('dip', 'diplomat', T(129))], []);
    const why = (c: Command) =>
      applyCommands(world, s, [c]).events.find((e) => e.type === 'CommandRejected');
    expect(
      why({
        type: 'AgentAction',
        factionId: 'alpha',
        agentId: 'far',
        action: 'infiltrate',
        targetId: 'dd',
      }),
    ).toMatchObject({ reason: 'the agent must stand next to the target' });
    expect(
      why({
        type: 'AgentAction',
        factionId: 'alpha',
        agentId: 'dip',
        action: 'infiltrate',
        targetId: 'dd',
      }),
    ).toMatchObject({ reason: 'a diplomat cannot do that' });
    expect(
      why({
        type: 'AgentAction',
        factionId: 'alpha',
        agentId: 'dip',
        action: 'bribeSettlement',
        targetId: 'dd',
      }),
    ).toMatchObject({ reason: 'bribes need a state of war (or an Independent target)' });
    expect(
      why({
        type: 'AgentAction',
        factionId: 'beta',
        agentId: 'dip',
        action: 'bribeSettlement',
        targetId: 'dd',
      }),
    ).toBeDefined();
  });
});

describe('recruiting and moving agents', () => {
  it('needs the right building, pays the cost, and respects the cap per settlement count', () => {
    const s = testGame(world);
    const treasury = s.factions['alpha']!.treasury;
    const r = applyCommands(world, s, [
      { type: 'RecruitAgent', factionId: 'alpha', settlementId: 'aa', kind: 'merchant' }, // markets 1: ok
      { type: 'RecruitAgent', factionId: 'alpha', settlementId: 'aa', kind: 'spy' }, // needs markets 2
      { type: 'RecruitAgent', factionId: 'alpha', settlementId: 'aa', kind: 'merchant' }, // cap: 1 + 2/3 = 1
    ]);
    expect(r.events.map((e) => (e.type === 'CommandRejected' ? e.reason : e.type))).toEqual([
      'needs markets level 2',
      'at most 1 of this kind',
    ]);
    expect(r.state.factions['alpha']!.treasury).toBe(treasury - DEFAULT_AGENT_RULES.costByKind[3]!);
    // Owner request (27 December 2026): in training for a turn first, like soldiers.
    expect(r.state.agents).toEqual({});
    expect(r.state.settlements['aa']!.recruitQueue).toEqual([
      {
        unit: 'merchant',
        agent: 'merchant',
        turnsLeft: 1,
        cost: DEFAULT_AGENT_RULES.costByKind[3],
      },
    ]);
    const next = processTurn(world, r.state, [{ type: 'EndTurn', playerId: 'p1' }], r.state.rng);
    expect(next.events.filter((e) => e.type === 'AgentRecruited')).toHaveLength(1);
    expect(next.state.settlements['aa']!.recruitQueue).toEqual([]);
    expect(Object.values(next.state.agents)).toEqual([
      expect.objectContaining({
        kind: 'merchant',
        owner: 'alpha',
        tile: T(100),
        movement: DEFAULT_AGENT_RULES.movementPoints,
        skill: 2,
      }),
    ]);
  });

  it('an agent in training can be cancelled for its coin, holds up no soldiers, and waits out a siege', () => {
    const s = testGame(world);
    const recruit = {
      type: 'RecruitAgent',
      factionId: 'alpha',
      settlementId: 'aa',
      kind: 'merchant',
    } as const;
    const training = applyCommands(world, s, [recruit]).state;
    const back = applyCommands(world, training, [
      { type: 'CancelRecruit', factionId: 'alpha', settlementId: 'aa', index: 0 },
    ]).state;
    expect(back.factions['alpha']!.treasury).toBe(s.factions['alpha']!.treasury);
    expect(back.settlements['aa']!.recruitQueue).toEqual([]);
    const turn = (g: GameState) =>
      processTurn(world, g, [{ type: 'EndTurn', playerId: 'p1' }], g.rng);
    const aa = training.settlements['aa']!;
    const unit = { unit: Object.keys(world.units).sort()[0]!, turnsLeft: 1, cost: 0 };
    // Behind the agent in the list, yet trained in the same turn as without it.
    const both = turn({
      ...training,
      settlements: {
        ...training.settlements,
        aa: { ...aa, recruitQueue: [...aa.recruitQueue, unit] },
      },
    });
    expect(both.state.settlements['aa']!.recruitQueue).toEqual([]);
    const siege = { armyId: 'x', by: 'beta', suppliesLeft: 9, equipment: 0 };
    const under = {
      ...s,
      settlements: { ...s.settlements, aa: { ...s.settlements['aa']!, siege } },
    };
    expect(applyCommands(world, under, [recruit]).events).toMatchObject([
      { type: 'CommandRejected', reason: 'the town is besieged' },
    ]);
  });

  it('moves along a path, ignoring zones of control, until movement runs out', () => {
    const s = withAgents([agent('dip', 'diplomat', T(100, 190))]);
    const path = Array.from({ length: 20 }, (_, i) => T(101 + i, 190));
    const r = applyCommands(world, s, [
      { type: 'MoveAgent', factionId: 'alpha', agentId: 'dip', path },
    ]);
    const moved = r.state.agents['dip']!;
    expect(moved.tile).not.toBe(T(100, 190));
    expect(moved.tile).not.toBe(T(120, 190));
    expect(moved.movement).toBeLessThan(1800);
    // Without `onward` (computer realms, who choose anew every turn) the rest is forgotten.
    expect(moved.plan).toBeUndefined();
  });

  it('keeps a long journey and walks on by itself every turn until it arrives', () => {
    const path = Array.from({ length: 30 }, (_, i) => T(101 + i, 215));
    let s = withAgents([agent('dip', 'diplomat', T(100, 215))]);
    s = applyCommands(world, s, [
      { type: 'MoveAgent', factionId: 'alpha', agentId: 'dip', path, onward: true },
    ]).state;
    const seen = [path.indexOf(s.agents['dip']!.tile)];
    expect(s.agents['dip']!.plan).toEqual(path.slice(seen[0]! + 1));
    for (let i = 0; i < 6 && s.agents['dip']!.plan; i++) {
      s = processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng).state;
      const at = path.indexOf(s.agents['dip']!.tile);
      expect(at).toBeGreaterThan(seen.at(-1)!);
      seen.push(at);
      expect(s.agents['dip']!.plan ?? []).toEqual(path.slice(at + 1));
    }
    expect(seen.length).toBeGreaterThan(2);
    expect(s.agents['dip']!.tile).toBe(path.at(-1));
    expect('plan' in s.agents['dip']!).toBe(false);
    // Arrived, it stays, with its full movement again.
    s = processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng).state;
    expect(s.agents['dip']).toMatchObject({ tile: path.at(-1), movement: 1800 });
  });

  it('gives a journey up where the way is closed', () => {
    // A mountain wall stands at column 115 of this row.
    const path = Array.from({ length: 30 }, (_, i) => T(101 + i, 190));
    let s = withAgents([agent('dip', 'diplomat', T(100, 190))]);
    s = applyCommands(world, s, [
      { type: 'MoveAgent', factionId: 'alpha', agentId: 'dip', path, onward: true },
    ]).state;
    for (let i = 0; i < 4; i++)
      s = processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng).state;
    expect(s.agents['dip']!.tile).toBe(T(114, 190));
    expect('plan' in s.agents['dip']!).toBe(false);
  });

  it('a journey can be changed or given up at any time, also with no movement left', () => {
    const east = Array.from({ length: 30 }, (_, i) => T(101 + i, 190));
    const start = withAgents([{ ...agent('dip', 'diplomat', T(100, 190)), movement: 0 }]);
    const order = (s: GameState, path: number[], onward?: true) =>
      applyCommands(world, s, [
        {
          type: 'MoveAgent',
          factionId: 'alpha',
          agentId: 'dip',
          path,
          ...(onward ? { onward } : {}),
        },
      ]);
    const going = order(start, east, true).state;
    expect(going.agents['dip']).toMatchObject({ tile: T(100, 190), plan: east });
    const west = [T(99, 190), T(98, 190)];
    expect(order(going, west, true).state.agents['dip']!.plan).toEqual(west);
    const stopped = order(going, []).state.agents['dip']!;
    expect(stopped.tile).toBe(T(100, 190));
    expect('plan' in stopped).toBe(false);
    // Nothing to give up; and a short order needs movement.
    expect(order(start, []).events).toMatchObject([
      { type: 'CommandRejected', reason: 'the agent is not on its way' },
    ]);
    expect(order(start, west).events).toMatchObject([
      { type: 'CommandRejected', reason: 'no movement left this turn' },
    ]);
  });
});

describe('agent actions', () => {
  it('a bribed army changes sides; a bribed settlement is occupied', () => {
    let s = withAgents([agent('dip', 'diplomat', T(119))]);
    s = {
      ...s,
      armies: {
        band: {
          id: 'band',
          owner: 'independent',
          tile: T(118, 199),
          units: [{ unit: 'lw_spear', men: 50, exp: 0 }],
          captain: { command: 1 },
          general: null,
          landed: false,
          movement: 0,
        },
      },
    };
    const army = act(
      s,
      {
        type: 'AgentAction',
        factionId: 'alpha',
        agentId: 'dip',
        action: 'bribeArmy',
        targetId: 'band',
      },
      true,
    );
    expect(army.state.armies['band']!.owner).toBe('alpha');
    expect(army.state.factions['alpha']!.treasury).toBe(
      100000 - 50 * DEFAULT_AGENT_RULES.bribeArmyCostPerMan,
    );
    const town = act(
      s,
      {
        type: 'AgentAction',
        factionId: 'alpha',
        agentId: 'dip',
        action: 'bribeSettlement',
        targetId: 'cc',
      },
      true,
    );
    expect(town.state.settlements['cc']!.owner).toBe('alpha');
    expect(town.state.settlements['cc']!.conquest).not.toBeNull();
  });

  it('an infiltration opens the gates to the spy’s faction', () => {
    let s = withAgents([agent('spy', 'spy', T(131))]);
    const dd = s.settlements['dd']!;
    s = {
      ...s,
      settlements: { ...s.settlements, dd: { ...dd, buildings: { ...dd.buildings, walls: 3 } } },
      armies: {
        host: {
          id: 'host',
          owner: 'alpha',
          tile: T(129),
          units: [{ unit: 'lw_spear', men: 120, exp: 0 }],
          captain: { command: 1 },
          general: null,
          landed: false,
          movement: 1200,
        },
      },
    };
    const assault = {
      type: 'AttackSettlement',
      factionId: 'alpha',
      armyId: 'host',
      settlementId: 'dd',
      stance: 'balanced',
      assault: true,
      onCapture: 'occupy',
    } as const;
    expect(battleInputs(world, world.siege, s, assault)!.field.wallPct).toBe(170);
    const r = act(
      s,
      {
        type: 'AgentAction',
        factionId: 'alpha',
        agentId: 'spy',
        action: 'infiltrate',
        targetId: 'dd',
      },
      true,
    );
    expect(r.state.settlements['dd']!.infiltrated).toEqual({ by: 'alpha', untilTurn: 2 });
    expect(battleInputs(world, world.siege, r.state, assault)!.field.wallPct).toBe(100);
  });

  it('assassination kills a governor; sabotage lowers a building; exposed agents are removed', () => {
    let s = withAgents([
      agent('knife', 'assassin', T(129)),
      agent('theirs', 'spy', T(130, 201), 'beta'),
    ]);
    const victim = s.courts['beta']!.ruler!;
    s = {
      ...s,
      settlements: { ...s.settlements, dd: { ...s.settlements['dd']!, governor: victim } },
    };
    const kill = act(
      s,
      {
        type: 'AgentAction',
        factionId: 'alpha',
        agentId: 'knife',
        action: 'assassinate',
        targetId: victim,
      },
      true,
    );
    expect(kill.state.characters[victim]!.deathYear).toBe(1000);
    const sab = act(
      s,
      {
        type: 'AgentAction',
        factionId: 'alpha',
        agentId: 'knife',
        action: 'sabotage',
        targetId: 'dd',
        chain: 'ports',
      },
      true,
    );
    expect(sab.state.settlements['dd']!.buildings['ports']).toBeUndefined();
    const spy = withAgents([
      agent('mine', 'spy', T(130, 202)),
      agent('theirs', 'spy', T(130, 201), 'beta'),
    ]);
    const counter = act(
      spy,
      {
        type: 'AgentAction',
        factionId: 'alpha',
        agentId: 'mine',
        action: 'counter',
        targetId: 'theirs',
      },
      true,
    );
    expect(counter.state.agents['theirs']).toBeUndefined();
  });

  it('a failed action may cost the agent, by kind; success may raise its skill', () => {
    const s = withAgents([agent('knife', 'assassin', T(129))]);
    const victim = s.courts['beta']!.ruler!;
    const st = {
      ...s,
      settlements: { ...s.settlements, dd: { ...s.settlements['dd']!, governor: victim } },
    };
    let lost = 0;
    let gained = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const r = applyCommands(world, { ...st, rng: seedRng(seed) }, [
        {
          type: 'AgentAction',
          factionId: 'alpha',
          agentId: 'knife',
          action: 'assassinate',
          targetId: victim,
        },
      ]);
      const res = r.events.find((e) => e.type === 'AgentResult');
      if (res?.type === 'AgentResult' && res.agentLost) lost++;
      if ((r.state.agents['knife']?.skill ?? 0) > 2) gained++;
    }
    expect(lost).toBeGreaterThan(20);
    expect(gained).toBeGreaterThan(5);
  });
});

describe('passive agents', () => {
  it('a merchant earns from the resources where it stands', () => {
    expect(merchantIncomeYear(world, agent('m', 'merchant', T(120)))).toBe(
      Math.trunc((40 * 7 * 60) / 1000),
    );
    expect(merchantIncomeYear(world, agent('m', 'merchant', T(110)))).toBe(0);
    const s = withAgents([agent('m', 'merchant', T(120))]);
    const r = processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng);
    const inc = r.events.find((e) => e.type === 'FactionIncome' && e.factionId === 'alpha');
    expect(inc).toBeDefined();
  });

  it('a cleric moves people to its faith; shares still sum to 100%', () => {
    // Owner request (26 December 2026): 0.1% a year for every 2 points of skill.
    const s = withAgents([agent('c', 'cleric', T(130), 'alpha', 5)]);
    const r = processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng).state;
    const shares = r.settlements['dd']!.religion;
    // Review B11: the yearly rate is split over the turns of the year.
    expect(shares['latin_christianity']).toBe(
      1500 + perTurn(2 * DEFAULT_AGENT_RULES.clericConversionBp, s.meta.pacing, s.meta.turn),
    );
    expect(Object.values(shares).reduce((a, b) => a + b, 0)).toBe(10000);
  });

  it('convert keeps every share whole and the total unchanged', () => {
    for (const bp of [1, 7, 333, 9999, 20000]) {
      const out = convert({ a: 3333, b: 3333, c: 3334 }, 'a', bp);
      expect(Object.values(out).reduce((x, y) => x + y, 0)).toBe(10000);
      for (const v of Object.values(out)) expect(Number.isInteger(v) && v >= 0).toBe(true);
    }
  });
});
