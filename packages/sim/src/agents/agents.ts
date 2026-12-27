/**
 * Agents (brief §5.7): diplomats, spies, assassins, merchants and clerics.
 * Every action's success chance comes from one formula, clamped to 5–95%,
 * shown before acting (`agentChance`) and rolled with the same function.
 */
import { z } from 'zod';
import { dateOfTurn, turnsForYears } from '../calendar.ts';
import type { Balance } from '../data/schemas.ts';
import { effect, orderBreakdown, perTurn } from '../economy/formulas.ts';
import type { World } from '../economy/world.ts';
import {
  IMPASSABLE,
  currentSnow,
  isHostile,
  settlementsOn,
  stepCost,
} from '../military/movement.ts';
import { rollBp, type RngState } from '../rng.ts';
import type { GameState } from '../state.ts';
import { replacedOne, sortedIds, stableIds } from '../util/sortedIds.ts';
import type { CommandBatch } from '../commands.ts';
import { agentsOf, postsOf, replacedInPlace, settlementsOf } from '../indexes.ts';
import { effectiveAttrs } from '../characters/traits.ts';
import { namesOf } from '../culture.ts';
import {
  agentYears,
  clericPlaces,
  clericTown,
  clericWork,
  worshipLevel,
  type AgentDiedEvent,
} from './clerics.ts';
import { religionOf } from '../religion/realmReligion.ts';

export const AGENT_KINDS = ['diplomat', 'spy', 'assassin', 'merchant', 'cleric'] as const;
export type AgentKind = (typeof AGENT_KINDS)[number];

export const AGENT_ACTIONS = {
  diplomat: ['bribeArmy', 'bribeSettlement'],
  spy: ['infiltrate', 'counter'],
  assassin: ['assassinate', 'sabotage'],
  merchant: ['buyOut'],
  cleric: ['calm', 'debate'],
} as const satisfies Record<AgentKind, readonly string[]>;
export type AgentActionKind =
  | 'bribeArmy'
  | 'bribeSettlement'
  | 'infiltrate'
  | 'counter'
  | 'assassinate'
  | 'sabotage'
  | 'buyOut'
  | 'calm'
  | 'debate';

export interface AgentState {
  id: string;
  owner: string;
  kind: AgentKind;
  name: string;
  /** 0–10. */
  skill: number;
  tile: number;
  movement: number;
  /** Owner request (26 December 2026): agents age, and die of old age (see clerics.ts). */
  birthYear: number;
  lifespan: number;
}

export interface AgentRules {
  costByKind: readonly number[];
  upkeepByKind: readonly number[];
  startSkill: number;
  movementPoints: number;
  capPerSettlements: number;
  skillGainBp: number;
  deathOnFailBp: readonly number[];
  /** [base, perSkill, penalty] per action, in bp. */
  formula: Readonly<Record<AgentActionKind, readonly number[]>>;
  bribeArmyCostPerMan: number;
  bribeSettlementCostPerPop: number;
  infiltrateTurns: number;
  merchantIncomePct: number;
  /** A cleric wins this over a year (bp) for every `clericSkillStep` points of skill. */
  clericConversionBp: number;
  clericSkillStep: number;
  /** Most clerics of one faith at work in a town. */
  clericsPerTownMax: number;
  /** Age at recruitment and natural lifespan, [from, to] years. */
  recruitAge: readonly number[];
  lifespan: readonly number[];
  /** Building that recruits each kind: [chain or 'worship', level]. */
  recruitFrom: Readonly<Record<AgentKind, readonly [string, number]>>;
}

