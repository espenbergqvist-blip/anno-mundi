/**
 * Court and agent decisions for one AI faction (brief §5.15 applied to
 * Phase 4): governors and generals, adoption, and simple agent use. Pure and
 * deterministic; effort is counted in work units.
 */
import {
  AGENT_KINDS,
  agentCap,
  agentChance,
  applyCommandsStep,
  dateOfTurn,
  effectiveAttrs,
  findPath,
  isAlive,
  isEligible,
  lawOf,
  postOf,
  regionRouteOpen,
  sameLandMass,
  sortedIds,
  type AgentKind,
  type Command,
  type GameEvent,
  type GameState,
  type World,
} from '@anno/sim';
import type { Budget } from './budget.ts';
import type { Plan } from './militaryAi.ts';

export interface CourtSettings {
  /** An action is tried only at this success chance or better (bp). */
  agentMinChanceBp: number;
  /** Treasury kept in hand after recruiting an agent, in years of income. */
  agentReserveYears: number;
  pathNodes: number;
  /** Weighted A* for computer searches (`ai.pathHeuristicPct`); default 100 (exact). */
  pathHeuristicPct?: number;
}

function yearOf(state: GameState): number {
  return dateOfTurn(state.meta.turn, state.meta.pacing, state.meta.startYear).year;
}

function cheb(world: World, a: number, b: number): number {
  const cols = world.map!.cols;
  const dcRaw = Math.abs((a % cols) - (b % cols));
  return Math.max(
    Math.min(dcRaw, cols - dcRaw),
    Math.abs(Math.floor(a / cols) - Math.floor(b / cols)),
  );
}

export function decideCourt(
  world: World,
  state: GameState,
  faction: string,
  settings: CourtSettings,
  budget: Budget,
): Command[] {
  return planCourt(world, state, faction, settings, budget).commands;
}

/** `decideCourt`, also returning the state its orders arrived at and the events on the way. */
export function planCourt(
  world: World,
  state: GameState,
  faction: string,
  settings: CourtSettings,
  budget: Budget,
): Plan {
  const out: Command[] = [];
  const events: GameEvent[] = [];
  let s = state;
  const issue = (cmd: Command) => {
    const r = applyCommandsStep(world, s, [cmd]);
    if (r.events.some((e) => e.type === 'CommandRejected')) return false;
    s = r.state;
    out.push(cmd);
    for (const e of r.events) events.push(e);
    return true;
  };
  const year = yearOf(s);
  const coa = world.cultures[world.factions[faction]?.culture ?? '']?.comingOfAge ?? 16;
  const people = () =>
    sortedIds(s.characters)
      .map((id) => s.characters[id]!)
      .filter((c) => c.faction === faction && isAlive(c) && year - c.birthYear >= coa);

  // Adoption: a thin dynasty takes in a proven captain.
  const law = lawOf(world, faction);
  const heirs = people().filter(
    (c) => c.id !== s.courts[faction]?.ruler && isEligible(world, c, faction, law, year),
  ).length;
  if (heirs < 2) {
    const cap = people().find((c) => c.adoptable && !c.family);
    if (cap && budget.spend())
      issue({ type: 'AdoptCharacter', factionId: faction, characterId: cap.id });
  }

  // Generals: armies without a general get the best free commander.
  for (const aid of sortedIds(s.armies)) {
    const army = s.armies[aid]!;
    if (army.owner !== faction || army.general || !budget.spend()) continue;
    const free = people()
      .filter((c) => !postOf(s, c.id) && (c.family || c.adoptable || !c.family))
      .filter((c) => !c.female || world.factions[faction]?.femaleRulersAllowed)
      .sort(
        (a, b) =>
          effectiveAttrs(world, b).command - effectiveAttrs(world, a).command ||
          (a.id < b.id ? -1 : 1),
      );
    const best = free[0];
    if (best && effectiveAttrs(world, best).command >= 3)
      issue({ type: 'AssignGeneral', factionId: faction, armyId: aid, characterId: best.id });
  }

  // Governors: the largest settlements first, each with the best free administrator.
  const towns = sortedIds(s.settlements)
    .filter((id) => s.settlements[id]!.owner === faction && !s.settlements[id]!.governor)
    .sort(
      (a, b) => s.settlements[b]!.population - s.settlements[a]!.population || (a < b ? -1 : 1),
    );
  for (const sid of towns) {
    if (!budget.spend()) break;
    const best = people()
      .filter((c) => !postOf(s, c.id))
      .sort(
        (a, b) =>
          effectiveAttrs(world, b).administration - effectiveAttrs(world, a).administration ||
          (a.id < b.id ? -1 : 1),
      )[0];
    if (!best) break;
    issue({ type: 'AssignGovernor', factionId: faction, settlementId: sid, characterId: best.id });
  }
  return { commands: out, state: s, events };
}

