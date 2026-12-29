/**
 * Agents (brief §5.7): diplomats, spies, assassins, merchants and clerics.
 * Every action's success chance comes from one formula, clamped to 5–95%,
 * shown before acting (`agentChance`) and rolled with the same function.
 */
import { z } from 'zod';
import { dateOfTurn, turnsForYears } from '../calendar.ts';
import type { Balance } from '../data/schemas.ts';
import { effect, perTurn } from '../economy/formulas.ts';
import type { World } from '../economy/world.ts';
import {
  IMPASSABLE,
  PATH_MAX,
  currentSnow,
  isHostile,
  settlementsOn,
  stepCost,
} from '../military/movement.ts';
import { rollBp, type RngState } from '../rng.ts';
import type { GameState } from '../state.ts';
import { keysWith, sameKeysAs, sortedIds, stableIds } from '../util/sortedIds.ts';
import type { CommandBatch } from '../commands.ts';
import { agentsOf, postsOf, settlementsOf, withEntry, withPeople } from '../indexes.ts';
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
  // A cleric has a standing task instead (see clericTasks.ts).
  cleric: [],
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

/** Owner request (27 December 2026): what a cleric does every turn until it dies. */
export const CLERIC_TASKS = ['calm', 'spread'] as const;
export type ClericTask = (typeof CLERIC_TASKS)[number];

/** What an agent is ordered to do at once (a cleric's work is a standing task). */
export type AgentOrderKind = Exclude<AgentActionKind, 'calm' | 'debate'>;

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
  /** A cleric's standing task, once its ruler has chosen one. */
  task?: ClericTask;
  /** The rest of a journey longer than its movement: it walks on at the end of every turn. */
  plan?: number[];
}

export interface AgentRules {
  costByKind: readonly number[];
  upkeepByKind: readonly number[];
  startSkill: number;
  /** Turns an agent is in training. */
  trainTurns: number;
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
  /** What a cleric told to spread the faith wins, percent of the usual. */
  clericSpreadPct: number;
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
  trainTurns: 1,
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
  clericSpreadPct: 200,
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
    trainTurns: num('agent.trainTurns'),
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
    clericSpreadPct: num('agent.clericSpreadPct'),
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
    /** Empty: it stops here and gives up the rest of its journey. */
    path: z.array(z.number().int().min(0)).max(PATH_MAX),
    /**
     * Owner report (28 December 2026): the agent keeps what it cannot walk this turn and carries on
     * by itself. (Computer realms choose a new way every turn, and leave it out.)
     */
    onward: z.literal(true).optional(),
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
    ]),
    /** Army, settlement, agent or character id, by action. */
    targetId: Id,
    /** Sabotage: the building chain to damage. */
    chain: Id.optional(),
  })
  .strict();
export const SetAgentTaskSchema = z
  .object({
    type: z.literal('SetAgentTask'),
    factionId: Id,
    agentId: Id,
    /** Null: no task. */
    task: z.enum(CLERIC_TASKS).nullable(),
  })
  .strict();
export const AGENT_COMMAND_SCHEMAS = [
  RecruitAgentSchema,
  MoveAgentSchema,
  AgentActionSchema,
  SetAgentTaskSchema,
] as const;
export type AgentCommand =
  | z.infer<typeof RecruitAgentSchema>
  | z.infer<typeof MoveAgentSchema>
  | z.infer<typeof AgentActionSchema>
  | z.infer<typeof SetAgentTaskSchema>;
const AGENT_TYPES = new Set(['RecruitAgent', 'MoveAgent', 'AgentAction', 'SetAgentTask']);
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

/** Agents of a kind in training in a realm's towns, or in one of them. */
export function agentsInTraining(
  state: Pick<GameState, 'settlements'>,
  faction: string,
  kind: AgentKind,
  only?: string,
): number {
  let n = 0;
  for (const id of only === undefined ? settlementsOf(state.settlements, faction) : [only])
    for (const q of state.settlements[id]!.recruitQueue) if (q.agent === kind) n++;
  return n;
}