export const DEFAULT_AGENT_RULES: AgentRules = {
  costByKind: [400, 500, 700, 450, 350],
  upkeepByKind: [120, 150, 200, 100, 90],
  startSkill: 2,
  movementPoints: 1800,
  capPerSettlements: 3,
  skillGainBp: 3000,
  deathOnFailBp: [0, 2500, 5000, 2000, 0],
  formula: {
    bribeArmy: [2000, 600, 80],
    bribeSettlement: [1500, 600, 150],
    infiltrate: [4000, 500, 500],
    counter: [3000, 500, 500],
    assassinate: [2500, 600, 300],
    sabotage: [3000, 500, 300],
    buyOut: [3000, 500, 500],
    calm: [6500, 500, 200],
    debate: [3500, 500, 400],
  },
  bribeArmyCostPerMan: 4,
  bribeSettlementCostPerPop: 200,
  infiltrateTurns: 2,
  merchantIncomePct: 60,
  clericConversionBp: 10,
  clericSkillStep: 2,
  clericsPerTownMax: 3,
  recruitAge: [25, 40],
  lifespan: [50, 75],
  recruitFrom: {
    diplomat: ['core_government', 2],
    spy: ['markets', 2],
    assassin: ['core_government', 3],
    merchant: ['markets', 1],
    cleric: ['worship', 1],
  },
};

export function agentRulesFrom(
  balance: Balance,
  recruit: readonly { kind: AgentKind; recruitFrom: readonly [string, number] }[],
): AgentRules {
  const v = (k: string) => {
    const e = balance[k];
    if (!e) throw new Error(`balance.json is missing ${k}`);
    return e.value;
  };
  const list = (k: string) => v(k) as number[];
  const num = (k: string) => v(k) as number;
  const recruitFrom = { ...DEFAULT_AGENT_RULES.recruitFrom };
  for (const r of recruit) recruitFrom[r.kind] = r.recruitFrom;
  return {
    costByKind: list('agent.costByKind'),
    upkeepByKind: list('agent.upkeepByKind'),
    startSkill: num('agent.startSkill'),
    movementPoints: num('agent.movementPoints'),
    capPerSettlements: num('agent.capPerSettlements'),
    skillGainBp: num('agent.skillGainBp'),
    deathOnFailBp: list('agent.deathOnFailBp'),
    formula: {
      bribeArmy: list('agent.bribeArmy'),
      bribeSettlement: list('agent.bribeSettlement'),
      infiltrate: list('agent.infiltrate'),
      counter: list('agent.counter'),
      assassinate: list('agent.assassinate'),
      sabotage: list('agent.sabotage'),
      buyOut: list('agent.buyOut'),
      calm: list('agent.calm'),
      debate: list('agent.debate'),
    },
    bribeArmyCostPerMan: num('agent.bribeArmyCostPerMan'),
    bribeSettlementCostPerPop: num('agent.bribeSettlementCostPerPop'),
    infiltrateTurns: num('agent.infiltrateTurns'),
    merchantIncomePct: num('agent.merchantIncomePct'),
    clericConversionBp: num('agent.clericConversionBp'),
    clericSkillStep: num('agent.clericSkillStep'),
    clericsPerTownMax: num('agent.clericsPerTownMax'),
    recruitAge: list('agent.recruitAge'),
    lifespan: list('agent.lifespan'),
    recruitFrom,
  };
}

const kindIndex = (k: AgentKind) => AGENT_KINDS.indexOf(k);

// ---- Commands ----

const Id = z.string().min(1);
export const RecruitAgentSchema = z
  .object({
    type: z.literal('RecruitAgent'),
    factionId: Id,
    settlementId: Id,
    kind: z.enum(AGENT_KINDS),
  })
  .strict();
export const MoveAgentSchema = z
  .object({
    type: z.literal('MoveAgent'),
    factionId: Id,
    agentId: Id,
    path: z.array(z.number().int().min(0)).min(1).max(2000),
  })
  .strict();
export const AgentActionSchema = z
  .object({
    type: z.literal('AgentAction'),
    factionId: Id,
    agentId: Id,
    action: z.enum([
      'bribeArmy',
      'bribeSettlement',
      'infiltrate',
      'counter',
      'assassinate',
      'sabotage',
      'buyOut',
      'calm',
      'debate',
    ]),
    /** Army, settlement, agent or character id, by action. */
    targetId: Id,
    /** Sabotage: the building chain to damage. */
    chain: Id.optional(),
  })
  .strict();