/** Recruitment priority by personality-neutral usefulness. */
const RECRUIT_ORDER: readonly AgentKind[] = ['merchant', 'cleric', 'spy', 'diplomat', 'assassin'];

export function decideAgents(
  world: World,
  state: GameState,
  faction: string,
  settings: CourtSettings,
  budget: Budget,
): Command[] {
  return planAgents(world, state, faction, settings, budget).commands;
}

/** `decideAgents`, also returning the state its orders arrived at and the events on the way. */
export function planAgents(
  world: World,
  state: GameState,
  faction: string,
  settings: CourtSettings,
  budget: Budget,
): Plan {
  if (!world.map) return { commands: [], state, events: [] };
  const out: Command[] = [];
  const events: GameEvent[] = [];
  let s = state;
  const issue = (cmd: Command) => {
    const r = applyCommandsStep(world, s, [cmd]);
    if (r.events.some((e) => e.type === 'CommandRejected')) return false;
    s = r.state;
    out.push(cmd);
    for (const e of r.events) events.push(e);
    return true;
  };
  const fs = s.factions[faction];
  if (!fs) return { commands: out, state: s, events };
  const owned = sortedIds(s.settlements).filter((id) => s.settlements[id]!.owner === faction);
  const religion = world.factions[faction]?.religion ?? '';

  // Recruit one agent a turn while the treasury holds a reserve.
  const reserve = Math.max(0, fs.lastIncome * s.meta.pacing * settings.agentReserveYears);
  for (const kind of RECRUIT_ORDER) {
    if (!budget.spend()) break;
    const have = sortedIds(s.agents).filter(
      (a) => s.agents[a]!.owner === faction && s.agents[a]!.kind === kind,
    ).length;
    if (have >= agentCap(world, s, faction)) continue;
    const cost = world.agents.costByKind[AGENT_KINDS.indexOf(kind)] ?? 0;
    if (s.factions[faction]!.treasury - cost < reserve) break;
    if (
      owned.some((sid) =>
        issue({ type: 'RecruitAgent', factionId: faction, settlementId: sid, kind }),
      )
    )
      break;
  }

  for (const aid of sortedIds(s.agents)) {
    const agent = s.agents[aid];
    if (!agent || agent.owner !== faction || agent.movement <= 0) continue;
    if (!budget.spend()) break;
    // 1. Act on anything worthwhile within reach.
    const tries: Command[] = [];
    if (agent.kind === 'diplomat') {
      for (const id of sortedIds(s.armies))
        if (cheb(world, s.armies[id]!.tile, agent.tile) <= 1)
          tries.push({
            type: 'AgentAction',
            factionId: faction,
            agentId: aid,
            action: 'bribeArmy',
            targetId: id,
          });
      for (const id of sortedIds(world.settlementTile))
        if (s.settlements[id] && cheb(world, world.settlementTile[id]!, agent.tile) <= 1)
          tries.push({
            type: 'AgentAction',
            factionId: faction,
            agentId: aid,
            action: 'bribeSettlement',
            targetId: id,
          });
    } else if (agent.kind === 'assassin') {
      for (const id of sortedIds(s.armies)) {
        const g = s.armies[id]!.general;
        if (g && cheb(world, s.armies[id]!.tile, agent.tile) <= 1)
          tries.push({
            type: 'AgentAction',
            factionId: faction,
            agentId: aid,
            action: 'assassinate',
            targetId: g,
          });
      }
    } else if (agent.kind === 'spy') {
      for (const id of sortedIds(world.settlementTile))
        if (
          s.settlements[id] &&
          s.settlements[id]!.siege?.by === faction &&
          cheb(world, world.settlementTile[id]!, agent.tile) <= 1
        )
          tries.push({
            type: 'AgentAction',
            factionId: faction,
            agentId: aid,
            action: 'infiltrate',
            targetId: id,
          });
      for (const id of sortedIds(s.agents))
        if (s.agents[id]!.owner !== faction && cheb(world, s.agents[id]!.tile, agent.tile) <= 1)
          tries.push({
            type: 'AgentAction',
            factionId: faction,
            agentId: aid,
            action: 'counter',
            targetId: id,
          });
    }
    let acted = false;
    for (const cmd of tries) {
      if (cmd.type !== 'AgentAction') continue;
      const est = agentChance(world, s, cmd);
      if ('reason' in est || est.chance < settings.agentMinChanceBp) continue;
      if (issue(cmd)) {
        acted = true;
        break;
      }
    }
    if (acted || !s.agents[aid]) continue;
    // 2. Otherwise go where the agent is useful.
    const goal = destination(world, s, faction, agent.kind, religion);
    if (goal === null || cheb(world, goal, agent.tile) <= 1) continue;
    // No route can cross the sea: do not search for one.
    if (!sameLandMass(world, agent.tile, goal)) continue;
    if (!regionRouteOpen(world, s, faction, agent.tile, goal)) continue;
    const path = findPath(
      world,
      s,
      faction,
      agent.tile,
      goal,
      Math.trunc(settings.pathNodes / 4),
      settings.pathHeuristicPct,
      false,
    );
    if (path && path.tiles.length)
      issue({ type: 'MoveAgent', factionId: faction, agentId: aid, path: path.tiles });
  }
  return { commands: out, state: s, events };
}

