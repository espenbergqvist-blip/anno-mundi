/**
 * Court and agent decisions for one AI faction (brief §5.15 applied to
 * Phase 4): governors and generals, adoption, and simple agent use. Pure and
 * deterministic; effort is counted in work units.
 */
import {
  AGENT_KINDS,
  agentCap,
  agentChance,
  type AgentKind,
  agentsOf,
  agentsHeld,
  type CharacterState,
  clericPlaces,
  clericTaskChance,
  clericTown,
  armiesByTile,
  compareIds,
  applyCommandsStep,
  armiesOf,
  charactersOf,
  type Command,
  type CommandBatch,
  dateOfTurn,
  effectiveAttrs,
  findPath,
  type GameEvent,
  type GameState,
  isAlive,
  isEligible,
  lawOf,
  merchantTiles,
  newCommandBatch,
  perTurnToYearly,
  postOf,
  regionRouteOpen,
  runSteps,
  sameLandMass,
  settlementsAround,
  settlementsOf,
  stableIds,
  type Steps,
  type World,
  religionOf,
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
  /** The batch the orders are tried in (see `planAgentsSteps`). */
  batch: CommandBatch = newCommandBatch(),
): Plan {
  const out: Command[] = [];
  const events: GameEvent[] = [];
  let s = state;
  const issue = (cmd: Command) => {
    const r = applyCommandsStep(world, s, [cmd], batch, true);
    if (r.events.some((e) => e.type === 'CommandRejected')) return false;
    s = r.state;
    out.push(cmd);
    for (const e of r.events) events.push(e);
    return true;
  };
  const year = yearOf(s);
  const coa = world.cultures[world.factions[faction]?.culture ?? '']?.comingOfAge ?? 16;
  // (Speed pass 4: the realm's living adults, looked up again only when somebody has changed, and
  // each one's skills added up once; the dead of all centuries are in the realm's list too.)
  let peopleIn: GameState['characters'] | null = null;
  let adults: CharacterState[] = [];
  const people = (): readonly CharacterState[] => {
    if (peopleIn !== s.characters) {
      peopleIn = s.characters;
      adults = charactersOf(s.characters, faction)
        .map((id) => s.characters[id]!)
        .filter((c) => isAlive(c) && year - c.birthYear >= coa);
    }
    return adults;
  };
  type Skills = ReturnType<typeof effectiveAttrs>;
  const skills = new Map<CharacterState, Skills>();
  const skillsOf = (c: CharacterState): Skills => {
    let a = skills.get(c);
    if (!a) skills.set(c, (a = effectiveAttrs(world, c)));
    return a;
  };
  /** The free one best at `skill`, the lowest id first among equals. */
  const bestFree = (
    skill: 'command' | 'administration',
    ok: (c: CharacterState) => boolean,
  ): CharacterState | undefined => {
    let best: CharacterState | undefined;
    for (const c of people()) {
      if (!ok(c)) continue;
      const better = best ? skillsOf(c)[skill] - skillsOf(best)[skill] : 1;
      if ((better > 0 || (better === 0 && c.id < best!.id)) && !postOf(s, c.id)) best = c;
    }
    return best;
  };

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
  const femaleToo = world.factions[faction]?.femaleRulersAllowed;
  for (const aid of armiesOf(s.armies, faction)) {
    const army = s.armies[aid]!;
    if (army.general || !budget.spend()) continue;
    const best = bestFree('command', (c) => !c.female || !!femaleToo);
    if (best && skillsOf(best).command >= 3)
      issue({ type: 'AssignGeneral', factionId: faction, armyId: aid, characterId: best.id });
  }

  // Governors: the largest settlements first, each with the best free administrator.
  const towns = settlementsOf(s.settlements, faction)
    .filter((id) => !s.settlements[id]!.governor)
    .sort(
      (a, b) => s.settlements[b]!.population - s.settlements[a]!.population || (a < b ? -1 : 1),
    );
  for (const sid of towns) {
    if (!budget.spend()) break;
    const best = bestFree('administration', () => true);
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
  return runSteps(planAgentsSteps(world, state, faction, settings, budget));
}

/** `planAgents` in pieces (speed pass 4): a pause is possible after every agent that sets out. */
export function* planAgentsSteps(
  world: World,
  state: GameState,
  faction: string,
  settings: CourtSettings,
  budget: Budget,
  /**
   * The batch the orders are tried in: this planner's own, so that a move can write into the
   * planner's own copy of the agents; or, speed pass 5, that of the turn in progress, which goes
   * on from the state the planner arrives at (every order that is carried out here is kept).
   */
  batch: CommandBatch = newCommandBatch(),
): Steps<Plan> {
  if (!world.map) return { commands: [], state, events: [] };
  const out: Command[] = [];
  const events: GameEvent[] = [];
  let s = state;
  const issue = (cmd: Command) => {
    const r = applyCommandsStep(world, s, [cmd], batch, true);
    if (r.events.some((e) => e.type === 'CommandRejected')) return false;
    s = r.state;
    out.push(cmd);
    for (const e of r.events) events.push(e);
    return true;
  };
  const fs = s.factions[faction];
  if (!fs) return { commands: out, state: s, events };
  const owned = settlementsOf(s.settlements, faction);
  const religion = religionOf(world, s, faction) ?? '';

  // Recruit one agent a turn while the treasury holds a reserve.
  const reserve = Math.max(
    0,
    perTurnToYearly(fs.lastIncome, s.meta.pacing) * settings.agentReserveYears,
  );
  for (const kind of RECRUIT_ORDER) {
    if (!budget.spend()) break;
    if (agentsHeld(s, faction, kind) >= agentCap(world, s, faction)) continue;
    const cost = world.agents.costByKind[AGENT_KINDS.indexOf(kind)] ?? 0;
    if (s.factions[faction]!.treasury - cost < reserve) break;
    if (
      owned.some((sid) =>
        issue({ type: 'RecruitAgent', factionId: faction, settlementId: sid, kind }),
      )
    )
      break;
  }

  // Speed pass 3: the realm's own agents (in id order), not every agent in the world. Agents never
  // change hands, so this is the list the old walk over every agent kept.
  for (const aid of agentsOf(s.agents, faction)) {
    const agent = s.agents[aid];
    if (!agent || agent.owner !== faction || agent.movement <= 0) continue;
    if (!budget.spend()) break;
    // 1. Act on anything worthwhile within reach.
    const tries: Command[] = [];
    if (agent.kind === 'diplomat') {
      for (const id of armiesAround(world, s, agent.tile))
        tries.push({
          type: 'AgentAction',
          factionId: faction,
          agentId: aid,
          action: 'bribeArmy',
          targetId: id,
        });
      for (const id of settlementsAround(world, agent.tile))
        if (s.settlements[id])
          tries.push({
            type: 'AgentAction',
            factionId: faction,
            agentId: aid,
            action: 'bribeSettlement',
            targetId: id,
          });
    } else if (agent.kind === 'assassin') {
      for (const id of armiesAround(world, s, agent.tile)) {
        const g = s.armies[id]!.general;
        if (g)
          tries.push({
            type: 'AgentAction',
            factionId: faction,
            agentId: aid,
            action: 'assassinate',
            targetId: g,
          });
      }
    } else if (agent.kind === 'spy') {
      for (const id of settlementsAround(world, agent.tile))
        if (s.settlements[id] && s.settlements[id]!.siege?.by === faction)
          tries.push({
            type: 'AgentAction',
            factionId: faction,
            agentId: aid,
            action: 'infiltrate',
            targetId: id,
          });
      for (const id of stableIds(s.agents))
        if (s.agents[id]!.owner !== faction && cheb(world, s.agents[id]!.tile, agent.tile) <= 1)
          tries.push({
            type: 'AgentAction',
            factionId: faction,
            agentId: aid,
            action: 'counter',
            targetId: id,
          });
    } else if (agent.kind === 'cleric') {
      // Phase 18b: calm an uneasy town of one's own, or argue the faith's case where few hold it.
      // Its work is a standing task (27 December 2026); while there is some here, it stays.
      const town = clericTown(world, s, agent.tile);
      const st = town === null ? undefined : s.settlements[town];
      const uneasy = st?.owner === faction && st.order < 7000;
      // (Where few share its faith they would not listen: it wins people over first.)
      const est = uneasy ? clericTaskChance(world, s, agent, town!, 'calm') : null;
      const calms = est !== null && 'chance' in est && est.chance >= settings.agentMinChanceBp;
      const task = calms ? 'calm' : 'spread';
      if (agent.task !== task)
        issue({ type: 'SetAgentTask', factionId: faction, agentId: aid, task });
      if (
        uneasy ||
        (st?.owner === faction &&
          ((st.religion[religion] ?? 0) < 7000 ||
            s.faith.movements.some((m) => (m.towns[town!] ?? 0) >= 40)))
      )
        continue;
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
    const goal = destination(world, s, faction, aid, agent.kind, religion);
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
    yield;
  }
  return { commands: out, state: s, events };
}

/**
 * The armies on a tile and the eight around it (columns wrap), in id order: the armies within
 * distance 1. Speed pass 3: from the armies-by-tile lookup instead of testing every army.
 */
function armiesAround(world: World, s: GameState, tile: number): string[] {
  const map = world.map!;
  const byTile = armiesByTile(s.armies);
  const col = tile % map.cols;
  const row = Math.floor(tile / map.cols);
  const out: string[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    if (row + dr < 0 || row + dr >= map.rows) continue;
    for (let dc = -1; dc <= 1; dc++) {
      const t = (row + dr) * map.cols + ((((col + dc) % map.cols) + map.cols) % map.cols);
      const ids = byTile.get(t);
      if (ids) out.push(...ids);
    }
  }
  return out.sort(compareIds);
}

/** Where an idle agent should go (a tile), or null to stay. */
function destination(
  world: World,
  s: GameState,
  faction: string,
  aid: string,
  kind: AgentKind,
  religion: string,
): number | null {
  const ownTowns = settlementsOf(s.settlements, faction).filter(
    (id) => world.settlementTile[id] !== undefined,
  );
  if (kind === 'merchant') {
    const taken = merchantTiles(s.agents);
    const rich = ownTowns
      .filter((id) => (world.settlements[id]?.resources.length ?? 0) > 0)
      .filter((id) => !taken.has(world.settlementTile[id]!));
    return rich.length ? world.settlementTile[rich[0]!]! : null;
  }
  if (kind === 'cleric') {
    // Owner request (26 December 2026): a town has room for a few clerics only; the rest go on.
    const there: Record<string, number> = {};
    for (const other of agentsOf(s.agents, faction)) {
      const a = s.agents[other]!;
      const town = other !== aid && a.kind === 'cleric' ? clericTown(world, s, a.tile) : null;
      if (town !== null) there[town] = (there[town] ?? 0) + 1;
    }
    const mixed = ownTowns
      .filter((id) => (s.settlements[id]!.religion[religion] ?? 0) < 8000)
      .filter((id) => (there[id] ?? 0) < clericPlaces(world, s.settlements[id]!, religion))
      .sort(
        (a, b) =>
          (s.settlements[a]!.religion[religion] ?? 0) -
            (s.settlements[b]!.religion[religion] ?? 0) || (a < b ? -1 : 1),
      );
    return mixed.length ? world.settlementTile[mixed[0]!]! : null;
  }
  // Spies, diplomats and assassins follow the first field army (to its tile; they may share it).
  const army = armiesOf(s.armies, faction)[0];
  return army ? s.armies[army]!.tile : null;
}