export const AGENT_COMMAND_SCHEMAS = [
  RecruitAgentSchema,
  MoveAgentSchema,
  AgentActionSchema,
] as const;
export type AgentCommand =
  | z.infer<typeof RecruitAgentSchema>
  | z.infer<typeof MoveAgentSchema>
  | z.infer<typeof AgentActionSchema>;
const AGENT_TYPES = new Set(['RecruitAgent', 'MoveAgent', 'AgentAction']);
export function isAgentCommand(cmd: { type: string }): cmd is AgentCommand {
  return AGENT_TYPES.has(cmd.type);
}

// ---- Helpers ----

function cheb(world: World, a: number, b: number): number {
  const cols = world.map!.cols;
  const dcRaw = Math.abs((a % cols) - (b % cols));
  return Math.max(
    Math.min(dcRaw, cols - dcRaw),
    Math.abs(Math.floor(a / cols) - Math.floor(b / cols)),
  );
}

export function agentCap(world: World, state: GameState, faction: string): number {
  const held = settlementsOf(state.settlements, faction).length;
  return 1 + Math.trunc(held / Math.max(1, world.agents.capPerSettlements));
}

/**
 * How many agents of a kind a realm may keep. Clerics (owner request, 26 December 2026): at least
 * as many as there is room for in its towns with a place of worship of its faith.
 */
export function recruitCap(
  world: World,
  state: GameState,
  faction: string,
  kind: AgentKind,
): number {
  const cap = agentCap(world, state, faction);
  const faith = kind === 'cleric' ? religionOf(world, state, faction) : undefined;
  if (!faith) return cap;
  let room = 0;
  for (const id of settlementsOf(state.settlements, faction)) {
    const st = state.settlements[id]!;
    if (worshipLevel(world, st, faith) > 0) room += clericPlaces(world, st, faith);
  }
  return Math.max(cap, room);
}

/**
 * Owner request (27 December 2026): why a town can raise no more clerics for now, or null. Either
 * its ruler's own clerics on its land already fill its places, or the realm has all it may keep.
 */
export function clericsFull(world: World, state: GameState, settlementId: string): string | null {
  const st = state.settlements[settlementId]!;
  const faith = religionOf(world, state, st.owner);
  if (!faith) return null;
  const own = agentsOf(state.agents, st.owner).filter((a) => state.agents[a]!.kind === 'cleric');
  const places = clericPlaces(world, st, faith);
  const here = own.filter((a) => clericTown(world, state, state.agents[a]!.tile) === settlementId);
  if (here.length >= places) return `the town has room for ${places}`;
  const cap = recruitCap(world, state, st.owner, 'cleric');
  return own.length >= cap ? `at most ${cap} of this kind` : null;
}

function meetsRecruit(
  world: World,
  state: GameState,
  settlementId: string,
  kind: AgentKind,
): boolean {
  const st = state.settlements[settlementId]!;
  const [chain, level] = world.agents.recruitFrom[kind];
  if (chain === 'worship') {
    return worshipLevel(world, st, religionOf(world, state, st.owner)) >= level;
  }
  return (st.buildings[chain] ?? 0) >= level;
}