/** Where an idle agent should go (a tile), or null to stay. */
function destination(
  world: World,
  s: GameState,
  faction: string,
  kind: AgentKind,
  religion: string,
): number | null {
  const ownTowns = sortedIds(s.settlements).filter(
    (id) => s.settlements[id]!.owner === faction && world.settlementTile[id] !== undefined,
  );
  if (kind === 'merchant') {
    const rich = ownTowns
      .filter((id) => (world.settlements[id]?.resources.length ?? 0) > 0)
      .filter(
        (id) =>
          !sortedIds(s.agents).some(
            (a) =>
              s.agents[a]!.kind === 'merchant' && s.agents[a]!.tile === world.settlementTile[id],
          ),
      );
    return rich.length ? world.settlementTile[rich[0]!]! : null;
  }
  if (kind === 'cleric') {
    const mixed = ownTowns
      .filter((id) => (s.settlements[id]!.religion[religion] ?? 0) < 8000)
      .sort(
        (a, b) =>
          (s.settlements[a]!.religion[religion] ?? 0) -
            (s.settlements[b]!.religion[religion] ?? 0) || (a < b ? -1 : 1),
      );
    return mixed.length ? world.settlementTile[mixed[0]!]! : null;
  }
  // Spies, diplomats and assassins follow the first field army (to its tile; they may share it).
  const army = sortedIds(s.armies).find((a) => s.armies[a]!.owner === faction);
  return army ? s.armies[army]!.tile : null;
}