/** Agents of a kind a realm has, those in training included. */
export function agentsHeld(
  state: Pick<GameState, 'settlements' | 'agents'>,
  faction: string,
  kind: AgentKind,
): number {
  return (
    agentsOf(state.agents, faction).filter((a) => state.agents[a]!.kind === kind).length +
    agentsInTraining(state, faction, kind)
  );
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
 * its ruler's own clerics on its land and in training there already fill its places, or the realm
 * has all it may keep.
 */
export function clericsFull(world: World, state: GameState, settlementId: string): string | null {
  const st = state.settlements[settlementId]!;
  const faith = religionOf(world, state, st.owner);
  if (!faith) return null;
  const own = agentsOf(state.agents, st.owner).filter((a) => state.agents[a]!.kind === 'cleric');
  const places = clericPlaces(world, st, faith);
  const here = own.filter((a) => clericTown(world, state, state.agents[a]!.tile) === settlementId);
  const training = agentsInTraining(state, st.owner, 'cleric', settlementId);
  if (here.length + training >= places) return `the town has room for ${places}`;
  const cap = recruitCap(world, state, st.owner, 'cleric');
  return agentsHeld(state, st.owner, 'cleric') >= cap ? `at most ${cap} of this kind` : null;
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
  if (t.owner === agent.owner) return { reason: 'that is your own' };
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
    if (st.siege) return 'the town is besieged';
    if (!meetsRecruit(world, state, cmd.settlementId, cmd.kind)) {
      const [chain, level] = world.agents.recruitFrom[cmd.kind];
      return `needs ${chain === 'worship' ? 'a place of worship' : chain} level ${level}`;
    }
    const full = cmd.kind === 'cleric' ? clericsFull(world, state, cmd.settlementId) : null;
    if (full) return full;
    const cap = recruitCap(world, state, cmd.factionId, cmd.kind);
    if (agentsHeld(state, cmd.factionId, cmd.kind) >= cap) return `at most ${cap} of this kind`;
    return state.factions[cmd.factionId]!.treasury >= world.agents.costByKind[kindIndex(cmd.kind)]!
      ? null
      : 'not enough coin';
  }
  const agent = state.agents[cmd.agentId];
  if (!agent || agent.owner !== cmd.factionId) return 'not your agent';
  if (cmd.type === 'SetAgentTask')
    return agent.kind === 'cleric' ? null : 'only a cleric has a standing task';
  if (cmd.type === 'MoveAgent') {
    if (cmd.path.length === 0) return agent.plan?.length ? null : 'the agent is not on its way';
    if (agent.movement <= 0 && !cmd.onward) return 'no movement left this turn';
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
      /** A cleric's standing task, done at the end of a turn. */
      standing?: true;
    };

function agentName(world: World, state: GameState, owner: string, n: number): string {
  const names = namesOf(world, world.factions[owner]?.culture ?? '')?.male ?? ['Agent'];
  return names[(n * 11 + state.meta.turn) % names.length]!;
}

/** A trained agent enters its realm's service in the town that trained it, ready to travel. */
export function enrolAgent(
  world: World,
  state: GameState,
  owner: string,
  settlementId: string,
  kind: AgentKind,
): { state: GameState; events: AgentEvent[] } {
  return enrolAgents(world, state, [{ owner, settlementId, kind }]);
}

/** `enrolAgent` for all who finish their training in a turn (speed pass 5: one copy of the agents). */
export function enrolAgents(
  world: World,
  state: GameState,
  trained: readonly { owner: string; settlementId: string; kind: AgentKind }[],
): { state: GameState; events: AgentEvent[] } {
  if (!trained.length) return { state, events: [] };
  const events: AgentEvent[] = [];
  const ids: string[] = [];
  const agents = { ...state.agents };
  const { year } = dateOfTurn(state.meta.turn, state.meta.pacing, state.meta.startYear);
  let n = state.meta.nextAgentId;
  for (const { owner, settlementId, kind } of trained) {
    const id = `agent_${n}`;
    agents[id] = {
      id,
      owner,
      kind,
      name: agentName(world, state, owner, n),
      // Phase 19: a monument may teach the town's agents.
      skill: Math.min(
        10,
        world.agents.startSkill + effect(world, state.settlements[settlementId]!, 'agentSkill'),
      ),
      tile: world.settlementTile[settlementId]!,
      movement: world.agents.movementPoints,
      ...agentYears(world.agents, state.rng, n, year),
    };
    ids.push(id);
    events.push({ type: 'AgentRecruited', agentId: id, owner, kind, settlementId });
    n++;
  }
  keysWith(agents, state.agents, ids);
  return { state: { ...state, meta: { ...state.meta, nextAgentId: n }, agents }, events };
}

export function applyAgentCommand(
  world: World,
  state: GameState,
  cmd: AgentCommand,
  /** The caller's batch (see CommandBatch): its own records are written into, not copied. */
  batch?: CommandBatch,
): { state: GameState; events: AgentEvent[] } {
  if (cmd.type === 'RecruitAgent') {
    // Owner request (27 December 2026): in training first, like soldiers.
    const cost = world.agents.costByKind[kindIndex(cmd.kind)]!;
    const st = state.settlements[cmd.settlementId]!;
    const trained = {
      ...st,
      recruitQueue: [
        ...st.recruitQueue,
        { unit: cmd.kind, agent: cmd.kind, turnsLeft: world.agents.trainTurns, cost },
      ],
    };
    const fs = state.factions[cmd.factionId]!;
    const paid = { ...fs, treasury: fs.treasury - cost };
    const settlements = withEntry(state.settlements, cmd.settlementId, trained, batch);
    const factions = withEntry(state.factions, cmd.factionId, paid, batch);
    // (Written into the batch's own records: the state holds the change already.)
    if (settlements === state.settlements && factions === state.factions)
      return { state, events: [] };
    return { state: { ...state, settlements, factions }, events: [] };
  }
  /** One agent changed. (A computer realm orders all its agents about one after another.) */
  const withAgent = (next: AgentState): { state: GameState; events: AgentEvent[] } => {
    const agents = withEntry(state.agents, next.id, next, batch);
    return { state: agents === state.agents ? state : { ...state, agents }, events: [] };
  };
  if (cmd.type === 'SetAgentTask') {
    const { task: _old, ...rest } = state.agents[cmd.agentId]!;
    void _old;
    return withAgent(cmd.task ? { ...rest, task: cmd.task } : rest);
  }
  const agent = state.agents[cmd.agentId]!;
  if (cmd.type === 'MoveAgent')
    return withAgent(walk(world, currentSnow(state), agent, cmd.path, cmd.onward === true));
  // AgentAction: pay, roll, apply.
  const est = agentChance(world, state, cmd) as { chance: number; cost: number };
  const t = targetOf(world, state, cmd) as { owner: string };
  let rng: RngState = state.rng;
  const [success, r1] = rollBp(rng, est.chance);
  rng = r1;
  const fs = state.factions[agent.owner]!;
  const paid = { ...fs, treasury: fs.treasury - est.cost };
  let s: GameState = {
    ...state,
    factions: withEntry(state.factions, agent.owner, paid, batch),
  };
  const year = dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year;
  let agentLost = false;
  let me: AgentState = { ...agent, movement: 0 };
  if (success) {
    s = applySuccess(world, s, cmd, agent.owner, year, batch);
    const [gain, r2] = rollBp(rng, world.agents.skillGainBp);
    rng = r2;
    if (gain) me = { ...me, skill: Math.min(10, me.skill + 1) };
  } else {
    const [dies, r2] = rollBp(rng, world.agents.deathOnFailBp[kindIndex(agent.kind)] ?? 0);
    rng = r2;
    agentLost = dies;
  }
  const agents = agentLost
    ? without(s.agents, agent.id, batch)
    : withEntry(s.agents, agent.id, me, batch);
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

/** The agents without one who is gone: always a copy, the batch's own from then on. */
function without(
  agents: GameState['agents'],
  id: string,
  batch: CommandBatch | undefined,
): GameState['agents'] {
  const left = { ...agents };
  delete left[id];
  batch?.own.add(left);
  return left;
}

function applySuccess(
  world: World,
  state: GameState,
  cmd: z.infer<typeof AgentActionSchema>,
  owner: string,
  year: number,
  batch: CommandBatch | undefined,
): GameState {
  const withTown = (change: Partial<GameState['settlements'][string]>): GameState => ({
    ...state,
    settlements: withEntry(
      state.settlements,
      cmd.targetId,
      { ...state.settlements[cmd.targetId]!, ...change },
      batch,
    ),
  });
  switch (cmd.action) {
    case 'bribeArmy': {
      const a = state.armies[cmd.targetId]!;
      const turned = { ...a, owner, general: null, movement: 0 };
      // (Always a copy: see CommandBatch.)
      return { ...state, armies: withEntry(state.armies, a.id, turned) };
    }
    case 'bribeSettlement': {
      const turns = turnsForYears(world.siege.conquestYears, state.meta.pacing);
      return withTown({
        owner,
        independentName: null,
        siege: null,
        governor: null,
        governorBonus: null,
        buildQueue: [],
        recruitQueue: [],
        conquest: { turnsLeft: turns, totalTurns: turns, orderBp: world.siege.occupyOrderBp },
      });
    }
    case 'infiltrate':
      return withTown({
        infiltrated: { by: owner, untilTurn: state.meta.turn + world.agents.infiltrateTurns },
      });
    case 'counter':
    case 'buyOut':
      return { ...state, agents: without(state.agents, cmd.targetId, batch) };
    case 'assassinate': {
      const c = state.characters[cmd.targetId]!;
      return {
        ...state,
        characters: withPeople(state.characters, { [c.id]: { ...c, deathYear: year } }),
      };
    }
    case 'sabotage': {
      const buildings = { ...state.settlements[cmd.targetId]!.buildings };
      const level = buildings[cmd.chain!]!;
      if (level <= 1) delete buildings[cmd.chain!];
      else buildings[cmd.chain!] = level - 1;
      return withTown({ buildings });
    }
  }
}

/**
 * Walks an agent along a path as far as its movement goes. With `onward` it keeps the rest as its
 * plan, unless the way is closed (a land bridge that is gone).
 */
function walk(
  world: World,
  snow: ReturnType<typeof currentSnow>,
  agent: AgentState,
  path: readonly number[],
  onward: boolean,
): AgentState {
  const map = world.map!;
  let tile = agent.tile;
  let movement = agent.movement;
  let taken = 0;
  let closed = false;
  for (const next of path) {
    const c = tile % map.cols;
    const r = Math.floor(tile / map.cols);
    let dc = (next % map.cols) - c;
    if (dc > 1) dc = -1;
    if (dc < -1) dc = 1;
    const cost = stepCost(world, snow, c, r, dc, Math.floor(next / map.cols) - r);
    closed = cost === IMPASSABLE;
    if (closed || cost > movement) break;
    movement -= cost;
    tile = next;
    taken++;
  }
  const { plan: _old, ...rest } = agent;
  void _old;
  const moved: AgentState = { ...rest, tile, movement };
  if (onward && !closed && taken < path.length) moved.plan = path.slice(taken);
  return moved;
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
  const settlements = sameKeysAs({ ...state.settlements }, state.settlements);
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
  // Those on a longer journey walk on with the new turn's movement, as armies and fleets do.
  const snow = currentSnow(state);
  const agents: Record<string, AgentState> = {};
  for (const id of sortedIds(state.agents)) {
    const a = { ...state.agents[id]!, movement: world.agents.movementPoints };
    agents[id] = a.plan?.length && world.map ? walk(world, snow, a, a.plan, true) : a;
  }
  sameKeysAs(agents, state.agents);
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