/** The thing an action aims at, with its tile, for range checks and the chance formula. */
function targetOf(
  world: World,
  state: GameState,
  cmd: z.infer<typeof AgentActionSchema>,
): { tile: number; owner: string; penalty: number } | string {
  const year = dateOfTurn(state.meta.turn, state.meta.pacing, state.meta.startYear).year;
  void year;
  switch (cmd.action) {
    case 'bribeArmy': {
      const a = state.armies[cmd.targetId];
      if (!a) return 'no such army';
      const men = a.units.reduce((t, u) => t + u.men, 0);
      return { tile: a.tile, owner: a.owner, penalty: Math.trunc(men / 100) };
    }
    case 'bribeSettlement':
    case 'infiltrate':
    case 'sabotage': {
      const st = state.settlements[cmd.targetId];
      const tile = world.settlementTile[cmd.targetId];
      if (!st || tile === undefined) return 'no such settlement';
      if (cmd.action === 'bribeSettlement') {
        const men = st.garrison.reduce((t, g) => t + g.men, 0);
        return { tile, owner: st.owner, penalty: Math.trunc(men / 100) };
      }
      return { tile, owner: st.owner, penalty: effect(world, st, 'wallLevel') };
    }
    // Phase 18b (R6): clerics calm their own ruler's towns and debate in any town.
    case 'calm':
    case 'debate': {
      const st = state.settlements[cmd.targetId];
      const tile = world.settlementTile[cmd.targetId];
      if (!st || st.dormant || tile === undefined) return 'no such settlement';
      if (cmd.action === 'calm')
        return {
          tile,
          owner: st.owner,
          penalty: Math.trunc(Math.max(0, 10000 - st.order) / 500),
        };
      const faith = religionOf(world, state, state.agents[cmd.agentId]?.owner ?? '');
      let worship = 0;
      for (const c of stableIds(st.buildings)) {
        const b = world.buildings[c];
        if (b?.requiresReligion && b.requiresReligion !== faith) worship += st.buildings[c]!;
      }
      return { tile, owner: st.owner, penalty: worship };
    }
    case 'counter':
    case 'buyOut': {
      const ag = state.agents[cmd.targetId];
      if (!ag) return 'no such agent';
      return { tile: ag.tile, owner: ag.owner, penalty: ag.skill };
    }
    case 'assassinate': {
      const c = state.characters[cmd.targetId];
      if (!c || c.deathYear !== null) return 'no such living character';
      // The first army the character leads, else the first settlement governed (the posts table).
      const post = postsOf(state.armies, state.settlements).get(c.id);
      const tile = !post
        ? undefined
        : post.kind === 'general'
          ? state.armies[post.armyId]!.tile
          : world.settlementTile[post.settlementId];
      if (tile === undefined) return 'only generals and governors can be reached';
      const a = effectiveAttrs(world, c);
      return { tile, owner: c.faction, penalty: Math.trunc((a.command + a.influence) / 2) };
    }
  }
}

/** Success chance in bp, clamped to 5–95% (brief §5.7); null with a reason when the action is impossible. */
export function agentChance(
  world: World,
  state: GameState,
  cmd: z.infer<typeof AgentActionSchema>,
): { chance: number; cost: number } | { reason: string } {
  const agent = state.agents[cmd.agentId];
  if (!agent || agent.owner !== cmd.factionId) return { reason: 'not your agent' };
  if (!(AGENT_ACTIONS[agent.kind] as readonly string[]).includes(cmd.action))
    return { reason: `a ${agent.kind} cannot do that` };
  if (!world.map) return { reason: 'no map loaded' };
  const t = targetOf(world, state, cmd);
  if (typeof t === 'string') return { reason: t };
  if (cmd.action === 'calm') {
    if (t.owner !== agent.owner) return { reason: 'only a town of your own' };
    if ((state.faith.calm[cmd.targetId] ?? 0) > state.meta.turn)
      return { reason: 'the town is already calmed' };
  } else if (cmd.action === 'debate') {
    const faith = religionOf(world, state, agent.owner) ?? '';
    // Phase 18d: a cleric may also look into a movement and answer it in debate.
    const stirred = state.faith.movements.some((m) => (m.towns[cmd.targetId] ?? 0) > 0);
    if (!stirred && (state.settlements[cmd.targetId]!.religion[faith] ?? 0) >= 9500)
      return { reason: 'the town already shares your faith' };
  } else if (t.owner === agent.owner) return { reason: 'that is your own' };
  if (cheb(world, agent.tile, t.tile) > 1)
    return { reason: 'the agent must stand next to the target' };
  if (
    (cmd.action === 'bribeArmy' || cmd.action === 'bribeSettlement') &&
    t.owner !== 'independent' &&
    !isHostile(state, agent.owner, t.owner)
  )
    return { reason: 'bribes need a state of war (or an Independent target)' };
  let cost = 0;
  if (cmd.action === 'bribeArmy') {
    const men = state.armies[cmd.targetId]!.units.reduce((s, u) => s + u.men, 0);
    cost = men * world.agents.bribeArmyCostPerMan;
  } else if (cmd.action === 'bribeSettlement') {
    cost = Math.trunc(
      (state.settlements[cmd.targetId]!.population * world.agents.bribeSettlementCostPerPop) / 1000,
    );
  } else if (cmd.action === 'sabotage') {
    const chain = cmd.chain;
    if (
      !chain ||
      !(state.settlements[cmd.targetId]!.buildings[chain] ?? 0) ||
      chain === 'core_government'
    )
      return { reason: 'choose a building to sabotage (not the seat of government)' };
  }
  if ((state.factions[agent.owner]?.treasury ?? 0) < cost) return { reason: 'not enough coin' };
  const [base = 0, perSkill = 0, per = 0] = world.agents.formula[cmd.action];
  const raw = base + agent.skill * perSkill - t.penalty * per;
  return { chance: Math.max(500, Math.min(9500, raw)), cost };
}

export function validateAgentCommand(
  world: World,
  state: GameState,
  cmd: AgentCommand,
): string | null {
  if (!state.factions[cmd.factionId]) return 'unknown faction';
  if (cmd.type === 'RecruitAgent') {
    const st = state.settlements[cmd.settlementId];
    if (!st || st.owner !== cmd.factionId) return 'not your settlement';
    if (world.settlementTile[cmd.settlementId] === undefined) return 'settlement is not on the map';
    if (!meetsRecruit(world, state, cmd.settlementId, cmd.kind)) {
      const [chain, level] = world.agents.recruitFrom[cmd.kind];
      return `needs ${chain === 'worship' ? 'a place of worship' : chain} level ${level}`;
    }
    const full = cmd.kind === 'cleric' ? clericsFull(world, state, cmd.settlementId) : null;
    if (full) return full;
    const have = agentsOf(state.agents, cmd.factionId).filter(
      (a) => state.agents[a]!.kind === cmd.kind,
    ).length;
    const cap = recruitCap(world, state, cmd.factionId, cmd.kind);
    if (have >= cap) return `at most ${cap} of this kind`;
    return state.factions[cmd.factionId]!.treasury >= world.agents.costByKind[kindIndex(cmd.kind)]!
      ? null
      : 'not enough coin';
  }
  const agent = state.agents[cmd.agentId];
  if (!agent || agent.owner !== cmd.factionId) return 'not your agent';
  if (cmd.type === 'MoveAgent') {
    if (agent.movement <= 0) return 'no movement left this turn';
    let prev = agent.tile;
    for (const t of cmd.path) {
      if (cheb(world, prev, t) !== 1) return 'the path is not continuous';
      prev = t;
    }
    return null;
  }
  if (agent.movement <= 0)
    return 'the agent has already acted or moved its full distance this turn';
  const c = agentChance(world, state, cmd);
  return 'reason' in c ? c.reason : null;
}

export type AgentEvent =
  | AgentDiedEvent
  | {
      type: 'AgentRecruited';
      agentId: string;
      owner: string;
      kind: AgentKind;
      settlementId: string;
    }
  | {
      type: 'AgentResult';
      agentId: string;
      owner: string;
      action: AgentActionKind;
      targetId: string;
      targetOwner: string;
      success: boolean;
      agentLost: boolean;
      chance: number;
    };

function agentName(world: World, state: GameState, owner: string, n: number): string {
  const names = namesOf(world, world.factions[owner]?.culture ?? '')?.male ?? ['Agent'];
  return names[(n * 11 + state.meta.turn) % names.length]!;
}

export function applyAgentCommand(
  world: World,
  state: GameState,
  cmd: AgentCommand,
  /** The caller's batch (see CommandBatch): a move writes into the batch's own agents record. */
  batch?: CommandBatch,
): { state: GameState; events: AgentEvent[] } {
  if (cmd.type === 'RecruitAgent') {
    const id = `agent_${state.meta.nextAgentId}`;
    const cost = world.agents.costByKind[kindIndex(cmd.kind)]!;
    const agent: AgentState = {
      id,
      owner: cmd.factionId,
      kind: cmd.kind,
      name: agentName(world, state, cmd.factionId, state.meta.nextAgentId),
      skill: world.agents.startSkill,
      tile: world.settlementTile[cmd.settlementId]!,
      movement: 0,
      ...agentYears(
        world.agents,
        state.rng,
        state.meta.nextAgentId,
        dateOfTurn(state.meta.turn, state.meta.pacing, state.meta.startYear).year,
      ),
    };
    return {
      state: {
        ...state,
        meta: { ...state.meta, nextAgentId: state.meta.nextAgentId + 1 },
        agents: { ...state.agents, [id]: agent },
        factions: {
          ...state.factions,
          [cmd.factionId]: {
            ...state.factions[cmd.factionId]!,
            treasury: state.factions[cmd.factionId]!.treasury - cost,
          },
        },
      },
      events: [
        {
          type: 'AgentRecruited',
          agentId: id,
          owner: cmd.factionId,
          kind: cmd.kind,
          settlementId: cmd.settlementId,
        },
      ],
    };
  }
  const agent = state.agents[cmd.agentId]!;
  if (cmd.type === 'MoveAgent') {
    const snow = currentSnow(state);
    const map = world.map!;
    let tile = agent.tile;
    let movement = agent.movement;
    for (const next of cmd.path) {
      const c = tile % map.cols;
      const r = Math.floor(tile / map.cols);
      let dc = (next % map.cols) - c;
      if (dc > 1) dc = -1;
      if (dc < -1) dc = 1;
      const cost = stepCost(world, snow, c, r, dc, Math.floor(next / map.cols) - r);
      if (cost === IMPASSABLE || cost > movement) break;
      movement -= cost;
      tile = next;
    }
    const moved = { ...agent, tile, movement };
    if (batch && batch.own.has(state.agents)) {
      // The batch's own copy, which nothing else has seen: write in place and drop what was
      // worked out from its old contents (speed pass: a computer realm moves all its agents one
      // after another, and each move used to copy the record of every agent in the world).
      (state.agents as Record<string, AgentState>)[agent.id] = moved;
      replacedInPlace(state.agents, agent.id, agent);
      return { state, events: [] };
    }
    const agents = replacedOne({ ...state.agents, [agent.id]: moved }, state.agents, agent.id);
    if (batch) batch.own.add(agents);
    return { state: { ...state, agents }, events: [] };
  }
  // AgentAction: pay, roll, apply.
  const est = agentChance(world, state, cmd) as { chance: number; cost: number };
  const t = targetOf(world, state, cmd) as { owner: string };
  let rng: RngState = state.rng;
  const [success, r1] = rollBp(rng, est.chance);
  rng = r1;
  let s: GameState = {
    ...state,
    factions: {
      ...state.factions,
      [agent.owner]: {
        ...state.factions[agent.owner]!,
        treasury: state.factions[agent.owner]!.treasury - est.cost,
      },
    },
  };
  const year = dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year;
  let agentLost = false;
  let me: AgentState = { ...agent, movement: 0 };
  if (success) {
    s = applySuccess(world, s, cmd, agent.owner, year);
    const [gain, r2] = rollBp(rng, world.agents.skillGainBp);
    rng = r2;
    if (gain) me = { ...me, skill: Math.min(10, me.skill + 1) };
  } else {
    const [dies, r2] = rollBp(rng, world.agents.deathOnFailBp[kindIndex(agent.kind)] ?? 0);
    rng = r2;
    agentLost = dies;
  }
  const agents = { ...s.agents };
  if (agentLost) delete agents[agent.id];
  else agents[agent.id] = me;
  return {
    state: { ...s, agents, rng },
    events: [
      {
        type: 'AgentResult',
        agentId: agent.id,
        owner: agent.owner,
        action: cmd.action,
        targetId: cmd.targetId,
        targetOwner: t.owner,
        success,
        agentLost,
        chance: est.chance,
      },
    ],
  };
}

function applySuccess(
  world: World,
  state: GameState,
  cmd: z.infer<typeof AgentActionSchema>,
  owner: string,
  year: number,
): GameState {
  switch (cmd.action) {
    case 'bribeArmy': {
      const a = state.armies[cmd.targetId]!;
      return {
        ...state,
        armies: { ...state.armies, [a.id]: { ...a, owner, general: null, movement: 0 } },
      };
    }
    case 'bribeSettlement': {
      const st = state.settlements[cmd.targetId]!;
      const turns = turnsForYears(world.siege.conquestYears, state.meta.pacing);
      return {
        ...state,
        settlements: {
          ...state.settlements,
          [cmd.targetId]: {
            ...st,
            owner,
            independentName: null,
            siege: null,
            governor: null,
            governorBonus: null,
            buildQueue: [],
            recruitQueue: [],
            conquest: { turnsLeft: turns, totalTurns: turns, orderBp: world.siege.occupyOrderBp },
          },
        },
      };
    }
    case 'calm': {
      const until = state.meta.turn + turnsForYears(world.faith.calmYears, state.meta.pacing);
      // Owner report (27 December 2026): the town is calmer at once. It used to wait for the end of
      // the next turn but one, which looked like a failure and cost it a turn of its years.
      const st = state.settlements[cmd.targetId]!;
      const settlements = {
        ...state.settlements,
        [cmd.targetId]: { ...st, holyOrderBp: (st.holyOrderBp ?? 0) + world.faith.calmOrderBp },
      };
      const order = orderBreakdown(world, settlements, state.factions, cmd.targetId).total;
      settlements[cmd.targetId] = { ...settlements[cmd.targetId]!, order };
      return {
        ...state,
        settlements,
        faith: { ...state.faith, calm: { ...state.faith.calm, [cmd.targetId]: until } },
      };
    }
    case 'debate': {
      const st = state.settlements[cmd.targetId]!;
      const faith = religionOf(world, state, owner)!;
      const religion = convert(st.religion, faith, world.faith.debateConversionBp);
      // Phase 18d (R9): movements in the town lose support.
      const movements = state.faith.movements.map((m) => {
        const { [cmd.targetId]: support, ...rest } = m.towns;
        if (support === undefined) return m;
        const left = support - world.faith.clericDebate;
        return { ...m, towns: left > 0 ? { ...rest, [cmd.targetId]: left } : rest };
      });
      return {
        ...state,
        faith: { ...state.faith, movements },
        settlements: { ...state.settlements, [cmd.targetId]: { ...st, religion } },
      };
    }
    case 'infiltrate': {
      const st = state.settlements[cmd.targetId]!;
      return {
        ...state,
        settlements: {
          ...state.settlements,
          [cmd.targetId]: {
            ...st,
            infiltrated: { by: owner, untilTurn: state.meta.turn + world.agents.infiltrateTurns },
          },
        },
      };
    }
    case 'counter':
    case 'buyOut': {
      const agents = { ...state.agents };
      delete agents[cmd.targetId];
      return { ...state, agents };
    }
    case 'assassinate': {
      const c = state.characters[cmd.targetId]!;
      return { ...state, characters: { ...state.characters, [c.id]: { ...c, deathYear: year } } };
    }
    case 'sabotage': {
      const st = state.settlements[cmd.targetId]!;
      const buildings = { ...st.buildings };
      const level = buildings[cmd.chain!]!;
      if (level <= 1) delete buildings[cmd.chain!];
      else buildings[cmd.chain!] = level - 1;
      return {
        ...state,
        settlements: { ...state.settlements, [cmd.targetId]: { ...st, buildings } },
      };
    }
  }
}

// ---- End of turn ----

/** Yearly agent upkeep per faction. */
export function agentUpkeepYear(world: World, state: GameState, faction: string): number {
  let total = 0;
  for (const id of agentsOf(state.agents, faction))
    total += world.agents.upkeepByKind[kindIndex(state.agents[id]!.kind)] ?? 0;
  return total;
}

/** A merchant's yearly earnings where it stands (zero away from a settlement with resources). */
export function merchantIncomeYear(world: World, agent: AgentState): number {
  if (agent.kind !== 'merchant') return 0;
  const sid = settlementsOn(world, agent.tile)[0];
  const res = sid ? (world.settlements[sid]?.resources ?? []) : [];
  const value = res.reduce((t, r) => t + (world.resources[r]?.baseValue ?? 0), 0);
  return Math.trunc((value * (5 + agent.skill) * world.agents.merchantIncomePct) / 1000);
}

/**
 * End-of-turn agent effects: merchants earn coin, clerics move people to
 * their faith, infiltrations expire, movement is restored. Returns coin
 * earned per faction (the caller adds it to income).
 */
export function resolveAgents(
  world: World,
  state: GameState,
): { state: GameState; coin: Record<string, number> } {
  const coin: Record<string, number> = {};
  const settlements = { ...state.settlements };
  for (const id of sortedIds(state.agents)) {
    const a = state.agents[id]!;
    if (a.kind === 'merchant') {
      const earned = perTurn(merchantIncomeYear(world, a), state.meta.pacing, state.meta.turn);
      if (earned) coin[a.owner] = (coin[a.owner] ?? 0) + earned;
    }
  }
  for (const w of clericWork(world, state)) {
    const st = settlements[w.town]!;
    // Review B11: the rate is per year, split over the turns of a year like income.
    const bp = perTurn(w.bp, state.meta.pacing, state.meta.turn);
    if (bp) settlements[w.town] = { ...st, religion: convert(st.religion, w.faith, bp) };
  }
  for (const sid of stableIds(settlements)) {
    const inf = settlements[sid]!.infiltrated;
    if (inf && inf.untilTurn <= state.meta.turn)
      settlements[sid] = { ...settlements[sid]!, infiltrated: null };
  }
  const agents: Record<string, AgentState> = {};
  for (const id of sortedIds(state.agents))
    agents[id] = { ...state.agents[id]!, movement: world.agents.movementPoints };
  return { state: { ...state, settlements, agents }, coin };
}

/** Moves `bp` of a settlement's people to `faith`, taken from the others in proportion; the sum is unchanged. */
export function convert(
  shares: Readonly<Record<string, number>>,
  faith: string,
  bp: number,
): Record<string, number> {
  const others = sortedIds(shares).filter((r) => r !== faith && (shares[r] ?? 0) > 0);
  const pool = others.reduce((t, r) => t + shares[r]!, 0);
  const take = Math.min(Math.max(0, bp), pool);
  const out: Record<string, number> = { ...shares };
  if (take === 0) return out;
  let taken = 0;
  for (const r of others) {
    const cut = Math.trunc((shares[r]! * take) / pool);
    out[r] = shares[r]! - cut;
    taken += cut;
  }
  // The rounding remainder comes from the largest remaining faiths, one basis point at a time.
  let rest = take - taken;
  for (const r of [...others].sort((a, b) => out[b]! - out[a]! || (a < b ? -1 : 1))) {
    if (rest === 0) break;
    const d = Math.min(rest, out[r]!);
    out[r] = out[r]! - d;
    rest -= d;
  }
  out[faith] = (shares[faith] ?? 0) + take - rest;
  for (const r of sortedIds(out)) if (out[r] === 0 && r !== faith) delete out[r];
  return out;
}
